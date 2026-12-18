import json
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse, JSONResponse

from app.config import settings
from app.database import initialize_database
from app.conversations import (
    create_conversation,
    get_conversation,
    list_conversations,
    rename_conversation,
    delete_conversation,
    save_message,
    update_conversation_model,
)
from app.providers.ollama import OllamaError, list_models, stream_chat
from app.schemas import (
    ChatRequest,
    ConversationCreate,
    ConversationRename,
    ConversationModelUpdate,
)


# Configure application logging.
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("omnichat")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting OmniChat AI API")
    initialize_database()
    yield
    logger.info("Shutting down OmniChat AI API")


app = FastAPI(
    title="OmniChat AI API",
    version="0.1.0",
    lifespan=lifespan,
)


# Handle unexpected application errors without exposing internal details.
@app.exception_handler(Exception)
async def unexpected_error_handler(request: Request, exc: Exception):
    logger.exception(
        "Unexpected error while processing %s %s",
        request.method,
        request.url.path,
    )

    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred."},
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "omnichat-ai-api",
    }


@app.get("/api/v1/models")
async def get_models():
    try:
        models = await list_models()

        return {
            "models": [
                {"name": item.get("name", "")}
                for item in models
            ]
        }

    except OllamaError:
        logger.exception("Could not retrieve Ollama models")

        return JSONResponse(
            status_code=503,
            content={
                "detail": "The AI model service is currently unavailable."
            },
        )


@app.post("/api/v1/chat/stream")
async def chat_stream(request: ChatRequest):

    async def event_stream():
        try:
            user_message = next(
                (
                    message
                    for message in reversed(request.messages)
                    if message.role == "user"
                ),
                None,
            )

            if user_message is None:
                yield (
                    f"data: {json.dumps({'error': 'A user message is required.'})}\n\n"
                )
                return

            conversation_id = request.conversation_id

            # Save the user's message.
            if conversation_id:
                saved = save_message(
                    conversation_id,
                    "user",
                    user_message.content,
                )

                if not saved:
                    yield (
                        f"data: {json.dumps({'error': 'Conversation not found.'})}\n\n"
                    )
                    return

            # Stream the assistant response.
            assistant_response = []

            async for chunk in stream_chat(request):
                assistant_response.append(chunk)

                yield (
                    f"data: {json.dumps({'token': chunk})}\n\n"
                )

            # Save the completed assistant response.
            if conversation_id:
                save_message(
                    conversation_id,
                    "assistant",
                    "".join(assistant_response),
                )

            yield f"data: {json.dumps({'done': True})}\n\n"

        except OllamaError:
            logger.exception("Ollama chat request failed")

            yield (
                f"data: {json.dumps({'error': 'The AI model service is currently unavailable.'})}\n\n"
            )

        except Exception:
            logger.exception("Unexpected error during chat streaming")

            yield (
                f"data: {json.dumps({'error': 'An unexpected server error occurred.'})}\n\n"
            )

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/v1/conversations")
async def get_conversations():
    return {
        "conversations": list_conversations()
    }


@app.post("/api/v1/conversations")
async def post_conversation(request: ConversationCreate):
    return create_conversation(
        request.title,
        request.model,
    )


@app.get("/api/v1/conversations/{conversation_id}")
async def get_conversation_by_id(conversation_id: str):
    conversation = get_conversation(conversation_id)

    if not conversation:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    return conversation


@app.patch("/api/v1/conversations/{conversation_id}")
async def update_conversation(
    conversation_id: str,
    request: ConversationRename,
):
    updated = rename_conversation(
        conversation_id,
        request.title,
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    return get_conversation(conversation_id)


@app.patch("/api/v1/conversations/{conversation_id}/model")
async def update_conversation_model_endpoint(
    conversation_id: str,
    request: ConversationModelUpdate,
):
    updated = update_conversation_model(
        conversation_id,
        request.model,
    )

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    return get_conversation(conversation_id)


@app.delete("/api/v1/conversations/{conversation_id}")
async def remove_conversation(conversation_id: str):
    deleted = delete_conversation(conversation_id)

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Conversation not found",
        )

    return {
        "deleted": True,
        "id": conversation_id,
    }

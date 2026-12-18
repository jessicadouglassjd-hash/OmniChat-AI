from typing import Literal

from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=100_000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=100)
    model: str | None = Field(default=None, min_length=1, max_length=100)
    temperature: float = Field(default=0.7, ge=0, le=2)
    conversation_id: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
    )


class ConversationCreate(BaseModel):
    title: str = Field(default="New chat", min_length=1, max_length=200)
    model: str = Field(
        default="llama3.2:latest",
        min_length=1,
        max_length=100,
    )


class ConversationRename(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class ConversationModelUpdate(BaseModel):
    model: str = Field(min_length=1, max_length=100)

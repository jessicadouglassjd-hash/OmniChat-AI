
import uuid
from datetime import datetime, timezone

from app.database import get_connection


def now():
    return datetime.now(timezone.utc).isoformat()


def create_conversation(title: str, model: str):
    conversation_id = str(uuid.uuid4())
    timestamp = now()

    with get_connection() as connection:
        connection.execute(
            """
            INSERT INTO conversations (id, title, model, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (conversation_id, title, model, timestamp, timestamp),
        )

    return get_conversation(conversation_id)


def get_conversation(conversation_id: str):
    with get_connection() as connection:
        conversation = connection.execute(
            "SELECT * FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()

        if not conversation:
            return None

        messages = connection.execute(
            """
            SELECT * FROM messages
            WHERE conversation_id = ?
            ORDER BY created_at ASC, rowid ASC
            """,
            (conversation_id,),
        ).fetchall()

    result = dict(conversation)
    result["messages"] = [dict(message) for message in messages]

    return result


def list_conversations():
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT * FROM conversations
            ORDER BY updated_at DESC
            """
        ).fetchall()

    return [dict(row) for row in rows]


def rename_conversation(conversation_id: str, title: str):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE conversations
            SET title = ?, updated_at = ?
            WHERE id = ?
            """,
            (title, now(), conversation_id),
        )

    return cursor.rowcount > 0


def delete_conversation(conversation_id: str):
    with get_connection() as connection:
        cursor = connection.execute(
            "DELETE FROM conversations WHERE id = ?",
            (conversation_id,),
        )

    return cursor.rowcount > 0

def save_message(
    conversation_id: str,
    role: str,
    content: str,
):
    message_id = str(uuid.uuid4())
    timestamp = now()

    with get_connection() as connection:
        conversation = connection.execute(
            "SELECT id FROM conversations WHERE id = ?",
            (conversation_id,),
        ).fetchone()

        if not conversation:
            return None

        connection.execute(
            """
            INSERT INTO messages (
                id, conversation_id, role, content, created_at
            )
            VALUES (?, ?, ?, ?, ?)
            """,
            (message_id, conversation_id, role, content, timestamp),
        )

        connection.execute(
            """
            UPDATE conversations
            SET updated_at = ?
            WHERE id = ?
            """,
            (timestamp, conversation_id),
        )

    return message_id

def update_conversation_model(conversation_id: str, model: str):
    with get_connection() as connection:
        cursor = connection.execute(
            """
            UPDATE conversations
            SET model = ?, updated_at = ?
            WHERE id = ?
            """,
            (model, now(), conversation_id),
        )

    return cursor.rowcount > 0
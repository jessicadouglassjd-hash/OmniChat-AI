
import type { Conversation, Message } from "../types";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function fetchModels(): Promise<string[]> {
  const response = await fetch(`${API_BASE}/api/v1/models`);

  if (!response.ok) {
    throw new Error("Could not load Ollama models.");
  }

  const data = await response.json();

  return (data.models ?? []).map(
    (model: { name: string }) => model.name
  );
}

export async function streamChat(
  messages: Message[],
  model: string,
  conversationId: string,
  onToken: (token: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/v1/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      conversation_id: conversationId,
      messages: messages.map(({ role, content }) => ({
        role,
        content,
      })),
    }),
    signal,
  });

  if (!response.ok || !response.body) {
    const detail = await response.text();
    throw new Error(detail || "The chat request failed.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    const events = buffer.split("\n\n");
    buffer = events.pop() ?? "";

    for (const event of events) {
      const line = event
        .split("\n")
        .find((part) => part.startsWith("data: "));

      if (!line) continue;

      const payload = JSON.parse(line.slice(6));

      if (payload.error) {
        throw new Error(payload.error);
      }

      if (payload.token) {
        onToken(payload.token);
      }
    }
  }
}

export async function createConversation(
  title = "New chat",
  model = "llama3.2",
): Promise<Conversation> {
  const response = await fetch(`${API_BASE}/api/v1/conversations`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, model }),
  });

  if (!response.ok) {
    throw new Error("Could not create conversation.");
  }

  const conversation: Conversation = await response.json();

  return {
    ...conversation,
    messages: conversation.messages ?? [],
  };
}

export async function fetchConversations(): Promise<Conversation[]> {
  const response = await fetch(`${API_BASE}/api/v1/conversations`);

  if (!response.ok) {
    throw new Error("Could not load conversations.");
  }

  const data = await response.json();

  return (data.conversations ?? []).map(
    (conversation: Omit<Conversation, "messages">) => ({
      ...conversation,
      messages: [],
    })
  );
}

export async function fetchConversation(
  conversationId: string,
): Promise<Conversation> {
  const response = await fetch(
    `${API_BASE}/api/v1/conversations/${conversationId}`,
  );

  if (!response.ok) {
    throw new Error("Could not load conversation.");
  }

  return response.json();
}

export async function deleteConversation(
  conversationId: string,
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/api/v1/conversations/${conversationId}`,
    {
      method: "DELETE",
    },
  );

  if (!response.ok) {
    throw new Error("Could not delete conversation.");
  }
}

export async function renameConversation(
  conversationId: string,
  title: string,
): Promise<void> {
  const response = await fetch(
    `${API_BASE}/api/v1/conversations/${conversationId}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title }),
    },
  );

  if (!response.ok) {
    throw new Error("Could not rename conversation.");
  }
}

export async function updateConversationModel(
  conversationId: string,
  model: string,
): Promise<Conversation> {
  const response = await fetch(
    `${API_BASE}/api/v1/conversations/${conversationId}/model`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ model }),
    },
  );

  if (!response.ok) {
    throw new Error("Could not update conversation model.");
  }

  return response.json();
}
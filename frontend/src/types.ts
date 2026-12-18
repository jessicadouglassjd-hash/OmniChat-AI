export type Role = "user" | "assistant";

export interface Message {
  id: string;
  role: Role;
  content: string;
  created_at?: string;
}

export interface Conversation {
  id: string;
  title: string;
  model?: string;
  created_at?: string;
  updated_at?: string;
  messages: Message[];
}
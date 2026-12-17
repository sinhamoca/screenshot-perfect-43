export type SessionStatus = {
  state: "connected" | "connecting" | "disconnected";
  phone?: string;
  name?: string;
};
export type MessageType =
  | "text"
  | "image"
  | "audio"
  | "video"
  | "document"
  | "sticker"
  | "location"
  | "contact"
  | "system"
  | "unsupported";
export type MessageStatus = "pending" | "sent" | "delivered" | "read" | "failed";
export type Chat = {
  id: string;
  name: string;
  phone: string;
  avatarUrl?: string;
  isGroup: boolean;
  unreadCount: number;
  pinned: boolean;
  pending: boolean;
  archived: boolean;
  lastMessage?: {
    preview: string;
    type: MessageType;
    fromMe: boolean;
    timestamp: string;
    status?: MessageStatus;
    durationSec?: number;
  };
};
export type Message = {
  id: string;
  chatId: string;
  fromMe: boolean;
  senderName?: string;
  type: MessageType;
  text?: string;
  mediaUrl?: string;
  mimeType?: string;
  fileName?: string;
  fileSize?: number;
  durationSec?: number;
  timestamp: string;
  status?: MessageStatus;
  quoted?: { id: string; text?: string; type: MessageType; fromMe: boolean; senderName?: string };
  clientId?: string;
};
export type Sticker = { id: string; url: string };
export type Filter = "all" | "unread" | "pinned" | "pending" | "groups" | "archived";
export type SocketEvent =
  | { type: "message.new"; message: Message; chat: Chat }
  | { type: "message.status"; id: string; status: MessageStatus }
  | { type: "chat.update"; chat: Chat }
  | { type: "session.status"; status: SessionStatus }
  | { type: "copilot.action"; action: CopilotAction };

export type CopilotAction = {
  id: string;
  title: string;
  summary: string;
  status: "awaiting" | "running" | "done" | "failed" | "canceled";
  result?: string;
  error?: string;
};
export type CopilotMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  audioUrl?: string;
  transcript?: boolean;
  actions?: CopilotAction[];
  timestamp: string;
};

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  email: string | null;
}
export interface ChatContact {
  phone: string;
  suggestedName: string;
  google: GoogleStatus & { saved?: boolean; savedName?: string | null; error?: string };
}
export interface UnsavedContact {
  chatId: string;
  phone: string;
  pushName: string;
  whatsappName: string;
  lastTs: string;
}

import { mock, USE_MOCK, copilotMock } from "./mock";
import type {
  Chat,
  Message,
  SessionStatus,
  CopilotMessage,
  CopilotAction,
  Sticker,
  GoogleStatus,
  ChatContact,
  UnsavedContact,
} from "./types";
export const API_URL = import.meta.env["VITE_API_URL"] || "";
export class ApiError extends Error {
  constructor(public status: number) {
    super(
      status === 401
        ? "Senha incorreta ou sessão expirada."
        : "Não foi possível conectar ao servidor.",
    );
  }
}
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event("copiloto:unauthorized"));
    throw new ApiError(response.status);
  }
  if (response.status === 204 || response.headers.get("content-length") === "0")
    return undefined as T;
  const text = await response.text();
  return text ? (JSON.parse(text) as T) : (undefined as T);
}
const chatPath = (id: string) => `/api/chats/${encodeURIComponent(id)}`;
export const api = {
  copilotMessages: (chatId = "") =>
    USE_MOCK
      ? copilotMock.messages(chatId)
      : request<CopilotMessage[]>(`/api/copilot/messages?chatId=${encodeURIComponent(chatId)}`),
  copilotSend: (chatId: string, text: string) =>
    USE_MOCK
      ? copilotMock.send(chatId, text)
      : request<CopilotMessage[]>("/api/copilot/messages", {
          method: "POST",
          body: JSON.stringify({ ...(chatId ? { chatId } : {}), text }),
        }),
  copilotVoice: (chatId: string, file: File) => {
    if (USE_MOCK) return copilotMock.voice(chatId, file);
    const body = new FormData();
    body.append("file", file);
    if (chatId) body.append("chatId", chatId);
    return request<CopilotMessage[]>("/api/copilot/voice", { method: "POST", body });
  },
  copilotConfirm: (id: string) =>
    USE_MOCK
      ? copilotMock.action(id, true)
      : request<CopilotAction>(`/api/copilot/actions/${encodeURIComponent(id)}/confirm`, {
          method: "POST",
        }),
  copilotCancel: (id: string) =>
    USE_MOCK
      ? copilotMock.action(id, false)
      : request<CopilotAction>(`/api/copilot/actions/${encodeURIComponent(id)}/cancel`, {
          method: "POST",
        }),

  googleStatus: () =>
    USE_MOCK
      ? Promise.resolve<GoogleStatus>({ configured: false, connected: false, email: null })
      : request<GoogleStatus>("/api/google/status"),
  googleConnectUrl: `${API_URL}/api/google/connect`,
  googleDisconnect: () =>
    request<GoogleStatus>("/api/google/disconnect", { method: "POST" }),
  chatContact: (id: string) =>
    USE_MOCK
      ? Promise.resolve<ChatContact>({
          phone: "",
          suggestedName: "",
          google: { configured: false, connected: false, email: null },
        })
      : request<ChatContact>(`${chatPath(id)}/contact`),
  saveContact: async (id: string, name: string) => {
    const response = await fetch(`${API_URL}${chatPath(id)}/contact`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Não foi possível salvar o contato.");
    return data as { created: boolean; existing?: boolean; name: string; chat?: Chat };
  },
  unsavedContacts: () => request<UnsavedContact[]>("/api/contacts/unsaved?limit=150"),

  me: () => (USE_MOCK ? Promise.resolve() : request<void>("/api/auth/me")),
  login: (password: string) =>
    USE_MOCK
      ? Promise.reject(new Error("O login está desativado na demonstração."))
      : request<void>("/api/auth/login", { method: "POST", body: JSON.stringify({ password }) }),
  logout: () =>
    USE_MOCK ? Promise.resolve() : request<void>("/api/auth/logout", { method: "POST" }),
  status: () =>
    USE_MOCK
      ? Promise.resolve<SessionStatus>({
          state: "connected",
          phone: "5585999990000",
          name: "Minha conta (exemplo)",
        })
      : request<SessionStatus>("/api/session/status"),
  qr: () => request<{ qr: string }>("/api/session/qr"),
  disconnect: () =>
    USE_MOCK
      ? Promise.reject(new Error("Não há um WhatsApp real conectado nesta demonstração."))
      : request<void>("/api/session/disconnect", { method: "POST" }),
  chats: () =>
    USE_MOCK
      ? mock.chats()
      : Promise.all([
          request<Chat[]>("/api/chats?filter=all"),
          request<Chat[]>("/api/chats?filter=archived"),
        ]).then(([all, archived]) => [
          ...all,
          ...archived.filter((c) => !all.some((x) => x.id === c.id)),
        ]),
  messages: (id: string, before?: string) =>
    USE_MOCK
      ? mock.messages(id, before)
      : request<Message[]>(
          `${chatPath(id)}/messages?limit=50${before ? `&before=${encodeURIComponent(before)}` : ""}`,
        ),
  patch: (id: string, patch: Partial<Pick<Chat, "pinned" | "pending" | "archived">>) =>
    USE_MOCK
      ? mock.patch(id, patch)
      : request<Chat>(chatPath(id), { method: "PATCH", body: JSON.stringify(patch) }),
  read: (id: string) =>
    USE_MOCK
      ? mock.patch(id, { unreadCount: 0 }).then(() => undefined)
      : request<void>(`${chatPath(id)}/read`, { method: "POST" }),
  send: (id: string, text: string, clientId: string, quoted?: Message) =>
    USE_MOCK
      ? mock.send(id, {
          text,
          clientId,
          ...(quoted
            ? {
                quoted: {
                  id: quoted.id,
                  text: quoted.text ?? "",
                  type: quoted.type,
                  fromMe: quoted.fromMe,
                },
              }
            : {}),
        })
      : request<Message>(`${chatPath(id)}/messages`, {
          method: "POST",
          body: JSON.stringify({ text, clientId, ...(quoted ? { quotedId: quoted.id } : {}) }),
        }),
  stickers: () => (USE_MOCK ? mock.stickers() : request<Sticker[]>("/api/stickers")),
  favoriteStickers: () =>
    USE_MOCK ? mock.favoriteStickers() : request<Sticker[]>("/api/stickers/favorites"),
  saveFavorite: (messageId: string) =>
    USE_MOCK
      ? mock.saveFavorite(messageId)
      : request<Sticker>("/api/stickers/favorites", {
          method: "POST",
          body: JSON.stringify({ messageId }),
        }),
  removeFavorite: (id: string) =>
    USE_MOCK
      ? mock.removeFavorite(id)
      : request<void>(`/api/stickers/favorites/${encodeURIComponent(id)}`, { method: "DELETE" }),
  sendSticker: (id: string, stickerId: string, clientId: string, quoted?: Message) =>
    USE_MOCK
      ? mock.sendSticker(id, stickerId, clientId, quoted)
      : request<Message>(`${chatPath(id)}/sticker`, {
          method: "POST",
          body: JSON.stringify({ stickerId, clientId, ...(quoted ? { quotedId: quoted.id } : {}) }),
        }),
  media: async (
    id: string,
    file: File,
    kind: "image" | "document" | "audio" | "sticker",
    caption: string,
    clientId: string,
    quoted?: Message,
  ) => {
    if (USE_MOCK) {
      const mediaUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      return mock.send(id, {
        type: kind,
        text: caption,
        fileName: file.name,
        fileSize: file.size,
        mediaUrl,
        clientId,
        ...(quoted
          ? {
              quoted: {
                id: quoted.id,
                type: quoted.type,
                fromMe: quoted.fromMe,
                text: quoted.text ?? "",
              },
            }
          : {}),
      });
    }
    const body = new FormData();
    body.append("file", file);
    body.append("kind", kind);
    body.append("caption", caption);
    body.append("clientId", clientId);
    if (quoted) body.append("quotedId", quoted.id);
    return request<Message>(`${chatPath(id)}/media`, { method: "POST", body });
  },
  retry: (id: string) =>
    USE_MOCK
      ? mock.retry(id)
      : request<Message>(`/api/messages/${encodeURIComponent(id)}/retry`, { method: "POST" }),
};

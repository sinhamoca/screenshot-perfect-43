import type { Chat, Message, Filter } from "./types";
import room from "../assets/sala.asset.json";
export const USE_MOCK = import.meta.env["VITE_USE_MOCK"] !== "false";
const names = [
  "Marina Costa",
  "Rafael Almeida",
  "Projeto • Casa nova",
  "Beatriz Santos",
  "Lucas Oliveira",
  "Família ❤️",
  "Ana Paula",
  "Pedro Henrique",
  "Camila Rodrigues",
  "Studio Criativo",
  "João Victor",
  "Fernanda Lima",
  "Diego Martins",
  "Juliana Souza",
  "",
];
const previews = [
  "Perfeito! Vou te mandar as referências ✨",
  "Combinado, até amanhã!",
  "Beatriz: Gostei muito dessa opção",
  "Você pode me enviar o orçamento?",
  "Áudio",
  "Mãe: O almoço é às 13h 😊",
  "Obrigada pela ajuda!",
  "proposta-comercial.pdf",
  "Vamos marcar um café?",
  "Bruno: Arquivos atualizados",
  "Pode deixar comigo 👍",
  "Foto",
  "Te ligo mais tarde",
  "Já estou a caminho!",
  "Olá! Tudo bem?",
];
let chats: Chat[] = [];
let messages: Record<string, Message[]> = {};
let ready = false;
export function initializeMock() {
  if (ready) return;
  ready = true;
  const now = Date.now();
  chats = names.map((name, i) => ({
    id: `55859999000${String(i).padStart(2, "0")}@${[2, 5, 9].includes(i) ? "g.us" : "s.whatsapp.net"}`,
    name,
    phone: `55859999000${String(i).padStart(2, "0")}`,
    isGroup: [2, 5, 9].includes(i),
    unreadCount: [0, 2, 3, 5, 7].includes(i) ? ([2, 0, 4, 1, 0, 8, 0, 1][i] ?? 1) : 0,
    pinned: i < 3,
    pending: [0, 3, 7, 11].includes(i),
    archived: false,
    lastMessage: {
      preview: previews[i] ?? "",
      type: i === 4 ? "audio" : i === 7 ? "document" : i === 11 ? "image" : "text",
      fromMe: [1, 6, 10].includes(i),
      timestamp: new Date(now - i * 1000 * 60 * 12).toISOString(),
      status: "read",
      ...(i === 4 ? { durationSec: 34 } : {}),
    },
  }));
  for (const [i, chat] of chats.entries()) {
    const t = (min: number) => new Date(now - min * 60000).toISOString();
    messages[chat.id] =
      i === 0
        ? [
            {
              id: "m1",
              chatId: chat.id,
              fromMe: false,
              type: "text",
              text: "Oi! Bom dia 😊\nTudo bem por aí?",
              timestamp: t(60),
            },
            {
              id: "m2",
              chatId: chat.id,
              fromMe: true,
              type: "text",
              text: "Bom dia, Marina! Tudo ótimo e com você?",
              timestamp: t(58),
              status: "read",
            },
            {
              id: "m3",
              chatId: chat.id,
              fromMe: false,
              type: "text",
              text: "Tudo bem! Separei algumas ideias para a sala. Queria algo mais leve, com tons naturais.",
              timestamp: t(55),
            },
            {
              id: "m4",
              chatId: chat.id,
              fromMe: false,
              type: "image",
              mediaUrl: room.url,
              text: "Olha essa referência, amei a combinação 🌿",
              timestamp: t(54),
            },
            {
              id: "m5",
              chatId: chat.id,
              fromMe: true,
              type: "text",
              text: "Adorei! A madeira com esse verde fica muito bonita. Podemos seguir por esse caminho.",
              timestamp: t(50),
              status: "read",
              quoted: {
                id: "m4",
                text: "Olha essa referência, amei a combinação 🌿",
                type: "image",
                fromMe: false,
              },
            },
            {
              id: "m6",
              chatId: chat.id,
              fromMe: false,
              type: "audio",
              durationSec: 18,
              timestamp: t(46),
            },
            {
              id: "m7",
              chatId: chat.id,
              fromMe: true,
              type: "text",
              text: "Pode me enviar as outras referências? Assim já preparo uma proposta para você.",
              timestamp: t(43),
              status: "read",
            },
            {
              id: "m8",
              chatId: chat.id,
              fromMe: false,
              type: "text",
              text: previews[0] ?? "",
              timestamp: t(1),
            },
          ]
        : [
            {
              id: `seed-${i}`,
              chatId: chat.id,
              fromMe: false,
              type: chat.lastMessage?.type ?? "text",
              text: previews[i] ?? "",
              timestamp: t(i * 12),
              ...(chat.isGroup ? { senderName: "Beatriz" } : {}),
              ...(i === 7 ? { fileName: "proposta-comercial.pdf", fileSize: 245760 } : {}),
              ...(i === 11 ? { mediaUrl: room.url } : {}),
            },
          ];
  }
  try {
    const saved = localStorage.getItem("copiloto-demo-v1");
    if (saved) {
      const data = JSON.parse(saved);
      chats = data.chats;
      messages = data.messages;
    }
  } catch {
    /* Storage can be unavailable. */
  }
}
export function saveMock() {
  try {
    localStorage.setItem("copiloto-demo-v1", JSON.stringify({ chats, messages }));
  } catch {
    /* Continue in memory. */
  }
}
export function preference(key: string, value?: string) {
  try {
    if (value !== undefined) localStorage.setItem(`copiloto-${key}`, value);
    return localStorage.getItem(`copiloto-${key}`);
  } catch {
    return null;
  }
}
export function selectChats(items: Chat[], filter: Filter = "all", q = "") {
  return items
    .filter(
      (c) =>
        (filter === "archived" ? c.archived : !c.archived) &&
        (filter === "unread"
          ? c.unreadCount > 0
          : filter === "pinned"
            ? c.pinned
            : filter === "pending"
              ? c.pending
              : filter === "groups"
                ? c.isGroup
                : true) &&
        `${c.name} ${c.phone}`.toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        (b.lastMessage?.timestamp ?? "").localeCompare(a.lastMessage?.timestamp ?? ""),
    );
}
export const mock = {
  chats: async () => {
    initializeMock();
    return [...chats];
  },
  messages: async (id: string, before?: string) => {
    initializeMock();
    return (messages[id] ?? []).filter((m) => !before || m.timestamp < before).slice(-50);
  },
  patch: async (id: string, patch: Partial<Chat>) => {
    initializeMock();
    const c = chats.find((c) => c.id === id);
    if (!c) throw Error("Conversa não encontrada");
    Object.assign(c, patch);
    saveMock();
    return { ...c };
  },
  send: async (id: string, input: Partial<Message>) => {
    initializeMock();
    const m: Message = {
      id: crypto.randomUUID(),
      chatId: id,
      fromMe: true,
      type: "text",
      timestamp: new Date().toISOString(),
      status: "sent",
      ...input,
    };
    messages[id] = [...(messages[id] ?? []), m];
    const chat = chats.find((c) => c.id === id);
    if (chat)
      chat.lastMessage = {
        preview: m.text || (m.type === "audio" ? "Áudio" : m.fileName || "Foto"),
        type: m.type,
        fromMe: true,
        timestamp: m.timestamp,
        status: "sent",
      };
    saveMock();
    return m;
  },
  retry: async (id: string) => {
    initializeMock();
    const message = Object.values(messages)
      .flat()
      .find((m) => m.id === id);
    if (!message) throw new Error("Mensagem de demonstração não encontrada.");
    message.status = "sent";
    saveMock();
    return { ...message };
  },
  incoming: async () => {
    initializeMock();
    const c = chats.find((c) => !c.archived && !c.pinned) ?? chats[0];
    if (!c) return null;
    const m: Message = {
      id: crypto.randomUUID(),
      chatId: c.id,
      fromMe: false,
      type: "text",
      text: "Oi! Quando puder, me dá um retorno? 😊",
      timestamp: new Date().toISOString(),
    };
    messages[c.id] = [...(messages[c.id] ?? []), m];
    c.unreadCount++;
    c.lastMessage = { preview: m.text ?? "", type: "text", fromMe: false, timestamp: m.timestamp };
    saveMock();
    return { type: "message.new" as const, message: m, chat: { ...c } };
  },
};

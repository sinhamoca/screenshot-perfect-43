import type { Chat, Message, Filter, CopilotMessage, CopilotAction, Sticker } from "./types";
import room from "../assets/sala.asset.json";

const demoSticker = (emoji: string, index: number): Sticker => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><text x="80" y="82" font-size="106" text-anchor="middle" dominant-baseline="central">${emoji}</text></svg>`;
  return {
    id: `demo-sticker-${index}`,
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
  };
};
const demoStickers = ["😊", "😂", "👍", "🎉", "❤️", "🙏", "🔥", "🥳"].map(demoSticker);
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
let recentStickers: Sticker[] = [...demoStickers];
let favoriteStickers: Sticker[] = [];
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
      recentStickers = Array.isArray(data.stickers) ? data.stickers : [...demoStickers];
      favoriteStickers = Array.isArray(data.favorites) ? data.favorites : [];
    }
  } catch {
    /* Storage can be unavailable. */
  }
}
export function saveMock() {
  try {
    localStorage.setItem(
      "copiloto-demo-v1",
      JSON.stringify({ chats, messages, stickers: recentStickers, favorites: favoriteStickers }),
    );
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
function rememberSticker(url: string) {
  const existing = recentStickers.find((sticker) => sticker.url === url);
  recentStickers = [
    existing ?? { id: crypto.randomUUID(), url },
    ...recentStickers.filter((sticker) => sticker.url !== url),
  ];
}

export const mock = {
  stickers: async () => {
    initializeMock();
    return recentStickers.map((sticker) => ({ ...sticker }));
  },
  favoriteStickers: async () => {
    initializeMock();
    return favoriteStickers.map((sticker) => ({ ...sticker }));
  },
  saveFavorite: async (messageId: string) => {
    initializeMock();
    const message = Object.values(messages)
      .flat()
      .find((item) => item.id === messageId);
    if (!message || message.type !== "sticker" || !message.mediaUrl) {
      throw Object.assign(new Error("Figurinha antiga indisponível."), { status: 410 });
    }
    const existing = favoriteStickers.find((sticker) => sticker.url === message.mediaUrl);
    if (existing) return { ...existing };
    const recent = recentStickers.find((sticker) => sticker.url === message.mediaUrl);
    const favorite = { id: recent?.id ?? crypto.randomUUID(), url: message.mediaUrl };
    favoriteStickers = [favorite, ...favoriteStickers];
    saveMock();
    return { ...favorite };
  },
  removeFavorite: async (id: string) => {
    initializeMock();
    favoriteStickers = favoriteStickers.filter((sticker) => sticker.id !== id);
    saveMock();
  },
  sendSticker: async (id: string, stickerId: string, clientId: string, quoted?: Message) => {
    initializeMock();
    const sticker = [...favoriteStickers, ...recentStickers].find((item) => item.id === stickerId);
    if (!sticker) throw new Error("Figurinha de demonstração não encontrada.");
    return mock.send(id, {
      type: "sticker",
      mediaUrl: sticker.url,
      clientId,
      ...(quoted ? { quoted } : {}),
    });
  },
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
    if (m.type === "sticker" && m.mediaUrl) rememberSticker(m.mediaUrl);
    const chat = chats.find((c) => c.id === id);
    if (chat)
      chat.lastMessage = {
        preview:
          m.type === "sticker"
            ? "Figurinha"
            : m.text || (m.type === "audio" ? "Áudio" : m.fileName || "Foto"),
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

let copilotHistory: Record<string, CopilotMessage[]> | null = null;
const actionListeners = new Set<(action: CopilotAction) => void>();
function history() {
  if (!copilotHistory) {
    try {
      copilotHistory = JSON.parse(preference("copilot-history") || "{}");
    } catch {
      copilotHistory = {};
    }
  }
  return copilotHistory ?? (copilotHistory = {});
}
function persistCopilot() {
  preference("copilot-history", JSON.stringify(history()));
}
function findAction(id: string) {
  return Object.values(history())
    .flat()
    .flatMap((m) => m.actions ?? [])
    .find((a) => a.id === id);
}
export const copilotMock = {
  subscribe(listener: (action: CopilotAction) => void) {
    actionListeners.add(listener);
    return () => {
      actionListeners.delete(listener);
    };
  },
  async messages(chatId = "") {
    return structuredClone(history()[chatId] ?? []);
  },
  async send(chatId: string, text: string, transcript = false): Promise<CopilotMessage[]> {
    initializeMock();
    const name = chats.find((c) => c.id === chatId)?.name || "João";
    const timestamp = new Date().toISOString();
    const renewal = /renov/i.test(text);
    const reply = renewal
      ? `Preparei uma renovação para **${name}**. Confira o cartão abaixo. **Nada será executado sem sua confirmação.**`
      : /link|pagamento/i.test(text)
        ? `Posso preparar um link de pagamento para **${name}**. Na demonstração, nenhum link real é criado. Confira o cartão antes de confirmar.`
        : chatId
          ? `Dados fictícios de **${name}**:
- Vencimento: **10/01**
- Servidor: **Sigma**
- Mensalidade: **R$ 30/mês**

Posso preparar uma renovação para você revisar.`
          : `Estou aqui para ajudar com seus clientes. Abra uma conversa para consultar vencimento, servidor e mensalidade. **Esta é uma resposta de demonstração.**`;
    const actions: CopilotAction[] =
      renewal || /link|pagamento/i.test(text)
        ? [
            {
              id: crypto.randomUUID(),
              title: renewal ? "Renovar por 1 mês" : "Gerar link de pagamento",
              summary: renewal
                ? `Renovar ${name} por 1 mês no servidor Sigma — vence 10/01 → 10/02`
                : `Preparar cobrança de R$ 30 para ${name} — somente demonstração`,
              status: "awaiting",
            },
          ]
        : [];
    const pair: CopilotMessage[] = [
      {
        id: crypto.randomUUID(),
        role: "user",
        text,
        timestamp,
        ...(transcript ? { transcript: true } : {}),
      },
      {
        id: crypto.randomUUID(),
        role: "assistant",
        text: reply,
        timestamp,
        ...(actions.length ? { actions } : {}),
      },
    ];
    history()[chatId] = [...(history()[chatId] ?? []), ...pair];
    persistCopilot();
    return structuredClone(pair);
  },
  async voice(chatId: string, _file: File) {
    return this.send(
      chatId,
      "Quando ele vence? (transcrição fictícia do áudio de demonstração)",
      true,
    );
  },
  async action(id: string, confirm: boolean): Promise<CopilotAction> {
    const action = findAction(id);
    if (!action) throw new Error("Ação não encontrada.");
    if (action.status !== "awaiting") return { ...action };
    action.status = confirm ? "running" : "canceled";
    persistCopilot();
    if (confirm)
      setTimeout(() => {
        action.status = "done";
        action.result =
          "Simulação concluída. Nenhum cliente, cobrança ou servidor real foi alterado.";
        persistCopilot();
        actionListeners.forEach((listener) => listener({ ...action }));
      }, 2000);
    return { ...action };
  },
};

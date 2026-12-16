import { describe, expect, it } from "vitest";
import { mock } from "@/lib/mock";
import type { Message } from "@/lib/types";

const quoted: Message = {
  id: "mensagem-citada",
  chatId: "chat-figurinhas",
  fromMe: false,
  type: "text",
  text: "Mensagem original",
  timestamp: "2026-12-16T18:00:00.000Z",
};

describe("Figurinhas e favoritas na demonstração", () => {
  it("oferece oito exemplos, envia com citação e traz a usada para o início", async () => {
    const stickers = await mock.stickers();
    expect(stickers).toHaveLength(8);
    const selected = stickers[7]!;
    const sent = await mock.sendSticker("chat-figurinhas", selected.id, "cliente-1", quoted);
    expect(sent).toMatchObject({
      type: "sticker",
      mediaUrl: selected.url,
      clientId: "cliente-1",
      quoted: { id: "mensagem-citada" },
    });
    expect((await mock.stickers())[0]?.id).toBe(selected.id);
  });

  it("salva da conversa, envia pelo mesmo fluxo e remove das favoritas", async () => {
    const created = await mock.send("chat-figurinhas", {
      type: "sticker",
      mediaUrl: "data:image/webp;base64,ZmlndXJpbmhh",
      clientId: "cliente-2",
    });
    expect((await mock.stickers())[0]?.url).toBe(created.mediaUrl);
    const favorite = await mock.saveFavorite(created.id);
    expect((await mock.favoriteStickers()).map((sticker) => sticker.id)).toContain(favorite.id);
    const sent = await mock.sendSticker("chat-figurinhas", favorite.id, "cliente-3");
    expect(sent.type).toBe("sticker");
    expect(sent.mediaUrl).toBe(favorite.url);
    await mock.removeFavorite(favorite.id);
    expect((await mock.favoriteStickers()).map((sticker) => sticker.id)).not.toContain(favorite.id);
  });

  it("usa 410 quando a figurinha antiga não está mais disponível", async () => {
    await expect(mock.saveFavorite("mensagem-inexistente")).rejects.toMatchObject({ status: 410 });
  });
});

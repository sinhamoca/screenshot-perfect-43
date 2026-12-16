import { describe, it, expect } from "vitest";
import { selectChats } from "@/lib/mock";
import type { Chat } from "@/lib/types";
const chat = (id: string, extra: Partial<Chat> = {}): Chat => ({
  id,
  name: id,
  phone: "5585999990000",
  isGroup: false,
  unreadCount: 0,
  pinned: false,
  pending: false,
  archived: false,
  ...extra,
});
describe("Regras do inbox pessoal", () => {
  it("mantém fixadas acima de mensagens mais recentes", () => {
    expect(
      selectChats([
        chat("recente", {
          lastMessage: { preview: "Oi", type: "text", fromMe: false, timestamp: "2026-12-16" },
        }),
        chat("fixada", { pinned: true }),
      ])[0]?.id,
    ).toBe("fixada");
  });
  it("Pendentes inclui apenas pendentes não arquivadas", () => {
    expect(
      selectChats(
        [
          chat("pendente", { pending: true }),
          chat("normal"),
          chat("arquivada", { pending: true, archived: true }),
        ],
        "pending",
      ).map((c) => c.id),
    ).toEqual(["pendente"]);
  });
  it("Não lidas inclui apenas conversas com contador maior que zero", () => {
    expect(
      selectChats([chat("lida"), chat("nova", { unreadCount: 2 })], "unread").map((c) => c.id),
    ).toEqual(["nova"]);
  });
  it("busca por nome sem diferenciar maiúsculas ou pelo número", () => {
    expect(selectChats([chat("Marina")], "all", "MARINA")).toHaveLength(1);
    expect(selectChats([chat("Marina")], "all", "5585")).toHaveLength(1);
  });
  it("Grupos inclui somente grupos", () => {
    expect(
      selectChats([chat("pessoa"), chat("grupo", { isGroup: true })], "groups").map((c) => c.id),
    ).toEqual(["grupo"]);
  });
  it("Arquivadas não aparecem na lista normal", () => {
    expect(selectChats([chat("arquivo", { archived: true })])).toHaveLength(0);
    expect(selectChats([chat("arquivo", { archived: true })], "archived")).toHaveLength(1);
  });
});

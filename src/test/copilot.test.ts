import { describe, it, expect, vi, afterEach } from "vitest";
import { snapBubble, updateCopilotAction } from "@/lib/copilot";
import { copilotMock } from "@/lib/mock";
import type { CopilotAction } from "@/lib/types";
afterEach(() => vi.useRealTimers());
describe("Copiloto contextual", () => {
  it("encaixa na borda mais próxima e sobe acima do campo de digitar", () => {
    expect(snapBubble(20, 800, 390, 844, 760)).toEqual({ side: "left", y: 688 });
    expect(snapBubble(310, 200, 390, 844)).toEqual({ side: "right", y: 200 });
  });
  it("separa histórico por cliente e Geral", async () => {
    await copilotMock.send("cliente-contexto", "Quando ele vence?");
    expect(await copilotMock.messages("cliente-contexto")).toHaveLength(2);
    expect(await copilotMock.messages("outro-cliente")).toHaveLength(0);
    expect(await copilotMock.messages("")).toHaveLength(0);
  });
  it("renovação aguarda confirmação e conclui somente 2 segundos depois", async () => {
    vi.useFakeTimers();
    const pair = await copilotMock.send("renovacao", "renovar");
    const a = pair[1]?.actions?.[0];
    expect(a?.status).toBe("awaiting");
    await vi.advanceTimersByTimeAsync(3000);
    expect((await copilotMock.messages("renovacao"))[1]?.actions?.[0]?.status).toBe("awaiting");
    expect((await copilotMock.action(a!.id, true)).status).toBe("running");
    await vi.advanceTimersByTimeAsync(1999);
    expect((await copilotMock.messages("renovacao"))[1]?.actions?.[0]?.status).toBe("running");
    await vi.advanceTimersByTimeAsync(1);
    expect((await copilotMock.messages("renovacao"))[1]?.actions?.[0]?.status).toBe("done");
  });
  it("cancelar não executa ação nem permite confirmar uma cancelada", async () => {
    vi.useFakeTimers();
    const pair = await copilotMock.send("cancelamento", "renovar");
    const id = pair[1]!.actions![0]!.id;
    expect((await copilotMock.action(id, false)).status).toBe("canceled");
    expect((await copilotMock.action(id, true)).status).toBe("canceled");
    await vi.advanceTimersByTimeAsync(5000);
    expect((await copilotMock.messages("cancelamento"))[1]?.actions?.[0]?.status).toBe("canceled");
  });
  it("atualização do socket altera só o cartão identificado", () => {
    const a: CopilotAction = { id: "a", title: "Renovar", summary: "Resumo", status: "awaiting" };
    const updated = updateCopilotAction(
      [
        {
          id: "m",
          role: "assistant",
          text: "Oi",
          timestamp: "2026-12-16",
          actions: [a, { ...a, id: "b" }],
        },
      ],
      { ...a, status: "done" },
    );
    expect(updated?.[0]?.actions?.map((a) => a.status)).toEqual(["done", "awaiting"]);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});
describe("Contrato REST do backend externo", () => {
  it("reenviar na demonstração nunca chama o backend externo", async () => {
    vi.stubEnv("VITE_USE_MOCK", "true");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { api } = await import("@/lib/api");
    await expect(api.retry("mensagem-inexistente")).rejects.toThrow("não encontrada");
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("usa cookie de sessão e codifica o identificador da conversa", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false");
    vi.stubEnv("VITE_API_URL", "https://backend.example");
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { api } = await import("@/lib/api");
    await api.messages("5585@s.whatsapp.net");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://backend.example/api/chats/5585%40s.whatsapp.net/messages?limit=50",
      expect.objectContaining({ credentials: "include" }),
    );
  });
  it("notifica expiração de sessão em uma resposta 401", async () => {
    vi.stubEnv("VITE_USE_MOCK", "false");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("", { status: 401 })));
    const expired = vi.fn();
    window.addEventListener("copiloto:unauthorized", expired);
    const { api } = await import("@/lib/api");
    await expect(api.me()).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce();
    window.removeEventListener("copiloto:unauthorized", expired);
  });
  it("não aceita qualquer senha nem chama o backend na demonstração", async () => {
    vi.stubEnv("VITE_USE_MOCK", "true");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { api } = await import("@/lib/api");
    await expect(api.login("qualquer-senha")).rejects.toThrow("desativado");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

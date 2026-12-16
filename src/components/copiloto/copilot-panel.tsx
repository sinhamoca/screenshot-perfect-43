import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles,
  X,
  Mic,
  Send,
  Copy,
  Volume2,
  Check,
  LoaderCircle,
  AlertCircle,
  ArrowDownLeft,
  MessageCircle,
  Globe,
  Square,
} from "lucide-react";
import { api } from "@/lib/api";
import { preference, USE_MOCK } from "@/lib/mock";
import { snapBubble, updateCopilotAction } from "@/lib/copilot";
import type { BubblePosition } from "@/lib/copilot";
import type { Chat, CopilotMessage, CopilotAction } from "@/lib/types";
import { toast } from "sonner";
// WAV vazio (0 amostras): usado só pra destravar o player no toque.
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
function Markdown({ text }: { text: string }) {
  return (
    <div className="copilot-markdown">
      {text.split("\n").map((line, i) => {
        const list = /^[-*] /.test(line);
        const content = (list ? line.slice(2) : line)
          .split(/(\*\*.*?\*\*)/g)
          .map((part, j) =>
            part.startsWith("**") ? <strong key={j}>{part.slice(2, -2)}</strong> : part,
          );
        return list ? (
          <div className="markdown-list" key={i}>
            <span>•</span>
            <span>{content}</span>
          </div>
        ) : (
          <p key={i}>{content.length ? content : "\u00a0"}</p>
        );
      })}
    </div>
  );
}
export function CopilotPanel({
  chat,
  onUse,
}: {
  chat?: Chat;
  onUse: (text: string, chatId: string) => void;
}) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [general, setGeneral] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [position, setPosition] = useState<BubblePosition>({ side: "right", y: 240 });
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const context = general ? "" : (chat?.id ?? "");
  const contextRef = useRef(context);
  contextRef.current = context;
  const pointer = useRef<{
    x: number;
    y: number;
    startX: number;
    startY: number;
    dragged: boolean;
  } | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const held = useRef(false);
  const longPressed = useRef(false);
  const recordingContext = useRef("");
  const canceled = useRef(false);
  const recordTime = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const playRef = useRef<(m: CopilotMessage) => void>(() => {});
  const sheetStart = useRef(0);
  const {
    data: messages = [],
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["copilot", context],
    queryFn: () => api.copilotMessages(context),
    enabled: open,
    retry: false,
  });
  const adjust = (p: BubblePosition) => {
    const area = document.querySelector(".composer-area");
    const rect = area?.getBoundingClientRect();
    return snapBubble(
      p.side === "left" ? 0 : window.innerWidth,
      p.y,
      window.innerWidth,
      window.visualViewport?.height ?? window.innerHeight,
      rect && rect.width > 0 ? rect.top : undefined,
    );
  };
  useEffect(() => {
    let saved: BubblePosition = { side: "right", y: window.innerHeight * 0.48 };
    try {
      const raw = preference("copilot-bubble");
      if (raw) {
        const parsed = JSON.parse(raw);
        if ((parsed.side === "left" || parsed.side === "right") && Number.isFinite(parsed.y))
          saved = parsed;
      }
    } catch {
      /* use safe default */
    }
    setPosition(adjust(saved));
    const resize = () => setPosition((p) => adjust(p));
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    return () => {
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
    };
  }, []);
  useEffect(() => {
    setPosition((p) => adjust(p));
  }, [chat?.id, open]);
  useEffect(() => {
    const observer = new ResizeObserver(() => setPosition((p) => adjust(p)));
    const composer = document.querySelector(".composer-area");
    if (composer) observer.observe(composer);
    return () => observer.disconnect();
  }, [chat?.id, open]);
  useEffect(() => {
    setText("");
  }, [context]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [messages.length, busy, open]);
  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(
      () => setSeconds(Math.floor((Date.now() - recordTime.current) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [recording]);
  const ask = async (value: string, file?: File, contextId = contextRef.current) => {
    if (busy || (!file && !value.trim())) return;
    setBusy(true);
    setText("");
    try {
      const result = file
        ? await api.copilotVoice(contextId, file)
        : await api.copilotSend(contextId, value.trim());
      qc.setQueryData<CopilotMessage[]>(["copilot", contextId], (old) => [
        ...(old ?? []),
        ...result.filter((m) => !old?.some((x) => x.id === m.id)),
      ]);
      // Perguntou falando → ouve a resposta sem precisar tocar em nada.
      const reply = file ? result.find((m) => m.role === "assistant" && m.audioUrl) : undefined;
      if (reply) playRef.current(reply);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível consultar o Copiloto.");
      if (!file) setText(value);
    } finally {
      setBusy(false);
    }
  };
  const stopVoice = (cancel = false) => {
    held.current = false;
    canceled.current = cancel;
    if (hold.current) clearTimeout(hold.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  const startVoice = async () => {
    longPressed.current = true;
    recordingContext.current = contextRef.current;
    setOpen(true);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!held.current) {
        s.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = s;
      const r = new MediaRecorder(s);
      recorder.current = r;
      const chunks: BlobPart[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        s.getTracks().forEach((t) => t.stop());
        setRecording(false);
        if (!canceled.current && chunks.length)
          void ask(
            "",
            new File(chunks, "voz-copiloto.webm", { type: r.mimeType }),
            recordingContext.current,
          );
      };
      canceled.current = false;
      recordTime.current = Date.now();
      setSeconds(0);
      setRecording(true);
      r.start();
    } catch {
      toast.error("Permita o microfone para falar com o Copiloto.");
      held.current = false;
    }
  };
  useEffect(() => {
    const release = () => {
      if (recording) stopVoice();
    };
    window.addEventListener("pointerup", release);
    return () => window.removeEventListener("pointerup", release);
  }, [recording]);
  useEffect(
    () => () => {
      held.current = false;
      canceled.current = true;
      if (hold.current) clearTimeout(hold.current);
      stream.current?.getTracks().forEach((t) => t.stop());
      audio.current?.pause();
    },
    [],
  );
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        stopVoice(true);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  const action = async (a: CopilotAction, confirm: boolean) => {
    if (a.status !== "awaiting") return;
    const set = (next: CopilotAction) =>
      qc.setQueriesData<CopilotMessage[]>({ queryKey: ["copilot"] }, (old) =>
        updateCopilotAction(old, next),
      );
    set({ ...a, status: "running" });
    try {
      set(await (confirm ? api.copilotConfirm(a.id) : api.copilotCancel(a.id)));
    } catch (e) {
      set({
        ...a,
        status: "failed",
        error: e instanceof Error ? e.message : "Não foi possível atualizar a ação.",
      });
    }
  };
  // iPhone só deixa tocar áudio que nasceu de um toque: destrava o MESMO player ao apertar o microfone,
  // pra resposta falada poder tocar sozinha depois.
  const unlockAudio = () => {
    const player = audio.current ?? (audio.current = new Audio());
    player.pause();
    setSpeaking(null);
    player.src = SILENT_WAV;
    void player.play().catch(() => {});
  };
  const play = (m: CopilotMessage) => {
    if (!m.audioUrl) return;
    if (speaking === m.id) {
      audio.current?.pause();
      setSpeaking(null);
      return;
    }
    audio.current?.pause();
    setSpeaking(null);
    const player = audio.current ?? (audio.current = new Audio());
    player.src = m.audioUrl;
    player.onended = () => setSpeaking(null);
    void player
      .play()
      .then(() => setSpeaking(m.id))
      .catch(() => toast.error("Não foi possível reproduzir a resposta."));
  };
  playRef.current = play;
  const bubbleDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || busy) return;
    held.current = true;
    longPressed.current = false;
    pointer.current = {
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      dragged: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    unlockAudio();
    hold.current = setTimeout(() => void startVoice(), 500);
  };
  const bubbleUp = () => {
    if (hold.current) clearTimeout(hold.current);
    held.current = false;
    if (recording) {
      stopVoice();
      pointer.current = null;
      return;
    }
    const p = pointer.current;
    if (p?.dragged) {
      const rect = document.querySelector(".composer-area")?.getBoundingClientRect();
      const next = snapBubble(
        p.x - 28,
        p.y - 28,
        window.innerWidth,
        window.innerHeight,
        rect && rect.width > 0 ? rect.top : undefined,
      );
      setPosition(next);
      preference("copilot-bubble", JSON.stringify(next));
    } else if (!longPressed.current) setOpen((o) => !o);
    setDrag(null);
    pointer.current = null;
  };
  return (
    <>
      {
        <button
          className={`copilot-bubble ${recording ? "is-recording" : ""}`}
          style={{
            ...(drag ? { left: drag.x, top: drag.y } : { [position.side]: 12, top: position.y }),
            ...(open && !recording ? { visibility: "hidden" as const } : {}),
          }}
          aria-label="Abrir Copiloto"
          title="Copiloto · segure para falar"
          onPointerDown={bubbleDown}
          onPointerMove={(e) => {
            const p = pointer.current;
            if (!p || recording) return;
            const dx = e.clientX - p.startX,
              dy = e.clientY - p.startY;
            if (Math.hypot(dx, dy) > 8) {
              p.dragged = true;
              if (hold.current) clearTimeout(hold.current);
              p.x = e.clientX;
              p.y = e.clientY;
              setDrag({
                x: Math.max(0, Math.min(window.innerWidth - 56, e.clientX - 28)),
                y: Math.max(8, Math.min(window.innerHeight - 64, e.clientY - 28)),
              });
            }
          }}
          onPointerUp={bubbleUp}
          onPointerCancel={() => {
            stopVoice(true);
            setDrag(null);
            pointer.current = null;
          }}
          onClick={(e) => {
            if (e.detail === 0) setOpen((o) => !o);
          }}
        >
          <Sparkles size={25} />
          <span className="bubble-status" />
        </button>
      }
      {open && (
        <section className="copilot-panel" role="region" aria-label="Painel do Copiloto">
          <button
            className="sheet-handle"
            aria-label="Arraste para fechar o Copiloto"
            onPointerDown={(e) => {
              sheetStart.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerUp={(e) => {
              if (e.clientY - sheetStart.current > 60) setOpen(false);
            }}
          >
            <span />
          </button>
          <header className="copilot-panel-header">
            <div className="copilot-title-icon">
              <Sparkles size={20} />
            </div>
            <div>
              <h2>Copiloto</h2>
              <p>Uma ajuda. No momento certo.</p>
            </div>
            <button
              className="icon-button"
              aria-label="Fechar Copiloto"
              onClick={() => {
                setOpen(false);
                stopVoice(true);
              }}
            >
              <X size={20} />
            </button>
          </header>
          <div className="copilot-context">
            {context && chat ? (
              <>
                <span>Falando sobre:</span>
                {chat.avatarUrl ? (
                  <img src={chat.avatarUrl} width={23} height={23} alt={chat.name} />
                ) : (
                  <span className="context-avatar">{chat.name.slice(0, 2).toUpperCase()}</span>
                )}
                <strong>{chat.name || chat.phone}</strong>
                <button onClick={() => setGeneral(true)}>Geral</button>
              </>
            ) : (
              <>
                <Globe size={15} />
                <strong>Geral</strong>
                {chat && (
                  <button onClick={() => setGeneral(false)}>Usar {chat.name.split(" ")[0]}</button>
                )}
              </>
            )}
          </div>
          {USE_MOCK && (
            <div className="copilot-demo">
              <Sparkles size={12} /> Demonstração · dados e ações fictícios
            </div>
          )}
          <div className="copilot-history" aria-live="polite">
            {isPending && <p className="copilot-loading">Carregando histórico…</p>}
            {isError && (
              <div className="copilot-empty">
                <AlertCircle size={25} />
                <p>Não foi possível carregar o histórico.</p>
                <button className="outline-button" onClick={() => void refetch()}>
                  Tentar novamente
                </button>
              </div>
            )}
            {!messages.length && !isPending && !isError && (
              <div className="copilot-empty">
                <div className="copilot-empty-icon">
                  <Sparkles size={30} />
                </div>
                <h3>{context ? "Vamos cuidar deste cliente?" : "Como posso ajudar?"}</h3>
                <p>
                  {context
                    ? "Consulte informações ou prepare uma ação. Você tem a palavra final."
                    : "Abra uma conversa para usar o contexto do cliente, ou fale comigo por aqui."}
                </p>
                {context && (
                  <div className="copilot-suggestions">
                    {[
                      "Quando ele vence?",
                      "Qual servidor?",
                      "Quanto ele paga?",
                      "Gerar link de pagamento",
                    ].map((s) => (
                      <button key={s} disabled={busy} onClick={() => void ask(s)}>
                        {s}
                        <ArrowDownLeft size={13} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`copilot-message ${m.role}`}>
                <div className="copilot-speaker">
                  {m.role === "assistant" ? (
                    <>
                      <Sparkles size={12} />
                      Copiloto
                    </>
                  ) : (
                    <>
                      {m.transcript && <Mic size={13} />}Você{m.transcript ? " · voz" : ""}
                    </>
                  )}
                </div>
                <Markdown text={m.text} />
                {m.actions?.map((a) => (
                  <article key={a.id} className="copilot-action">
                    <div className="action-heading">
                      <ShieldIcon status={a.status} />
                      <h3>{a.title}</h3>
                    </div>
                    <p>{a.summary}</p>
                    <span className={`action-state state-${a.status}`}>
                      {
                        {
                          awaiting: "Aguardando confirmação",
                          running: "Executando…",
                          done: "Concluída",
                          failed: "Falhou",
                          canceled: "Cancelada",
                        }[a.status]
                      }
                    </span>
                    {a.result && <p className="action-result">{a.result}</p>}
                    {a.error && <p className="action-error">{a.error}</p>}
                    {a.status === "awaiting" && (
                      <div className="action-buttons">
                        <button className="primary-button" onClick={() => void action(a, true)}>
                          Confirmar
                        </button>
                        <button className="outline-button" onClick={() => void action(a, false)}>
                          Cancelar
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {m.role === "assistant" && (
                  <div className="copilot-response-actions">
                    <button
                      aria-label="Ouvir resposta"
                      disabled={!m.audioUrl}
                      title={m.audioUrl ? "Ouvir resposta" : "Resposta sem áudio"}
                      onClick={() => play(m)}
                    >
                      {speaking === m.id ? <Square size={14} /> : <Volume2 size={14} />}
                    </button>
                    <button
                      aria-label="Copiar resposta"
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(m.text)
                          .then(() => toast.success("Resposta copiada."))
                          .catch(() => toast.error("Não foi possível copiar."))
                      }
                    >
                      <Copy size={14} />
                    </button>
                    {context && chat && (
                      <button className="use-conversation" onClick={() => onUse(m.text, context)}>
                        <MessageCircle size={13} />
                        Usar na conversa
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="copilot-thinking">
                <LoaderCircle size={15} />
                pensando...
              </div>
            )}
            <div ref={bottom} />
          </div>
          <footer className="copilot-footer">
            {recording ? (
              <div className="copilot-recording">
                <span className="record-dot" />
                <strong>Gravando {seconds}s</strong>
                <button
                  className="icon-button"
                  aria-label="Cancelar voz do Copiloto"
                  onClick={() => stopVoice(true)}
                >
                  <X size={18} />
                </button>
                <button
                  className="send-button"
                  aria-label="Enviar voz ao Copiloto"
                  onClick={() => stopVoice()}
                >
                  <Send size={18} />
                </button>
              </div>
            ) : (
              <form
                className="copilot-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  void ask(text);
                }}
              >
                <textarea
                  aria-label="Mensagem para o Copiloto"
                  placeholder="Pergunte ao seu Copiloto…"
                  rows={1}
                  value={text}
                  disabled={busy}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void ask(text);
                    }
                  }}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Segure para falar com o Copiloto"
                  disabled={busy}
                  onPointerDown={(e) => {
                    held.current = true;
                    longPressed.current = true;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    unlockAudio();
                    void startVoice();
                  }}
                  onPointerUp={() => stopVoice()}
                  onPointerCancel={() => stopVoice(true)}
                >
                  <Mic size={19} />
                </button>
                <button
                  type="submit"
                  className="send-button"
                  aria-label="Enviar ao Copiloto"
                  disabled={busy || !text.trim()}
                >
                  <Send size={18} />
                </button>
              </form>
            )}
            <p>Ações só acontecem com sua confirmação.</p>
          </footer>
        </section>
      )}
    </>
  );
}
function ShieldIcon({ status }: { status: CopilotAction["status"] }) {
  return status === "running" ? (
    <LoaderCircle className="spinning" size={16} />
  ) : status === "done" ? (
    <Check size={16} />
  ) : status === "failed" ? (
    <AlertCircle size={16} />
  ) : status === "canceled" ? (
    <X size={16} />
  ) : (
    <Sparkles size={16} />
  );
}

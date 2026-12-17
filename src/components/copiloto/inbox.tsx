import { useEffect, useRef, useState, Fragment } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { format, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  MessageCircle,
  Clock3,
  Sparkles,
  Settings,
  Search,
  Plus,
  MoreHorizontal,
  Pin,
  Check,
  CheckCheck,
  ArrowLeft,
  Send,
  Paperclip,
  Mic,
  Smile,
  Sticker as StickerIcon,
  X,
  FileText,
  Download,
  Play,
  Pause,
  Reply,
  Copy,
  ShieldCheck,
  ChevronDown,
  Archive,
  Users,
  Image as ImageIcon,
  Volume2,
  Sun,
  Moon,
  LogOut,
  Smartphone,
  Wifi,
  AlertCircle,
  LockKeyhole,
  Square,
  ArrowUp,
  Zap,
} from "lucide-react";
import { api } from "@/lib/api";
import { USE_MOCK, preference, selectChats } from "@/lib/mock";
import { CopilotPanel } from "./copilot-panel";
import { StickerPicker } from "./sticker-picker";
import { GoogleSettingsCard, SaveContactBox, useGoogleReturnToast } from "./google-contacts";
import { updateCopilotAction } from "@/lib/copilot";
import type { CopilotMessage } from "@/lib/types";
import { connectSocket } from "@/lib/socket";
import type { Chat, Message, Filter, SocketEvent, Sticker } from "@/lib/types";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
const route = getRouteApi("/");
const tabs = [
  { id: "conversations", name: "Conversas", icon: MessageCircle },
  { id: "pending", name: "Pendentes", icon: Clock3 },
  { id: "settings", name: "Ajustes", icon: Settings },
];
const filters: { id: Filter; name: string }[] = [
  { id: "all", name: "Todas" },
  { id: "unread", name: "Não lidas" },
  { id: "pinned", name: "Fixadas" },
  { id: "pending", name: "Pendentes" },
];
function Brand({ small = false }: { small?: boolean }) {
  return (
    <div className={`brand ${small ? "brand-small" : ""}`}>
      <Zap size={small ? 23 : 25} fill="currentColor" strokeWidth={1.7} />
    </div>
  );
}
function Avatar({ chat, large = false }: { chat: Chat; large?: boolean }) {
  return (
    <div className={`avatar tone-${chat.name.length % 6} ${large ? "avatar-large" : ""}`}>
      {chat.avatarUrl ? (
        <img src={chat.avatarUrl} alt={chat.name} width={48} height={48} />
      ) : chat.isGroup ? (
        <Users size={22} />
      ) : chat.name ? (
        chat.name
          .split(" ")
          .slice(0, 2)
          .map((n) => n[0])
          .join("")
      ) : (
        <Smartphone size={21} />
      )}
    </div>
  );
}
function phone(value: string) {
  return value.replace(/^(\d{2})(\d{2})(\d{5})(\d{4})$/, "+$1 ($2) $3-$4");
}
function Status({ status }: { status?: Message["status"] }) {
  return status === "pending" ? (
    <Clock3 size={12} />
  ) : status === "failed" ? (
    <AlertCircle size={13} />
  ) : status === "sent" ? (
    <Check size={14} />
  ) : (
    <CheckCheck size={15} className={status === "read" ? "read-check" : ""} />
  );
}
function preview(chat: Chat) {
  const m = chat.lastMessage;
  return (
    <>
      {m?.fromMe && <CheckCheck size={15} />}{" "}
      {m?.type === "audio" ? (
        <>
          <Mic size={14} /> Áudio · {m.durationSec ?? 18}s
        </>
      ) : m?.type === "image" ? (
        <>
          <ImageIcon size={14} /> Foto
        </>
      ) : m?.type === "sticker" ? (
        <>
          <StickerIcon size={14} /> Figurinha
        </>
      ) : m?.type === "document" ? (
        <>
          <FileText size={14} /> {m.preview}
        </>
      ) : (
        m?.preview
      )}
    </>
  );
}
function AudioPlayer({ message }: { message: Message }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [speed, setSpeed] = useState(1);
  return (
    <div className="audio-player">
      {message.mediaUrl && (
        <audio
          ref={audio}
          src={message.mediaUrl}
          preload="none"
          onTimeUpdate={() =>
            setProgress(((audio.current?.currentTime ?? 0) / (audio.current?.duration || 1)) * 100)
          }
          onEnded={() => setPlaying(false)}
        />
      )}
      <button
        className="audio-play"
        aria-label={playing ? "Pausar áudio" : "Reproduzir áudio"}
        onClick={() => {
          if (!audio.current) {
            toast.info(
              "Este áudio de exemplo não possui uma gravação. Grave um áudio para testar.",
            );
            return;
          }
          if (playing) {
            audio.current.pause();
            setPlaying(false);
          } else
            void audio.current
              .play()
              .then(() => setPlaying(true))
              .catch(() => toast.error("Não foi possível reproduzir o áudio."));
        }}
      >
        {playing ? <Pause size={19} /> : <Play size={19} fill="currentColor" />}
      </button>
      <div className="audio-track">
        <div className="waveform">
          {Array.from({ length: 39 }, (_, i) => (
            <span
              key={i}
              style={{ height: `${5 + ((i * 13) % 23)}px`, opacity: i < progress * 0.39 ? 1 : 0.5 }}
            />
          ))}
        </div>
        <input
          aria-label="Progresso do áudio"
          type="range"
          min="0"
          max="100"
          value={progress}
          onChange={(e) => {
            const p = Number(e.target.value);
            setProgress(p);
            if (audio.current)
              audio.current.currentTime = (p / 100) * (audio.current.duration || 0);
          }}
        />
        <span>0:{String(message.durationSec ?? 18).padStart(2, "0")}</span>
      </div>
      <button
        className="speed"
        aria-label="Velocidade do áudio"
        onClick={() => {
          const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
          setSpeed(next);
          if (audio.current) audio.current.playbackRate = next;
        }}
      >
        {String(speed).replace(".", ",")}x
      </button>
    </div>
  );
}
export function Inbox() {
  const qc = useQueryClient();
  useGoogleReturnToast();
  const { tab = "conversations", filter = "all", q = "", chat: chatParam } = route.useSearch();
  const navigate = route.useNavigate();
  const [activeId, setActiveId] = useState<string | undefined>(chatParam);
  const [mobileOpen, setMobileOpen] = useState(!!chatParam);
  const [theme, setTheme] = useState("dark");
  const [simulation, setSimulation] = useState(false);
  const [sound, setSound] = useState(true);
  const [detail, setDetail] = useState(false);
  const [stickerMenu, setStickerMenu] = useState<string | null>(null);
  const [mediaView, setMediaView] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const change = () => setDesktop(media.matches);
    change();
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const [draft, setDraft] = useState("");
  const copilotDraft = useRef<{ chatId: string; text: string } | null>(null);
  const [quoted, setQuoted] = useState<Message | undefined>();
  const [attachment, setAttachment] = useState<File | null>(null);
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [password, setPassword] = useState("");
  const [login, setLogin] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [authReady, setAuthReady] = useState(USE_MOCK);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [historyEnd, setHistoryEnd] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const recordingStart = useRef(0);
  const cancelled = useRef(false);
  // Toque rápido = gravação "travada" (termina no botão Enviar); segurar = solta e envia.
  const pressStart = useRef(0);
  const pointerDown = useRef(false);
  const locked = useRef(false);
  const stickerHold = useRef<number | null>(null);
  const gesture = useRef(0);
  const end = useRef<HTMLDivElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  // Cookie authentication and the external REST service run only after hydration.
  const { data: chats = [] } = useQuery({
    queryKey: ["chats"],
    queryFn: api.chats,
    enabled: authReady,
    retry: false,
  });
  const { data: session } = useQuery({
    queryKey: ["session"],
    queryFn: api.status,
    enabled: authReady,
    refetchInterval: 5000,
  });
  const { data: qr } = useQuery({
    queryKey: ["qr"],
    queryFn: api.qr,
    enabled: !USE_MOCK && authReady && !!session && session.state !== "connected",
    refetchInterval: 5000,
  });
  const chat = chats.find((c) => c.id === (activeId ?? chats[0]?.id));
  const { data: messages = [], isLoading: loadingMessages } = useQuery({
    queryKey: ["messages", chat?.id],
    queryFn: () => api.messages(chat!.id),
    enabled: !!chat && authReady,
  });
  const updateSearch = (
    values: Partial<{ tab: string; filter: string; q: string; chat: string }>,
  ) => void navigate({ to: ".", search: (prev) => ({ ...prev, ...values }), replace: true });
  useEffect(() => {
    setTheme(preference("theme") ?? "dark");
    setSimulation(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const expired = () => {
      setLogin(true);
      setAuthReady(false);
      qc.removeQueries({ queryKey: ["messages"] });
    };
    window.addEventListener("copiloto:unauthorized", expired);
    if (!USE_MOCK)
      void api
        .me()
        .then(() => setAuthReady(true))
        .catch(() => setLogin(true));
    return () => window.removeEventListener("copiloto:unauthorized", expired);
  }, [qc]);
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
    preference("theme", theme);
  }, [theme]);
  useEffect(() => {
    if (!chat || !authReady) return;
    setQuoted(undefined);
    setDraft(copilotDraft.current?.chatId === chat.id ? copilotDraft.current.text : "");
    copilotDraft.current = null;
    setHistoryEnd(false);
    void api
      .read(chat.id)
      .then(() =>
        qc.setQueryData<Chat[]>(["chats"], (old) =>
          old?.map((c) => (c.id === chat.id ? { ...c, unreadCount: 0 } : c)),
        ),
      )
      .catch(() => toast.error("Não foi possível marcar como lida."));
  }, [chat?.id, authReady, qc]);
  useEffect(() => {
    if (!historyLoading) end.current?.scrollIntoView({ behavior: "instant" });
  }, [chat?.id, messages.length]);
  useEffect(() => {
    const unread = chats.reduce((n, c) => n + c.unreadCount, 0);
    document.title = `${unread ? `(${unread}) ` : ""}Copiloto Zap`;
  }, [chats]);
  useEffect(() => {
    if (!authReady) return;
    return connectSocket((event: SocketEvent) => {
      if (event.type === "copilot.action") {
        qc.setQueriesData<CopilotMessage[]>({ queryKey: ["copilot"] }, (old) =>
          updateCopilotAction(old, event.action),
        );
        return;
      }
      if (event.type === "session.status") {
        qc.setQueryData(["session"], event.status);
        return;
      }
      if (event.type === "chat.update") {
        qc.setQueryData<Chat[]>(["chats"], (old) =>
          old?.some((c) => c.id === event.chat.id)
            ? old.map((c) => (c.id === event.chat.id ? event.chat : c))
            : [...(old ?? []), event.chat],
        );
        return;
      }
      if (event.type === "message.status") {
        qc.setQueriesData<Message[]>({ queryKey: ["messages"] }, (old) =>
          old?.map((m) => (m.id === event.id ? { ...m, status: event.status } : m)),
        );
        return;
      }
      const open = event.chat.id === chat?.id;
      qc.setQueryData<Chat[]>(["chats"], (old) => [
        ...(old ?? []).filter((c) => c.id !== event.chat.id),
        { ...event.chat, ...(open ? { unreadCount: 0 } : {}) },
      ]);
      qc.setQueryData<Message[]>(["messages", event.chat.id], (old) => [
        ...(old ?? []).filter(
          (m) =>
            m.id !== event.message.id &&
            (!event.message.clientId || m.clientId !== event.message.clientId),
        ),
        event.message,
      ]);
      if (open) void api.read(event.chat.id);
      if (sound && navigator.vibrate) navigator.vibrate(30);
    }, simulation);
  }, [qc, chat?.id, simulation, sound, authReady]);
  useEffect(() => {
    if (!recording) return;
    const t = setInterval(
      () => setSeconds(Math.floor((Date.now() - recordingStart.current) / 1000)),
      500,
    );
    return () => clearInterval(t);
  }, [recording]);
  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
      if (stickerHold.current !== null) window.clearTimeout(stickerHold.current);
    },
    [],
  );
  useEffect(() => {
    if (!attachment) return;
    const url = URL.createObjectURL(attachment);
    setAttachmentUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [attachment]);
  const patch = async (c: Chat, values: Partial<Pick<Chat, "pinned" | "pending" | "archived">>) => {
    try {
      const updated = await api.patch(c.id, values);
      qc.setQueryData<Chat[]>(["chats"], (old) => old?.map((x) => (x.id === c.id ? updated : x)));
      toast.success(USE_MOCK ? "Conversa atualizada na demonstração." : "Conversa atualizada.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível atualizar.");
    }
  };
  const markRead = async (c: Chat) => {
    await api.read(c.id);
    qc.setQueryData<Chat[]>(["chats"], (old) =>
      old?.map((x) => (x.id === c.id ? { ...x, unreadCount: 0 } : x)),
    );
  };
  const send = async (
    file?: File,
    kind?: "image" | "document" | "audio" | "sticker",
    sticker?: Sticker,
  ) => {
    if (!chat || (!file && !sticker && !draft.trim())) return;
    const text = kind === "sticker" ? "" : draft.trim();
    const clientId = crypto.randomUUID();
    const quote = quoted;
    const optimistic: Message = {
      id: clientId,
      clientId,
      chatId: chat.id,
      fromMe: true,
      type: kind ?? "text",
      text,
      timestamp: new Date().toISOString(),
      status: "pending",
      ...(file
        ? { mediaUrl: URL.createObjectURL(file), fileName: file.name, fileSize: file.size }
        : sticker
          ? { mediaUrl: sticker.url }
          : {}),
      ...(quote
        ? {
            quoted: {
              id: quote.id,
              text: quote.text ?? "",
              type: quote.type,
              fromMe: quote.fromMe,
            },
          }
        : {}),
    };
    qc.setQueryData<Message[]>(["messages", chat.id], (old) => [...(old ?? []), optimistic]);
    if (kind !== "sticker") setDraft("");
    setQuoted(undefined);
    setAttachment(null);
    try {
      const m = sticker
        ? await api.sendSticker(chat.id, sticker.id, clientId, quote)
        : file
          ? await api.media(chat.id, file, kind ?? "document", text, clientId, quote)
          : await api.send(chat.id, text, clientId, quote);
      qc.setQueryData<Message[]>(["messages", chat.id], (old) =>
        old?.map((x) => (x.clientId === clientId ? m : x)),
      );
      qc.setQueryData<Chat[]>(["chats"], (old) =>
        old?.map((c) =>
          c.id === chat.id
            ? {
                ...c,
                lastMessage: {
                  preview: m.type === "sticker" ? "Figurinha" : m.text || m.fileName || "Áudio",
                  type: m.type,
                  fromMe: true,
                  timestamp: m.timestamp,
                  status: m.status ?? "sent",
                },
              }
            : c,
        ),
      );
    } catch {
      qc.setQueryData<Message[]>(["messages", chat.id], (old) =>
        old?.map((x) => (x.clientId === clientId ? { ...x, status: "failed" } : x)),
      );
      toast.error("Falha no envio. Toque na mensagem para tentar novamente.");
    }
  };
  const saveFavorite = async (message: Message) => {
    try {
      const favorite = await api.saveFavorite(message.id);
      qc.setQueryData<Sticker[]>(["stickers", "favorites"], (old) => [
        favorite,
        ...(old ?? []).filter((sticker) => sticker.id !== favorite.id),
      ]);
      toast.success("Figurinha salva");
    } catch (error) {
      const status =
        typeof error === "object" && error !== null && "status" in error ? error.status : null;
      toast.error(
        status === 410
          ? "Essa figurinha é antiga e não está mais disponível no WhatsApp."
          : "Não foi possível salvar a figurinha.",
      );
    }
  };
  const startRecording = async (e: React.PointerEvent<HTMLButtonElement>) => {
    if (recording) return;
    gesture.current = e.clientX;
    cancelled.current = false;
    locked.current = false;
    pressStart.current = Date.now();
    pointerDown.current = true;
    window.addEventListener(
      "pointerup",
      () => {
        pointerDown.current = false;
      },
      { once: true },
    );
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      recorder.current = r;
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        if (cancelled.current) {
          toast.info("Gravação cancelada.");
          return;
        }
        const size = chunks.reduce((n, c) => n + c.size, 0);
        if (Date.now() - recordingStart.current < 1000 || size < 1000) {
          toast.info("Áudio muito curto. Toque no microfone ou segure para gravar.");
          return;
        }
        const file = new File(chunks, "audio.webm", { type: r.mimeType });
        void send(file, "audio");
      };
      recordingStart.current = Date.now();
      // Se o dedo/mouse já soltou enquanto pedia o microfone, fica gravando até Enviar.
      if (!pointerDown.current) locked.current = true;
      setSeconds(0);
      setRecording(true);
      r.start(250);
    } catch {
      pointerDown.current = false;
      toast.error("Permita o microfone para gravar um áudio.");
    }
  };
  const stopRecording = (cancel = false) => {
    cancelled.current = cancel;
    if (recorder.current?.state === "recording") recorder.current.stop();
  };
  // Soltar o botão: toque rápido trava a gravação; depois de segurar, envia.
  const releaseRecording = () => {
    if (locked.current) return;
    if (Date.now() - pressStart.current < 400) {
      locked.current = true;
      return;
    }
    stopRecording();
  };
  useEffect(() => {
    if (!recording) return;
    const release = () => releaseRecording();
    const move = (e: PointerEvent) => {
      if (!locked.current && gesture.current - e.clientX > 80) stopRecording(true);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointermove", move);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointermove", move);
    };
  }, [recording]);
  const loadOlder = async () => {
    if (!chat || !messages[0] || historyEnd || historyLoading) return;
    setHistoryLoading(true);
    const el = scroll.current;
    const h = el?.scrollHeight ?? 0;
    try {
      const older = await api.messages(chat.id, messages[0].timestamp);
      if (older.length < 50) setHistoryEnd(true);
      qc.setQueryData<Message[]>(["messages", chat.id], (old) => [
        ...older.filter((m) => !old?.some((x) => x.id === m.id)),
        ...(old ?? []),
      ]);
      requestAnimationFrame(() => {
        if (el) el.scrollTop = el.scrollHeight - h;
      });
    } catch {
      toast.error("Não foi possível carregar mensagens antigas.");
    } finally {
      setHistoryLoading(false);
    }
  };
  const menu = (c: Chat) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="icon-button" aria-label={`Opções de ${c.name || c.phone}`}>
          <MoreHorizontal size={21} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void patch(c, { pinned: !c.pinned })}>
          <Pin />
          {c.pinned ? "Desafixar" : "Fixar"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void patch(c, { pending: !c.pending })}>
          <Clock3 />
          {c.pending ? "Resolver pendência" : "Marcar pendente"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void patch(c, { archived: !c.archived })}>
          <Archive />
          {c.archived ? "Desarquivar" : "Arquivar"}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void markRead(c)}>
          <CheckCheck />
          Marcar como lida
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
  const visible = selectChats(
    chats,
    tab === "pending"
      ? "pending"
      : filters.some((f) => f.id === filter) || filter === "archived"
        ? (filter as Filter)
        : "all",
    q,
  );
  const totalUnread = chats.reduce((n, c) => n + c.unreadCount, 0);
  const pendingCount = chats.filter((c) => c.pending && !c.archived).length;
  if (!USE_MOCK && !authReady && !login)
    return <div className="app-loading">Verificando sua sessão…</div>;
  if (login)
    return (
      <div className="auth-screen">
        <Brand />
        <h1>Seu dia, mais leve.</h1>
        <p>Entre no seu Copiloto Zap.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLoginBusy(true);
            void api
              .login(password)
              .then(() => {
                setLogin(false);
                setAuthReady(true);
                void qc.invalidateQueries();
              })
              .catch((e) => toast.error(e.message))
              .finally(() => setLoginBusy(false));
          }}
        >
          <label htmlFor="password">Senha</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button className="primary-button" disabled={loginBusy || USE_MOCK}>
            {loginBusy ? "Entrando…" : "Entrar"}
          </button>
        </form>
        {USE_MOCK && (
          <>
            <p>Login não conectado no modo demonstração.</p>
            <button className="text-button" onClick={() => setLogin(false)}>
              Voltar à demonstração
            </button>
          </>
        )}
      </div>
    );
  if (!USE_MOCK && authReady && session && session.state !== "connected")
    return (
      <div className="auth-screen">
        <Brand />
        <h1>Conecte seu WhatsApp</h1>
        <p>Abra o WhatsApp &gt; Aparelhos conectados &gt; Conectar aparelho</p>
        {qr ? (
          <img src={qr.qr} alt="QR Code para conectar WhatsApp" width={260} height={260} />
        ) : (
          <p>Aguardando QR Code…</p>
        )}
        <p>A conexão será reconhecida automaticamente.</p>
        <CopilotPanel onUse={() => {}} />
      </div>
    );
  return (
    <div
      className={`app-shell ${mobileOpen && tab !== "settings" ? "conversation-open" : ""}`}
      data-testid="inbox-ready"
    >
      <CopilotPanel
        {...(tab !== "settings" && (desktop || mobileOpen) && chat ? { chat } : {})}
        onUse={(text, chatId) => {
          copilotDraft.current = { chatId, text };
          setActiveId(chatId);
          setMobileOpen(true);
          updateSearch({ tab: "conversations", chat: chatId });
          setDraft(text);
          toast.info("Texto no campo de digitar. Revise antes de enviar.");
        }}
      />
      <aside className="navigation-rail">
        <Brand small />
        <nav>
          {tabs.map((t) => (
            <button
              key={t.id}
              className={`nav-button ${tab === t.id ? "selected" : ""}`}
              aria-label={t.name}
              onClick={() => {
                updateSearch({ tab: t.id, filter: "all", q: "" });
                setMobileOpen(false);
              }}
            >
              <t.icon size={23} />
              {t.id === "pending" && pendingCount > 0 && <i />}
              <span>{t.name}</span>
            </button>
          ))}
        </nav>
        <div className="rail-bottom">
          <button
            className="icon-button"
            aria-label="Alternar tema"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}
          </button>
          <div className="my-avatar">EU</div>
        </div>
      </aside>
      <section className="chat-sidebar">
        <header className="sidebar-header">
          <div>
            <h1>
              Copiloto<span>Zap</span>
              <span className="brand-dot" />
            </h1>
            <p>Menos ruído. Mais conversa.</p>
          </div>
          <button
            className="icon-button new-chat"
            aria-label="Nova conversa"
            onClick={() => toast.info("Busque pelo nome ou número de uma conversa existente.")}
          >
            <Plus size={22} />
          </button>
        </header>
        <div className="sidebar-title">
          <h2>{tab === "pending" ? "Pendentes" : "Conversas"}</h2>
          <span>{tab === "pending" ? pendingCount : chats.filter((c) => !c.archived).length}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="icon-button" aria-label="Opções da lista">
                <MoreHorizontal size={20} />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem
                onSelect={() =>
                  updateSearch({ filter: filter === "archived" ? "all" : "archived" })
                }
              >
                <Archive />
                {filter === "archived" ? "Voltar às conversas" : "Ver arquivadas"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="search-box">
          <Search size={18} />
          <input
            aria-label="Buscar conversa"
            placeholder="Buscar nome ou número"
            value={q}
            onChange={(e) => updateSearch({ q: e.target.value })}
          />
          <span>⌘ K</span>
        </div>
        <div className="filter-chips">
          {filters.map((f) => (
            <button
              key={f.id}
              className={(tab === "pending" ? "pending" : filter) === f.id ? "active" : ""}
              onClick={() => updateSearch({ tab: "conversations", filter: f.id })}
            >
              {f.name}
              {f.id === "unread" && totalUnread > 0 && (
                <span>{chats.filter((c) => c.unreadCount > 0).length}</span>
              )}
            </button>
          ))}
        </div>
        <div className="chat-list">
          <div className="list-label">
            {filter === "archived" ? "ARQUIVADAS" : "SUAS CONVERSAS"}
            <span>{visible.length}</span>
          </div>
          {visible.map((c, i) => (
            <Fragment key={c.id}>
              {i > 0 && !c.pinned && visible[i - 1]?.pinned && <div className="list-divider" />}
              <div
                className={`chat-row ${chat?.id === c.id ? "active" : ""}`}
                onTouchStart={(e) => {
                  gesture.current = e.touches[0]?.clientX ?? 0;
                }}
                onTouchEnd={(e) => {
                  if ((e.changedTouches[0]?.clientX ?? 0) - gesture.current > 85)
                    void patch(c, { pending: !c.pending });
                }}
              >
                <button
                  className="chat-select"
                  aria-label={`Abrir conversa com ${c.name || phone(c.phone)}`}
                  onClick={() => {
                    setActiveId(c.id);
                    setMobileOpen(true);
                    updateSearch({ chat: c.id });
                  }}
                >
                  <Avatar chat={c} />
                  <div className="chat-summary">
                    <div className="chat-name-line">
                      <strong>{c.name || phone(c.phone)}</strong>
                      <time className={c.unreadCount ? "unread-time" : ""}>
                        {c.lastMessage
                          ? isToday(new Date(c.lastMessage.timestamp))
                            ? format(new Date(c.lastMessage.timestamp), "HH:mm")
                            : "Ontem"
                          : ""}
                      </time>
                    </div>
                    <div className="chat-preview">
                      <p>{preview(c)}</p>
                      {c.unreadCount > 0 ? (
                        <span className="unread-count">{c.unreadCount}</span>
                      ) : c.pinned ? (
                        <Pin size={13} />
                      ) : null}
                    </div>
                    {c.pending && (
                      <span className="pending-badge">
                        <span />
                        Pendente
                      </span>
                    )}
                  </div>
                </button>
                <div className="row-menu">{menu(c)}</div>
              </div>
            </Fragment>
          ))}
          {visible.length === 0 && (
            <div className="empty-list">
              <Search size={26} />
              <p>Nenhuma conversa encontrada.</p>
            </div>
          )}
        </div>
        <div className="sidebar-footer">
          <span className="connection-dot" />
          {USE_MOCK ? "WhatsApp de exemplo" : "WhatsApp conectado"}
          <ShieldCheck size={14} />
        </div>
      </section>
      <main className="workspace">
        {tab === "settings" ? (
          <section className="settings-page">
            <span className="eyebrow">DO SEU JEITO</span>
            <h1>Ajustes</h1>
            <p>Um espaço de conversa que combina com você.</p>
            <div className="settings-card">
              <h2>
                <Smartphone size={19} /> Conexão do WhatsApp
              </h2>
              <div className="setting-row">
                <div>
                  <strong>
                    {USE_MOCK
                      ? "Conexão de demonstração"
                      : session?.state === "connected"
                        ? "Conectado"
                        : "Desconectado"}
                  </strong>
                  <p>
                    {phone(session?.phone ?? "5585999990000")} ·{" "}
                    {USE_MOCK ? "Número fictício" : "Minha conta"}
                  </p>
                </div>
                <span className="connected-badge">{USE_MOCK ? "Exemplo" : "Conectado"}</span>
              </div>
              <button
                className="outline-button"
                onClick={() => {
                  if (USE_MOCK) {
                    toast.info("Nenhum WhatsApp real está conectado.");
                    return;
                  }
                  if (window.confirm("Desconectar seu WhatsApp?"))
                    void api
                      .disconnect()
                      .then(() => qc.invalidateQueries({ queryKey: ["session"] }))
                      .catch(() => toast.error("Não foi possível desconectar."));
                }}
              >
                Desconectar
              </button>
            </div>
            <GoogleSettingsCard />
            <div className="settings-card">
              <h2>Aparência e notificações</h2>
              <div className="setting-row">
                <div>
                  <strong>Tema {theme === "dark" ? "escuro" : "claro"}</strong>
                  <p>Escolha como você prefere conversar.</p>
                </div>
                <button
                  className="outline-button"
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                >
                  {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />} Alternar tema
                </button>
              </div>
              <div className="setting-row">
                <div>
                  <strong>Toque ao receber mensagens</strong>
                  <p>Vibração leve em aparelhos compatíveis.</p>
                </div>
                <button
                  className={`toggle ${sound ? "on" : ""}`}
                  role="switch"
                  aria-checked={sound}
                  aria-label="Toque ao receber mensagens"
                  onClick={() => setSound(!sound)}
                >
                  <span />
                </button>
              </div>
            </div>
            {USE_MOCK && (
              <div className="settings-card">
                <h2>
                  <Sparkles size={19} /> Demonstração
                </h2>
                <p>
                  Dados fictícios, sem conexão com o WhatsApp. Os envios ficam apenas neste
                  navegador.
                </p>
                <div className="setting-row">
                  <span>Nova mensagem a cada 20 segundos</span>
                  <button className="outline-button" onClick={() => setSimulation(!simulation)}>
                    {simulation ? "Pausar simulação" : "Iniciar simulação"}
                  </button>
                </div>
              </div>
            )}
            <button
              className="text-button"
              onClick={() => {
                if (USE_MOCK) {
                  setLogin(true);
                  return;
                }
                void api.logout().then(() => {
                  setAuthReady(false);
                  setLogin(true);
                  qc.clear();
                });
              }}
            >
              <LogOut size={17} />
              {USE_MOCK ? "Ver tela de login" : "Sair"}
            </button>
          </section>
        ) : chat ? (
          <>
            <header className="conversation-header">
              <button
                className="icon-button mobile-back"
                aria-label="Voltar às conversas"
                onClick={() => setMobileOpen(false)}
              >
                <ArrowLeft size={22} />
              </button>
              <button
                className="contact-trigger"
                onClick={() => setDetail(true)}
                aria-label={`Detalhes de ${chat.name || chat.phone}`}
              >
                <Avatar chat={chat} />
                <div>
                  <h2>{chat.name || phone(chat.phone)}</h2>
                  <p>{chat.isGroup ? "Grupo" : phone(chat.phone)}</p>
                </div>
                <ChevronDown size={15} />
              </button>
              <div className="header-actions">
                {chat.pending && (
                  <button
                    className="pending-header"
                    onClick={() => void patch(chat, { pending: false })}
                  >
                    <Clock3 size={14} />
                    Pendente
                    <Check size={14} />
                  </button>
                )}
                <button
                  className="icon-button"
                  aria-label="Buscar nesta conversa"
                  onClick={() =>
                    toast.info("Use a busca do navegador para encontrar um texto: Ctrl+F ou ⌘F.")
                  }
                >
                  <Search size={20} />
                </button>
                {menu(chat)}
              </div>
            </header>
            {USE_MOCK && (
              <div className="demo-bar">
                <Sparkles size={13} />
                <span>
                  Modo demonstração{" "}
                  <span className="demo-extra">
                    · Explore à vontade. Nenhuma mensagem é enviada ao WhatsApp.
                  </span>
                </span>
                <button
                  onClick={() => setSimulation(!simulation)}
                  aria-label={simulation ? "Pausar simulação" : "Iniciar simulação"}
                >
                  {simulation ? <Pause size={12} /> : <Play size={12} />}
                </button>
              </div>
            )}
            <div
              className="message-scroll"
              ref={scroll}
              onScroll={() => {
                if ((scroll.current?.scrollTop ?? 100) < 20) void loadOlder();
              }}
            >
              <div className="messages-inner">
                <div className="privacy-note">
                  <LockKeyhole size={12} /> Suas conversas, no seu espaço.
                </div>
                {!historyEnd && (
                  <button className="older-button" onClick={() => void loadOlder()}>
                    {historyLoading ? "Carregando…" : "Ver mensagens anteriores"}
                    <ArrowUp size={12} />
                  </button>
                )}
                {loadingMessages && <p className="loading-label">Carregando mensagens…</p>}
                {messages.map((m, i) => {
                  const date = new Date(m.timestamp);
                  const previous = messages[i - 1];
                  const day =
                    !previous ||
                    format(new Date(previous.timestamp), "yyyy-MM-dd") !==
                      format(date, "yyyy-MM-dd");
                  return (
                    <Fragment key={m.id}>
                      {day && (
                        <div className="day-divider">
                          <span>
                            {isToday(date)
                              ? "Hoje"
                              : isYesterday(date)
                                ? "Ontem"
                                : format(date, "d 'de' MMMM", { locale: ptBR })}
                          </span>
                        </div>
                      )}
                      <div
                        id={`message-${m.id}`}
                        className={`message-row ${m.fromMe ? "from-me" : "from-them"}`}
                        onTouchStart={(e) => {
                          gesture.current = e.touches[0]?.clientX ?? 0;
                          if (stickerHold.current !== null)
                            window.clearTimeout(stickerHold.current);
                          if (m.type === "sticker")
                            stickerHold.current = window.setTimeout(
                              () => setStickerMenu(m.id),
                              500,
                            );
                        }}
                        onTouchMove={() => {
                          if (stickerHold.current !== null)
                            window.clearTimeout(stickerHold.current);
                        }}
                        onTouchEnd={(e) => {
                          if (stickerHold.current !== null)
                            window.clearTimeout(stickerHold.current);
                          if ((e.changedTouches[0]?.clientX ?? 0) - gesture.current > 70)
                            setQuoted(m);
                        }}
                      >
                        <div
                          className={`message-bubble ${m.type === "image" ? "image-bubble" : ""} ${m.type === "sticker" ? "sticker-bubble" : ""}`}
                          onContextMenu={(e) => {
                            if (m.type === "sticker") {
                              e.preventDefault();
                              setStickerMenu(m.id);
                            }
                          }}
                          onClick={() => {
                            if (m.status === "failed")
                              void api
                                .retry(m.id)
                                .then((updated) =>
                                  qc.setQueryData<Message[]>(["messages", m.chatId], (old) =>
                                    old?.map((x) => (x.id === m.id ? updated : x)),
                                  ),
                                )
                                .catch(() => toast.error("Não foi possível reenviar."));
                          }}
                        >
                          {m.senderName && chat.isGroup && (
                            <strong className="sender-name">{m.senderName}</strong>
                          )}
                          {m.quoted && (
                            <button
                              className="quoted-block"
                              onClick={() =>
                                document
                                  .getElementById(`message-${m.quoted?.id}`)
                                  ?.scrollIntoView({ behavior: "smooth", block: "center" })
                              }
                            >
                              <strong>
                                {m.quoted.fromMe ? "Você" : m.quoted.senderName || chat.name}
                              </strong>
                              <span>
                                {m.quoted.type === "image" && <ImageIcon size={12} />}{" "}
                                {m.quoted.text || "Mensagem"}
                              </span>
                            </button>
                          )}
                          {m.type === "image" && m.mediaUrl && (
                            <button
                              className="message-image"
                              onClick={() => {
                                setMediaView(m.mediaUrl!);
                                setZoom(1);
                              }}
                            >
                              <img
                                src={m.mediaUrl}
                                alt={m.text || "Imagem recebida"}
                                width={320}
                                height={200}
                                loading="lazy"
                              />
                            </button>
                          )}
                          {m.type === "audio" && <AudioPlayer message={m} />}{" "}
                          {m.type === "video" && <video controls src={m.mediaUrl} preload="none" />}
                          {m.type === "sticker" && (
                            <img
                              className="sticker"
                              src={m.mediaUrl}
                              alt="Figurinha"
                              width={140}
                              height={140}
                            />
                          )}{" "}
                          {m.type === "document" && (
                            <div className="document-message">
                              <FileText size={30} />
                              <div>
                                <strong>{m.fileName || "Documento"}</strong>
                                <p>{Math.round((m.fileSize ?? 0) / 1024)} KB · Documento</p>
                              </div>
                              {m.mediaUrl ? (
                                <a
                                  href={m.mediaUrl}
                                  download={m.fileName}
                                  aria-label="Baixar documento"
                                >
                                  <Download size={20} />
                                </a>
                              ) : (
                                <button
                                  className="icon-button"
                                  aria-label="Baixar documento"
                                  onClick={() =>
                                    toast.info(
                                      "O documento de exemplo não possui arquivo. Anexe um documento para testar.",
                                    )
                                  }
                                >
                                  <Download size={20} />
                                </button>
                              )}
                            </div>
                          )}
                          {!["text", "image", "audio", "video", "document", "sticker"].includes(
                            m.type,
                          ) && <p className="unsupported">Mensagem não suportada</p>}
                          {m.text && m.type !== "document" && m.type !== "audio" && (
                            <p className="message-text">
                              {m.text.split(/(https?:\/\/[^\s]+)/g).map((part, j) =>
                                part.startsWith("http") ? (
                                  <a key={j} href={part} target="_blank" rel="noopener noreferrer">
                                    {part}
                                  </a>
                                ) : (
                                  part
                                ),
                              )}
                            </p>
                          )}
                          <div className="message-meta">
                            <time>{format(date, "HH:mm")}</time>
                            {m.fromMe && <Status status={m.status} />}
                            {m.status === "failed" && (
                              <span className="retry-label">Toque para reenviar</span>
                            )}
                          </div>
                        </div>
                        <button
                          className="reply-button"
                          aria-label={`Responder mensagem ${i + 1}`}
                          onClick={() => setQuoted(m)}
                        >
                          <Reply size={17} />
                        </button>
                        {m.type === "sticker" && (
                          <DropdownMenu
                            open={stickerMenu === m.id}
                            onOpenChange={(open) => setStickerMenu(open ? m.id : null)}
                          >
                            <DropdownMenuTrigger asChild>
                              <button
                                className="reply-button sticker-message-menu"
                                aria-label={`Opções da figurinha ${i + 1}`}
                              >
                                <MoreHorizontal size={17} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent side="top" align="end">
                              <DropdownMenuItem onSelect={() => void saveFavorite(m)}>
                                <span aria-hidden="true">⭐</span>
                                Salvar figurinha
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </div>
                    </Fragment>
                  );
                })}
                <div ref={end} />
              </div>
            </div>
            <div className="composer-area">
              {quoted && (
                <div className="reply-preview">
                  <Reply size={19} />
                  <div>
                    <strong>Respondendo a {quoted.fromMe ? "você" : chat.name}</strong>
                    <p>{quoted.text || "Mensagem de mídia"}</p>
                  </div>
                  <button
                    className="icon-button"
                    aria-label="Cancelar resposta"
                    onClick={() => setQuoted(undefined)}
                  >
                    <X size={18} />
                  </button>
                </div>
              )}
              {recording ? (
                <div className="recording-bar">
                  <span className="record-dot" />
                  <strong>
                    Gravando {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
                  </strong>
                  <span>Arraste para cancelar</span>
                  <button
                    className="icon-button"
                    aria-label="Cancelar gravação"
                    onClick={() => stopRecording(true)}
                  >
                    <X size={20} />
                  </button>
                  <button
                    className="send-button"
                    aria-label="Enviar áudio"
                    onClick={() => stopRecording()}
                  >
                    <Send size={20} />
                  </button>
                </div>
              ) : (
                <div className="composer">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="icon-button" aria-label="Anexar arquivo">
                        <Paperclip size={22} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="top">
                      <DropdownMenuItem
                        onSelect={() => {
                          if (input.current) {
                            input.current.accept = "image/*";
                            input.current.click();
                          }
                        }}
                      >
                        <ImageIcon />
                        Imagem
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          if (input.current) {
                            input.current.accept = "*/*";
                            input.current.click();
                          }
                        }}
                      >
                        <FileText />
                        Documento
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <input
                    className="hidden"
                    ref={input}
                    type="file"
                    aria-label="Arquivo para enviar"
                    onChange={(e) => {
                      setAttachment(e.target.files?.[0] ?? null);
                      e.target.value = "";
                    }}
                  />
                  <textarea
                    style={{ fieldSizing: "content" }}
                    aria-label="Mensagem"
                    placeholder="Escreva uma mensagem…"
                    value={draft}
                    rows={1}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === "Enter" &&
                        !e.shiftKey &&
                        window.matchMedia("(min-width: 1024px)").matches
                      ) {
                        e.preventDefault();
                        void send();
                      }
                    }}
                  />
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button className="icon-button emoji-button" aria-label="Inserir emoji">
                        <Smile size={22} />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent side="top" className="emoji-menu">
                      {["😊", "💜", "👍", "✨", "🌿", "❤️", "🙌", "🎉"].map((emoji) => (
                        <DropdownMenuItem key={emoji} onSelect={() => setDraft((d) => d + emoji)}>
                          {emoji}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <StickerPicker
                    desktop={desktop}
                    chatId={chat.id}
                    onSend={(sticker) => void send(undefined, "sticker", sticker)}
                    onCreate={(file) => void send(file, "sticker")}
                  />
                  <button
                    className="icon-button microphone"
                    aria-label="Segure para gravar áudio"
                    style={{ touchAction: "none" }}
                    onPointerDown={startRecording}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    <Mic size={22} />
                  </button>
                  <button
                    className="send-button"
                    aria-label="Enviar mensagem"
                    disabled={!draft.trim()}
                    onClick={() => void send()}
                  >
                    <Send size={21} />
                  </button>
                </div>
              )}
              <div className="composer-hint">
                <span>
                  {USE_MOCK ? "Envio apenas na demonstração" : "Suas mensagens, com segurança"}
                </span>
                <span>
                  Enter para enviar <span>·</span> Shift + Enter para nova linha
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="copilot-page">
            <MessageCircle size={48} />
            <h1>Vamos conversar?</h1>
            <p>Escolha uma conversa para começar.</p>
          </div>
        )}
      </main>
      <Dialog open={detail} onOpenChange={setDetail}>
        <DialogContent className="contact-dialog">
          <DialogTitle>Detalhes do contato</DialogTitle>
          <DialogDescription>Conheça quem está do outro lado da conversa.</DialogDescription>
          {chat && (
            <>
              <Avatar chat={chat} large />
              <h2>{chat.name || "Contato"}</h2>
              <p>{phone(chat.phone)}</p>
              <button
                className="outline-button"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(chat.phone)
                    .then(() => toast.success("Número copiado."))
                    .catch(() => toast.error("Não foi possível copiar."))
                }
              >
                <Copy size={16} />
                Copiar número
              </button>
              {!chat.isGroup && <SaveContactBox chatId={chat.id} />}
              <div className="customer-info">
                <h3>Informações do cliente</h3>
                <div />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={!!mediaView} onOpenChange={() => setMediaView(null)}>
        <DialogContent className="image-dialog">
          <DialogTitle>Imagem</DialogTitle>
          <DialogDescription>Amplie a imagem ou baixe o arquivo.</DialogDescription>
          <div className="zoom-surface">
            {mediaView && (
              <img
                src={mediaView}
                alt="Imagem ampliada"
                style={{ transform: `scale(${zoom})` }}
                width={800}
                height={600}
              />
            )}
          </div>
          <div className="image-actions">
            <button className="outline-button" onClick={() => setZoom(zoom === 1 ? 2 : 1)}>
              {zoom === 1 ? "Ampliar 2×" : "Reduzir"}
            </button>
            {mediaView && (
              <a
                className="outline-button"
                href={mediaView}
                download="imagem.png"
                target="_blank"
                rel="noreferrer"
              >
                <Download size={17} />
                Baixar imagem
              </a>
            )}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={!!attachment} onOpenChange={() => setAttachment(null)}>
        <DialogContent>
          <DialogTitle>Prévia do anexo</DialogTitle>
          <DialogDescription>
            {USE_MOCK
              ? "O arquivo ficará apenas na demonstração."
              : "Confira o arquivo antes de enviar."}
          </DialogDescription>
          {attachment?.type.startsWith("image/") ? (
            <img
              className="attachment-preview"
              src={attachmentUrl}
              alt="Prévia da imagem"
              width={400}
              height={260}
            />
          ) : (
            <div className="document-message">
              <FileText size={30} />
              {attachment?.name}
            </div>
          )}
          <textarea
            className="caption-input"
            aria-label="Legenda do anexo"
            placeholder="Adicione uma legenda…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button
            className="primary-button"
            onClick={() => {
              if (attachment)
                void send(attachment, attachment.type.startsWith("image/") ? "image" : "document");
            }}
          >
            Enviar {USE_MOCK ? "na demonstração" : "arquivo"}
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

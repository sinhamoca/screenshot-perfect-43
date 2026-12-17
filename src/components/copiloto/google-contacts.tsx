import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus, UserCheck, Contact, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { USE_MOCK } from "@/lib/mock";
import type { UnsavedContact } from "@/lib/types";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";

const fmtPhone = (p: string) => {
  const d = p.replace(/\D/g, "");
  const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : d ? `+${d}` : "";
};

// Volta do Google (?google=ok|erro) → aviso e limpa a URL
export function useGoogleReturnToast() {
  const qc = useQueryClient();
  useEffect(() => {
    const url = new URL(window.location.href);
    const g = url.searchParams.get("google");
    if (!g) return;
    if (g === "ok") toast.success("Contatos do Google conectados.");
    else toast.error(url.searchParams.get("msg") || "Não foi possível conectar o Google.");
    url.searchParams.delete("google");
    url.searchParams.delete("msg");
    window.history.replaceState(null, "", url.toString());
    void qc.invalidateQueries({ queryKey: ["google-status"] });
  }, [qc]);
}

// Dentro de "Detalhes do contato": salvar o número no Google
export function SaveContactBox({ chatId }: { chatId: string }) {
  const qc = useQueryClient();
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["chat-contact", chatId],
    queryFn: () => api.chatContact(chatId),
    enabled: !USE_MOCK,
  });
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (data?.suggestedName) setName(data.suggestedName);
  }, [data?.suggestedName]);

  if (USE_MOCK) return null;
  if (isLoading) {
    return (
      <div className="google-contact">
        <Loader2 size={16} className="spinning" /> Verificando nos Contatos do Google…
      </div>
    );
  }
  if (!data?.phone) return null;
  const g = data.google;
  if (!g.configured) return null;
  if (!g.connected) {
    return (
      <div className="google-contact">
        <p>Conecte os Contatos do Google para salvar este número.</p>
        <a className="outline-button" href={api.googleConnectUrl}>
          <Contact size={16} /> Conectar Google
        </a>
      </div>
    );
  }
  if (g.error) return <div className="google-contact error">{g.error}</div>;
  if (g.saved) {
    return (
      <div className="google-contact saved">
        <UserCheck size={16} /> Salvo no Google como <strong>{g.savedName}</strong>
      </div>
    );
  }
  const save = async () => {
    setSaving(true);
    try {
      const r = await api.saveContact(chatId, name);
      toast.success(r.created ? `Salvo como "${r.name}".` : `Já estava salvo como "${r.name}".`);
      void refetch();
      void qc.invalidateQueries({ queryKey: ["chats"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="google-contact">
      <p>Este número não está nos seus contatos.</p>
      <div className="google-contact-form">
        <input
          aria-label="Nome do contato"
          placeholder="Nome do contato"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && name.trim() && !saving && void save()}
        />
        <button className="primary-button" disabled={!name.trim() || saving} onClick={() => void save()}>
          {saving ? <Loader2 size={16} className="spinning" /> : <UserPlus size={16} />} Salvar
        </button>
      </div>
    </div>
  );
}

function UnsavedRow({ c, onSaved }: { c: UnsavedContact; onSaved: (id: string) => void }) {
  const [name, setName] = useState(c.whatsappName || c.pushName);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const r = await api.saveContact(c.chatId, name);
      toast.success(r.created ? `Salvo: ${r.name}` : `Já estava salvo como "${r.name}".`);
      onSaved(c.chatId);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="unsaved-row">
      <div className="unsaved-info">
        <strong>{fmtPhone(c.phone)}</strong>
        <span>{c.pushName ? `WhatsApp: ${c.pushName}` : "sem nome no WhatsApp"}</span>
      </div>
      <input
        aria-label={`Nome para ${fmtPhone(c.phone)}`}
        placeholder="Nome"
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && name.trim() && !saving && void save()}
      />
      <button className="primary-button" disabled={!name.trim() || saving} onClick={() => void save()}>
        {saving ? <Loader2 size={16} className="spinning" /> : <UserPlus size={16} />}
      </button>
    </div>
  );
}

// Card nos Ajustes: conectar/desconectar + lista de quem não está salvo
export function GoogleSettingsCard() {
  const qc = useQueryClient();
  const { data: st } = useQuery({ queryKey: ["google-status"], queryFn: api.googleStatus });
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<UnsavedContact[] | null>(null);
  const [loading, setLoading] = useState(false);

  const openList = async () => {
    setOpen(true);
    setLoading(true);
    try {
      setList(await api.unsavedContacts());
    } catch {
      toast.error("Não foi possível ler os Contatos do Google.");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="settings-card">
      <h2>
        <Contact size={19} /> Contatos do Google
      </h2>
      <div className="setting-row">
        <div>
          <strong>{st?.connected ? "Conectado" : st?.configured ? "Não conectado" : "Ainda não configurado"}</strong>
          <p>
            {st?.connected
              ? `${st.email || "Conta Google"} · contatos salvos aqui aparecem no seu celular e no WhatsApp`
              : "Salve no Google, com um toque, os números que você esqueceu de salvar."}
          </p>
        </div>
        {st?.connected ? (
          <button
            className="outline-button"
            onClick={() => {
              if (!window.confirm("Desconectar os Contatos do Google?")) return;
              void api
                .googleDisconnect()
                .then(() => qc.invalidateQueries({ queryKey: ["google-status"] }))
                .catch(() => toast.error("Não foi possível desconectar."));
            }}
          >
            Desconectar
          </button>
        ) : st?.configured ? (
          <a className="outline-button" href={api.googleConnectUrl}>
            Conectar Google
          </a>
        ) : null}
      </div>
      {st?.connected && (
        <button className="outline-button" onClick={() => void openList()}>
          <UserPlus size={17} /> Ver conversas não salvas
        </button>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="unsaved-dialog">
          <DialogTitle>Conversas não salvas</DialogTitle>
          <DialogDescription>
            Números que conversaram com você e não estão nos seus Contatos do Google. Ajuste o nome e salve.
          </DialogDescription>
          {loading ? (
            <div className="google-contact">
              <Loader2 size={16} className="spinning" /> Comparando com os Contatos do Google…
            </div>
          ) : list && list.length === 0 ? (
            <p>Tudo salvo. 🎉</p>
          ) : (
            <div className="unsaved-list">
              {list?.map((c) => (
                <UnsavedRow
                  key={c.chatId}
                  c={c}
                  onSaved={(id) => {
                    setList((l) => (l ? l.filter((x) => x.chatId !== id) : l));
                    void qc.invalidateQueries({ queryKey: ["chats"] });
                  }}
                />
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Sticker as StickerIcon, X } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import type { Sticker } from "@/lib/types";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type StickerPickerProps = {
  desktop: boolean;
  chatId: string;
  onSend: (sticker: Sticker) => void;
  onCreate: (file: File) => void;
};

export function StickerPicker({ desktop, chatId, onSend, onCreate }: StickerPickerProps) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [removing, setRemoving] = useState<Sticker | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const holdTimer = useRef<number | null>(null);
  const held = useRef(false);
  const {
    data: stickers = [],
    isFetching,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["stickers"],
    queryFn: api.stickers,
    enabled: false,
  });
  const { data: favorites = [], refetch: refetchFavorites } = useQuery({
    queryKey: ["stickers", "favorites"],
    queryFn: api.favoriteStickers,
    enabled: false,
  });

  useEffect(() => {
    if (!file) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    setOpen(false);
    setFile(null);
    setRemoving(null);
  }, [chatId]);

  useEffect(
    () => () => {
      if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    },
    [],
  );

  const changeOpen = (next: boolean) => {
    setOpen(next);
    setRemoving(null);
    if (!next) setFile(null);
    if (next) {
      void refetch();
      void refetchFavorites();
    }
  };

  const clearHold = () => {
    if (holdTimer.current !== null) window.clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  const favoriteButton = (sticker: Sticker, index: number) => (
    <div
      className="sticker-favorite-item"
      key={sticker.id}
      onTouchStart={() => {
        clearHold();
        held.current = false;
        holdTimer.current = window.setTimeout(() => {
          held.current = true;
          setRemoving(sticker);
        }, 500);
      }}
      onTouchEnd={clearHold}
      onTouchMove={clearHold}
      onTouchCancel={clearHold}
    >
      <button
        className="sticker-option"
        aria-label={`Enviar figurinha favorita ${index + 1}`}
        onClick={() => {
          if (held.current) {
            held.current = false;
            return;
          }
          onSend(sticker);
          changeOpen(false);
        }}
      >
        <img src={sticker.url} alt="" width={96} height={96} loading="lazy" />
      </button>
      <button
        className="favorite-remove"
        aria-label={`Remover figurinha favorita ${index + 1}`}
        onClick={() => setRemoving(sticker)}
      >
        <X size={13} />
      </button>
    </div>
  );

  const content = file ? (
    <div className="sticker-create-preview">
      <div className="sticker-checker">
        {previewUrl && <img src={previewUrl} alt="Prévia da figurinha" width={240} height={240} />}
      </div>
      <p>A imagem será convertida em figurinha.</p>
      <div className="sticker-preview-actions">
        <button
          className="primary-button"
          onClick={() => {
            onCreate(file);
            changeOpen(false);
          }}
        >
          Enviar figurinha
        </button>
        <button className="outline-button" onClick={() => setFile(null)}>
          Cancelar
        </button>
      </div>
    </div>
  ) : (
    <div className="sticker-content">
      <div className="sticker-sections">
        {favorites.length > 0 && (
          <section className="sticker-section" aria-label="Favoritas">
            <h2>Favoritas</h2>
            <div className="sticker-grid">{favorites.map(favoriteButton)}</div>
          </section>
        )}
        <section className="sticker-section" aria-label="Recentes">
          <h2>Recentes</h2>
          {isFetching && stickers.length === 0 ? (
            <p className="sticker-empty">Carregando figurinhas…</p>
          ) : isError && stickers.length === 0 ? (
            <p className="sticker-empty">Não foi possível carregar as figurinhas.</p>
          ) : stickers.length ? (
            <div className="sticker-grid">
              {stickers.map((sticker, index) => (
                <button
                  className="sticker-option"
                  key={sticker.id}
                  aria-label={`Enviar figurinha ${index + 1}`}
                  onClick={() => {
                    onSend(sticker);
                    changeOpen(false);
                  }}
                >
                  <img src={sticker.url} alt="" width={96} height={96} loading="lazy" />
                </button>
              ))}
            </div>
          ) : (
            <p className="sticker-empty">As figurinhas que você receber ou enviar aparecem aqui.</p>
          )}
        </section>
      </div>
      <button className="sticker-create" onClick={() => fileInput.current?.click()}>
        <ImagePlus size={19} />
        Criar figurinha de uma foto
      </button>
      {removing && (
        <div
          className="favorite-confirm"
          role="alertdialog"
          aria-label="Remover figurinha favorita"
        >
          <img src={removing.url} alt="" width={64} height={64} />
          <strong>Remover das favoritas?</strong>
          <p>A figurinha continuará disponível em Recentes.</p>
          <div>
            <button
              className="primary-button"
              disabled={removeBusy}
              onClick={() => {
                setRemoveBusy(true);
                void api
                  .removeFavorite(removing.id)
                  .then(() => {
                    qc.setQueryData<Sticker[]>(["stickers", "favorites"], (old) =>
                      old?.filter((sticker) => sticker.id !== removing.id),
                    );
                    setRemoving(null);
                    toast.success("Figurinha removida das favoritas.");
                  })
                  .catch(() => toast.error("Não foi possível remover a figurinha."))
                  .finally(() => setRemoveBusy(false));
              }}
            >
              Remover
            </button>
            <button
              className="outline-button"
              disabled={removeBusy}
              onClick={() => setRemoving(null)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <Popover open={desktop && open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <button className="icon-button sticker-trigger" aria-label="Enviar figurinha">
            <StickerIcon size={22} />
          </button>
        </PopoverTrigger>
        {desktop && (
          <PopoverContent className="sticker-popover" side="top" align="end" sideOffset={10}>
            {content}
          </PopoverContent>
        )}
      </Popover>
      {!desktop && (
        <Dialog open={open} onOpenChange={changeOpen}>
          <DialogContent className="sticker-sheet">
            <DialogTitle className="sticker-mobile-title">
              {file ? "Criar figurinha" : "Figurinhas"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Envie uma figurinha recente ou crie uma a partir de uma foto.
            </DialogDescription>
            {content}
          </DialogContent>
        </Dialog>
      )}
      <input
        className="hidden"
        ref={fileInput}
        type="file"
        accept="image/*"
        aria-label="Foto para criar figurinha"
        onChange={(e) => {
          const selected = e.target.files?.[0];
          if (selected) {
            if (selected.type.startsWith("image/")) setFile(selected);
            else toast.error("Escolha uma imagem para criar a figurinha.");
          }
          e.target.value = "";
        }}
      />
    </>
  );
}

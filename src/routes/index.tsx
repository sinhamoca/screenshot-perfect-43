import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Suspense } from "react";
import { z } from "zod";
import { Inbox } from "@/components/copiloto/inbox";
import { Toaster } from "@/components/ui/sonner";
export const Route = createFileRoute("/")({
  validateSearch: z.object({
    tab: z.string().optional(),
    filter: z.string().optional(),
    q: z.string().optional(),
    chat: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Copiloto Zap — Seu espaço de conversa" },
      { name: "description", content: "Seu inbox pessoal. Menos ruído, mais conversa." },
      { property: "og:title", content: "Copiloto Zap" },
      { property: "og:description", content: "Seu inbox pessoal. Menos ruído, mais conversa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});
function Index() {
  return (
    <ClientOnly fallback={<div className="app-loading">Preparando seu espaço de conversa…</div>}>
      <Suspense fallback={<div className="app-loading">Carregando conversas…</div>}>
        <Inbox />
        <Toaster position="top-center" containerAriaLabel="Notificações" />
      </Suspense>
    </ClientOnly>
  );
}

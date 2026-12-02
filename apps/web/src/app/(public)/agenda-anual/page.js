import { Suspense } from "react";
import { PublicAgendaView } from "@/features/agenda/components/public/PublicAgendaView";

export const instant = false;

export const metadata = {
  title: "Agenda Anual",
  description: "Eventos da igreja ao longo do ano: cultos especiais, conferências e encontros.",
};

export default function PublicAgendaPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: "100dvh", backgroundColor: "#081020" }} />}>
      <PublicAgendaView />
    </Suspense>
  );
}

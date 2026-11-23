import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy } from "@/domain/caf";
import { AppShell } from "@/components/AppShell";
import { EmitirClient } from "./EmitirClient";

export default async function EmitirPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const cafs = await prisma.archivoCaf.findMany({
    where: { empresaId: session.empresaId },
    orderBy: [{ createdAt: "desc" }],
  });

  const cafSummaries = [33, 34, 39].map((tipo) => {
    const active = cafs.find((c) => c.tipoDte === tipo && c.estado === "ACTIVO");
    const match = active ?? cafs.find((c) => c.tipoDte === tipo);
    if (!match) {
      return { tipoDte: tipo, vigente: false, foliosDisponibles: 0 };
    }
    const health = CafPolicy.evaluate({
      folioDesde: match.folioDesde,
      folioHasta: match.folioHasta,
      folioActual: match.folioActual,
      fechaVencimiento: match.fechaVencimiento,
    });
    return {
      tipoDte: tipo,
      vigente: health.vigente,
      foliosDisponibles: health.foliosDisponibles,
      motivoBloqueo: health.motivoBloqueo,
    };
  });

  return (
    <AppShell user={session}>
      <EmitirClient cafSummaries={cafSummaries} />
    </AppShell>
  );
}

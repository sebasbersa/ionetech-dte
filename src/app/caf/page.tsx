import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy } from "@/domain/caf";
import { AppShell } from "@/components/AppShell";
import { CafClient } from "./CafClient";

export default async function CafPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.rol !== "ADMIN") redirect("/?denied=1");

  const cafs = await prisma.archivoCaf.findMany({
    where: { empresaId: session.empresaId },
    orderBy: [{ tipoDte: "asc" }, { createdAt: "desc" }],
  });

  const serialized = cafs.map((c) => ({
    id: c.id,
    tipoDte: c.tipoDte,
    folioDesde: c.folioDesde,
    folioHasta: c.folioHasta,
    folioActual: c.folioActual,
    fechaAutorizacion: c.fechaAutorizacion.toISOString(),
    fechaVencimiento: c.fechaVencimiento.toISOString(),
    sincronizadoApi: c.sincronizadoApi,
    health: CafPolicy.evaluate({
      folioDesde: c.folioDesde,
      folioHasta: c.folioHasta,
      folioActual: c.folioActual,
      fechaVencimiento: c.fechaVencimiento,
    }),
  }));

  return (
    <AppShell user={session}>
      <CafClient initialCafs={serialized} />
    </AppShell>
  );
}

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/AppShell";
import { HistorialClient } from "./HistorialClient";

export default async function HistorialPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const [empresa, documentos] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: session.empresaId } }),
    prisma.documentoTributario.findMany({
      where: { empresaId: session.empresaId },
      include: {
        cliente: true,
        detalles: { orderBy: { nroLinDet: "asc" } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 100,
    }),
  ]);

  const serializedDocs = documentos.map((d) => ({
    id: d.id,
    tipoDte: d.tipoDte,
    folio: d.folio,
    fechaEmision: d.fechaEmision.toISOString().slice(0, 10),
    mntNeto: d.mntNeto,
    mntExe: d.mntExe,
    tasaIva: d.tasaIva,
    iva: d.iva,
    mntTotal: d.mntTotal,
    estadoSii: d.estadoSii,
    trackId: d.trackId,
    esPrueba: d.esPrueba,
    tipoDocRef: d.tipoDocRef,
    folioRef: d.folioRef,
    codRef: d.codRef,
    razonRef: d.razonRef,
    cliente: d.cliente
      ? {
          rut: d.cliente.rut,
          razonSocial: d.cliente.razonSocial,
          giro: d.cliente.giro,
          direccion: d.cliente.direccion,
          comuna: d.cliente.comuna,
          ciudad: d.cliente.ciudad,
        }
      : null,
    detalles: d.detalles.map((det) => ({
      nroLinDet: det.nroLinDet,
      vlrCodigo: det.vlrCodigo,
      nmbItem: det.nmbItem,
      qtyItem: Number(det.qtyItem),
      unmdItem: det.unmdItem,
      prcItem: Number(det.prcItem),
      montoItem: det.montoItem,
    })),
  }));

  return (
    <AppShell user={session}>
      <HistorialClient
        empresa={
          empresa
            ? {
                rut: empresa.rut,
                razonSocial: empresa.razonSocial,
                giro: empresa.giro,
                direccion: empresa.direccion,
                comuna: empresa.comuna,
                ciudad: empresa.ciudad,
              }
            : null
        }
        initialDocs={serializedDocs}
      />
    </AppShell>
  );
}

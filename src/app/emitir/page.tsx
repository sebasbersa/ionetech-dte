import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy } from "@/domain/caf";
import { isSupportedDteType, type SupportedDteType } from "@/domain/dte";
import { cloneDteForEmission, type EmissionPrefill } from "@/domain/historial";
import { AppShell } from "@/components/AppShell";
import { EmitirClient } from "./EmitirClient";

export default async function EmitirPage({
  searchParams,
}: {
  searchParams: Promise<{ duplicar?: string; referenciar?: string; tipo?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;

  const [empresa, cafs, recentDtes, clientes] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: session.empresaId } }),
    prisma.archivoCaf.findMany({
      where: { empresaId: session.empresaId },
      orderBy: [{ createdAt: "desc" }],
    }),
    prisma.documentoTributario.findMany({
      where: { empresaId: session.empresaId },
      include: { cliente: true, detalles: { orderBy: { nroLinDet: "asc" } } },
      orderBy: [{ createdAt: "desc" }],
      take: 25,
    }),
    prisma.clienteReceptor.findMany({
      where: { empresaId: session.empresaId },
      orderBy: { razonSocial: "asc" },
      take: 50,
    }),
  ]);

  let initialPrefill: EmissionPrefill | null = null;
  let prefillNotice: string | null = null;

  const targetId = params.referenciar || params.duplicar;
  if (targetId) {
    const sourceDoc = await prisma.documentoTributario.findFirst({
      where: { id: targetId, empresaId: session.empresaId },
      include: { cliente: true, detalles: { orderBy: { nroLinDet: "asc" } } },
    });

    if (sourceDoc) {
      const requestedTipo = Number(params.tipo);
      const targetTipo: SupportedDteType | undefined =
        params.referenciar && (requestedTipo === 56 || requestedTipo === 61)
          ? requestedTipo
          : params.referenciar
            ? 61
            : isSupportedDteType(sourceDoc.tipoDte)
              ? sourceDoc.tipoDte
              : 33;

      initialPrefill = cloneDteForEmission(
        {
          tipoDte: sourceDoc.tipoDte,
          folio: sourceDoc.folio,
          fechaEmision: sourceDoc.fechaEmision,
          formaPago: sourceDoc.formaPago,
          cliente: sourceDoc.cliente,
          detalles: sourceDoc.detalles.map((d) => ({
            vlrCodigo: d.vlrCodigo,
            nmbItem: d.nmbItem,
            dscItem: d.dscItem,
            qtyItem: Number(d.qtyItem),
            unmdItem: d.unmdItem,
            prcItem: Number(d.prcItem),
          })),
        },
        { targetTipoDte: targetTipo }
      );

      prefillNotice = params.referenciar
        ? `Emitiendo ${targetTipo === 61 ? "Nota de Crédito (61)" : "Nota de Débito (56)"} en referencia al DTE Tipo ${sourceDoc.tipoDte} Folio #${sourceDoc.folio}`
        : `Duplicando datos desde DTE Tipo ${sourceDoc.tipoDte} Folio #${sourceDoc.folio}`;
    }
  }

  const cafSummaries = [33, 34, 39, 56, 61].map((tipo) => {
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

  const referenceOptions = recentDtes.map((d) => ({
    id: d.id,
    tipoDte: d.tipoDte,
    folio: d.folio,
    fechaEmision: d.fechaEmision.toISOString().slice(0, 10),
    razonSocial: d.cliente?.razonSocial ?? "Consumidor Final",
    mntTotal: d.mntTotal,
    cliente: d.cliente
      ? {
          rut: d.cliente.rut,
          razonSocial: d.cliente.razonSocial,
          giro: d.cliente.giro,
          correo: d.cliente.correo ?? "",
          direccion: d.cliente.direccion,
          comuna: d.cliente.comuna,
          ciudad: d.cliente.ciudad,
        }
      : null,
    detalles: d.detalles.map((det) => ({
      vlrCodigo: det.vlrCodigo ?? "",
      nmbItem: det.nmbItem,
      qtyItem: Number(det.qtyItem),
      unmdItem: det.unmdItem,
      prcItem: Number(det.prcItem),
    })),
  }));

  const frequentClients = clientes.map((c) => ({
    id: c.id,
    rut: c.rut,
    razonSocial: c.razonSocial,
    giro: c.giro,
    correo: c.correo ?? "",
    direccion: c.direccion,
    comuna: c.comuna,
    ciudad: c.ciudad,
  }));

  return (
    <AppShell user={session}>
      <EmitirClient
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
        cafSummaries={cafSummaries}
        initialPrefill={initialPrefill}
        prefillNotice={prefillNotice}
        referenceOptions={referenceOptions}
        frequentClients={frequentClients}
      />
    </AppShell>
  );
}

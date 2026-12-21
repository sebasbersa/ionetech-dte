import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { buildDteXmlDocument } from "@/domain/historial";
import { getIonetaxClient } from "@/services/ionetax-client";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await context.params;
  const documento = await prisma.documentoTributario.findFirst({
    where: {
      id,
      empresaId: session.empresaId,
    },
    include: {
      empresa: true,
      cliente: true,
      detalles: { orderBy: { nroLinDet: "asc" } },
    },
  });

  if (!documento) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }

  const headers = {
    "Content-Type": "application/xml; charset=utf-8",
    "Content-Disposition": `attachment; filename="DTE_${documento.tipoDte}_${documento.folio}.xml"`,
    "X-Content-Type-Options": "nosniff",
  };

  if (documento.apiDteId && process.env.IONETAX_MOCK_MODE === "false") {
    try {
      const apiClient = getIonetaxClient();
      const signedXml = await apiClient.obtenerXmlDte(documento.apiDteId);
      return new NextResponse(signedXml, { status: 200, headers });
    } catch (err) {
      console.error("Fallback a XML local por error en IoneTax XML:", err);
    }
  }

  const xml = buildDteXmlDocument({
    tipoDte: documento.tipoDte,
    folio: documento.folio,
    fechaEmision: documento.fechaEmision,
    formaPago: documento.formaPago,
    mntNeto: documento.mntNeto,
    mntExe: documento.mntExe,
    tasaIva: documento.tasaIva,
    iva: documento.iva,
    mntTotal: documento.mntTotal,
    trackId: documento.trackId,
    estadoSii: documento.estadoSii,
    tipoDocRef: documento.tipoDocRef,
    folioRef: documento.folioRef,
    fechaRef: documento.fechaRef,
    codRef: documento.codRef,
    razonRef: documento.razonRef,
    empresa: documento.empresa,
    cliente: documento.cliente,
    detalles: documento.detalles.map((d) => ({
      nroLinDet: d.nroLinDet,
      vlrCodigo: d.vlrCodigo,
      nmbItem: d.nmbItem,
      qtyItem: Number(d.qtyItem),
      unmdItem: d.unmdItem,
      prcItem: Number(d.prcItem),
      montoItem: d.montoItem,
    })),
  });

  return new NextResponse(xml, { status: 200, headers });
}

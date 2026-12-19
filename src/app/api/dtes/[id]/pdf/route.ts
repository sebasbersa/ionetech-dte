import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { generateDtePdfBuffer } from "@/lib/dte-pdf";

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

  const pdfBuffer = generateDtePdfBuffer({
    tipoDte: documento.tipoDte,
    folio: documento.folio,
    fechaEmision: documento.fechaEmision.toISOString().slice(0, 10),
    formaPago: documento.formaPago,
    mntNeto: documento.mntNeto,
    mntExe: documento.mntExe,
    tasaIva: documento.tasaIva,
    iva: documento.iva,
    mntTotal: documento.mntTotal,
    estadoSii: documento.estadoSii,
    trackId: documento.trackId,
    esPrueba: documento.esPrueba,
    tipoDocRef: documento.tipoDocRef,
    folioRef: documento.folioRef,
    fechaRef: documento.fechaRef ? documento.fechaRef.toISOString().slice(0, 10) : null,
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

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="DTE_${documento.tipoDte}_${documento.folio}.pdf"`,
    },
  });
}

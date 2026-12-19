import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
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
    select: {
      tipoDte: true,
      folio: true,
      apiDteId: true,
    },
  });

  if (!documento) {
    return NextResponse.json({ error: "Documento no encontrado" }, { status: 404 });
  }

  if (!documento.apiDteId) {
    return NextResponse.json(
      { error: "El documento no tiene un ID asociado en IoneTax API para obtener su PDF" },
      { status: 404 }
    );
  }

  try {
    const apiClient = getIonetaxClient();
    const pdfBytes = await apiClient.obtenerPdfDte(documento.apiDteId);

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="DTE_${documento.tipoDte}_${documento.folio}.pdf"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error al obtener PDF desde IoneTax API";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}

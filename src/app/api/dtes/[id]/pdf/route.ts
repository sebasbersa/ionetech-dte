import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getIonetaxClient, type PdfFormato } from "@/services/ionetax-client";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const formato: PdfFormato = searchParams.get("formato") === "termico" ? "termico" : "carta";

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
    const pdfBytes = await apiClient.obtenerPdfDte(documento.apiDteId, formato);

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="DTE_${documento.tipoDte}_${documento.folio}_${formato}.pdf"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("Error obtenerPdfDte:", err);
    return NextResponse.json(
      { error: "No se pudo obtener el PDF oficial desde IoneTax API" },
      { status: 502 }
    );
  }
}

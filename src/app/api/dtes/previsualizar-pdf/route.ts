import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { DtePayloadBuilder, isSupportedDteType } from "@/domain/dte";
import { getIonetaxClient, type PdfFormato } from "@/services/ionetax-client";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const formato: PdfFormato = searchParams.get("formato") === "termico" ? "termico" : "carta";

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  try {
    const rawTipo = Number(body.tipoDte);
    if (!isSupportedDteType(rawTipo)) {
      return NextResponse.json(
        { error: "Tipo de documento no soportado (use 33, 34, 39, 56 o 61)" },
        { status: 400 }
      );
    }

    const empresa = await prisma.empresa.findUnique({
      where: { id: session.empresaId },
      select: { rut: true },
    });
    if (!empresa) {
      return NextResponse.json({ error: "Empresa no encontrada" }, { status: 404 });
    }

    const todayLocal = new Date().toLocaleDateString("en-CA", {
      timeZone: "America/Santiago",
    });

    const isTesting = Boolean(body.isTesting);
    const payload = DtePayloadBuilder.build({
      rutEmisor: isTesting ? "11111111-1" : empresa.rut,
      tipoDte: rawTipo,
      fechaEmision: String(body.fechaEmision || todayLocal),
      formaPago: Number(body.formaPago ?? 1),
      glosaPago: body.glosaPago ? String(body.glosaPago) : undefined,
      isTesting,
      esExento: typeof body.esExento === "boolean" ? body.esExento : undefined,
      receptor: body.receptor as Parameters<typeof DtePayloadBuilder.build>[0]["receptor"],
      referencia: body.referencia as Parameters<typeof DtePayloadBuilder.build>[0]["referencia"],
      items: body.items as Parameters<typeof DtePayloadBuilder.build>[0]["items"],
    });

    const apiClient = getIonetaxClient();
    const pdfBytes = await apiClient.previsualizarPdfDte(payload, formato);

    return new NextResponse(pdfBytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="PREVISUALIZACION_DTE_${rawTipo}_${formato}.pdf"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("Error previsualizarPdfDte:", err);
    const message = err instanceof Error ? err.message : "Error al previsualizar PDF";
    const isClientError =
      message.includes("RUT") ||
      message.includes("obligatorio") ||
      message.includes("ítem") ||
      message.includes("inválid") ||
      message.includes("cantidad") ||
      message.includes("precio") ||
      message.includes("referencia") ||
      message.includes("Complete");
    return NextResponse.json(
      { error: isClientError ? message : "No se pudo obtener la previsualización PDF desde IoneTax API" },
      { status: isClientError ? 400 : 502 }
    );
  }
}

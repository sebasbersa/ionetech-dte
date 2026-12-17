import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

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

  return NextResponse.json({ ok: true, documento });
}

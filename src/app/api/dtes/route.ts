import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { buildHistorialFilter } from "@/domain/historial";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const filter = buildHistorialFilter({
    tipoDte: searchParams.get("tipoDte"),
    folio: searchParams.get("folio"),
    desde: searchParams.get("desde"),
    hasta: searchParams.get("hasta"),
    estado: searchParams.get("estado"),
    q: searchParams.get("q"),
  });

  const where: Prisma.DocumentoTributarioWhereInput = {
    empresaId: session.empresaId,
  };

  if (filter.tipoDte) where.tipoDte = filter.tipoDte;
  if (filter.folio) where.folio = filter.folio;
  if (filter.estadoSii) where.estadoSii = filter.estadoSii;
  if (filter.desde || filter.hasta) {
    where.fechaEmision = {};
    if (filter.desde) where.fechaEmision.gte = filter.desde;
    if (filter.hasta) where.fechaEmision.lte = filter.hasta;
  }
  if (filter.search) {
    const normalizedRutSearch = filter.search.replace(/\./g, "");
    where.cliente = {
      OR: [
        { rut: { contains: normalizedRutSearch, mode: "insensitive" } },
        { razonSocial: { contains: filter.search, mode: "insensitive" } },
      ],
    };
  }

  const documentos = await prisma.documentoTributario.findMany({
    where,
    include: {
      cliente: true,
      detalles: { orderBy: { nroLinDet: "asc" } },
    },
    orderBy: [{ createdAt: "desc" }],
    take: 100,
  });

  return NextResponse.json({ ok: true, documentos });
}

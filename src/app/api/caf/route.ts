import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy, CafXmlParser } from "@/domain/caf";
import { RutValidator } from "@/domain/rut";
import { getIonetaxClient } from "@/services/ionetax-client";

const CAF_PUBLIC_SELECT = {
  id: true,
  empresaId: true,
  tipoDte: true,
  folioDesde: true,
  folioHasta: true,
  folioActual: true,
  fechaAutorizacion: true,
  fechaVencimiento: true,
  estado: true,
  sincronizadoApi: true,
  createdAt: true,
} as const;

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    if (session.rol !== "ADMIN") {
      return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
    }

    const cafs = await prisma.archivoCaf.findMany({
      where: { empresaId: session.empresaId },
      select: CAF_PUBLIC_SELECT,
      orderBy: [{ tipoDte: "asc" }, { createdAt: "desc" }],
    });

    const enriched = cafs.map((caf) => ({
      ...caf,
      health: CafPolicy.evaluate({
        folioDesde: caf.folioDesde,
        folioHasta: caf.folioHasta,
        folioActual: caf.folioActual,
        fechaVencimiento: caf.fechaVencimiento,
      }),
    }));

    return NextResponse.json({ cafs: enriched });
  } catch (err) {
    console.error("CAF GET error:", err);
    return NextResponse.json({ error: "Error al obtener folios CAF" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json(
      { error: "Solo un Administrador puede cargar archivos CAF" },
      { status: 403 }
    );
  }

  try {
    const { xmlContenido } = await req.json();
    const parsed = CafXmlParser.parse(String(xmlContenido || ""));

    const empresa = await prisma.empresa.findUnique({
      where: { id: session.empresaId },
    });
    if (!empresa) {
      return NextResponse.json({ error: "Empresa no encontrada" }, { status: 404 });
    }

    if (RutValidator.normalize(empresa.rut) !== parsed.rutEmisor) {
      return NextResponse.json(
        {
          error: `El RUT del CAF (${parsed.rutEmisor}) no coincide con el RUT de la empresa (${empresa.rut})`,
        },
        { status: 400 }
      );
    }

    const health = CafPolicy.evaluate({
      folioDesde: parsed.folioDesde,
      folioHasta: parsed.folioHasta,
      folioActual: parsed.folioDesde,
      fechaVencimiento: parsed.fechaVencimiento,
    });

    if (health.vencidoPorFecha) {
      return NextResponse.json(
        { error: health.motivoBloqueo || "El archivo CAF ya se encuentra vencido" },
        { status: 400 }
      );
    }

    // Verificar solapamiento de rangos para el mismo tipo de DTE
    const overlapping = await prisma.archivoCaf.findFirst({
      where: {
        empresaId: empresa.id,
        tipoDte: parsed.tipoDte,
        folioDesde: { lte: parsed.folioHasta },
        folioHasta: { gte: parsed.folioDesde },
      },
    });
    if (overlapping) {
      return NextResponse.json(
        {
          error: `El rango ${parsed.folioDesde}-${parsed.folioHasta} se solapa con un CAF ya registrado (${overlapping.folioDesde}-${overlapping.folioHasta}).`,
        },
        { status: 400 }
      );
    }

    const apiClient = getIonetaxClient();
    const apiRes = await apiClient.cargarCaf(empresa.rut, String(xmlContenido));
    if (apiRes.estado !== 1) {
      return NextResponse.json(
        { error: apiRes.mensaje || "La API rechazó el archivo CAF" },
        { status: 502 }
      );
    }

    const created = await prisma.archivoCaf.create({
      data: {
        empresaId: empresa.id,
        tipoDte: parsed.tipoDte,
        folioDesde: parsed.folioDesde,
        folioHasta: parsed.folioHasta,
        folioActual: parsed.folioDesde,
        fechaAutorizacion: parsed.fechaAutorizacion,
        fechaVencimiento: parsed.fechaVencimiento,
        xmlContenido: String(xmlContenido),
        estado: "ACTIVO",
        sincronizadoApi: true,
      },
      select: CAF_PUBLIC_SELECT,
    });

    return NextResponse.json({ ok: true, caf: created });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Error procesando archivo CAF";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

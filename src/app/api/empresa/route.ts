import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { RutValidator } from "@/domain/rut";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const empresa = await prisma.empresa.findUnique({
    where: { id: session.empresaId },
  });
  return NextResponse.json({ empresa });
}

export async function PUT(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json(
      { error: "Solo un Administrador puede modificar los datos de la empresa" },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const { rut, razonSocial, giro, direccion, comuna, ciudad, acteco } = body;

    if (!rut || !razonSocial || !giro || !direccion || !comuna || !ciudad) {
      return NextResponse.json(
        { error: "Todos los campos tributarios obligatorios deben estar completos" },
        { status: 400 }
      );
    }

    if (!RutValidator.isValid(rut)) {
      return NextResponse.json(
        { error: "El RUT ingresado no es válido según el algoritmo Módulo 11" },
        { status: 400 }
      );
    }

    const updated = await prisma.empresa.update({
      where: { id: session.empresaId },
      data: {
        rut: RutValidator.normalize(rut),
        razonSocial: String(razonSocial).trim(),
        giro: String(giro).trim(),
        direccion: String(direccion).trim(),
        comuna: String(comuna).trim(),
        ciudad: String(ciudad).trim(),
        acteco: acteco ? String(acteco).trim() : null,
      },
    });

    return NextResponse.json({ ok: true, empresa: updated });
  } catch (err) {
    console.error("Empresa PUT error:", err);
    return NextResponse.json({ error: "No se pudo actualizar la empresa" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { RutValidator } from "@/domain/rut";

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const normalizedRut = q.replace(/\./g, "");

  const clientes = await prisma.clienteReceptor.findMany({
    where: {
      empresaId: session.empresaId,
      ...(q
        ? {
            OR: [
              { rut: { contains: normalizedRut, mode: "insensitive" } },
              { razonSocial: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      _count: { select: { documentos: true } },
    },
    orderBy: { razonSocial: "asc" },
  });

  return NextResponse.json({ ok: true, clientes });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: {
    rut?: string;
    razonSocial?: string;
    giro?: string;
    direccion?: string;
    comuna?: string;
    ciudad?: string;
    correo?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const rawRut = String(body.rut || "").trim();
  if (!RutValidator.isValid(rawRut)) {
    return NextResponse.json({ error: "RUT de cliente inválido" }, { status: 400 });
  }
  const rut = RutValidator.normalize(rawRut);
  const razonSocial = String(body.razonSocial || "").trim();
  const giro = String(body.giro || "").trim();
  const direccion = String(body.direccion || "").trim();
  const comuna = String(body.comuna || "").trim();
  const ciudad = String(body.ciudad || "").trim();
  const correo = String(body.correo || "").trim() || null;

  if (!razonSocial || !giro || !direccion || !comuna || !ciudad) {
    return NextResponse.json(
      { error: "Complete razón social, giro, dirección, comuna y ciudad" },
      { status: 400 }
    );
  }
  if (razonSocial.length > 150 || giro.length > 150 || direccion.length > 150) {
    return NextResponse.json(
      { error: "Razón social, giro y dirección admiten máximo 150 caracteres" },
      { status: 400 }
    );
  }
  if (comuna.length > 80 || ciudad.length > 80) {
    return NextResponse.json(
      { error: "Comuna y ciudad admiten máximo 80 caracteres" },
      { status: 400 }
    );
  }
  if (correo && (correo.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))) {
    return NextResponse.json(
      { error: "Correo electrónico inválido (máx. 120 caracteres)" },
      { status: 400 }
    );
  }

  try {
    const cliente = await prisma.clienteReceptor.create({
      data: {
        empresaId: session.empresaId,
        rut,
        razonSocial,
        giro,
        direccion,
        comuna,
        ciudad,
        correo,
      },
      include: {
        _count: { select: { documentos: true } },
      },
    });
    return NextResponse.json({ ok: true, cliente }, { status: 201 });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
      return NextResponse.json(
        { error: "Ya existe un cliente registrado con ese RUT" },
        { status: 409 }
      );
    }
    throw err;
  }
}

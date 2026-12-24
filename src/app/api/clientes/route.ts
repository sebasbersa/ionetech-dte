import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { validateClienteEmail, validateClienteFieldLength } from "@/domain/cliente";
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
  const lengthChecks: Array<["razonSocial" | "giro" | "direccion" | "comuna" | "ciudad", string]> = [
    ["razonSocial", razonSocial],
    ["giro", giro],
    ["direccion", direccion],
    ["comuna", comuna],
    ["ciudad", ciudad],
  ];
  for (const [field, value] of lengthChecks) {
    const lenErr = validateClienteFieldLength(field, value);
    if (lenErr) {
      return NextResponse.json({ error: lenErr }, { status: 400 });
    }
  }
  if (correo) {
    const emailErr = validateClienteEmail(correo);
    if (emailErr) {
      return NextResponse.json({ error: emailErr }, { status: 400 });
    }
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
    if (err && typeof err === "object" && "code" in err) {
      if (err.code === "P2002") {
        return NextResponse.json(
          { error: "Ya existe un cliente registrado con ese RUT" },
          { status: 409 }
        );
      }
      if (err.code === "P2000") {
        return NextResponse.json(
          { error: "Uno o más campos exceden el largo máximo permitido" },
          { status: 400 }
        );
      }
    }
    throw err;
  }
}

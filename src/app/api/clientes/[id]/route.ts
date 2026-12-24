import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { validateClienteEmail, validateClienteFieldLength } from "@/domain/cliente";
import { RutValidator } from "@/domain/rut";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await context.params;
  const target = await prisma.clienteReceptor.findFirst({
    where: { id, empresaId: session.empresaId },
  });

  if (!target) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  let body: {
    rut?: string;
    razonSocial?: string;
    giro?: string;
    direccion?: string;
    comuna?: string;
    ciudad?: string;
    correo?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const data: {
    rut?: string;
    razonSocial?: string;
    giro?: string;
    direccion?: string;
    comuna?: string;
    ciudad?: string;
    correo?: string | null;
  } = {};

  if (body.rut !== undefined) {
    const rawRut = String(body.rut).trim();
    if (!RutValidator.isValid(rawRut)) {
      return NextResponse.json({ error: "RUT de cliente inválido" }, { status: 400 });
    }
    const rut = RutValidator.normalize(rawRut);
    if (rut !== target.rut) {
      const conflict = await prisma.clienteReceptor.findUnique({
        where: { empresaId_rut: { empresaId: session.empresaId, rut } },
      });
      if (conflict) {
        return NextResponse.json(
          { error: "Ya existe otro cliente con ese RUT" },
          { status: 409 }
        );
      }
    }
    data.rut = rut;
  }

  for (const field of ["razonSocial", "giro", "direccion", "comuna", "ciudad"] as const) {
    if (body[field] !== undefined) {
      const value = String(body[field]).trim();
      if (!value) {
        return NextResponse.json(
          { error: `El campo ${field} no puede estar vacío` },
          { status: 400 }
        );
      }
      const lenErr = validateClienteFieldLength(field, value);
      if (lenErr) {
        return NextResponse.json({ error: lenErr }, { status: 400 });
      }
      data[field] = value;
    }
  }

  if (body.correo !== undefined) {
    const correo = body.correo ? String(body.correo).trim() : "";
    if (correo) {
      const emailErr = validateClienteEmail(correo);
      if (emailErr) {
        return NextResponse.json({ error: emailErr }, { status: 400 });
      }
      data.correo = correo;
    } else {
      data.correo = null;
    }
  }

  try {
    const updated = await prisma.clienteReceptor.update({
      where: { id: target.id },
      data,
      include: {
        _count: { select: { documentos: true } },
      },
    });

    return NextResponse.json({ ok: true, cliente: updated });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err) {
      if (err.code === "P2002") {
        return NextResponse.json(
          { error: "Ya existe otro cliente con ese RUT" },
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

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { id } = await context.params;
  const target = await prisma.clienteReceptor.findFirst({
    where: { id, empresaId: session.empresaId },
    include: { _count: { select: { documentos: true } } },
  });

  if (!target) {
    return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
  }

  if (target._count.documentos > 0) {
    return NextResponse.json(
      {
        error: `No se puede eliminar porque tiene ${target._count.documentos} DTE(s) asociado(s). Puedes editar sus datos.`,
      },
      { status: 409 }
    );
  }

  await prisma.clienteReceptor.delete({ where: { id: target.id } });
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, getSession } from "@/lib/session";
import { validatePasswordStrength, type UserRole } from "@/domain/auth";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const { id } = await context.params;
  const target = await prisma.usuario.findFirst({
    where: { id, empresaId: session.empresaId },
  });

  if (!target) {
    return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
  }

  let body: { nombre?: string; rol?: string; activo?: boolean; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const data: {
    nombre?: string;
    rol?: UserRole;
    activo?: boolean;
    passwordHash?: string;
    tokenVersion?: { increment: number };
  } = {};

  if (body.nombre !== undefined) {
    const nombre = String(body.nombre).trim();
    if (!nombre || nombre.length > 100) {
      return NextResponse.json({ error: "Nombre inválido (máx. 100 caracteres)" }, { status: 400 });
    }
    data.nombre = nombre;
  }

  if (body.rol !== undefined) {
    if (body.rol !== "ADMIN" && body.rol !== "EMISOR") {
      return NextResponse.json({ error: "Rol inválido (use ADMIN o EMISOR)" }, { status: 400 });
    }
    if (target.id === session.userId && body.rol !== "ADMIN") {
      return NextResponse.json(
        { error: "No puedes quitarte el rol de administrador a ti mismo" },
        { status: 400 }
      );
    }
    data.rol = body.rol;
  }

  if (body.activo !== undefined) {
    if (target.id === session.userId && body.activo === false) {
      return NextResponse.json(
        { error: "No puedes deshabilitar tu propio usuario" },
        { status: 400 }
      );
    }
    data.activo = Boolean(body.activo);
  }

  if (body.newPassword !== undefined && body.newPassword !== "") {
    const pwdError = validatePasswordStrength(String(body.newPassword));
    if (pwdError) {
      return NextResponse.json({ error: pwdError }, { status: 400 });
    }
    data.passwordHash = await bcrypt.hash(String(body.newPassword), 10);
    data.tokenVersion = { increment: 1 };
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const removingAdmin =
        target.rol === "ADMIN" &&
        target.activo &&
        (data.rol === "EMISOR" || data.activo === false);
      if (removingAdmin) {
        const activeAdmins = await tx.usuario.count({
          where: {
            empresaId: session.empresaId,
            rol: "ADMIN",
            activo: true,
            id: { not: target.id },
          },
        });
        if (activeAdmins === 0) {
          throw new Error("LAST_ADMIN");
        }
      }

      return tx.usuario.update({
        where: { id: target.id },
        data,
        select: {
          id: true,
          empresaId: true,
          nombre: true,
          email: true,
          rol: true,
          activo: true,
          tokenVersion: true,
          createdAt: true,
        },
      });
    });

    if (updated.id === session.userId && data.tokenVersion) {
      await createSessionCookie({
        userId: updated.id,
        empresaId: updated.empresaId,
        email: updated.email,
        nombre: updated.nombre,
        rol: updated.rol,
        tokenVersion: updated.tokenVersion,
      });
    }

    const { tokenVersion: _tv, empresaId: _emp, ...publicUsuario } = updated;
    void _tv;
    void _emp;
    return NextResponse.json({ ok: true, usuario: publicUsuario });
  } catch (err) {
    if (err instanceof Error && err.message === "LAST_ADMIN") {
      return NextResponse.json(
        { error: "Debe existir al menos un usuario ADMIN activo" },
        { status: 400 }
      );
    }
    throw err;
  }
}

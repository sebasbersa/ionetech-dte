import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionCookie, getSession } from "@/lib/session";
import { validatePasswordStrength } from "@/domain/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let body: { currentPassword?: string; newPassword?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const currentPassword = String(body.currentPassword || "");
  const newPassword = String(body.newPassword || "");

  if (!currentPassword) {
    return NextResponse.json({ error: "Debes ingresar tu contraseña actual" }, { status: 400 });
  }

  const pwdError = validatePasswordStrength(newPassword);
  if (pwdError) {
    return NextResponse.json({ error: pwdError }, { status: 400 });
  }

  if (currentPassword === newPassword) {
    return NextResponse.json(
      { error: "La nueva contraseña debe ser distinta a la actual" },
      { status: 400 }
    );
  }

  const user = await prisma.usuario.findUnique({
    where: { id: session.userId },
  });

  if (!user || !user.activo) {
    return NextResponse.json({ error: "Usuario no disponible" }, { status: 404 });
  }

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    return NextResponse.json({ error: "La contraseña actual es incorrecta" }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const updated = await prisma.usuario.update({
    where: { id: user.id },
    data: {
      passwordHash,
      tokenVersion: { increment: 1 },
    },
    select: {
      id: true,
      empresaId: true,
      email: true,
      nombre: true,
      rol: true,
      tokenVersion: true,
    },
  });

  await createSessionCookie({
    userId: updated.id,
    empresaId: updated.empresaId,
    email: updated.email,
    nombre: updated.nombre,
    rol: updated.rol,
    tokenVersion: updated.tokenVersion,
  });

  return NextResponse.json({ ok: true, mensaje: "Contraseña actualizada correctamente" });
}

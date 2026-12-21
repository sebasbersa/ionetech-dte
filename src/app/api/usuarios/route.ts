import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { validatePasswordStrength, type UserRole } from "@/domain/auth";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  const usuarios = await prisma.usuario.findMany({
    where: { empresaId: session.empresaId },
    select: {
      id: true,
      nombre: true,
      email: true,
      rol: true,
      activo: true,
      createdAt: true,
    },
    orderBy: [{ activo: "desc" }, { nombre: "asc" }],
  });

  return NextResponse.json({ ok: true, usuarios });
}

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (session.rol !== "ADMIN") {
    return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
  }

  let body: { nombre?: string; email?: string; rol?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const nombre = String(body.nombre || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const rol = body.rol === "ADMIN" ? "ADMIN" : body.rol === "EMISOR" ? "EMISOR" : null;
  const password = String(body.password || "");

  if (!nombre || nombre.length > 100) {
    return NextResponse.json({ error: "Ingrese un nombre válido (máx. 100 caracteres)" }, { status: 400 });
  }
  if (!email || email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "Ingrese un correo electrónico válido (máx. 120 caracteres)" },
      { status: 400 }
    );
  }
  if (!rol) {
    return NextResponse.json({ error: "Rol inválido (use ADMIN o EMISOR)" }, { status: 400 });
  }
  const pwdError = validatePasswordStrength(password);
  if (pwdError) {
    return NextResponse.json({ error: pwdError }, { status: 400 });
  }

  const existing = await prisma.usuario.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Ya existe un usuario con ese correo" }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const usuario = await prisma.usuario.create({
      data: {
        empresaId: session.empresaId,
        nombre,
        email,
        passwordHash,
        rol: rol as UserRole,
        activo: true,
      },
      select: {
        id: true,
        nombre: true,
        email: true,
        rol: true,
        activo: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ ok: true, usuario }, { status: 201 });
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && err.code === "P2002") {
      return NextResponse.json({ error: "Ya existe un usuario con ese correo" }, { status: 409 });
    }
    throw err;
  }
}

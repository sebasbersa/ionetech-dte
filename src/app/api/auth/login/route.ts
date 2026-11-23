import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/session";

export async function POST(req: Request) {
  let body: { email?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Formato de solicitud inválido" }, { status: 400 });
  }

  try {
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Debe ingresar correo y contraseña" },
        { status: 400 }
      );
    }

    const user = await prisma.usuario.findUnique({
      where: { email: String(email).trim().toLowerCase() },
    });

    if (!user || !user.activo) {
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401 }
      );
    }

    await createSessionCookie({
      userId: user.id,
      empresaId: user.empresaId,
      email: user.email,
      nombre: user.nombre,
      rol: user.rol,
    });

    return NextResponse.json({
      ok: true,
      usuario: {
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

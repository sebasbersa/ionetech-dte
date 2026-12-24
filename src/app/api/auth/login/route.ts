import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSessionCookie } from "@/lib/session";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  registerLoginFailure,
} from "@/lib/rate-limit";

function getClientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim() || "unknown";
  }
  return req.headers.get("x-real-ip")?.trim() || "local";
}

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

    const normalizedEmail = String(email).trim().toLowerCase();
    const rateLimitKey = `${getClientIp(req)}:${normalizedEmail}`;
    const limitStatus = checkLoginRateLimit(rateLimitKey);
    if (!limitStatus.allowed) {
      return NextResponse.json(
        { error: "Demasiados intentos fallidos. Intenta nuevamente más tarde." },
        {
          status: 429,
          headers: { "Retry-After": String(limitStatus.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.usuario.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.activo) {
      registerLoginFailure(rateLimitKey);
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401 }
      );
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      registerLoginFailure(rateLimitKey);
      return NextResponse.json(
        { error: "Credenciales inválidas" },
        { status: 401 }
      );
    }

    clearLoginRateLimit(rateLimitKey);

    await createSessionCookie({
      userId: user.id,
      empresaId: user.empresaId,
      email: user.email,
      nombre: user.nombre,
      rol: user.rol,
      tokenVersion: user.tokenVersion,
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

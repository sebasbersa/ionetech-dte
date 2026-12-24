import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import type { UserRole } from "@/domain/auth";

export interface SessionPayload {
  userId: string;
  empresaId: string;
  email: string;
  nombre: string;
  rol: UserRole;
  tokenVersion: number;
}

const COOKIE_NAME = "ionetech_session";

function getSessionSecret(): Uint8Array {
  const envSecret = process.env.SESSION_SECRET;
  if (!envSecret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET es obligatorio en producción");
    }
    return new TextEncoder().encode("ionetech-dte-session-secret-key-2026-dev-only");
  }
  return new TextEncoder().encode(envSecret);
}

export async function createSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("60m") // RNF_04: expira tras 60 minutos
    .sign(getSessionSecret());

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_COOKIE !== "true",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    const userId = String(payload.userId);
    const dbUser = await prisma.usuario.findUnique({
      where: { id: userId },
      select: {
        id: true,
        empresaId: true,
        email: true,
        nombre: true,
        rol: true,
        activo: true,
        tokenVersion: true,
      },
    });
    if (!dbUser || !dbUser.activo) {
      return null;
    }
    const jwtVersion = Number(payload.tokenVersion ?? 0);
    if (jwtVersion !== dbUser.tokenVersion) {
      return null;
    }
    return {
      userId: dbUser.id,
      empresaId: dbUser.empresaId,
      email: dbUser.email,
      nombre: dbUser.nombre,
      rol: dbUser.rol as UserRole,
      tokenVersion: dbUser.tokenVersion,
    };
  } catch {
    return null;
  }
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

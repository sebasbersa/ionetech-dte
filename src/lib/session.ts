import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@/domain/auth";

export interface SessionPayload {
  userId: string;
  empresaId: string;
  email: string;
  nombre: string;
  rol: UserRole;
}

const COOKIE_NAME = "ionetech_session";
const SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET || "ionetech-dte-session-secret-key-2026-dev-only"
);

export async function createSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("60m") // RNF_04: expira tras 60 minutos
    .sign(SECRET);

  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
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
    const { payload } = await jwtVerify(token, SECRET);
    return {
      userId: String(payload.userId),
      empresaId: String(payload.empresaId),
      email: String(payload.email),
      nombre: String(payload.nombre),
      rol: payload.rol as UserRole,
    };
  } catch {
    return null;
  }
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { RoleGuard, type UserRole } from "@/domain/auth";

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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    pathname === "/icon.png" ||
    pathname === "/logo-ionetech-cuadrado.png" ||
    pathname === "/logo-ionetech.png"
  ) {
    return NextResponse.next();
  }

  const isApi = pathname.startsWith("/api/");
  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    if (isApi) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const { payload } = await jwtVerify(token, getSessionSecret());
    const rol = payload.rol as UserRole;

    if (!RoleGuard.canAccess(rol, pathname)) {
      if (isApi) {
        return NextResponse.json({ error: "Acceso denegado" }, { status: 403 });
      }
      return NextResponse.redirect(new URL("/?denied=1", request.url));
    }

    return NextResponse.next();
  } catch {
    if (isApi) {
      const res = NextResponse.json({ error: "Sesión expirada" }, { status: 401 });
      res.cookies.delete(COOKIE_NAME);
      return res;
    }
    const res = NextResponse.redirect(new URL("/login", request.url));
    res.cookies.delete(COOKIE_NAME);
    return res;
  }
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico$|icon\\.png$|logo-ionetech-cuadrado\\.png$|logo-ionetech\\.png$).*)",
  ],
};

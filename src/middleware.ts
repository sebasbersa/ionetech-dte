import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { RoleGuard, type UserRole } from "@/domain/auth";

const COOKIE_NAME = "ionetech_session";
const SECRET = new TextEncoder().encode(
  process.env.SESSION_SECRET || "ionetech-dte-session-secret-key-2026-dev-only"
);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico"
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
    const { payload } = await jwtVerify(token, SECRET);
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

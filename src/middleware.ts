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

  const token = request.cookies.get(COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const { payload } = await jwtVerify(token, SECRET);
    const rol = payload.rol as UserRole;

    if (!RoleGuard.canAccess(rol, pathname)) {
      return NextResponse.redirect(new URL("/?denied=1", request.url));
    }

    return NextResponse.next();
  } catch {
    return NextResponse.redirect(new URL("/login", request.url));
  }
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

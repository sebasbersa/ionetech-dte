export type UserRole = "ADMIN" | "EMISOR";

/**
 * Reglas de autorización por rol de usuario (RF_01).
 * Principio SOLID (S - Single Responsibility & O - Open/Closed):
 * Centraliza las políticas de acceso por ruta sin acoplarlas a la UI.
 */
const ADMIN_ONLY_PREFIXES = [
  "/empresa",
  "/caf",
  "/certificados",
  "/usuarios",
  "/api/empresa",
  "/api/caf",
  "/api/certificados",
  "/api/usuarios",
];
const AUTHENTICATED_PREFIXES = [
  "/",
  "/emitir",
  "/historial",
  "/clientes",
  "/perfil",
  "/api/dtes",
  "/api/clientes",
  "/api/perfil",
];

export function validatePasswordStrength(password: string): string | null {
  if (typeof password !== "string" || password.length < 8) {
    return "La contraseña debe tener al menos 8 caracteres";
  }
  if (password.length > 128) {
    return "La contraseña no puede superar los 128 caracteres";
  }
  return null;
}

export class RoleGuard {
  /**
   * Verifica si un rol puede acceder a una ruta determinada de la aplicación o API.
   * El rol ADMIN posee acceso total (incluyendo emisión y configuración);
   * el rol EMISOR solo accede a rutas operativas de emisión, historial y su perfil.
   */
  static canAccess(role: UserRole, pathname: string): boolean {
    if (role === "ADMIN") {
      return true;
    }

    const isRestricted = ADMIN_ONLY_PREFIXES.some((prefix) =>
      pathname.startsWith(prefix)
    );
    if (isRestricted) {
      return false;
    }

    return AUTHENTICATED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
  }
}

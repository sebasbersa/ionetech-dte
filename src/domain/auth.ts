export type UserRole = "ADMIN" | "EMISOR";

/**
 * Reglas de autorización por rol de usuario (RF_01).
 * Principio SOLID (S - Single Responsibility & O - Open/Closed):
 * Centraliza las políticas de acceso por ruta sin acoplarlas a la UI.
 */
const ADMIN_ONLY_PREFIXES = ["/empresa", "/caf", "/usuarios", "/api/empresa", "/api/caf"];
const AUTHENTICATED_PREFIXES = ["/", "/emitir", "/historial", "/api/dtes"];

export class RoleGuard {
  /**
   * Verifica si un rol puede acceder a una ruta determinada de la aplicación o API.
   * El rol ADMIN posee acceso total (incluyendo emisión y configuración);
   * el rol EMISOR solo accede a rutas operativas de emisión e historial.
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

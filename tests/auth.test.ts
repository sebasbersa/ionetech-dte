import { describe, it, expect } from "vitest";
import { RoleGuard, validatePasswordStrength } from "@/domain/auth";

describe("RoleGuard (Control de Acceso - RF_01)", () => {
  it("permite al rol ADMIN acceder a configuración, CAF, usuarios, perfil y emisión", () => {
    expect(RoleGuard.canAccess("ADMIN", "/")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/empresa")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/caf")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/certificados")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/api/certificados")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/usuarios")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/api/usuarios")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/perfil")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/api/perfil/password")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/emitir")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/api/caf")).toBe(true);
  });

  it("permite al rol EMISOR acceder a emisión, historial, clientes y cambio de su propia clave", () => {
    expect(RoleGuard.canAccess("EMISOR", "/")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/emitir")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/historial")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/clientes")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/api/clientes")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/perfil")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/api/perfil/password")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/api/dtes/emitir")).toBe(true);
  });

  it("bloquea al rol EMISOR el acceso a rutas de configuración, CAF y gestión de usuarios", () => {
    expect(RoleGuard.canAccess("EMISOR", "/empresa")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/caf")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/certificados")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/certificados")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/usuarios")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/usuarios")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/usuarios/123")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/caf")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/empresa")).toBe(false);
  });

  it("valida la longitud mínima y máxima de contraseñas", () => {
    expect(validatePasswordStrength("1234567")).toMatch(/8 caracteres/);
    expect(validatePasswordStrength("a".repeat(129))).toMatch(/128 caracteres/);
    expect(validatePasswordStrength("ClaveSegura2026!")).toBeNull();
  });
});

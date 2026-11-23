import { describe, it, expect } from "vitest";
import { RoleGuard } from "@/domain/auth";

describe("RoleGuard (Control de Acceso - RF_01)", () => {
  it("permite al rol ADMIN acceder a configuración, CAF y emisión", () => {
    expect(RoleGuard.canAccess("ADMIN", "/")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/empresa")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/caf")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/emitir")).toBe(true);
    expect(RoleGuard.canAccess("ADMIN", "/api/caf")).toBe(true);
  });

  it("permite al rol EMISOR acceder a emisión e historial", () => {
    expect(RoleGuard.canAccess("EMISOR", "/")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/emitir")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/historial")).toBe(true);
    expect(RoleGuard.canAccess("EMISOR", "/api/dtes/emitir")).toBe(true);
  });

  it("bloquea al rol EMISOR el acceso a rutas de configuración y CAF", () => {
    expect(RoleGuard.canAccess("EMISOR", "/empresa")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/caf")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/usuarios")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/caf")).toBe(false);
    expect(RoleGuard.canAccess("EMISOR", "/api/empresa")).toBe(false);
  });
});

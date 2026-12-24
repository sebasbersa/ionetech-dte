import { describe, it, expect, beforeEach } from "vitest";
import { parseIsoCalendarDate } from "@/domain/date";
import { validateClienteEmail, validateClienteFieldLength } from "@/domain/cliente";
import {
  _resetRateLimitStoreForTests,
  checkLoginRateLimit,
  clearLoginRateLimit,
  registerLoginFailure,
} from "@/lib/rate-limit";

describe("parseIsoCalendarDate", () => {
  it("acepta fechas calendario reales y rechaza imposibles o mal formateadas", () => {
    expect(parseIsoCalendarDate("2026-12-24")?.toISOString()).toBe("2026-12-24T00:00:00.000Z");
    expect(parseIsoCalendarDate("2024-02-29")?.toISOString()).toBe("2024-02-29T00:00:00.000Z");
    expect(parseIsoCalendarDate("2026-02-29")).toBeNull();
    expect(parseIsoCalendarDate("2026-04-31")).toBeNull();
    expect(parseIsoCalendarDate("2026-99-99")).toBeNull();
    expect(parseIsoCalendarDate("24-12-2026")).toBeNull();
    expect(parseIsoCalendarDate("")).toBeNull();
  });
});

describe("Validaciones compartidas de Cliente", () => {
  it("valida límites VarChar del esquema Prisma", () => {
    expect(validateClienteFieldLength("razonSocial", "A".repeat(150))).toBeNull();
    expect(validateClienteFieldLength("razonSocial", "A".repeat(151))).toContain("150");
    expect(validateClienteFieldLength("comuna", "S".repeat(80))).toBeNull();
    expect(validateClienteFieldLength("comuna", "S".repeat(81))).toContain("80");
    expect(validateClienteFieldLength("ciudad", "C".repeat(81))).toContain("80");
  });

  it("valida formato y largo máximo de correo electrónico", () => {
    expect(validateClienteEmail("contacto@ionetech.cl")).toBeNull();
    expect(validateClienteEmail("correo-invalido-sin-arroba")).toContain("inválido");
    expect(validateClienteEmail(`${"a".repeat(115)}@x.cl`)).toBeNull();
    expect(validateClienteEmail(`${"a".repeat(116)}@x.cl`)).toContain("inválido");
  });
});

describe("Rate limiting de Login", () => {
  beforeEach(() => {
    _resetRateLimitStoreForTests();
  });

  it("bloquea al superar 5 intentos fallidos y se libera al expirar o limpiar", () => {
    const key = "127.0.0.1:test@ionetech.cl";
    const t0 = 1_000_000;

    for (let i = 0; i < 5; i++) {
      expect(checkLoginRateLimit(key, { now: t0 + i }).allowed).toBe(true);
      registerLoginFailure(key, { now: t0 + i });
    }

    const blocked = checkLoginRateLimit(key, { now: t0 + 1000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Expira tras 15 minutos
    expect(checkLoginRateLimit(key, { now: t0 + 15 * 60 * 1000 + 10 }).allowed).toBe(true);

    // Se limpia tras login exitoso
    registerLoginFailure(key, { now: t0 });
    clearLoginRateLimit(key);
    expect(checkLoginRateLimit(key, { now: t0 }).remaining).toBe(5);
  });
});

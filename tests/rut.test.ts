import { describe, it, expect } from "vitest";
import { RutValidator } from "@/domain/rut";

describe("RutValidator (Módulo 11 - RF_02)", () => {
  it("normaliza un RUT eliminando puntos y dejando guion", () => {
    expect(RutValidator.normalize("77.262.356-9")).toBe("77262356-9");
    expect(RutValidator.normalize("19.033.897-k")).toBe("19033897-K");
  });

  it("valida correctamente RUTs chilenos válidos (incluyendo dígito K y 0)", () => {
    expect(RutValidator.isValid("11111111-1")).toBe(true);
    expect(RutValidator.isValid("77262356-9")).toBe(true);
    expect(RutValidator.isValid("76.192.083-9")).toBe(true);
    expect(RutValidator.isValid("19033897-5")).toBe(true);
  });

  it("rechaza RUTs con dígito verificador incorrecto o formato inválido", () => {
    expect(RutValidator.isValid("77262356-0")).toBe(false);
    expect(RutValidator.isValid("12345-6")).toBe(false);
    expect(RutValidator.isValid("")).toBe(false);
  });

  it("formatea correctamente un RUT para visualización", () => {
    expect(RutValidator.formatDisplay("77262356-9")).toBe("77.262.356-9");
  });
});

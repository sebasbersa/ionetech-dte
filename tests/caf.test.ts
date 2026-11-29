import { describe, it, expect } from "vitest";
import { CafPolicy, CafXmlParser } from "@/domain/caf";

const VALID_CAF_XML = `
<AUTORIZACION>
  <CAF version="1.0">
    <DA>
      <RE>11111111-1</RE>
      <RS>IONETECH SPA</RS>
      <TD>33</TD>
      <RNG><D>100</D><H>200</H></RNG>
      <FA>2026-10-01</FA>
    </DA>
  </CAF>
</AUTORIZACION>`;

describe("CafXmlParser & CafPolicy (Control de CAF - RF_07 / RF_08)", () => {
  it("parsea correctamente un archivo CAF XML oficial del SII", () => {
    const parsed = CafXmlParser.parse(VALID_CAF_XML);
    expect(parsed.rutEmisor).toBe("11111111-1");
    expect(parsed.tipoDte).toBe(33);
    expect(parsed.folioDesde).toBe(100);
    expect(parsed.folioHasta).toBe(200);
    expect(parsed.fechaAutorizacion.toISOString().slice(0, 10)).toBe("2026-10-01");
  });

  it("rechaza un XML inválido o sin bloque <DA>", () => {
    expect(() => CafXmlParser.parse("<INVALIDO></INVALIDO>")).toThrow();
  });

  it("bloquea emisión cuando la fecha de vencimiento del CAF ya expiró", () => {
    const status = CafPolicy.evaluate(
      {
        folioDesde: 1,
        folioHasta: 100,
        folioActual: 10,
        fechaVencimiento: new Date("2026-10-01T00:00:00.000Z"),
      },
      new Date("2026-11-23T00:00:00.000Z")
    );
    expect(status.vigente).toBe(false);
    expect(status.vencidoPorFecha).toBe(true);
    expect(status.motivoBloqueo).toContain("CAF vencido");
  });

  it("activa alerta de stock bajo cuando queda menos del 10% de folios disponibles", () => {
    const status = CafPolicy.evaluate(
      {
        folioDesde: 1,
        folioHasta: 100,
        folioActual: 95,
        fechaVencimiento: new Date("2027-03-01T00:00:00.000Z"),
      },
      new Date("2026-11-23T00:00:00.000Z")
    );
    expect(status.vigente).toBe(true);
    expect(status.alertaBajoStock).toBe(true);
    expect(status.foliosDisponibles).toBe(6);
    expect(status.porcentajeDisponible).toBe(6);
  });

  it("activa alerta de stock bajo incluso con 9.5% disponible sin perderse por redondeo", () => {
    const status = CafPolicy.evaluate(
      {
        folioDesde: 1,
        folioHasta: 1000,
        folioActual: 906,
        fechaVencimiento: new Date("2027-03-01T00:00:00.000Z"),
      },
      new Date("2026-11-23T00:00:00.000Z")
    );
    expect(status.foliosDisponibles).toBe(95);
    expect(status.alertaBajoStock).toBe(true);
  });

  it("bloquea emisión cuando se agotaron todos los folios del rango", () => {
    const status = CafPolicy.evaluate(
      {
        folioDesde: 1,
        folioHasta: 100,
        folioActual: 101,
        fechaVencimiento: new Date("2027-03-01T00:00:00.000Z"),
      },
      new Date("2026-11-23T00:00:00.000Z")
    );
    expect(status.vigente).toBe(false);
    expect(status.agotado).toBe(true);
  });
});

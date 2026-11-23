import { describe, it, expect } from "vitest";
import { DteCalculator, DtePayloadBuilder } from "@/domain/dte";

describe("DteCalculator & DtePayloadBuilder (Emisión JSON - RF_03)", () => {
  it("calcula correctamente Neto, 19% IVA y Total para Factura Afecta (Tipo 33)", () => {
    const totals = DteCalculator.calculateTotals(33, [
      { nmbItem: "RESMA PAPEL", qtyItem: 20, prcItem: 5000 },
    ]);
    expect(totals.mntNeto).toBe(100000);
    expect(totals.mntExe).toBe(0);
    expect(totals.tasaIVA).toBe(19);
    expect(totals.iva).toBe(19000);
    expect(totals.mntTotal).toBe(119000);
  });

  it("calcula correctamente monto exento sin IVA para Factura Exenta (Tipo 34)", () => {
    const totals = DteCalculator.calculateTotals(34, [
      { nmbItem: "ASESORIA EXENTA", qtyItem: 1, prcItem: 250000 },
    ]);
    expect(totals.mntNeto).toBe(0);
    expect(totals.mntExe).toBe(250000);
    expect(totals.iva).toBe(0);
    expect(totals.mntTotal).toBe(250000);
  });

  it("construye el payload JSON exacto requerido por POST /api/v1/dtes/emitir", () => {
    const payload = DtePayloadBuilder.build({
      rutEmisor: "77.262.356-9",
      tipoDte: 33,
      fechaEmision: "2026-11-23",
      formaPago: 1,
      receptor: {
        rutRecep: "76.192.083-9",
        rznSocRecep: "DISTRIBUIDORA CHILE SPA",
        giroRecep: "VENTA AL POR MAYOR",
        dirRecep: "Av. Las Industrias 1420",
        cmnaRecep: "SAN JOAQUIN",
        ciudadRecep: "SANTIAGO",
      },
      items: [{ vlrCodigo: "RES-01", nmbItem: "RESMA", qtyItem: 2, prcItem: 5000 }],
    });

    expect(payload.rutEmisor).toBe("77262356-9");
    expect(payload.receptor?.rutRecep).toBe("76192083-9");
    expect(payload.totales.mntTotal).toBe(11900);
    expect(payload.detalles[0].nroLinDet).toBe(1);
    expect(payload.detalles[0].montoItem).toBe(10000);
  });

  it("lanza error si se intenta emitir Factura 33 sin RUT de receptor válido", () => {
    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "77262356-9",
        tipoDte: 33,
        fechaEmision: "2026-11-23",
        formaPago: 1,
        items: [{ nmbItem: "SERVICIO", qtyItem: 1, prcItem: 10000 }],
      })
    ).toThrow();
  });

  it("calcula totales seguros en calculateDisplayTotals cuando hay cantidad 0 o NaN en UI", () => {
    const totals = DteCalculator.calculateDisplayTotals(33, [
      { nmbItem: "ITEM", qtyItem: Number.NaN, prcItem: 5000 },
    ]);
    expect(totals.mntTotal).toBe(0);
    expect(Number.isNaN(totals.mntTotal)).toBe(false);
  });
});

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
      rutEmisor: "11.111.111-1",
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

    expect(payload.rutEmisor).toBe("11111111-1");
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

  it("construye payload de Nota de Crédito (61) con referencia SII válida (RF_05)", () => {
    const payload = DtePayloadBuilder.build({
      rutEmisor: "11111111-1",
      tipoDte: 61,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      receptor: {
        rutRecep: "76192083-9",
        rznSocRecep: "DISTRIBUIDORA CHILE SPA",
        giroRecep: "VENTA AL POR MAYOR",
        dirRecep: "Av. Las Industrias 1420",
        cmnaRecep: "SAN JOAQUIN",
        ciudadRecep: "SANTIAGO",
      },
      referencia: {
        tpoDocRef: 33,
        folioRef: 105,
        fchRef: "2026-12-10",
        codRef: 1,
        razonRef: "Anula factura por error en glosa",
      },
      items: [{ nmbItem: "RESMA PAPEL", qtyItem: 1, prcItem: 10000 }],
    });

    expect(payload.tipoDTE).toBe(61);
    expect(payload.referencias?.[0].nroLinRef).toBe(1);
    expect(payload.referencias?.[0].tipoDocRef).toBe(33);
    expect(payload.referencias?.[0].folioRef).toBe(105);
    expect(payload.referencias?.[0].codRef).toBe(1);
    expect(payload.totales.mntTotal).toBe(11900);
  });

  it("construye Nota de Débito (56) exenta si referencia a Factura Exenta (34) (RF_05)", () => {
    const payload = DtePayloadBuilder.build({
      rutEmisor: "11111111-1",
      tipoDte: 56,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      receptor: {
        rutRecep: "76192083-9",
        rznSocRecep: "DISTRIBUIDORA CHILE SPA",
        giroRecep: "VENTA AL POR MAYOR",
        dirRecep: "Av. Las Industrias 1420",
        cmnaRecep: "SAN JOAQUIN",
        ciudadRecep: "SANTIAGO",
      },
      referencia: {
        tpoDocRef: 34,
        folioRef: 42,
        fchRef: "2026-12-01",
        codRef: 3,
        razonRef: "Ajuste de monto exento",
      },
      items: [{ nmbItem: "DIFERENCIA SERVICIO", qtyItem: 1, prcItem: 50000 }],
    });

    expect(payload.tipoDTE).toBe(56);
    expect(payload.totales.tasaIVA).toBe(0);
    expect(payload.totales.mntExe).toBe(50000);
    expect(payload.totales.mntTotal).toBe(50000);
  });

  it("rechaza Nota de Crédito (61) o Débito (56) sin referencia o con codRef inválido", () => {
    const base = {
      rutEmisor: "11111111-1",
      tipoDte: 61 as const,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      receptor: {
        rutRecep: "76192083-9",
        rznSocRecep: "DISTRIBUIDORA CHILE SPA",
        giroRecep: "VENTA AL POR MAYOR",
        dirRecep: "Av. Las Industrias 1420",
        cmnaRecep: "SAN JOAQUIN",
        ciudadRecep: "SANTIAGO",
      },
      items: [{ nmbItem: "ITEM", qtyItem: 1, prcItem: 1000 }],
    };

    expect(() => DtePayloadBuilder.build(base)).toThrow(/referencia/i);
    expect(() =>
      DtePayloadBuilder.build({
        ...base,
        referencia: {
          tpoDocRef: 33,
          folioRef: 0,
          fchRef: "2026-12-10",
          codRef: 1,
          razonRef: "Anula",
        },
      })
    ).toThrow(/folio de referencia/i);

    expect(() =>
      DtePayloadBuilder.build({
        ...base,
        referencia: {
          tpoDocRef: 33,
          folioRef: 10,
          fchRef: "10-12-2026",
          codRef: 1,
          razonRef: "Anula",
        },
      })
    ).toThrow(/Fecha de referencia/i);

    expect(() =>
      DtePayloadBuilder.build({
        ...base,
        referencia: {
          tpoDocRef: 33,
          folioRef: 10,
          fchRef: "2026-12-10",
          codRef: 9 as unknown as 1,
          razonRef: "Anula",
        },
      })
    ).toThrow(/Código de referencia/i);

    expect(() =>
      DtePayloadBuilder.build({
        ...base,
        referencia: {
          tpoDocRef: 33,
          folioRef: 10,
          fchRef: "2026-12-10",
          codRef: 1,
          razonRef: "   ",
        },
      })
    ).toThrow(/razón de referencia/i);
  });

  it("rechaza cantidad <= 0, precio negativo o nombre de ítem > 80 caracteres", () => {
    expect(() => DteCalculator.calculateItemAmount(0, 1000)).toThrow(/cantidad/i);
    expect(() => DteCalculator.calculateItemAmount(1, -10)).toThrow(/cantidad/i);
    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "11111111-1",
        tipoDte: 39,
        fechaEmision: "2026-12-17",
        formaPago: 1,
        items: [{ nmbItem: "X".repeat(81), qtyItem: 1, prcItem: 1000 }],
      })
    ).toThrow(/80 caracteres/i);
  });

  it("rechaza correo inválido, largos excedidos de receptor y fechas calendario imposibles", () => {
    const baseReceptor = {
      rutRecep: "76192083-9",
      rznSocRecep: "DISTRIBUIDORA CHILE SPA",
      giroRecep: "VENTA AL POR MAYOR",
      dirRecep: "Av. Las Industrias 1420",
      cmnaRecep: "SAN JOAQUIN",
      ciudadRecep: "SANTIAGO",
    };

    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "11111111-1",
        tipoDte: 33,
        fechaEmision: "2026-12-17",
        formaPago: 1,
        receptor: { ...baseReceptor, correoRecep: "correo-sin-arroba" },
        items: [{ nmbItem: "SERVICIO", qtyItem: 1, prcItem: 1000 }],
      })
    ).toThrow(/correo/i);

    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "11111111-1",
        tipoDte: 33,
        fechaEmision: "2026-12-17",
        formaPago: 1,
        receptor: { ...baseReceptor, rznSocRecep: "A".repeat(151) },
        items: [{ nmbItem: "SERVICIO", qtyItem: 1, prcItem: 1000 }],
      })
    ).toThrow(/150 caracteres/i);

    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "11111111-1",
        tipoDte: 33,
        fechaEmision: "2026-02-29",
        formaPago: 1,
        receptor: baseReceptor,
        items: [{ nmbItem: "SERVICIO", qtyItem: 1, prcItem: 1000 }],
      })
    ).toThrow(/Fecha de emisión/i);

    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "11111111-1",
        tipoDte: 61,
        fechaEmision: "2026-12-17",
        formaPago: 1,
        receptor: baseReceptor,
        referencia: {
          tpoDocRef: 33,
          folioRef: 10,
          fchRef: "2026-99-99",
          codRef: 1,
          razonRef: "Anula",
        },
        items: [{ nmbItem: "SERVICIO", qtyItem: 1, prcItem: 1000 }],
      })
    ).toThrow(/Fecha de referencia/i);

    expect(() =>
      DtePayloadBuilder.build({
        rutEmisor: "11111111-1",
        tipoDte: 39,
        fechaEmision: "2026-12-17",
        formaPago: 1,
        glosaPago: "G".repeat(101),
        items: [{ nmbItem: "SERVICIO", qtyItem: 1, prcItem: 1000 }],
      })
    ).toThrow(/100 caracteres/i);
  });
});

import { describe, it, expect } from "vitest";
import {
  buildDteXmlDocument,
  buildHistorialFilter,
  cloneDteForEmission,
  escapeXml,
} from "@/domain/historial";

describe("Historial, Duplicación (RF_04) y Visor/XML (RF_06)", () => {
  it("normaliza filtros válidos de historial e ignora parámetros inválidos", () => {
    const filter = buildHistorialFilter({
      tipoDte: "33",
      folio: "105",
      desde: "2026-12-01",
      hasta: "2026-12-17",
      estado: "aceptado_sii",
      q: "76192083",
    });

    expect(filter.tipoDte).toBe(33);
    expect(filter.folio).toBe(105);
    expect(filter.desde?.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(filter.hasta?.toISOString()).toBe("2026-12-17T23:59:59.999Z");
    expect(filter.estadoSii).toBe("ACEPTADO_SII");
    expect(filter.search).toBe("76192083");

    const empty = buildHistorialFilter({
      tipoDte: "999",
      folio: "-5",
      desde: "invalido",
      hasta: "2026-99-99",
      q: "   ",
    });
    expect(empty).toEqual({});

    const impossibleDates = buildHistorialFilter({
      desde: "2026-02-29",
      hasta: "2026-04-31",
    });
    expect(impossibleDates.desde).toBeUndefined();
    expect(impossibleDates.hasta).toBeUndefined();
  });

  it("clona un DTE existente manteniendo cliente e ítems para duplicación (RF_04)", () => {
    const prefill = cloneDteForEmission({
      tipoDte: 33,
      folio: 88,
      fechaEmision: new Date("2026-12-10T00:00:00.000Z"),
      formaPago: 1,
      cliente: {
        rut: "76192083-9",
        razonSocial: "DISTRIBUIDORA CHILE SPA",
        giro: "VENTA AL POR MAYOR",
        correo: "contacto@chile.cl",
        direccion: "Av. Las Industrias 1420",
        comuna: "SAN JOAQUIN",
        ciudad: "SANTIAGO",
      },
      detalles: [
        {
          vlrCodigo: "SKU-1",
          nmbItem: "Licencia Software",
          dscItem: null,
          qtyItem: 2,
          unmdItem: "UN",
          prcItem: 50000,
        },
      ],
    });

    expect(prefill.tipoDte).toBe(33);
    expect(prefill.receptor?.rznSocRecep).toBe("DISTRIBUIDORA CHILE SPA");
    expect(prefill.items).toHaveLength(1);
    expect(prefill.items[0].nmbItem).toBe("Licencia Software");
    expect(prefill.referencia).toBeUndefined();
  });

  it("prepara referencia SII automática al emitir Nota de Crédito desde DTE previo (RF_05)", () => {
    const prefill = cloneDteForEmission(
      {
        tipoDte: 33,
        folio: 88,
        fechaEmision: "2026-12-10",
        formaPago: 1,
        cliente: null,
        detalles: [],
      },
      { targetTipoDte: 61 }
    );

    expect(prefill.tipoDte).toBe(61);
    expect(prefill.referencia).toEqual({
      tpoDocRef: 33,
      folioRef: 88,
      fchRef: "2026-12-10",
      codRef: 1,
      razonRef: "Anula Factura folio 88",
    });
  });

  it("escapa caracteres especiales XML para prevenir inyección en descarga XML", () => {
    expect(escapeXml(`Empresa <Test> & "Demo" 'SII'`)).toBe(
      "Empresa &lt;Test&gt; &amp; &quot;Demo&quot; &apos;SII&apos;"
    );
  });

  it("genera XML SII válido incluyendo nodo <Referencia> en Notas de Crédito/Débito", () => {
    const xml = buildDteXmlDocument({
      tipoDte: 61,
      folio: 12,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      mntNeto: 10000,
      mntExe: 0,
      tasaIva: 19,
      iva: 1900,
      mntTotal: 11900,
      trackId: "TEST-123",
      estadoSii: "ACEPTADO_SII",
      tipoDocRef: 33,
      folioRef: 88,
      fechaRef: "2026-12-10",
      codRef: 1,
      razonRef: "Anula factura & corrige <glosa>",
      empresa: {
        rut: "77262356-9",
        razonSocial: "Ionetech SpA",
        giro: "Servicios TI",
        direccion: "Av. Providencia 1234",
        comuna: "Providencia",
        ciudad: "Santiago",
      },
      cliente: {
        rut: "76192083-9",
        razonSocial: "Cliente S.A.",
        giro: "Comercio",
        direccion: "Calle 1",
        comuna: "Santiago",
        ciudad: "Santiago",
      },
      detalles: [
        {
          nroLinDet: 1,
          vlrCodigo: "SRV-01",
          nmbItem: "Soporte",
          qtyItem: 1,
          unmdItem: "UN",
          prcItem: 10000,
          montoItem: 10000,
        },
      ],
    });

    expect(xml).toContain(`<DTE version="1.0">`);
    expect(xml).toContain(`<TipoDTE>61</TipoDTE>`);
    expect(xml).toContain(`<Referencia>`);
    expect(xml).toContain(`<FolioRef>88</FolioRef>`);
    expect(xml).toContain(`Anula factura &amp; corrige &lt;glosa&gt;`);
  });

  it("prepara Nota de Débito (56) y genera XML de Boleta (39) sin receptor ni referencia", () => {
    const ndPrefill = cloneDteForEmission(
      {
        tipoDte: 33,
        folio: 50,
        fechaEmision: "2026-12-15",
        formaPago: 1,
        cliente: null,
        detalles: [],
      },
      { targetTipoDte: 56 }
    );
    expect(ndPrefill.tipoDte).toBe(56);
    expect(ndPrefill.referencia?.codRef).toBe(3);

    const xmlBoleta = buildDteXmlDocument({
      tipoDte: 39,
      folio: 900001,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      mntNeto: 1000,
      mntExe: 0,
      tasaIva: 19,
      iva: 190,
      mntTotal: 1190,
      trackId: "TEST-99",
      estadoSii: "ACEPTADO_SII",
      empresa: {
        rut: "77262356-9",
        razonSocial: "Ionetech SpA",
        giro: "Servicios TI",
        direccion: "Av. Providencia 1234",
        comuna: "Providencia",
        ciudad: "Santiago",
      },
      cliente: null,
      detalles: [
        {
          nroLinDet: 1,
          vlrCodigo: null,
          nmbItem: "Producto",
          qtyItem: 1,
          unmdItem: "UN",
          prcItem: 1000,
          montoItem: 1000,
        },
      ],
    });
    expect(xmlBoleta).toContain(`<TipoDTE>39</TipoDTE>`);
    expect(xmlBoleta).not.toContain(`<Receptor>`);
    expect(xmlBoleta).not.toContain(`<Referencia>`);
  });
});

import { describe, it, expect, vi, afterEach } from "vitest";
import {
  HttpIonetaxClient,
  MockIonetaxClient,
  getIonetaxClient,
} from "@/services/ionetax-client";
import { DtePayloadBuilder } from "@/domain/dte";

describe("IonetaxClient (Integración IoneTax API v1.2.0)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.IONETAX_MOCK_MODE;
  });

  it("cargarCaf en modo Mock retorna estado 1 y mensaje de confirmación", async () => {
    const client = new MockIonetaxClient();
    const res = await client.cargarCaf("11111111-1", "<AUTORIZACION />");
    expect(res.estado).toBe(1);
    expect(res.mensaje).toContain("11111111-1");
  });

  it("emitirDte en modo Mock retorna Track ID y estado ACEPTADO_SII", async () => {
    const client = getIonetaxClient();
    const payload = DtePayloadBuilder.build({
      rutEmisor: "11111111-1",
      tipoDte: 39,
      fechaEmision: "2026-11-23",
      formaPago: 1,
      isTesting: true,
      items: [{ nmbItem: "PRODUCTO BOLETA", qtyItem: 1, prcItem: 1000 }],
    });

    const res = await client.emitirDte(payload, 900001);
    expect(res.estado).toBe(1);
    expect(res.dte.folio).toBe(900001);
    expect(res.dte.estado).toBe("ACEPTADO_SII");
    expect(res.dte.trackId).toContain("TEST-RES0-");
  });

  it("HttpIonetaxClient envía cargarCaf y emitirDte con x-api-key y maneja respuestas exitosas", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ estado: 1, mensaje: "CAF OK" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          estado: 1,
          mensaje: "OK",
          dte: { id: "api-1", tipoDte: 33, folio: 101, estado: "ACEPTADO_SII", trackId: "TRK-1" },
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    const cafRes = await httpClient.cargarCaf("77262356-9", "<AUTORIZACION/>");
    expect(cafRes.estado).toBe(1);

    const payload = DtePayloadBuilder.build({
      rutEmisor: "77262356-9",
      tipoDte: 33,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      receptor: {
        rutRecep: "76192083-9",
        rznSocRecep: "CLIENTE",
        giroRecep: "GIRO",
        dirRecep: "DIR 1",
        cmnaRecep: "STGO",
        ciudadRecep: "SANTIAGO",
      },
      items: [{ nmbItem: "Servicio", qtyItem: 1, prcItem: 10000 }],
    });
    const dteRes = await httpClient.emitirDte(payload, 101);
    expect(dteRes.dte.trackId).toBe("TRK-1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("HttpIonetaxClient propaga error descriptivo cuando la API responde HTTP != 2xx", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => "Bad Gateway",
    });
    vi.stubGlobal("fetch", fetchMock);

    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    await expect(httpClient.cargarCaf("77262356-9", "<CAF/>")).rejects.toThrow(/502/);

    const payload = DtePayloadBuilder.build({
      rutEmisor: "77262356-9",
      tipoDte: 39,
      fechaEmision: "2026-12-17",
      formaPago: 1,
      items: [{ nmbItem: "Boleta", qtyItem: 1, prcItem: 1000 }],
    });
    await expect(httpClient.emitirDte(payload, 1)).rejects.toThrow(/502/);
  });

  it("getIonetaxClient retorna HttpIonetaxClient cuando IONETAX_MOCK_MODE='false'", () => {
    process.env.IONETAX_MOCK_MODE = "false";
    const client = getIonetaxClient();
    expect(client).toBeInstanceOf(HttpIonetaxClient);
  });

  it("HttpIonetaxClient.obtenerPdfDte descarga PDF desde IoneTax API con x-api-key", async () => {
    const fakePdf = new Uint8Array([0x25, 0x50, 0x44, 0x46]).buffer;
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      arrayBuffer: async () => fakePdf,
    });
    vi.stubGlobal("fetch", fetchMock);

    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    const result = await httpClient.obtenerPdfDte("api-123");
    expect(result.byteLength).toBe(4);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.ionetax.cl/api/v1/dtes/api-123/pdf",
      {
        method: "GET",
        headers: { "x-api-key": "secret-key" },
      }
    );
  });
});

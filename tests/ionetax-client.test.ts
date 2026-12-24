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

  it("HttpIonetaxClient.obtenerPdfDte descarga PDF válido desde IoneTax API con formato y x-api-key", async () => {
    const fakePdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]).buffer; // "%PDF-1"
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      headers: { get: (k: string) => (k.toLowerCase() === "content-type" ? "application/pdf" : null) },
      arrayBuffer: async () => fakePdf,
    });
    vi.stubGlobal("fetch", fetchMock);

    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    const result = await httpClient.obtenerPdfDte("api-123", "carta");
    expect(result.byteLength).toBe(6);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.ionetax.cl/api/v1/dtes/api-123/pdf?formato=carta",
      expect.objectContaining({
        method: "GET",
        headers: { "x-api-key": "secret-key" },
      })
    );
  });

  it("HttpIonetaxClient.obtenerPdfDte rechaza ID inseguro o contenido que no sea PDF", async () => {
    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    await expect(httpClient.obtenerPdfDte("../hack")).rejects.toThrow(/inválido/i);

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        headers: { get: () => "text/html" },
        arrayBuffer: async () => new Uint8Array([1, 2, 3, 4, 5]).buffer,
      })
    );
    await expect(httpClient.obtenerPdfDte("api-123")).rejects.toThrow(/PDF válido/i);
  });

  it("HttpIonetaxClient gestiona certificados digitales (listar, cargar, eliminar)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          certificados: [
            {
              id: "cert_1",
              nombreArchivo: "firma_2026.pfx",
              rutTitular: "11111111-1",
              fechaVencimiento: "2027-06-30",
              activo: true,
            },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ estado: 1, mensaje: "OK" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ estado: 1, mensaje: "Eliminado" }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    const certs = await httpClient.listarCertificados("11111111-1");
    expect(certs).toHaveLength(1);
    expect(certs[0].id).toBe("cert_1");

    const up = await httpClient.cargarCertificado({
      rutEmpresa: "11111111-1",
      pfxBase64: "MIIJcA==",
      password: "clave",
    });
    expect(up.estado).toBe(1);

    const del = await httpClient.eliminarCertificado("cert_1");
    expect(del.estado).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("HttpIonetaxClient.listarCertificados soporta respuesta singular { certificado: { nombreTitular } }", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          estado: 1,
          certificado: {
            id: "049b89d8-510b-4592-88d8-8fd38c1132c4",
            rutEmpresa: "11111111-1",
            rutTitular: "13085122-3",
            nombreTitular: "TITULAR  DEMO PRUEBA",
            fechaEmision: "2025-02-11T21:18:18.000Z",
            fechaVencimiento: "2028-02-11T21:18:18.000Z",
            activo: true,
          },
        }),
      })
    );

    const httpClient = new HttpIonetaxClient("https://api.ionetax.cl", "secret-key");
    const certs = await httpClient.listarCertificados("11111111-1");
    expect(certs).toEqual([
      {
        id: "049b89d8-510b-4592-88d8-8fd38c1132c4",
        nombreArchivo: "TITULAR DEMO PRUEBA",
        rutTitular: "13085122-3",
        fechaEmision: "2025-02-11",
        fechaVencimiento: "2028-02-11",
        activo: true,
      },
    ]);
  });
});

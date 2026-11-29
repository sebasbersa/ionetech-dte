import { describe, it, expect } from "vitest";
import { MockIonetaxClient, getIonetaxClient } from "@/services/ionetax-client";
import { DtePayloadBuilder } from "@/domain/dte";

describe("IonetaxClient (Integración IoneTax API v1.2.0)", () => {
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
});

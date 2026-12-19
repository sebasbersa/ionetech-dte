import type { EmitirDteApiPayload } from "@/domain/dte";

export interface UploadCafResponse {
  estado: number;
  mensaje: string;
}

export interface EmitirDteApiResponse {
  estado: number;
  mensaje: string;
  dte: {
    id: string;
    tipoDte: number;
    folio: number;
    estado: string;
    trackId: string;
  };
}

/**
 * Contrato de integración con IoneTax API REST v1.2.0.
 */
export interface IIonetaxClient {
  cargarCaf(rutEmpresa: string, cafXml: string): Promise<UploadCafResponse>;
  emitirDte(payload: EmitirDteApiPayload, folioSugerido: number): Promise<EmitirDteApiResponse>;
  obtenerPdfDte(apiDteId: string): Promise<ArrayBuffer>;
}

export class HttpIonetaxClient implements IIonetaxClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string
  ) {}

  async cargarCaf(rutEmpresa: string, cafXml: string): Promise<UploadCafResponse> {
    const res = await fetch(`${this.baseUrl}/api/v1/timbrajes/cargar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
      },
      body: JSON.stringify({ rutEmpresa, cafXml }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al cargar CAF (${res.status}): ${errText}`);
    }
    return res.json();
  }

  async emitirDte(payload: EmitirDteApiPayload, _folioSugerido: number): Promise<EmitirDteApiResponse> {
    void _folioSugerido;
    const res = await fetch(`${this.baseUrl}/api/v1/dtes/emitir`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al emitir DTE (${res.status}): ${errText}`);
    }
    return res.json();
  }

  async obtenerPdfDte(apiDteId: string): Promise<ArrayBuffer> {
    const res = await fetch(
      `${this.baseUrl}/api/v1/dtes/${encodeURIComponent(apiDteId)}/pdf`,
      {
        method: "GET",
        headers: {
          "x-api-key": this.apiKey,
        },
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al obtener PDF (${res.status}): ${errText}`);
    }
    return res.arrayBuffer();
  }
}

export class MockIonetaxClient implements IIonetaxClient {
  async cargarCaf(rutEmpresa: string, _cafXml: string): Promise<UploadCafResponse> {
    void _cafXml;
    return {
      estado: 1,
      mensaje: `CAF registrado para ${rutEmpresa}`,
    };
  }

  async emitirDte(payload: EmitirDteApiPayload, folioSugerido: number): Promise<EmitirDteApiResponse> {
    const randomTrack = Math.floor(1000000000 + Math.random() * 8999999999);
    return {
      estado: 1,
      mensaje: "DTE emitido exitosamente",
      dte: {
        id: `dte_${Date.now()}`,
        tipoDte: payload.tipoDTE,
        folio: folioSugerido,
        estado: "ACEPTADO_SII",
        trackId: payload.isTesting ? `TEST-RES0-${randomTrack}` : String(randomTrack),
      },
    };
  }

  async obtenerPdfDte(_apiDteId: string): Promise<ArrayBuffer> {
    void _apiDteId;
    throw new Error(
      "En modo mock no existe un PDF real de IoneTax API. Desactive IONETAX_MOCK_MODE para obtener el PDF desde la API."
    );
  }
}

export function getIonetaxClient(): IIonetaxClient {
  const isMock = process.env.IONETAX_MOCK_MODE !== "false";
  if (isMock) {
    return new MockIonetaxClient();
  }
  return new HttpIonetaxClient(
    process.env.IONETAX_API_URL || "http://localhost:13005",
    process.env.IONETAX_API_KEY || ""
  );
}

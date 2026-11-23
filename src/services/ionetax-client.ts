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
 * Principio SOLID (D - Dependency Inversion & I - Interface Segregation):
 * Permite intercambiar el cliente HTTP real con un cliente simulado (Mock) sin alterar los casos de uso.
 */
export interface IIonetaxClient {
  cargarCaf(rutEmpresa: string, cafXml: string): Promise<UploadCafResponse>;
  emitirDte(payload: EmitirDteApiPayload, folioSugerido: number): Promise<EmitirDteApiResponse>;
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

  async emitirDte(payload: EmitirDteApiPayload): Promise<EmitirDteApiResponse> {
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
}

export class MockIonetaxClient implements IIonetaxClient {
  async cargarCaf(rutEmpresa: string): Promise<UploadCafResponse> {
    return {
      estado: 1,
      mensaje: `[MOCK] CAF registrado exitosamente para ${rutEmpresa} en IoneTax API`,
    };
  }

  async emitirDte(payload: EmitirDteApiPayload, folioSugerido: number): Promise<EmitirDteApiResponse> {
    const randomTrack = Math.floor(1000000000 + Math.random() * 8999999999);
    return {
      estado: 1,
      mensaje: "[MOCK] DTE emitido, firmado y timbrado exitosamente por IoneTax API",
      dte: {
        id: `dte_mock_${Date.now()}`,
        tipoDte: payload.tipoDTE,
        folio: folioSugerido,
        estado: "ACEPTADO_SII",
        trackId: payload.isTesting ? `TEST-RES0-${randomTrack}` : String(randomTrack),
      },
    };
  }
}

export function getIonetaxClient(): IIonetaxClient {
  const isMock = process.env.IONETAX_MOCK_MODE !== "false";
  if (isMock) {
    return new MockIonetaxClient();
  }
  return new HttpIonetaxClient(
    process.env.IONETAX_API_URL || "http://localhost:3001",
    process.env.IONETAX_API_KEY || ""
  );
}

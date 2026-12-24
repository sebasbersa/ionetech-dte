import type { EmitirDteApiPayload } from "@/domain/dte";

export type PdfFormato = "carta" | "termico";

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

export interface CertificadoApiItem {
  id: string;
  nombreArchivo: string;
  rutTitular: string;
  fechaEmision: string | null;
  fechaVencimiento: string | null;
  activo: boolean;
}

export interface CargarCertificadoResponse {
  estado: number;
  mensaje: string;
  certificado?: CertificadoApiItem;
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
const FETCH_TIMEOUT_MS = 15000;

function assertSafeId(value: string, label: string): string {
  const trimmed = String(value || "").trim();
  if (!trimmed || !SAFE_ID_REGEX.test(trimmed)) {
    throw new Error(`${label} inválido`);
  }
  return trimmed;
}

function normalizeCertItem(raw: Record<string, unknown>): CertificadoApiItem {
  const displayName =
    raw.nombreArchivo ??
    raw.nombreTitular ??
    raw.nombre ??
    raw.archivo ??
    "certificado.pfx";
  return {
    id: String(raw.id ?? ""),
    nombreArchivo: String(displayName).replace(/\s+/g, " ").trim(),
    rutTitular: String(raw.rutTitular ?? raw.rut ?? raw.titular ?? ""),
    fechaEmision: raw.fechaEmision
      ? String(raw.fechaEmision).slice(0, 10)
      : raw.validoDesde
        ? String(raw.validoDesde).slice(0, 10)
        : null,
    fechaVencimiento: raw.fechaVencimiento
      ? String(raw.fechaVencimiento).slice(0, 10)
      : raw.validoHasta
        ? String(raw.validoHasta).slice(0, 10)
        : raw.fechaExpiracion
          ? String(raw.fechaExpiracion).slice(0, 10)
          : null,
    activo:
      typeof raw.activo === "boolean"
        ? raw.activo
        : String(raw.estado ?? "ACTIVO").toUpperCase() === "ACTIVO",
  };
}

function isPdfBuffer(buf: ArrayBuffer): boolean {
  if (buf.byteLength < 5) return false;
  const header = new Uint8Array(buf, 0, 5);
  // "%PDF-"
  return (
    header[0] === 0x25 &&
    header[1] === 0x50 &&
    header[2] === 0x44 &&
    header[3] === 0x46 &&
    header[4] === 0x2d
  );
}

/**
 * Contrato de integración con IoneTax API REST v1.2.0.
 */
export interface IIonetaxClient {
  cargarCaf(rutEmpresa: string, cafXml: string): Promise<UploadCafResponse>;
  emitirDte(payload: EmitirDteApiPayload, folioSugerido: number): Promise<EmitirDteApiResponse>;
  obtenerPdfDte(apiDteId: string, formato?: PdfFormato): Promise<ArrayBuffer>;
  obtenerXmlDte(apiDteId: string): Promise<string>;
  previsualizarPdfDte(payload: EmitirDteApiPayload, formato?: PdfFormato): Promise<ArrayBuffer>;
  listarCertificados(rutEmpresa: string): Promise<CertificadoApiItem[]>;
  cargarCertificado(params: {
    rutEmpresa: string;
    pfxBase64: string;
    password: string;
  }): Promise<CargarCertificadoResponse>;
  eliminarCertificado(certId: string): Promise<{ estado: number; mensaje: string }>;
}

export class HttpIonetaxClient implements IIonetaxClient {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string
  ) {}

  private get headers(): Record<string, string> {
    return {
      "x-api-key": this.apiKey,
    };
  }

  async cargarCaf(rutEmpresa: string, cafXml: string): Promise<UploadCafResponse> {
    const res = await fetch(`${this.baseUrl}/api/v1/timbrajes/cargar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...this.headers,
      },
      body: JSON.stringify({ rutEmpresa, cafXml }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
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
        ...this.headers,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al emitir DTE (${res.status}): ${errText}`);
    }
    return res.json();
  }

  async obtenerPdfDte(apiDteId: string, formato: PdfFormato = "carta"): Promise<ArrayBuffer> {
    const safeId = assertSafeId(apiDteId, "ID de DTE");
    const safeFormato: PdfFormato = formato === "termico" ? "termico" : "carta";
    const res = await fetch(
      `${this.baseUrl}/api/v1/dtes/${safeId}/pdf?formato=${safeFormato}`,
      {
        method: "GET",
        headers: this.headers,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al obtener PDF (${res.status}): ${errText}`);
    }

    const contentType = res.headers?.get?.("content-type") ?? "application/pdf";
    if (!contentType.toLowerCase().includes("application/pdf")) {
      throw new Error("La API de IoneTax no devolvió un archivo PDF válido");
    }

    const buf = await res.arrayBuffer();
    if (!isPdfBuffer(buf)) {
      throw new Error("El archivo recibido desde IoneTax no tiene cabecera PDF válida");
    }
    return buf;
  }

  async obtenerXmlDte(apiDteId: string): Promise<string> {
    const safeId = assertSafeId(apiDteId, "ID de DTE");
    const res = await fetch(`${this.baseUrl}/api/v1/dtes/${safeId}/xml`, {
      method: "GET",
      headers: this.headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al obtener XML (${res.status}): ${errText}`);
    }
    return res.text();
  }

  async previsualizarPdfDte(
    payload: EmitirDteApiPayload,
    formato: PdfFormato = "carta"
  ): Promise<ArrayBuffer> {
    const safeFormato: PdfFormato = formato === "termico" ? "termico" : "carta";
    const res = await fetch(
      `${this.baseUrl}/api/v1/dtes/previsualizar-pdf?formato=${safeFormato}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...this.headers,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al previsualizar PDF (${res.status}): ${errText}`);
    }

    const buf = await res.arrayBuffer();
    if (!isPdfBuffer(buf)) {
      throw new Error("La previsualización recibida desde IoneTax no es un PDF válido");
    }
    return buf;
  }

  async listarCertificados(rutEmpresa: string): Promise<CertificadoApiItem[]> {
    const safeRut = encodeURIComponent(rutEmpresa.trim());
    const res = await fetch(`${this.baseUrl}/api/v1/certificados/empresa/${safeRut}`, {
      method: "GET",
      headers: this.headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al listar certificados (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as {
      certificados?: Array<Record<string, unknown>>;
      certificado?: Record<string, unknown> | null;
    };
    if (Array.isArray(data.certificados)) {
      return data.certificados.map(normalizeCertItem);
    }
    if (data.certificado && typeof data.certificado === "object") {
      return [normalizeCertItem(data.certificado)];
    }
    return [];
  }

  async cargarCertificado(params: {
    rutEmpresa: string;
    pfxBase64: string;
    password: string;
  }): Promise<CargarCertificadoResponse> {
    const res = await fetch(`${this.baseUrl}/api/v1/certificados/cargar`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...this.headers,
      },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al cargar certificado (${res.status}): ${errText}`);
    }

    const data = (await res.json()) as {
      estado?: number;
      mensaje?: string;
      certificado?: Record<string, unknown>;
    };
    return {
      estado: data.estado ?? 1,
      mensaje: data.mensaje ?? "Certificado cargado en IoneTax API",
      certificado: data.certificado ? normalizeCertItem(data.certificado) : undefined,
    };
  }

  async eliminarCertificado(certId: string): Promise<{ estado: number; mensaje: string }> {
    const safeId = assertSafeId(certId, "ID de certificado");
    const res = await fetch(`${this.baseUrl}/api/v1/certificados/${safeId}`, {
      method: "DELETE",
      headers: this.headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Error IoneTax API al eliminar certificado (${res.status}): ${errText}`);
    }
    return res.json();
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

  async obtenerPdfDte(_apiDteId: string, _formato?: PdfFormato): Promise<ArrayBuffer> {
    void _apiDteId;
    void _formato;
    throw new Error(
      "En modo mock no existe un PDF real de IoneTax API. Desactive IONETAX_MOCK_MODE para obtener el PDF desde la API."
    );
  }

  async obtenerXmlDte(_apiDteId: string): Promise<string> {
    void _apiDteId;
    throw new Error(
      "En modo mock no existe un XML firmado de IoneTax API."
    );
  }

  async previsualizarPdfDte(
    _payload: EmitirDteApiPayload,
    _formato?: PdfFormato
  ): Promise<ArrayBuffer> {
    void _payload;
    void _formato;
    throw new Error(
      "En modo mock no está disponible la previsualización PDF de IoneTax API."
    );
  }

  async listarCertificados(_rutEmpresa: string): Promise<CertificadoApiItem[]> {
    void _rutEmpresa;
    return [];
  }

  async cargarCertificado(params: {
    rutEmpresa: string;
    pfxBase64: string;
    password: string;
  }): Promise<CargarCertificadoResponse> {
    void params.pfxBase64;
    void params.password;
    return {
      estado: 1,
      mensaje: `Certificado simulado para ${params.rutEmpresa}`,
      certificado: {
        id: `cert_${Date.now()}`,
        nombreArchivo: "certificado_mock.pfx",
        rutTitular: params.rutEmpresa,
        fechaEmision: new Date().toISOString().slice(0, 10),
        fechaVencimiento: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
        activo: true,
      },
    };
  }

  async eliminarCertificado(_certId: string): Promise<{ estado: number; mensaje: string }> {
    void _certId;
    return { estado: 1, mensaje: "Certificado eliminado (mock)" };
  }
}

export function getIonetaxClient(): IIonetaxClient {
  const isMock = process.env.IONETAX_MOCK_MODE !== "false";
  if (isMock) {
    return new MockIonetaxClient();
  }
  return new HttpIonetaxClient(
    (process.env.IONETAX_API_URL || "http://localhost:13005").replace(/\/+$/, ""),
    process.env.IONETAX_API_KEY || ""
  );
}

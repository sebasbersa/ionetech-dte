import { XMLParser } from "fast-xml-parser";
import { RutValidator } from "./rut";

export interface ParsedCaf {
  rutEmisor: string;
  tipoDte: number;
  folioDesde: number;
  folioHasta: number;
  fechaAutorizacion: Date;
  fechaVencimiento: Date;
}

export interface CafHealthStatus {
  vigente: boolean;
  vencidoPorFecha: boolean;
  agotado: boolean;
  alertaBajoStock: boolean;
  foliosDisponibles: number;
  totalFolios: number;
  porcentajeDisponible: number;
  diasParaVencer: number;
  motivoBloqueo?: string;
}

const SII_CAF_VIGENCY_DAYS = 180; // 6 meses según normativa SII vigente

/**
 * Parser XML y motor de políticas de vigencia para archivos CAF del SII.
 */
export class CafXmlParser {
  private static parser = new XMLParser({
    ignoreAttributes: false,
    parseTagValue: true,
    trimValues: true,
  });

  static parse(xmlContent: string): ParsedCaf {
    if (!xmlContent || !xmlContent.includes("<AUTORIZACION") || !xmlContent.includes("<CAF")) {
      throw new Error("El archivo no corresponde a un XML CAF válido del SII");
    }

    const parsed = this.parser.parse(xmlContent);
    const da = parsed?.AUTORIZACION?.CAF?.DA;
    if (!da) {
      throw new Error("El XML CAF no contiene el bloque obligatorio <DA>");
    }

    const rutRaw = String(da.RE ?? "").trim();
    if (!RutValidator.isValid(rutRaw)) {
      throw new Error(`El RUT emisor del CAF (${rutRaw}) no es válido`);
    }

    const tipoDte = Number(da.TD);
    const folioDesde = Number(da.RNG?.D);
    const folioHasta = Number(da.RNG?.H);
    const fechaStr = String(da.FA ?? "").trim();

    if (!Number.isInteger(tipoDte) || tipoDte <= 0) {
      throw new Error("Tipo de DTE inválido en el CAF");
    }
    if (
      !Number.isInteger(folioDesde) ||
      !Number.isInteger(folioHasta) ||
      folioDesde < 1 ||
      folioDesde > folioHasta
    ) {
      throw new Error("Rango de folios inválido en el CAF");
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaStr)) {
      throw new Error(`Fecha de autorización inválida en el CAF: ${fechaStr}`);
    }
    const [y, m, d] = fechaStr.split("-").map(Number);
    const fechaAutorizacion = new Date(Date.UTC(y, m - 1, d));
    if (
      fechaAutorizacion.getUTCFullYear() !== y ||
      fechaAutorizacion.getUTCMonth() !== m - 1 ||
      fechaAutorizacion.getUTCDate() !== d
    ) {
      throw new Error(`Fecha de autorización inexistente en el CAF: ${fechaStr}`);
    }

    const fechaVencimiento = new Date(fechaAutorizacion);
    fechaVencimiento.setUTCDate(fechaVencimiento.getUTCDate() + SII_CAF_VIGENCY_DAYS);

    return {
      rutEmisor: RutValidator.normalize(rutRaw),
      tipoDte,
      folioDesde,
      folioHasta,
      fechaAutorizacion,
      fechaVencimiento,
    };
  }
}

export class CafPolicy {
  static evaluate(
    params: {
      folioDesde: number;
      folioHasta: number;
      folioActual: number;
      fechaVencimiento: Date;
    },
    referenceDate: Date = new Date()
  ): CafHealthStatus {
    const totalFolios = Math.max(1, params.folioHasta - params.folioDesde + 1);
    const effectiveCurrent = Math.max(params.folioDesde, params.folioActual);
    const foliosDisponibles = Math.max(0, params.folioHasta - effectiveCurrent + 1);
    const rawPercent = (foliosDisponibles / totalFolios) * 100;
    const porcentajeDisponible = Math.round(rawPercent);

    const refUtc = Date.UTC(
      referenceDate.getUTCFullYear(),
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    );
    const expUtc = Date.UTC(
      params.fechaVencimiento.getUTCFullYear(),
      params.fechaVencimiento.getUTCMonth(),
      params.fechaVencimiento.getUTCDate()
    );

    const diasParaVencer = Math.floor((expUtc - refUtc) / (1000 * 60 * 60 * 24));
    const vencidoPorFecha = diasParaVencer < 0;
    const agotado = foliosDisponibles <= 0;
    const alertaBajoStock = !agotado && rawPercent < 10;

    let motivoBloqueo: string | undefined;
    if (vencidoPorFecha) {
      motivoBloqueo = `CAF vencido hace ${Math.abs(diasParaVencer)} día(s). Cargue un nuevo CAF vigente.`;
    } else if (agotado) {
      motivoBloqueo = "Rango de folios CAF agotado.";
    }

    return {
      vigente: !vencidoPorFecha && !agotado,
      vencidoPorFecha,
      agotado,
      alertaBajoStock,
      foliosDisponibles,
      totalFolios,
      porcentajeDisponible,
      diasParaVencer,
      motivoBloqueo,
    };
  }
}

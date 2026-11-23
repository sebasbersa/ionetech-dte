import { RutValidator } from "./rut";

export type SupportedDteType = 33 | 34 | 39;

export interface DteItemInput {
  vlrCodigo?: string;
  nmbItem: string;
  dscItem?: string;
  qtyItem: number;
  unmdItem?: string;
  prcItem: number;
}

export interface DteTotals {
  mntNeto: number;
  mntExe: number;
  tasaIVA: number;
  iva: number;
  mntTotal: number;
}

export interface DteReceptorInput {
  rutRecep: string;
  rznSocRecep: string;
  giroRecep: string;
  correoRecep?: string;
  dirRecep: string;
  cmnaRecep: string;
  ciudadRecep: string;
}

export interface EmitirDteApiPayload {
  rutEmisor: string;
  tipoDTE: SupportedDteType;
  fchEmis: string;
  fmaPago: number;
  termPagoGlosa?: string;
  isTesting?: boolean;
  receptor?: DteReceptorInput;
  totales: DteTotals;
  detalles: Array<{
    nroLinDet: number;
    vlrCodigo?: string;
    nmbItem: string;
    dscItem?: string;
    qtyItem: number;
    unmdItem: string;
    prcItem: number;
    montoItem: number;
  }>;
}

const TAX_RATES: Record<SupportedDteType, number> = {
  33: 19,
  34: 0,
  39: 19,
};

export function isSupportedDteType(value: number): value is SupportedDteType {
  return value === 33 || value === 34 || value === 39;
}

/**
 * Calculadora de totales tributarios SII y constructor de payload JSON para IoneTax API.
 * Principio SOLID (O - Open/Closed): Usa tabla declarativa de tasas por tipo de DTE.
 */
export class DteCalculator {
  static calculateItemAmount(qty: number, price: number): number {
    if (!Number.isFinite(qty) || !Number.isFinite(price) || qty <= 0 || price < 0) {
      throw new Error("La cantidad debe ser mayor a 0 y el precio válido");
    }
    return Math.round(qty * price);
  }

  static calculateTotals(tipoDte: SupportedDteType, items: DteItemInput[]): DteTotals {
    if (!isSupportedDteType(tipoDte)) {
      throw new Error(`Tipo de DTE no soportado: ${tipoDte}`);
    }
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error("El documento debe incluir al menos un ítem de detalle");
    }

    const subtotal = items.reduce(
      (acc, item) => acc + this.calculateItemAmount(item.qtyItem, item.prcItem),
      0
    );

    const tasaIVA = TAX_RATES[tipoDte];
    if (tasaIVA === 0) {
      return {
        mntNeto: 0,
        mntExe: subtotal,
        tasaIVA: 0,
        iva: 0,
        mntTotal: subtotal,
      };
    }

    const iva = Math.round(subtotal * (tasaIVA / 100));
    return {
      mntNeto: subtotal,
      mntExe: 0,
      tasaIVA,
      iva,
      mntTotal: subtotal + iva,
    };
  }

  /**
   * Versión segura para previsualización en UI cuando el usuario edita campos numéricos.
   */
  static calculateDisplayTotals(tipoDte: SupportedDteType, items: DteItemInput[]): DteTotals {
    const safeItems = (items || []).map((it) => ({
      ...it,
      qtyItem: Number.isFinite(it.qtyItem) && it.qtyItem > 0 ? it.qtyItem : 0,
      prcItem: Number.isFinite(it.prcItem) && it.prcItem >= 0 ? it.prcItem : 0,
    }));

    const subtotal = safeItems.reduce(
      (acc, item) => acc + Math.round(item.qtyItem * item.prcItem),
      0
    );

    const tasaIVA = TAX_RATES[tipoDte] ?? 19;
    if (tasaIVA === 0) {
      return { mntNeto: 0, mntExe: subtotal, tasaIVA: 0, iva: 0, mntTotal: subtotal };
    }
    const iva = Math.round(subtotal * (tasaIVA / 100));
    return { mntNeto: subtotal, mntExe: 0, tasaIVA, iva, mntTotal: subtotal + iva };
  }
}

export class DtePayloadBuilder {
  static build(params: {
    rutEmisor: string;
    tipoDte: SupportedDteType;
    fechaEmision: string;
    formaPago: number;
    glosaPago?: string;
    isTesting?: boolean;
    receptor?: DteReceptorInput;
    items: DteItemInput[];
  }): EmitirDteApiPayload {
    if (!isSupportedDteType(params.tipoDte)) {
      throw new Error(`Tipo de DTE inválido: ${params.tipoDte}`);
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(params.fechaEmision)) {
      throw new Error("Fecha de emisión inválida (formato esperado YYYY-MM-DD)");
    }

    if (!Number.isInteger(params.formaPago) || params.formaPago < 1) {
      throw new Error("Forma de pago inválida");
    }

    if (params.tipoDte !== 39) {
      const r = params.receptor;
      if (!r || !RutValidator.isValid(r.rutRecep)) {
        throw new Error("Para Facturas (33/34) el RUT del receptor es obligatorio y debe ser válido");
      }
      if (!r.rznSocRecep?.trim() || !r.giroRecep?.trim() || !r.dirRecep?.trim() || !r.cmnaRecep?.trim() || !r.ciudadRecep?.trim()) {
        throw new Error("Complete razón social, giro, dirección, comuna y ciudad del receptor");
      }
    }

    if (!Array.isArray(params.items) || params.items.length === 0) {
      throw new Error("Debe agregar al menos un ítem");
    }

    for (const item of params.items) {
      const nombre = item.nmbItem?.trim() || "";
      if (!nombre) {
        throw new Error("Todos los ítems deben tener un nombre");
      }
      if (nombre.length > 80) {
        throw new Error("El nombre del ítem no puede superar los 80 caracteres");
      }
    }

    const totales = DteCalculator.calculateTotals(params.tipoDte, params.items);

    const detalles = params.items.map((item, idx) => ({
      nroLinDet: idx + 1,
      vlrCodigo: item.vlrCodigo?.trim() || undefined,
      nmbItem: item.nmbItem.trim(),
      dscItem: item.dscItem?.trim() || undefined,
      qtyItem: item.qtyItem,
      unmdItem: item.unmdItem?.trim() || "UN",
      prcItem: item.prcItem,
      montoItem: DteCalculator.calculateItemAmount(item.qtyItem, item.prcItem),
    }));

    return {
      rutEmisor: RutValidator.normalize(params.rutEmisor),
      tipoDTE: params.tipoDte,
      fchEmis: params.fechaEmision,
      fmaPago: params.formaPago,
      termPagoGlosa: params.glosaPago?.trim() || undefined,
      isTesting: params.isTesting ?? false,
      receptor: params.receptor
        ? {
            rutRecep: RutValidator.normalize(params.receptor.rutRecep),
            rznSocRecep: params.receptor.rznSocRecep.trim(),
            giroRecep: params.receptor.giroRecep.trim(),
            correoRecep: params.receptor.correoRecep?.trim() || undefined,
            dirRecep: params.receptor.dirRecep.trim(),
            cmnaRecep: params.receptor.cmnaRecep.trim(),
            ciudadRecep: params.receptor.ciudadRecep.trim(),
          }
        : undefined,
      totales,
      detalles,
    };
  }
}

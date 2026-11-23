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

const IVA_RATE = 19;

/**
 * Calculadora de totales tributarios SII y constructor de payload JSON para IoneTax API (RF_03).
 * Principio SOLID (O - Open/Closed): Soporta distintos tipos de DTE (33 Afecta, 34 Exenta, 39 Boleta)
 * mediante reglas declarativas sin modificar la lógica base de emisión.
 */
export class DteCalculator {
  static calculateItemAmount(qty: number, price: number): number {
    if (qty <= 0 || price < 0) {
      throw new Error("La cantidad debe ser mayor a 0 y el precio no puede ser negativo");
    }
    return Math.round(qty * price);
  }

  static calculateTotals(tipoDte: SupportedDteType, items: DteItemInput[]): DteTotals {
    if (!items || items.length === 0) {
      throw new Error("El documento debe incluir al menos un ítem de detalle");
    }

    const subtotal = items.reduce(
      (acc, item) => acc + this.calculateItemAmount(item.qtyItem, item.prcItem),
      0
    );

    if (tipoDte === 34) {
      return {
        mntNeto: 0,
        mntExe: subtotal,
        tasaIVA: 0,
        iva: 0,
        mntTotal: subtotal,
      };
    }

    const iva = Math.round(subtotal * (IVA_RATE / 100));
    return {
      mntNeto: subtotal,
      mntExe: 0,
      tasaIVA: IVA_RATE,
      iva,
      mntTotal: subtotal + iva,
    };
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
    if (params.tipoDte !== 39) {
      if (!params.receptor || !RutValidator.isValid(params.receptor.rutRecep)) {
        throw new Error("Para Facturas (33/34) el receptor y su RUT válido son obligatorios");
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
            ...params.receptor,
            rutRecep: RutValidator.normalize(params.receptor.rutRecep),
          }
        : undefined,
      totales,
      detalles,
    };
  }
}

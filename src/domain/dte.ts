import { validateClienteEmail, validateClienteFieldLength } from "./cliente";
import { parseIsoCalendarDate } from "./date";
import { RutValidator } from "./rut";

export type SupportedDteType = 33 | 34 | 39 | 56 | 61;
export type CodRefType = 1 | 2 | 3;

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

export interface DteReferenciaInput {
  tpoDocRef: SupportedDteType;
  folioRef: number;
  fchRef: string;
  codRef: CodRefType;
  razonRef: string;
}

export interface EmitirDteApiPayload {
  rutEmisor: string;
  tipoDTE: SupportedDteType;
  fchEmis: string;
  fmaPago: number;
  termPagoGlosa?: string;
  isTesting?: boolean;
  receptor?: DteReceptorInput;
  referencias?: Array<{
    nroLinRef: number;
    tipoDocRef: SupportedDteType;
    folioRef: number;
    fchRef: string;
    codRef: CodRefType;
    razonRef: string;
  }>;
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
  56: 19,
  61: 19,
};

export function isSupportedDteType(value: number): value is SupportedDteType {
  return value === 33 || value === 34 || value === 39 || value === 56 || value === 61;
}

export function isReferenceRequired(tipoDte: SupportedDteType): boolean {
  return tipoDte === 56 || tipoDte === 61;
}

export function getDteTypeLabel(tipoDte: number): string {
  const labels: Record<number, string> = {
    33: "Factura Electrónica",
    34: "Factura Exenta",
    39: "Boleta Electrónica",
    56: "Nota de Débito",
    61: "Nota de Crédito",
  };
  return labels[tipoDte] ?? `DTE ${tipoDte}`;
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

  static calculateTotals(
    tipoDte: SupportedDteType,
    items: DteItemInput[],
    options?: { esExento?: boolean }
  ): DteTotals {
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

    const tasaIVA = options?.esExento ? 0 : TAX_RATES[tipoDte];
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
  static calculateDisplayTotals(
    tipoDte: SupportedDteType,
    items: DteItemInput[],
    options?: { esExento?: boolean }
  ): DteTotals {
    const safeItems = (items || []).map((it) => ({
      ...it,
      qtyItem: Number.isFinite(it.qtyItem) && it.qtyItem > 0 ? it.qtyItem : 0,
      prcItem: Number.isFinite(it.prcItem) && it.prcItem >= 0 ? it.prcItem : 0,
    }));

    const subtotal = safeItems.reduce(
      (acc, item) => acc + Math.round(item.qtyItem * item.prcItem),
      0
    );

    const tasaIVA = options?.esExento ? 0 : (TAX_RATES[tipoDte] ?? 19);
    if (tasaIVA === 0) {
      return { mntNeto: 0, mntExe: subtotal, tasaIVA: 0, iva: 0, mntTotal: subtotal };
    }
    const iva = Math.round(subtotal * (tasaIVA / 100));
    return { mntNeto: subtotal, mntExe: 0, tasaIVA, iva, mntTotal: subtotal + iva };
  }
}

export function isDteValidationError(message: string): boolean {
  return (
    message.includes("CAF") ||
    message.includes("RUT") ||
    message.includes("obligatorio") ||
    message.includes("ítem") ||
    message.includes("inválid") ||
    message.includes("cantidad") ||
    message.includes("precio") ||
    message.includes("Fecha") ||
    message.includes("referencia") ||
    message.includes("Referencia") ||
    message.includes("Complete") ||
    message.includes("caracteres") ||
    message.includes("máximo") ||
    message.includes("correo") ||
    message.includes("Correo")
  );
}

export class DtePayloadBuilder {
  static validateReferencia(ref?: DteReferenciaInput): DteReferenciaInput {
    if (!ref) {
      throw new Error("Para Notas de Crédito (61) y Débito (56) la referencia al documento original es obligatoria");
    }
    if (!isSupportedDteType(ref.tpoDocRef)) {
      throw new Error("Tipo de documento de referencia inválido");
    }
    if (!Number.isInteger(ref.folioRef) || ref.folioRef <= 0) {
      throw new Error("El folio de referencia debe ser un número entero positivo");
    }
    if (!parseIsoCalendarDate(ref.fchRef)) {
      throw new Error("Fecha de referencia inválida o inexistente (formato esperado YYYY-MM-DD)");
    }
    if (ref.codRef !== 1 && ref.codRef !== 2 && ref.codRef !== 3) {
      throw new Error("Código de referencia SII inválido (use 1: Anula, 2: Corrige texto, 3: Corrige montos)");
    }
    const razon = ref.razonRef?.trim() || "";
    if (!razon) {
      throw new Error("Debe indicar la razón de referencia");
    }
    if (razon.length > 90) {
      throw new Error("La razón de referencia no puede superar los 90 caracteres");
    }

    return {
      tpoDocRef: ref.tpoDocRef,
      folioRef: ref.folioRef,
      fchRef: ref.fchRef,
      codRef: ref.codRef,
      razonRef: razon,
    };
  }

  static build(params: {
    rutEmisor: string;
    tipoDte: SupportedDteType;
    fechaEmision: string;
    formaPago: number;
    glosaPago?: string;
    isTesting?: boolean;
    esExento?: boolean;
    receptor?: DteReceptorInput;
    referencia?: DteReferenciaInput;
    items: DteItemInput[];
  }): EmitirDteApiPayload {
    if (!isSupportedDteType(params.tipoDte)) {
      throw new Error(`Tipo de DTE inválido: ${params.tipoDte}`);
    }

    if (!parseIsoCalendarDate(params.fechaEmision)) {
      throw new Error("Fecha de emisión inválida o inexistente (formato esperado YYYY-MM-DD)");
    }

    if (!Number.isInteger(params.formaPago) || params.formaPago < 1) {
      throw new Error("Forma de pago inválida");
    }

    const glosaPago = params.glosaPago?.trim() || "";
    if (glosaPago.length > 100) {
      throw new Error("La glosa de pago admite máximo 100 caracteres");
    }

    if (params.tipoDte !== 39) {
      const r = params.receptor;
      if (!r || !RutValidator.isValid(r.rutRecep)) {
        throw new Error(
          `Para ${getDteTypeLabel(params.tipoDte)} (${params.tipoDte}) el RUT del receptor es obligatorio y debe ser válido`
        );
      }
      if (!r.rznSocRecep?.trim() || !r.giroRecep?.trim() || !r.dirRecep?.trim() || !r.cmnaRecep?.trim() || !r.ciudadRecep?.trim()) {
        throw new Error("Complete razón social, giro, dirección, comuna y ciudad del receptor");
      }
    }

    if (params.receptor) {
      const receptorChecks: Array<["razonSocial" | "giro" | "direccion" | "comuna" | "ciudad", string]> = [
        ["razonSocial", params.receptor.rznSocRecep?.trim() || ""],
        ["giro", params.receptor.giroRecep?.trim() || ""],
        ["direccion", params.receptor.dirRecep?.trim() || ""],
        ["comuna", params.receptor.cmnaRecep?.trim() || ""],
        ["ciudad", params.receptor.ciudadRecep?.trim() || ""],
      ];
      for (const [field, value] of receptorChecks) {
        const lenErr = validateClienteFieldLength(field, value);
        if (lenErr) throw new Error(lenErr);
      }
      const correo = params.receptor.correoRecep?.trim() || "";
      if (correo) {
        const emailErr = validateClienteEmail(correo);
        if (emailErr) throw new Error(emailErr);
      }
    }

    let validReferencia: DteReferenciaInput | undefined;
    if (isReferenceRequired(params.tipoDte)) {
      validReferencia = this.validateReferencia(params.referencia);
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
      const vlrCodigo = item.vlrCodigo?.trim() || "";
      if (vlrCodigo.length > 35) {
        throw new Error("El código del ítem admite máximo 35 caracteres");
      }
      const unmdItem = item.unmdItem?.trim() || "UN";
      if (unmdItem.length > 10) {
        throw new Error("La unidad de medida del ítem admite máximo 10 caracteres");
      }
    }

    const esExento =
      params.esExento ??
      (isReferenceRequired(params.tipoDte) && validReferencia?.tpoDocRef === 34);

    const totales = DteCalculator.calculateTotals(params.tipoDte, params.items, { esExento });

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
      referencias: validReferencia
        ? [
            {
              nroLinRef: 1,
              tipoDocRef: validReferencia.tpoDocRef,
              folioRef: validReferencia.folioRef,
              fchRef: validReferencia.fchRef,
              codRef: validReferencia.codRef,
              razonRef: validReferencia.razonRef,
            },
          ]
        : undefined,
      totales,
      detalles,
    };
  }
}

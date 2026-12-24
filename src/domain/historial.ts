import { parseIsoCalendarDate } from "./date";
import { isSupportedDteType, type CodRefType, type DteItemInput, type DteReceptorInput, type SupportedDteType } from "./dte";
import { RutValidator } from "./rut";

export interface HistorialQueryParams {
  tipoDte?: string | null;
  folio?: string | null;
  desde?: string | null;
  hasta?: string | null;
  estado?: string | null;
  q?: string | null;
}

export interface NormalizedHistorialFilter {
  tipoDte?: SupportedDteType;
  folio?: number;
  desde?: Date;
  hasta?: Date;
  estadoSii?: string;
  search?: string;
}

/**
 * Normaliza parámetros de consulta para filtrar el historial local de DTEs.
 * Principio SOLID (S - Single Responsibility): Aísla parsing y validación de filtros fuera de los Route Handlers.
 */
export function buildHistorialFilter(query: HistorialQueryParams): NormalizedHistorialFilter {
  const filter: NormalizedHistorialFilter = {};

  if (query.tipoDte) {
    const parsedTipo = Number(query.tipoDte);
    if (isSupportedDteType(parsedTipo)) {
      filter.tipoDte = parsedTipo;
    }
  }

  if (query.folio) {
    const parsedFolio = Number(query.folio);
    if (Number.isInteger(parsedFolio) && parsedFolio > 0) {
      filter.folio = parsedFolio;
    }
  }

  if (query.desde) {
    const parsedDesde = parseIsoCalendarDate(query.desde);
    if (parsedDesde) {
      filter.desde = parsedDesde;
    }
  }

  if (query.hasta) {
    const parsedHasta = parseIsoCalendarDate(query.hasta);
    if (parsedHasta) {
      parsedHasta.setUTCHours(23, 59, 59, 999);
      filter.hasta = parsedHasta;
    }
  }

  if (query.estado && query.estado.trim()) {
    filter.estadoSii = query.estado.trim().toUpperCase();
  }

  if (query.q && query.q.trim()) {
    filter.search = query.q.trim();
  }

  return filter;
}

export interface DteForClone {
  tipoDte: number;
  folio: number;
  fechaEmision: Date | string;
  formaPago: number;
  cliente?: {
    rut: string;
    razonSocial: string;
    giro: string;
    correo: string | null;
    direccion: string;
    comuna: string;
    ciudad: string;
  } | null;
  detalles: Array<{
    vlrCodigo: string | null;
    nmbItem: string;
    dscItem: string | null;
    qtyItem: number | string;
    unmdItem: string;
    prcItem: number | string;
  }>;
}

export interface EmissionPrefill {
  tipoDte: SupportedDteType;
  formaPago: number;
  receptor?: DteReceptorInput;
  items: DteItemInput[];
  referencia?: {
    tpoDocRef: SupportedDteType;
    folioRef: number;
    fchRef: string;
    codRef: CodRefType;
    razonRef: string;
  };
}

/**
 * Construye datos de precarga para RF_04 (Duplicar DTE) o RF_05 (Referenciar en NC/ND).
 */
export function cloneDteForEmission(
  doc: DteForClone,
  options?: { targetTipoDte?: SupportedDteType; codRef?: CodRefType; razonRef?: string }
): EmissionPrefill {
  const sourceTipo: SupportedDteType = isSupportedDteType(doc.tipoDte) ? doc.tipoDte : 33;
  const targetTipo: SupportedDteType = options?.targetTipoDte ?? sourceTipo;

  const fechaIso =
    doc.fechaEmision instanceof Date
      ? doc.fechaEmision.toISOString().slice(0, 10)
      : String(doc.fechaEmision).slice(0, 10);

  const items: DteItemInput[] =
    doc.detalles.length > 0
      ? doc.detalles.map((d) => ({
          vlrCodigo: d.vlrCodigo ?? "",
          nmbItem: d.nmbItem,
          dscItem: d.dscItem ?? undefined,
          qtyItem: Number(d.qtyItem),
          unmdItem: d.unmdItem || "UN",
          prcItem: Number(d.prcItem),
        }))
      : [{ vlrCodigo: "", nmbItem: "", qtyItem: 1, unmdItem: "UN", prcItem: 0 }];

  const receptor: DteReceptorInput | undefined = doc.cliente
    ? {
        rutRecep: RutValidator.formatDisplay(doc.cliente.rut),
        rznSocRecep: doc.cliente.razonSocial,
        giroRecep: doc.cliente.giro,
        correoRecep: doc.cliente.correo ?? "",
        dirRecep: doc.cliente.direccion,
        cmnaRecep: doc.cliente.comuna,
        ciudadRecep: doc.cliente.ciudad,
      }
    : undefined;

  const prefill: EmissionPrefill = {
    tipoDte: targetTipo,
    formaPago: doc.formaPago || 1,
    receptor,
    items,
  };

  if (targetTipo === 56 || targetTipo === 61) {
    prefill.referencia = {
      tpoDocRef: sourceTipo,
      folioRef: doc.folio,
      fchRef: fechaIso,
      codRef: options?.codRef ?? (targetTipo === 61 ? 1 : 3),
      razonRef:
        options?.razonRef ??
        (targetTipo === 61
          ? `Anula ${sourceTipo === 33 ? "Factura" : "DTE"} folio ${doc.folio}`
          : `Ajuste a DTE folio ${doc.folio}`),
    };
  }

  return prefill;
}

export function escapeXml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface DteXmlInput {
  tipoDte: number;
  folio: number;
  fechaEmision: Date | string;
  formaPago: number;
  mntNeto: number;
  mntExe: number;
  tasaIva: number;
  iva: number;
  mntTotal: number;
  trackId: string | null;
  estadoSii: string;
  tipoDocRef?: number | null;
  folioRef?: number | null;
  fechaRef?: Date | string | null;
  codRef?: number | null;
  razonRef?: string | null;
  empresa: {
    rut: string;
    razonSocial: string;
    giro: string;
    direccion: string;
    comuna: string;
    ciudad: string;
  };
  cliente?: {
    rut: string;
    razonSocial: string;
    giro: string;
    direccion: string;
    comuna: string;
    ciudad: string;
  } | null;
  detalles: Array<{
    nroLinDet: number;
    vlrCodigo: string | null;
    nmbItem: string;
    qtyItem: number | string;
    unmdItem: string;
    prcItem: number | string;
    montoItem: number;
  }>;
}

/**
 * Genera representación XML SII del DTE para descarga desde historial local (RF_06).
 */
export function buildDteXmlDocument(doc: DteXmlInput): string {
  const fchEmis =
    doc.fechaEmision instanceof Date
      ? doc.fechaEmision.toISOString().slice(0, 10)
      : String(doc.fechaEmision).slice(0, 10);

  const receptorXml = doc.cliente
    ? `    <Receptor>
      <RUTRecep>${escapeXml(doc.cliente.rut)}</RUTRecep>
      <RznSocRecep>${escapeXml(doc.cliente.razonSocial)}</RznSocRecep>
      <GiroRecep>${escapeXml(doc.cliente.giro)}</GiroRecep>
      <DirRecep>${escapeXml(doc.cliente.direccion)}</DirRecep>
      <CmnaRecep>${escapeXml(doc.cliente.comuna)}</CmnaRecep>
      <CiudadRecep>${escapeXml(doc.cliente.ciudad)}</CiudadRecep>
    </Receptor>`
    : "";

  const detallesXml = doc.detalles
    .map(
      (d) => `    <Detalle>
      <NroLinDet>${escapeXml(d.nroLinDet)}</NroLinDet>${
        d.vlrCodigo ? `\n      <CdgItem><TpoCodigo>INT</TpoCodigo><VlrCodigo>${escapeXml(d.vlrCodigo)}</VlrCodigo></CdgItem>` : ""
      }
      <NmbItem>${escapeXml(d.nmbItem)}</NmbItem>
      <QtyItem>${escapeXml(Number(d.qtyItem))}</QtyItem>
      <UnmdItem>${escapeXml(d.unmdItem)}</UnmdItem>
      <PrcItem>${escapeXml(Number(d.prcItem))}</PrcItem>
      <MontoItem>${escapeXml(d.montoItem)}</MontoItem>
    </Detalle>`
    )
    .join("\n");

  let refXml = "";
  if (doc.tipoDocRef && doc.folioRef) {
    const fchRef =
      doc.fechaRef instanceof Date
        ? doc.fechaRef.toISOString().slice(0, 10)
        : doc.fechaRef
          ? String(doc.fechaRef).slice(0, 10)
          : fchEmis;
    refXml = `\n    <Referencia>
      <NroLinRef>1</NroLinRef>
      <TpoDocRef>${escapeXml(doc.tipoDocRef)}</TpoDocRef>
      <FolioRef>${escapeXml(doc.folioRef)}</FolioRef>
      <FchRef>${escapeXml(fchRef)}</FchRef>${
        doc.codRef ? `\n      <CodRef>${escapeXml(doc.codRef)}</CodRef>` : ""
      }${
        doc.razonRef ? `\n      <RazonRef>${escapeXml(doc.razonRef)}</RazonRef>` : ""
      }
    </Referencia>`;
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<DTE version="1.0">
  <Documento ID="DTE-${escapeXml(doc.tipoDte)}-${escapeXml(doc.folio)}">
    <Encabezado>
      <IdDoc>
        <TipoDTE>${escapeXml(doc.tipoDte)}</TipoDTE>
        <Folio>${escapeXml(doc.folio)}</Folio>
        <FchEmis>${escapeXml(fchEmis)}</FchEmis>
        <FmaPago>${escapeXml(doc.formaPago)}</FmaPago>
      </IdDoc>
      <Emisor>
        <RUTEmisor>${escapeXml(doc.empresa.rut)}</RUTEmisor>
        <RznSoc>${escapeXml(doc.empresa.razonSocial)}</RznSoc>
        <GiroEmis>${escapeXml(doc.empresa.giro)}</GiroEmis>
        <DirOrigen>${escapeXml(doc.empresa.direccion)}</DirOrigen>
        <CmnaOrigen>${escapeXml(doc.empresa.comuna)}</CmnaOrigen>
        <CiudadOrigen>${escapeXml(doc.empresa.ciudad)}</CiudadOrigen>
      </Emisor>
${receptorXml}
      <Totales>
        <MntNeto>${escapeXml(doc.mntNeto)}</MntNeto>
        <MntExe>${escapeXml(doc.mntExe)}</MntExe>
        <TasaIVA>${escapeXml(doc.tasaIva)}</TasaIVA>
        <IVA>${escapeXml(doc.iva)}</IVA>
        <MntTotal>${escapeXml(doc.mntTotal)}</MntTotal>
      </Totales>
    </Encabezado>
${detallesXml}${refXml}
    <EstadoSII TrackID="${escapeXml(doc.trackId || "")}">${escapeXml(doc.estadoSii)}</EstadoSII>
  </Documento>
</DTE>
`;
}

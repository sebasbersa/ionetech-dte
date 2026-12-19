import { jsPDF } from "jspdf";
import { getDteTypeLabel } from "@/domain/dte";
import { RutValidator } from "@/domain/rut";

export interface DtePdfInput {
  tipoDte: number;
  folio: number;
  fechaEmision: string;
  formaPago: number;
  mntNeto: number;
  mntExe: number;
  tasaIva: number;
  iva: number;
  mntTotal: number;
  estadoSii: string;
  trackId: string | null;
  esPrueba: boolean;
  tipoDocRef?: number | null;
  folioRef?: number | null;
  fechaRef?: string | null;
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
    correo?: string | null;
  } | null;
  detalles: Array<{
    nroLinDet: number;
    vlrCodigo?: string | null;
    nmbItem: string;
    qtyItem: number;
    unmdItem: string;
    prcItem: number;
    montoItem: number;
  }>;
}

function clp(value: number): string {
  return `$${Math.round(value).toLocaleString("es-CL")}`;
}

export function generateDtePdfBuffer(docData: DtePdfInput): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = 16;

  // Emisor (izquierda)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(16, 43, 66);
  doc.text(docData.empresa.razonSocial.toUpperCase(), margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(60, 60, 59);
  const giroLines = doc.splitTextToSize(`Giro: ${docData.empresa.giro}`, 105);
  doc.text(giroLines, margin, y);
  y += giroLines.length * 4;
  doc.text(
    `${docData.empresa.direccion}, ${docData.empresa.comuna}, ${docData.empresa.ciudad}`,
    margin,
    y
  );
  y += 4;
  if (docData.esPrueba) {
    doc.setFont("helvetica", "bold");
    doc.setTextColor(146, 64, 14);
    doc.text("DOCUMENTO DE PRUEBA (SIN VALIDEZ TRIBUTARIA)", margin, y + 1);
  }

  // Recuadro rojo SII (derecha)
  const boxW = 68;
  const boxH = 26;
  const boxX = pageWidth - margin - boxW;
  const boxY = 12;
  doc.setDrawColor(185, 28, 28);
  doc.setLineWidth(0.7);
  doc.rect(boxX, boxY, boxW, boxH);

  doc.setTextColor(185, 28, 28);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(
    `R.U.T.: ${RutValidator.formatDisplay(docData.empresa.rut)}`,
    boxX + boxW / 2,
    boxY + 7,
    { align: "center" }
  );
  doc.setFontSize(9);
  doc.text(
    getDteTypeLabel(docData.tipoDte).toUpperCase(),
    boxX + boxW / 2,
    boxY + 14,
    { align: "center" }
  );
  doc.setFontSize(11);
  doc.text(`N° ${docData.folio}`, boxX + boxW / 2, boxY + 21, {
    align: "center",
  });

  y = Math.max(y + 10, boxY + boxH + 6);

  // Datos del receptor y metadata
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  const metaStartY = y;
  const hasRef = Boolean(docData.tipoDocRef && docData.folioRef);
  const metaHeight = docData.cliente ? (hasRef ? 32 : 25) : 14;
  doc.rect(margin, metaStartY, pageWidth - margin * 2, metaHeight, "FD");

  let my = metaStartY + 6;
  doc.setTextColor(30, 41, 59);
  doc.setFontSize(8.5);
  doc.setFont("helvetica", "bold");
  doc.text("Fecha Emisión:", margin + 3, my);
  doc.setFont("helvetica", "normal");
  doc.text(docData.fechaEmision, margin + 28, my);

  doc.setFont("helvetica", "bold");
  doc.text("Track ID:", margin + 80, my);
  doc.setFont("helvetica", "normal");
  doc.text(docData.trackId || "N/A", margin + 96, my);

  doc.setFont("helvetica", "bold");
  doc.text("Estado:", margin + 140, my);
  doc.setFont("helvetica", "normal");
  doc.text(docData.estadoSii, margin + 153, my);

  if (docData.cliente) {
    my += 5.5;
    doc.setFont("helvetica", "bold");
    doc.text("Señor(es):", margin + 3, my);
    doc.setFont("helvetica", "normal");
    doc.text(docData.cliente.razonSocial.slice(0, 58), margin + 28, my);

    doc.setFont("helvetica", "bold");
    doc.text("RUT:", margin + 140, my);
    doc.setFont("helvetica", "normal");
    doc.text(RutValidator.formatDisplay(docData.cliente.rut), margin + 149, my);

    my += 5.5;
    doc.setFont("helvetica", "bold");
    doc.text("Giro:", margin + 3, my);
    doc.setFont("helvetica", "normal");
    doc.text(docData.cliente.giro.slice(0, 75), margin + 28, my);

    my += 5.5;
    doc.setFont("helvetica", "bold");
    doc.text("Dirección:", margin + 3, my);
    doc.setFont("helvetica", "normal");
    doc.text(
      `${docData.cliente.direccion}, ${docData.cliente.comuna}, ${docData.cliente.ciudad}`,
      margin + 28,
      my
    );
  }

  if (hasRef) {
    my += 6;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(146, 64, 14);
    doc.text(
      `Referencia SII: Tipo ${docData.tipoDocRef} Folio #${docData.folioRef}${
        docData.codRef ? ` (CodRef ${docData.codRef})` : ""
      }${docData.razonRef ? ` — ${docData.razonRef}` : ""}`,
      margin + 3,
      my
    );
    doc.setTextColor(30, 41, 59);
  }

  y = metaStartY + metaHeight + 8;

  // Cabecera de tabla de ítems
  doc.setFillColor(16, 43, 66);
  doc.rect(margin, y, pageWidth - margin * 2, 7.5, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.text("#", margin + 3, y + 5);
  doc.text("Descripción", margin + 14, y + 5);
  doc.text("Cant.", margin + 118, y + 5, { align: "right" });
  doc.text("P. Unit.", margin + 148, y + 5, { align: "right" });
  doc.text("Total", pageWidth - margin - 3, y + 5, { align: "right" });
  y += 7.5;

  // Filas de detalle
  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 41, 59);
  for (const det of docData.detalles) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    const label = det.vlrCodigo ? `[${det.vlrCodigo}] ${det.nmbItem}` : det.nmbItem;
    const descLines = doc.splitTextToSize(label, 96);
    const rowH = Math.max(7, descLines.length * 4.2 + 2.5);

    doc.setDrawColor(226, 232, 240);
    doc.line(margin, y + rowH, pageWidth - margin, y + rowH);
    doc.text(String(det.nroLinDet), margin + 3, y + 5);
    doc.text(descLines, margin + 14, y + 5);
    doc.text(String(det.qtyItem), margin + 118, y + 5, { align: "right" });
    doc.text(clp(det.prcItem), margin + 148, y + 5, { align: "right" });
    doc.text(clp(det.montoItem), pageWidth - margin - 3, y + 5, { align: "right" });
    y += rowH;
  }

  // Totales
  y += 8;
  const totXLabel = pageWidth - margin - 52;
  const totXVal = pageWidth - margin - 3;
  doc.setFontSize(9);

  if (docData.mntNeto > 0) {
    doc.setFont("helvetica", "normal");
    doc.text("Neto:", totXLabel, y);
    doc.text(clp(docData.mntNeto), totXVal, y, { align: "right" });
    y += 5.5;
  }
  if (docData.mntExe > 0) {
    doc.setFont("helvetica", "normal");
    doc.text("Exento:", totXLabel, y);
    doc.text(clp(docData.mntExe), totXVal, y, { align: "right" });
    y += 5.5;
  }

  doc.setFont("helvetica", "normal");
  doc.text(`IVA (${docData.tasaIva}%):`, totXLabel, y);
  doc.text(clp(docData.iva), totXVal, y, { align: "right" });
  y += 6.5;

  doc.setDrawColor(16, 43, 66);
  doc.setLineWidth(0.5);
  doc.line(totXLabel - 2, y - 4, pageWidth - margin, y - 4);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(16, 43, 66);
  doc.text("TOTAL:", totXLabel, y + 1);
  doc.text(clp(docData.mntTotal), totXVal, y + 1, { align: "right" });

  // Pie de página
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    "Representación impresa generada por Ionetech DTE — Portal Web de Facturación Electrónica.",
    pageWidth / 2,
    doc.internal.pageSize.getHeight() - 10,
    { align: "center" }
  );

  return Buffer.from(doc.output("arraybuffer"));
}

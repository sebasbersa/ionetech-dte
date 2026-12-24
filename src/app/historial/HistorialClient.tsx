"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Copy,
  Download,
  Eye,
  FileMinus2,
  FilePlus2,
  FileText,
  Printer,
  Search,
  X,
} from "lucide-react";
import { getDteTypeLabel } from "@/domain/dte";
import { RutValidator } from "@/domain/rut";

export interface HistorialDocItem {
  id: string;
  tipoDte: number;
  folio: number;
  fechaEmision: string;
  mntNeto: number;
  mntExe: number;
  tasaIva: number;
  iva: number;
  mntTotal: number;
  estadoSii: string;
  trackId: string | null;
  esPrueba: boolean;
  tipoDocRef: number | null;
  folioRef: number | null;
  codRef: number | null;
  razonRef: string | null;
  cliente: {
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
    qtyItem: number;
    unmdItem: string;
    prcItem: number;
    montoItem: number;
  }>;
}

interface EmpresaSummary {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad: string;
}

export function HistorialClient({
  empresa,
  initialDocs,
}: {
  empresa: EmpresaSummary | null;
  initialDocs: HistorialDocItem[];
}) {
  const [docs, setDocs] = useState<HistorialDocItem[]>(initialDocs);
  const [tipoDte, setTipoDte] = useState("");
  const [folio, setFolio] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [estado, setEstado] = useState("");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<HistorialDocItem | null>(null);

  async function applyFilters(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (tipoDte) sp.set("tipoDte", tipoDte);
      if (folio) sp.set("folio", folio);
      if (desde) sp.set("desde", desde);
      if (hasta) sp.set("hasta", hasta);
      if (estado) sp.set("estado", estado);
      if (q) sp.set("q", q);

      const res = await fetch(`/api/dtes?${sp.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const normalized: HistorialDocItem[] = (data.documentos || []).map(
          (d: HistorialDocItem & { fechaEmision: string }) => ({
            ...d,
            fechaEmision: String(d.fechaEmision).slice(0, 10),
            detalles: (d.detalles || []).map((det) => ({
              ...det,
              qtyItem: Number(det.qtyItem),
              prcItem: Number(det.prcItem),
            })),
          })
        );
        setDocs(normalized);
      }
    } finally {
      setLoading(false);
    }
  }

  function clearFilters() {
    setTipoDte("");
    setFolio("");
    setDesde("");
    setHasta("");
    setEstado("");
    setQ("");
    setDocs(initialDocs);
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileText className="w-6 h-6 text-[#102B42]" />
          Historial de DTEs
        </h2>
        <Link
          href="/emitir"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
        >
          <FilePlus2 className="w-4 h-4" />
          Emitir DTE
        </Link>
      </div>

      <form
        onSubmit={applyFilters}
        className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end print:hidden"
      >
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tipo DTE</label>
          <select
            value={tipoDte}
            onChange={(e) => setTipoDte(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
          >
            <option value="">Todos</option>
            <option value="33">33 — Factura</option>
            <option value="34">34 — Exenta</option>
            <option value="39">39 — Boleta</option>
            <option value="61">61 — Nota Crédito</option>
            <option value="56">56 — Nota Débito</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Folio</label>
          <input
            type="number"
            min={1}
            placeholder="Ej. 101"
            value={folio}
            onChange={(e) => setFolio(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Desde</label>
          <input
            type="date"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">Hasta</label>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Estado SII
          </label>
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
          >
            <option value="">Todos</option>
            <option value="ACEPTADO_SII">ACEPTADO_SII</option>
            <option value="EMITIDO">EMITIDO</option>
            <option value="RECHAZADO">RECHAZADO</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Cliente / RUT
          </label>
          <input
            type="text"
            placeholder="Razón social o RUT"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-6 flex items-center justify-end gap-2 pt-1">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#102B42] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            {loading ? "..." : "Filtrar"}
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            Limpiar
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto print:hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
              <th className="py-3 px-4">Documento</th>
              <th className="py-3 px-4">Folio</th>
              <th className="py-3 px-4">Fecha</th>
              <th className="py-3 px-4">Receptor</th>
              <th className="py-3 px-4 text-right">Total</th>
              <th className="py-3 px-4">Estado</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {docs.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-slate-500">
                  No se encontraron documentos para los filtros seleccionados.
                </td>
              </tr>
            ) : (
              docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-semibold text-slate-800">
                    {d.tipoDte} — {getDteTypeLabel(d.tipoDte)}
                    {d.tipoDocRef && d.folioRef && (
                      <span className="block text-[10px] font-normal text-amber-700">
                        Ref: Tipo {d.tipoDocRef} #{d.folioRef}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold tabular-nums">#{d.folio}</td>
                  <td className="py-3 px-4 text-slate-600 tabular-nums whitespace-nowrap">{d.fechaEmision}</td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-800">
                      {d.cliente?.razonSocial || "Consumidor Final"}
                    </p>
                    {d.cliente && (
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {RutValidator.formatDisplay(d.cliente.rut)}
                      </p>
                    )}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold text-slate-900 tabular-nums">
                    ${d.mntTotal.toLocaleString("es-CL")}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                        d.estadoSii === "RECHAZADO"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      {d.estadoSii}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPreviewDoc(d)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        Ver
                      </button>
                      <a
                        href={`/api/dtes/${d.id}/xml`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Download className="w-3 h-3" />
                        XML
                      </a>
                      <Link
                        href={`/emitir?duplicar=${d.id}`}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-[11px] font-medium text-[#102B42] hover:bg-slate-100"
                      >
                        <Copy className="w-3 h-3" />
                        Duplicar
                      </Link>
                      {(d.tipoDte === 33 || d.tipoDte === 34) && (
                        <Link
                          href={`/emitir?referenciar=${d.id}&tipo=61`}
                          title="Emitir Nota de Crédito"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300"
                        >
                          <FileMinus2 className="w-3 h-3" />
                          NC
                        </Link>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 print:static print:inset-auto print:bg-white print:p-0 print:block">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-4 print:max-h-none print:overflow-visible print:shadow-none print:border-0 print:max-w-none print:p-0">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 print:border-black">
              <div>
                <p className="text-xs font-bold uppercase text-slate-500">
                  {empresa?.razonSocial || "Ionetech SpA"}
                </p>
                <p className="text-xs text-slate-500">
                  {empresa ? `RUT ${RutValidator.formatDisplay(empresa.rut)} — ${empresa.giro}` : ""}
                </p>
                <p className="text-xs text-slate-500">
                  {empresa ? `${empresa.direccion}, ${empresa.comuna}, ${empresa.ciudad}` : ""}
                </p>
              </div>
              <div className="border-2 border-red-700 text-red-700 px-4 py-2 text-center rounded">
                <p className="text-[11px] font-bold uppercase">
                  R.U.T.: {empresa ? RutValidator.formatDisplay(empresa.rut) : ""}
                </p>
                <p className="text-xs font-bold uppercase">
                  {getDteTypeLabel(previewDoc.tipoDte)}
                </p>
                <p className="text-sm font-extrabold">N° {previewDoc.folio}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg">
              <div>
                <span className="font-semibold text-slate-600">Fecha Emisión:</span>{" "}
                {previewDoc.fechaEmision}
              </div>
              <div>
                <span className="font-semibold text-slate-600">Track ID SII:</span>{" "}
                {previewDoc.trackId || "N/A"}
              </div>
              {previewDoc.cliente && (
                <>
                  <div>
                    <span className="font-semibold text-slate-600">Receptor:</span>{" "}
                    {previewDoc.cliente.razonSocial}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-600">RUT Receptor:</span>{" "}
                    {RutValidator.formatDisplay(previewDoc.cliente.rut)}
                  </div>
                  <div className="col-span-2">
                    <span className="font-semibold text-slate-600">Dirección:</span>{" "}
                    {previewDoc.cliente.direccion}, {previewDoc.cliente.comuna},{" "}
                    {previewDoc.cliente.ciudad}
                  </div>
                </>
              )}
              {previewDoc.tipoDocRef && previewDoc.folioRef && (
                <div className="col-span-2 text-amber-800 font-semibold">
                  Referencia SII: Tipo {previewDoc.tipoDocRef} Folio #{previewDoc.folioRef} —{" "}
                  {previewDoc.razonRef}
                </div>
              )}
            </div>

            <table className="w-full text-xs border border-slate-200">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-2 text-left">#</th>
                  <th className="p-2 text-left">Descripción</th>
                  <th className="p-2 text-right">Cant.</th>
                  <th className="p-2 text-right">P. Unit</th>
                  <th className="p-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {previewDoc.detalles.map((det) => (
                  <tr key={det.nroLinDet}>
                    <td className="p-2">{det.nroLinDet}</td>
                    <td className="p-2">{det.nmbItem}</td>
                    <td className="p-2 text-right">{det.qtyItem}</td>
                    <td className="p-2 text-right">${det.prcItem.toLocaleString("es-CL")}</td>
                    <td className="p-2 text-right font-semibold">
                      ${det.montoItem.toLocaleString("es-CL")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex flex-col items-end text-xs space-y-1 pt-2">
              {previewDoc.mntNeto > 0 && (
                <p>
                  Neto: <strong>${previewDoc.mntNeto.toLocaleString("es-CL")}</strong>
                </p>
              )}
              {previewDoc.mntExe > 0 && (
                <p>
                  Exento: <strong>${previewDoc.mntExe.toLocaleString("es-CL")}</strong>
                </p>
              )}
              <p>
                IVA ({previewDoc.tasaIva}%):{" "}
                <strong>${previewDoc.iva.toLocaleString("es-CL")}</strong>
              </p>
              <p className="text-base font-bold text-[#102B42]">
                TOTAL: ${previewDoc.mntTotal.toLocaleString("es-CL")}
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200 print:hidden">
              <a
                href={`/api/dtes/${previewDoc.id}/pdf?formato=carta`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#102B42] text-white text-xs font-semibold hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                PDF Carta
              </a>
              <a
                href={`/api/dtes/${previewDoc.id}/pdf?formato=termico`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                PDF 80mm
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / Guardar PDF
              </button>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

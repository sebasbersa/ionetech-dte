"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, FilePlus2, Plus, Trash2 } from "lucide-react";
import { DteCalculator, type SupportedDteType } from "@/domain/dte";
import { RutValidator } from "@/domain/rut";

interface CafSummary {
  tipoDte: number;
  vigente: boolean;
  foliosDisponibles: number;
  motivoBloqueo?: string;
}

export function EmitirClient({ cafSummaries }: { cafSummaries: CafSummary[] }) {
  const [tipoDte, setTipoDte] = useState<SupportedDteType>(33);
  const [isTesting, setIsTesting] = useState(false);
  const [fechaEmision, setFechaEmision] = useState(new Date().toISOString().slice(0, 10));
  const [receptor, setReceptor] = useState({
    rutRecep: "76192083-9",
    rznSocRecep: "DISTRIBUIDORA Y LOGISTICA CHILE SPA",
    giroRecep: "VENTA AL POR MAYOR DE MATERIALES",
    correoRecep: "dte@distribuidora.cl",
    dirRecep: "Av. Las Industrias 1420",
    cmnaRecep: "SAN JOAQUIN",
    ciudadRecep: "SANTIAGO",
  });
  const [items, setItems] = useState([
    {
      vlrCodigo: "SERV-01",
      nmbItem: "SOPORTE MENSUAL PLATAFORMA WEB",
      qtyItem: 1,
      unmdItem: "UN",
      prcItem: 150000,
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    folio: number;
    trackId: string;
    estado: string;
    payload: unknown;
  } | null>(null);

  const currentCaf = cafSummaries.find((c) => c.tipoDte === tipoDte);
  const cafBlocked = !isTesting && (!currentCaf || !currentCaf.vigente);

  const totals = DteCalculator.calculateTotals(tipoDte, items);
  const rutValid = tipoDte === 39 || RutValidator.isValid(receptor.rutRecep);

  function addItem() {
    setItems([
      ...items,
      { vlrCodigo: "", nmbItem: "", qtyItem: 1, unmdItem: "UN", prcItem: 0 },
    ]);
  }

  function removeItem(idx: number) {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/dtes/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoDte,
          fechaEmision,
          formaPago: 1,
          isTesting,
          receptor: tipoDte === 39 ? undefined : receptor,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al emitir documento");
      } else {
        setResult({
          folio: data.documento.folio,
          trackId: data.documento.trackId,
          estado: data.documento.estadoSii,
          payload: data.payloadEnviado,
        });
      }
    } catch {
      setError("Error de red al comunicarse con el servidor");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FilePlus2 className="w-6 h-6 text-[#102B42]" />
            Emisión de Documentos Tributarios (RF_03)
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Compila y despacha un JSON estructurado hacia la API IoneTax (la firma XML y comunicación SII ocurren en la API).
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isTesting}
            onChange={(e) => setIsTesting(e.target.checked)}
            className="rounded border-slate-300"
          />
          Modo Prueba API (isTesting)
        </label>
      </div>

      {/* Banner de bloqueo por CAF vencido o inexistente */}
      {cafBlocked && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm">
            <p className="font-bold">Emisión Bloqueada para DTE Tipo {tipoDte}</p>
            <p className="text-xs mt-0.5">
              {currentCaf?.motivoBloqueo ||
                `No hay un archivo CAF vigente cargado para el tipo DTE ${tipoDte}. Suba un CAF vigente o active Modo Prueba (isTesting).`}
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {result && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            DTE Emitido Exitosamente — Folio #{result.folio} · Track ID: {result.trackId} ({result.estado})
          </div>
          <details className="text-xs text-emerald-900">
            <summary className="cursor-pointer font-semibold underline">
              Ver JSON enviado a POST /api/v1/dtes/emitir
            </summary>
            <pre className="mt-2 p-3 rounded bg-slate-900 text-slate-100 overflow-x-auto text-[11px]">
              {JSON.stringify(result.payload, null, 2)}
            </pre>
          </details>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Tipo y Fecha */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo de Documento *
            </label>
            <select
              value={tipoDte}
              onChange={(e) => setTipoDte(Number(e.target.value) as SupportedDteType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            >
              <option value={33}>33 — Factura Electrónica Afecta (19% IVA)</option>
              <option value={34}>34 — Factura Exenta Electrónica (0% IVA)</option>
              <option value={39}>39 — Boleta Electrónica</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha de Emisión *
            </label>
            <input
              type="date"
              required
              value={fechaEmision}
              onChange={(e) => setFechaEmision(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>
        </div>

        {/* Receptor */}
        {tipoDte !== 39 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-800">Datos del Receptor</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RUT Receptor *
                </label>
                <input
                  type="text"
                  required
                  value={receptor.rutRecep}
                  onChange={(e) => setReceptor({ ...receptor, rutRecep: e.target.value })}
                  className={`w-full px-3 py-2 text-sm border rounded-lg ${
                    rutValid ? "border-slate-300" : "border-red-400"
                  }`}
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Razón Social *
                </label>
                <input
                  type="text"
                  required
                  value={receptor.rznSocRecep}
                  onChange={(e) => setReceptor({ ...receptor, rznSocRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Giro *</label>
                <input
                  type="text"
                  required
                  value={receptor.giroRecep}
                  onChange={(e) => setReceptor({ ...receptor, giroRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Comuna *</label>
                <input
                  type="text"
                  required
                  value={receptor.cmnaRecep}
                  onChange={(e) => setReceptor({ ...receptor, cmnaRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        {/* Ítems y Totales */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">Detalle de Ítems</h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B42] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar línea
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="Código"
                  value={item.vlrCodigo}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].vlrCodigo = e.target.value;
                    setItems(next);
                  }}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  placeholder="Nombre del producto o servicio"
                  value={item.nmbItem}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].nmbItem = e.target.value;
                    setItems(next);
                  }}
                  className="col-span-5 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={item.qtyItem}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].qtyItem = Number(e.target.value);
                    setItems(next);
                  }}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg text-right"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={item.prcItem}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx].prcItem = Number(e.target.value);
                    setItems(next);
                  }}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg text-right"
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col items-end space-y-1 text-sm">
            <p className="text-slate-600">
              Neto / Exento:{" "}
              <strong className="text-slate-900">
                ${(totals.mntNeto + totals.mntExe).toLocaleString("es-CL")}
              </strong>
            </p>
            <p className="text-slate-600">
              IVA ({totals.tasaIVA}%):{" "}
              <strong className="text-slate-900">${totals.iva.toLocaleString("es-CL")}</strong>
            </p>
            <p className="text-lg font-bold text-[#102B42]">
              Total: ${totals.mntTotal.toLocaleString("es-CL")}
            </p>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting || cafBlocked || !rutValid}
            className="px-6 py-3 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-40 cursor-pointer"
          >
            {submitting ? "Enviando JSON a IoneTax API..." : "Emitir Documento Electrónico"}
          </button>
        </div>
      </form>
    </div>
  );
}

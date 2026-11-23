"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, FilePlus2, Plus, Trash2 } from "lucide-react";
import { DteCalculator, type SupportedDteType } from "@/domain/dte";
import { RutValidator } from "@/domain/rut";

interface CafSummary {
  tipoDte: number;
  vigente: boolean;
  foliosDisponibles: number;
  motivoBloqueo?: string;
}

interface ItemRow {
  vlrCodigo: string;
  nmbItem: string;
  qtyItem: number;
  unmdItem: string;
  prcItem: number;
}

function getLocalChileDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

export function EmitirClient({ cafSummaries }: { cafSummaries: CafSummary[] }) {
  const router = useRouter();
  const [tipoDte, setTipoDte] = useState<SupportedDteType>(33);
  const [isTesting, setIsTesting] = useState(false);
  const [fechaEmision, setFechaEmision] = useState(getLocalChileDate);
  const [receptor, setReceptor] = useState({
    rutRecep: "",
    rznSocRecep: "",
    giroRecep: "",
    correoRecep: "",
    dirRecep: "",
    cmnaRecep: "",
    ciudadRecep: "SANTIAGO",
  });
  const [items, setItems] = useState<ItemRow[]>([
    {
      vlrCodigo: "",
      nmbItem: "",
      qtyItem: 1,
      unmdItem: "UN",
      prcItem: 0,
    },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    folio: number;
    trackId: string;
    estado: string;
  } | null>(null);

  const currentCaf = cafSummaries.find((c) => c.tipoDte === tipoDte);
  const cafBlocked = !isTesting && (!currentCaf || !currentCaf.vigente);

  const totals = DteCalculator.calculateDisplayTotals(tipoDte, items);
  const rutValid = tipoDte === 39 || (receptor.rutRecep.trim() !== "" && RutValidator.isValid(receptor.rutRecep));

  function updateItem(idx: number, patch: Partial<ItemRow>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { vlrCodigo: "", nmbItem: "", qtyItem: 1, unmdItem: "UN", prcItem: 0 },
    ]);
  }

  function removeItem(idx: number) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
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
        });
        router.refresh();
      }
    } catch {
      setError("No se pudo conectar con el servidor");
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
            Emitir DTE
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Complete los datos del documento para emitirlo.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isTesting}
            onChange={(e) => setIsTesting(e.target.checked)}
            className="rounded border-slate-300"
          />
          Emitir como prueba
        </label>
      </div>

      {cafBlocked && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm">
            <p className="font-bold">Emisión bloqueada para DTE Tipo {tipoDte}</p>
            <p className="text-xs mt-0.5">
              {currentCaf?.motivoBloqueo ||
                `No hay un archivo CAF vigente para el tipo DTE ${tipoDte}. Cargue un CAF vigente o active "Emitir como prueba".`}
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
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-emerald-900 font-semibold text-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            Documento emitido — Folio #{result.folio} · Track ID: {result.trackId} ({result.estado})
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo de documento *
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
              Fecha de emisión *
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

        {tipoDte !== 39 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-sm text-slate-800">Datos del receptor</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RUT Receptor *
                </label>
                <input
                  type="text"
                  required
                  placeholder="76192083-9"
                  value={receptor.rutRecep}
                  onChange={(e) => setReceptor({ ...receptor, rutRecep: e.target.value })}
                  className={`w-full px-3 py-2 text-sm border rounded-lg ${
                    receptor.rutRecep === "" || rutValid
                      ? "border-slate-300"
                      : "border-red-400"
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
                  placeholder="Nombre o razón social del cliente"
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
                  placeholder="Actividad o giro comercial"
                  value={receptor.giroRecep}
                  onChange={(e) => setReceptor({ ...receptor, giroRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo (opcional)
                </label>
                <input
                  type="email"
                  placeholder="contacto@cliente.cl"
                  value={receptor.correoRecep}
                  onChange={(e) => setReceptor({ ...receptor, correoRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Dirección *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Calle y número"
                  value={receptor.dirRecep}
                  onChange={(e) => setReceptor({ ...receptor, dirRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Comuna *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Providencia"
                  value={receptor.cmnaRecep}
                  onChange={(e) => setReceptor({ ...receptor, cmnaRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ciudad *</label>
                <input
                  type="text"
                  required
                  value={receptor.ciudadRecep}
                  onChange={(e) => setReceptor({ ...receptor, ciudadRecep: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">Detalle de ítems</h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B42] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar línea
            </button>
          </div>

          <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold uppercase text-slate-500 px-0.5">
            <span className="col-span-2">Código</span>
            <span className="col-span-5">Descripción *</span>
            <span className="col-span-2 text-right">Cant. *</span>
            <span className="col-span-2 text-right">Precio Unit. *</span>
            <span className="col-span-1" />
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="SKU"
                  value={item.vlrCodigo}
                  onChange={(e) => updateItem(idx, { vlrCodigo: e.target.value })}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Nombre del producto o servicio"
                  value={item.nmbItem}
                  onChange={(e) => updateItem(idx, { nmbItem: e.target.value })}
                  className="col-span-5 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={Number.isFinite(item.qtyItem) ? item.qtyItem : ""}
                  onChange={(e) => updateItem(idx, { qtyItem: e.target.value === "" ? 0 : Number(e.target.value) })}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg text-right"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={Number.isFinite(item.prcItem) ? item.prcItem : ""}
                  onChange={(e) => updateItem(idx, { prcItem: e.target.value === "" ? 0 : Number(e.target.value) })}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg text-right"
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  aria-label="Eliminar línea"
                  className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-col items-end space-y-1 text-sm">
            <p className="text-slate-600">
              {tipoDte === 34 ? "Exento:" : "Neto:"}{" "}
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
            {submitting ? "Emitiendo..." : "Emitir documento"}
          </button>
        </div>
      </form>
    </div>
  );
}

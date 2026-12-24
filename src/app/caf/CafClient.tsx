"use client";

import { useState } from "react";
import { FileKey2, UploadCloud, CheckCircle2, AlertTriangle } from "lucide-react";

interface CafItem {
  id: string;
  tipoDte: number;
  folioDesde: number;
  folioHasta: number;
  folioActual: number;
  fechaAutorizacion: string;
  fechaVencimiento: string;
  health: {
    vigente: boolean;
    vencidoPorFecha: boolean;
    agotado: boolean;
    alertaBajoStock: boolean;
    foliosDisponibles: number;
    totalFolios: number;
    porcentajeDisponible: number;
    diasParaVencer: number;
    motivoBloqueo?: string;
  };
}

export function CafClient({ initialCafs }: { initialCafs: CafItem[] }) {
  const [cafs, setCafs] = useState<CafItem[]>(initialCafs);
  const [xmlContenido, setXmlContenido] = useState("");
  const [fileName, setFileName] = useState("");
  const [showManualXml, setShowManualXml] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setFileName(file.name);
    setXmlContenido(text);
  }

  async function refreshCafs() {
    const res = await fetch("/api/caf");
    if (res.ok) {
      const data = await res.json();
      setCafs(data.cafs);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setLoading(true);

    try {
      const res = await fetch("/api/caf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xmlContenido }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "Error al cargar el archivo CAF" });
      } else {
        setStatus({
          type: "ok",
          msg: "Archivo CAF validado y cargado correctamente.",
        });
        setXmlContenido("");
        setFileName("");
        setShowManualXml(false);
        await refreshCafs();
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
        <FileKey2 className="w-6 h-6 text-[#102B42]" />
        Folios CAF
      </h2>

      <form
        onSubmit={handleUpload}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4"
      >
        <label className="block text-sm font-bold text-slate-800">
          Subir archivo CAF (.xml)
        </label>

        {status && (
          <div
            className={`p-3.5 rounded-lg border text-sm flex items-center gap-2 ${
              status.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {status.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{status.msg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <label className="inline-flex items-center px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer transition-colors shrink-0">
              Seleccionar archivo
              <input
                type="file"
                accept=".xml"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <span className="text-xs text-slate-600 break-all">
              {fileName || "Ningún archivo seleccionado"}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              setShowManualXml((v) => {
                if (v && !fileName) {
                  setXmlContenido("");
                }
                return !v;
              })
            }
            className="text-xs font-medium text-slate-500 hover:text-slate-800 underline cursor-pointer shrink-0"
          >
            {showManualXml ? "Ocultar XML manual" : "Pegar XML manualmente"}
          </button>
        </div>

        {showManualXml && (
          <textarea
            rows={4}
            required
            value={xmlContenido}
            onChange={(e) => setXmlContenido(e.target.value)}
            placeholder="Contenido XML del CAF (<AUTORIZACION><CAF>...</CAF></AUTORIZACION>)"
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
          />
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !xmlContenido.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            {loading ? "Cargando..." : "Cargar CAF"}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">Lotes registrados</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Tipo</th>
                <th className="px-5 py-3">Rango</th>
                <th className="px-5 py-3">Próx. Folio</th>
                <th className="px-5 py-3">Disponibles</th>
                <th className="px-5 py-3">Vencimiento</th>
                <th className="px-5 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cafs.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-slate-900 whitespace-nowrap">
                    DTE {c.tipoDte}
                  </td>
                  <td className="px-5 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                    {c.folioDesde} - {c.folioHasta}
                  </td>
                  <td className="px-5 py-3 font-mono text-slate-800 whitespace-nowrap tabular-nums">
                    #{c.folioActual}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${
                            c.health.vencidoPorFecha || c.health.agotado
                              ? "bg-red-500"
                              : c.health.alertaBajoStock
                              ? "bg-amber-500"
                              : "bg-slate-500"
                          }`}
                          style={{ width: `${c.health.porcentajeDisponible}%` }}
                        />
                      </div>
                      <span className="text-xs text-slate-700 tabular-nums">
                        {c.health.foliosDisponibles} ({c.health.porcentajeDisponible}%)
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                    {String(c.fechaVencimiento).slice(0, 10)}
                  </td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <span
                      className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                        !c.health.vigente
                          ? "bg-red-100 text-red-800"
                          : c.health.alertaBajoStock
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {!c.health.vigente
                        ? c.health.vencidoPorFecha
                          ? "Vencido"
                          : "Agotado"
                        : c.health.alertaBajoStock
                        ? "Bajo stock"
                        : "Activo"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

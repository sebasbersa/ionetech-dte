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
  sincronizadoApi: boolean;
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

const SAMPLE_VALID_CAF = `<AUTORIZACION>
  <CAF version="1.0">
    <DA>
      <RE>77262356-9</RE>
      <RS>IONETECH SPA</RS>
      <TD>39</TD>
      <RNG><D>501</D><H>1000</H></RNG>
      <FA>${new Date().toISOString().slice(0, 10)}</FA>
    </DA>
  </CAF>
</AUTORIZACION>`;

export function CafClient({ initialCafs }: { initialCafs: CafItem[] }) {
  const [cafs, setCafs] = useState<CafItem[]>(initialCafs);
  const [xmlContenido, setXmlContenido] = useState("");
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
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
        setStatus({ type: "err", msg: data.error || "Error al cargar archivo CAF" });
      } else {
        setStatus({
          type: "ok",
          msg: `CAF cargado en PostgreSQL y enviado a la API: ${data.apiMensaje}`,
        });
        setXmlContenido("");
        await refreshCafs();
      }
    } catch {
      setStatus({ type: "err", msg: "Error de conexión con el servidor" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FileKey2 className="w-6 h-6 text-[#102B42]" />
          Gestión de Folios CAF y Envío a API (RF_07)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Cargue los archivos XML autorizados por el SII. El sistema valida vigencia y rango en PostgreSQL y los reenvía a la API IoneTax.
        </p>
      </div>

      <form
        onSubmit={handleUpload}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-sm font-bold text-slate-800">Subir Nuevo Archivo CAF (.xml)</label>
          <button
            type="button"
            onClick={() => setXmlContenido(SAMPLE_VALID_CAF)}
            className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
          >
            Cargar XML de ejemplo (Boleta 39 vigente)
          </button>
        </div>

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

        <input
          type="file"
          accept=".xml"
          onChange={handleFileChange}
          className="block w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
        />

        <textarea
          rows={4}
          required
          value={xmlContenido}
          onChange={(e) => setXmlContenido(e.target.value)}
          placeholder="Contenido XML del archivo CAF (<AUTORIZACION><CAF>...</CAF></AUTORIZACION>)"
          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading || !xmlContenido.trim()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            {loading ? "Validando y Enviando..." : "Validar y Subir CAF a API"}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-800">Lotes CAF Registrados</h3>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-6 py-3">Tipo DTE</th>
              <th className="px-6 py-3">Rango</th>
              <th className="px-6 py-3">Próx. Folio</th>
              <th className="px-6 py-3">Disponibles</th>
              <th className="px-6 py-3">Vencimiento</th>
              <th className="px-6 py-3">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cafs.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td className="px-6 py-3 font-semibold text-slate-900">DTE {c.tipoDte}</td>
                <td className="px-6 py-3 text-slate-600">
                  {c.folioDesde} - {c.folioHasta}
                </td>
                <td className="px-6 py-3 font-mono text-slate-800">#{c.folioActual}</td>
                <td className="px-6 py-3">
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${
                          c.health.vencidoPorFecha
                            ? "bg-red-500"
                            : c.health.alertaBajoStock
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${c.health.porcentajeDisponible}%` }}
                      />
                    </div>
                    <span className="text-xs text-slate-700">
                      {c.health.foliosDisponibles} ({c.health.porcentajeDisponible}%)
                    </span>
                  </div>
                </td>
                <td className="px-6 py-3 text-slate-600">
                  {String(c.fechaVencimiento).slice(0, 10)}
                </td>
                <td className="px-6 py-3">
                  <span
                    className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                      c.health.vigente
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {c.health.vigente ? "ACTIVO" : c.health.vencidoPorFecha ? "VENCIDO" : "AGOTADO"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

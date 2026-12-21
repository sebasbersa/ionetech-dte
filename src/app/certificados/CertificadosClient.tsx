"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type { CertificadoApiItem } from "@/services/ionetax-client";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo"));
    reader.readAsDataURL(file);
  });
}

function getDaysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  const parsed = new Date(`${dateStr.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((parsed.getTime() - todayUtc) / (1000 * 60 * 60 * 24));
}

export function CertificadosClient({
  initialCertificados,
  initialError = null,
}: {
  initialCertificados: CertificadoApiItem[];
  initialError?: string | null;
}) {
  const [certificados, setCertificados] = useState<CertificadoApiItem[]>(initialCertificados);
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState("");
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(
    initialError ? { type: "err", msg: initialError } : null
  );

  async function refresh() {
    const res = await fetch("/api/certificados");
    if (res.ok) {
      const data = await res.json();
      setCertificados(data.certificados || []);
    }
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setStatus(null);
    setUploading(true);

    try {
      const pfxBase64 = await fileToBase64(file);
      const res = await fetch("/api/certificados", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pfxBase64, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "Error al cargar certificado" });
      } else {
        setStatus({
          type: "ok",
          msg: "Certificado cargado y almacenado de forma segura en IoneTax API.",
        });
        setFile(null);
        setPassword("");
        await refresh();
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(cert: CertificadoApiItem) {
    if (!window.confirm(`¿Eliminar el certificado "${cert.nombreArchivo}" de IoneTax API?`)) {
      return;
    }
    setStatus(null);
    setDeletingId(cert.id);
    try {
      const res = await fetch(`/api/certificados/${encodeURIComponent(cert.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo eliminar el certificado" });
      } else {
        setCertificados((prev) => prev.filter((c) => c.id !== cert.id));
        setStatus({ type: "ok", msg: "Certificado eliminado de IoneTax API." });
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
        <ShieldCheck className="w-6 h-6 text-[#102B42]" />
        Certificados Digitales
      </h2>

      <form
        onSubmit={handleUpload}
        className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
      >
        <p className="text-sm font-bold text-slate-800">
          Subir certificado (.pfx / .p12) a IoneTax API
        </p>

        {status && (
          <div
            className={`p-3 rounded-lg border text-sm flex items-center gap-2 ${
              status.type === "ok"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {status.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{status.msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Archivo de certificado *
            </label>
            <input
              type="file"
              accept=".pfx,.p12"
              required
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contraseña del certificado *
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Clave privada del archivo .pfx"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[11px] text-slate-500">
            El archivo y su clave se transmiten directo a IoneTax API y no se guardan ni permiten descarga desde este portal.
          </p>
          <button
            type="submit"
            disabled={uploading || !file || !password}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-40 cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            {uploading ? "Subiendo..." : "Cargar certificado"}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200">
          <h3 className="font-bold text-sm text-slate-800">Certificados registrados en IoneTax</h3>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
            <tr>
              <th className="px-5 py-3">Archivo / Titular</th>
              <th className="px-5 py-3">Emisión</th>
              <th className="px-5 py-3">Vencimiento</th>
              <th className="px-5 py-3">Estado</th>
              <th className="px-5 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {certificados.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                  No hay certificados digitales registrados en IoneTax API.
                </td>
              </tr>
            ) : (
              certificados.map((c) => {
                const days = getDaysUntil(c.fechaVencimiento);
                const expired = days !== null && days < 0;
                const expiringSoon = days !== null && days >= 0 && days <= 15;
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-slate-900">{c.nombreArchivo}</p>
                      {c.rutTitular && (
                        <p className="text-xs text-slate-500 tabular-nums">{c.rutTitular}</p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600 tabular-nums">
                      {c.fechaEmision || "—"}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700 tabular-nums">
                      {c.fechaVencimiento || "—"}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                          expired || !c.activo
                            ? "bg-red-100 text-red-800"
                            : expiringSoon
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {expired
                          ? "Vencido"
                          : expiringSoon
                            ? `Vence en ${days}d`
                            : c.activo
                              ? "Vigente"
                              : "Inactivo"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={deletingId === c.id}
                        onClick={() => handleDelete(c)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        Eliminar
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

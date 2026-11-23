"use client";

import { useState } from "react";
import { Building2, CheckCircle2, AlertCircle } from "lucide-react";
import { RutValidator } from "@/domain/rut";

interface EmpresaData {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad: string;
  acteco: string | null;
}

export function EmpresaClient({ initialEmpresa }: { initialEmpresa: EmpresaData }) {
  const [form, setForm] = useState({
    rut: initialEmpresa.rut,
    razonSocial: initialEmpresa.razonSocial,
    giro: initialEmpresa.giro,
    direccion: initialEmpresa.direccion,
    comuna: initialEmpresa.comuna,
    ciudad: initialEmpresa.ciudad,
    acteco: initialEmpresa.acteco || "",
  });
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const rutIsValid = RutValidator.isValid(form.rut);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSaving(true);

    try {
      const res = await fetch("/api/empresa", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "Error al guardar" });
      } else {
        setForm((prev) => ({ ...prev, rut: data.empresa.rut }));
        setStatus({ type: "ok", msg: "Datos tributarios actualizados en PostgreSQL." });
      }
    } catch {
      setStatus({ type: "err", msg: "Error de red al guardar los datos" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Building2 className="w-6 h-6 text-[#102B42]" />
          Datos Tributarios de la Empresa (RF_02)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Configure el emisor oficial que se enviará en cada solicitud JSON hacia la API de IoneTax.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4"
      >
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
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{status.msg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              RUT Empresa (Módulo 11) *
            </label>
            <input
              type="text"
              required
              value={form.rut}
              onChange={(e) => setForm({ ...form, rut: e.target.value })}
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                rutIsValid
                  ? "border-slate-300 focus:ring-[#102B42]"
                  : "border-red-400 focus:ring-red-400"
              }`}
            />
            {!rutIsValid && (
              <p className="text-[11px] text-red-600 mt-1">
                RUT inválido (verifique dígito verificador)
              </p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Código ACTECO
            </label>
            <input
              type="text"
              value={form.acteco}
              onChange={(e) => setForm({ ...form, acteco: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Razón Social *
          </label>
          <input
            type="text"
            required
            value={form.razonSocial}
            onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Giro Comercial *
          </label>
          <input
            type="text"
            required
            value={form.giro}
            onChange={(e) => setForm({ ...form, giro: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Dirección *</label>
            <input
              type="text"
              required
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Comuna *</label>
            <input
              type="text"
              required
              value={form.comuna}
              onChange={(e) => setForm({ ...form, comuna: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ciudad *</label>
            <input
              type="text"
              required
              value={form.ciudad}
              onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving || !rutIsValid}
            className="px-5 py-2.5 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Guardando..." : "Guardar Datos Tributarios"}
          </button>
        </div>
      </form>
    </div>
  );
}

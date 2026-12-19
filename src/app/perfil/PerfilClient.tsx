"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound } from "lucide-react";
import type { UserRole } from "@/domain/auth";

export function PerfilClient({
  nombre,
  email,
  rol,
}: {
  nombre: string;
  email: string;
  rol: UserRole;
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const mismatch = confirmPassword !== "" && newPassword !== confirmPassword;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);

    if (newPassword !== confirmPassword) {
      setStatus({ type: "err", msg: "Las contraseñas nuevas no coinciden" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/perfil/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo cambiar la contraseña" });
      } else {
        setStatus({ type: "ok", msg: "Contraseña actualizada correctamente." });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
        <KeyRound className="w-6 h-6 text-[#102B42]" />
        Mi contraseña
      </h2>

      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <p className="font-semibold text-slate-900 text-sm">{nombre}</p>
            <p className="text-xs text-slate-500">{email}</p>
          </div>
          <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-slate-100 text-slate-700">
            {rol === "ADMIN" ? "Administrador" : "Emisor"}
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Contraseña actual *
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nueva contraseña * (mín. 8 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Confirmar nueva contraseña *
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                mismatch
                  ? "border-red-400 focus:ring-red-400"
                  : "border-slate-300 focus:ring-[#102B42]"
              }`}
            />
            {mismatch && (
              <p className="text-[11px] text-red-600 mt-1">
                Las contraseñas no coinciden
              </p>
            )}
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={saving || mismatch}
              className="px-5 py-2.5 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-40 cursor-pointer"
            >
              {saving ? "Actualizando..." : "Actualizar contraseña"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

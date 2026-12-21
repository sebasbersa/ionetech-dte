"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Contact,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { RutValidator } from "@/domain/rut";

export interface ClienteItem {
  id: string;
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad: string;
  correo: string | null;
  documentosCount: number;
}

const EMPTY_FORM = {
  rut: "",
  razonSocial: "",
  giro: "",
  direccion: "",
  comuna: "",
  ciudad: "SANTIAGO",
  correo: "",
};

export function ClientesClient({
  initialClientes,
}: {
  initialClientes: ClienteItem[];
}) {
  const [clientes, setClientes] = useState<ClienteItem[]>(initialClientes);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ClienteItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const normalizedRutQuery = normalizedQuery.replace(/\./g, "");
  const filtered = clientes.filter((c) => {
    if (!normalizedQuery) return true;
    return (
      c.razonSocial.toLowerCase().includes(normalizedQuery) ||
      c.rut.toLowerCase().includes(normalizedRutQuery)
    );
  });

  const rutEmpty = form.rut.trim() === "";
  const rutValid = !rutEmpty && RutValidator.isValid(form.rut);
  const showRutError = !rutEmpty && !rutValid;

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(c: ClienteItem) {
    setEditing(c);
    setForm({
      rut: RutValidator.formatDisplay(c.rut),
      razonSocial: c.razonSocial,
      giro: c.giro,
      direccion: c.direccion,
      comuna: c.comuna,
      ciudad: c.ciudad,
      correo: c.correo ?? "",
    });
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSaving(true);

    try {
      const url = editing ? `/api/clientes/${editing.id}` : "/api/clientes";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo guardar el cliente" });
      } else {
        const mapped: ClienteItem = {
          id: data.cliente.id,
          rut: data.cliente.rut,
          razonSocial: data.cliente.razonSocial,
          giro: data.cliente.giro,
          direccion: data.cliente.direccion,
          comuna: data.cliente.comuna,
          ciudad: data.cliente.ciudad,
          correo: data.cliente.correo,
          documentosCount: data.cliente._count?.documentos ?? 0,
        };
        setClientes((prev) =>
          editing
            ? prev.map((item) => (item.id === mapped.id ? mapped : item))
            : [...prev, mapped].sort((a, b) => a.razonSocial.localeCompare(b.razonSocial))
        );
        setModalOpen(false);
        setStatus({
          type: "ok",
          msg: editing
            ? `Cliente ${mapped.razonSocial} actualizado.`
            : `Cliente ${mapped.razonSocial} creado.`,
        });
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: ClienteItem) {
    if (!window.confirm(`¿Eliminar al cliente ${c.razonSocial}?`)) return;
    setStatus(null);
    setDeletingId(c.id);
    try {
      const res = await fetch(`/api/clientes/${c.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo eliminar el cliente" });
      } else {
        setClientes((prev) => prev.filter((item) => item.id !== c.id));
        setStatus({ type: "ok", msg: `Cliente ${c.razonSocial} eliminado.` });
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Contact className="w-6 h-6 text-[#102B42]" />
          Clientes
        </h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo cliente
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
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {clientes.length > 0 && (
          <div className="p-3 border-b border-slate-200">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por razón social o RUT..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">RUT</th>
                <th className="py-3 px-4">Dirección</th>
                <th className="py-3 px-4 text-right">DTEs</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No hay clientes registrados.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{c.razonSocial}</p>
                      <p className="text-xs text-slate-500 truncate max-w-xs">{c.giro}</p>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono text-slate-700 whitespace-nowrap tabular-nums">
                      {RutValidator.formatDisplay(c.rut)}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {c.direccion}, {c.comuna}
                      {c.correo && (
                        <span className="block text-slate-400">{c.correo}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right text-xs font-medium text-slate-700 tabular-nums">
                      {c.documentosCount}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={c.documentosCount > 0 || deletingId === c.id}
                          title={
                            c.documentosCount > 0
                              ? "No se puede eliminar porque tiene DTEs asociados"
                              : "Eliminar cliente"
                          }
                          onClick={() => handleDelete(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-xl max-w-xl w-full border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">
                {editing ? "Editar cliente" : "Nuevo cliente"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RUT *
                </label>
                <input
                  type="text"
                  required
                  placeholder="76192083-9"
                  value={form.rut}
                  onChange={(e) => setForm({ ...form, rut: e.target.value })}
                  className={`w-full px-3 py-2 text-sm border rounded-lg tabular-nums ${
                    showRutError ? "border-red-400" : "border-slate-300"
                  }`}
                />
                {showRutError && (
                  <p className="text-[11px] text-red-600 mt-1">RUT inválido</p>
                )}
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Razón Social *
                </label>
                <input
                  type="text"
                  required
                  value={form.razonSocial}
                  onChange={(e) => setForm({ ...form, razonSocial: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Giro *
                </label>
                <input
                  type="text"
                  required
                  value={form.giro}
                  onChange={(e) => setForm({ ...form, giro: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo (opcional)
                </label>
                <input
                  type="email"
                  value={form.correo}
                  onChange={(e) => setForm({ ...form, correo: e.target.value })}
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
                  value={form.direccion}
                  onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Comuna *
                </label>
                <input
                  type="text"
                  required
                  value={form.comuna}
                  onChange={(e) => setForm({ ...form, comuna: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ciudad *
                </label>
                <input
                  type="text"
                  required
                  value={form.ciudad}
                  onChange={(e) => setForm({ ...form, ciudad: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !rutValid}
                className="px-4 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                {saving ? "Guardando..." : "Guardar cliente"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Plus,
  Users,
  X,
} from "lucide-react";
import type { UserRole } from "@/domain/auth";

export interface UsuarioItem {
  id: string;
  nombre: string;
  email: string;
  rol: UserRole;
  activo: boolean;
  createdAt: string;
}

export function UsuariosClient({
  currentUserId,
  initialUsuarios,
}: {
  currentUserId: string;
  initialUsuarios: UsuarioItem[];
}) {
  const router = useRouter();
  const [usuarios, setUsuarios] = useState<UsuarioItem[]>(initialUsuarios);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newUser, setNewUser] = useState<{
    nombre: string;
    email: string;
    rol: UserRole;
    password: string;
  }>({ nombre: "", email: "", rol: "EMISOR", password: "" });
  const [creating, setCreating] = useState(false);

  const [editTarget, setEditTarget] = useState<UsuarioItem | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editPassword, setEditPassword] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setCreating(true);

    try {
      const res = await fetch("/api/usuarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "Error al crear usuario" });
      } else {
        const created: UsuarioItem = {
          ...data.usuario,
          createdAt: String(data.usuario.createdAt).slice(0, 10),
        };
        setUsuarios((prev) => [created, ...prev]);
        setNewUser({ nombre: "", email: "", rol: "EMISOR", password: "" });
        setCreateOpen(false);
        setStatus({ type: "ok", msg: `Usuario ${created.email} creado.` });
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setCreating(false);
    }
  }

  async function handleToggleActivo(u: UsuarioItem) {
    if (
      u.activo &&
      !window.confirm(`¿Deshabilitar el acceso de ${u.email}? Su sesión activa quedará revocada.`)
    ) {
      return;
    }
    setStatus(null);
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/usuarios/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activo: !u.activo }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo actualizar el usuario" });
      } else {
        setUsuarios((prev) =>
          prev.map((item) =>
            item.id === u.id ? { ...item, activo: data.usuario.activo } : item
          )
        );
        setStatus({
          type: "ok",
          msg: data.usuario.activo
            ? `Usuario ${u.email} habilitado.`
            : `Usuario ${u.email} deshabilitado.`,
        });
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(u: UsuarioItem, rol: UserRole) {
    setStatus(null);
    setBusyId(u.id);
    try {
      const res = await fetch(`/api/usuarios/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rol }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo cambiar el rol" });
      } else {
        setUsuarios((prev) =>
          prev.map((item) =>
            item.id === u.id ? { ...item, rol: data.usuario.rol } : item
          )
        );
        setStatus({ type: "ok", msg: `Rol actualizado para ${u.email}.` });
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTarget) return;
    const nombre = editNombre.trim();
    if (!nombre) {
      setStatus({ type: "err", msg: "El nombre no puede estar vacío" });
      return;
    }
    setStatus(null);
    setSavingEdit(true);
    try {
      const payload: { nombre: string; newPassword?: string } = { nombre };
      if (editPassword.length > 0) {
        payload.newPassword = editPassword;
      }
      const res = await fetch(`/api/usuarios/${editTarget.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: data.error || "No se pudo actualizar el usuario" });
      } else {
        setUsuarios((prev) =>
          prev.map((item) =>
            item.id === editTarget.id ? { ...item, nombre: data.usuario.nombre } : item
          )
        );
        setStatus({
          type: "ok",
          msg: payload.newPassword
            ? `Nombre y contraseña actualizados para ${editTarget.email}.`
            : `Usuario ${editTarget.email} actualizado.`,
        });
        const editedSelf = editTarget.id === currentUserId;
        setEditTarget(null);
        setEditNombre("");
        setEditPassword("");
        if (editedSelf) {
          router.refresh();
        }
      }
    } catch {
      setStatus({ type: "err", msg: "No se pudo conectar con el servidor" });
    } finally {
      setSavingEdit(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-6 h-6 text-[#102B42]" />
          Usuarios
        </h2>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nuevo usuario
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

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
              <th className="py-3 px-4">Usuario</th>
              <th className="py-3 px-4">Rol</th>
              <th className="py-3 px-4">Estado</th>
              <th className="py-3 px-4">Creado</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {usuarios.map((u) => {
              const isSelf = u.id === currentUserId;
              return (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-900">
                      {u.nombre}
                      {isSelf && (
                        <span className="ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          Tú
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.rol}
                      disabled={isSelf || busyId === u.id}
                      onChange={(e) => handleRoleChange(u, e.target.value as UserRole)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white disabled:opacity-60"
                    >
                      <option value="ADMIN">ADMIN</option>
                      <option value="EMISOR">EMISOR</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        u.activo
                          ? "bg-slate-100 text-slate-700"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {u.activo ? "Activo" : "Deshabilitado"}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 tabular-nums">
                    {u.createdAt}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditTarget(u);
                          setEditNombre(u.nombre);
                          setEditPassword("");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={isSelf || busyId === u.id}
                        onClick={() => handleToggleActivo(u)}
                        className={`px-2.5 py-1 rounded-md border text-xs font-medium disabled:opacity-40 cursor-pointer ${
                          u.activo
                            ? "border-red-200 text-red-700 hover:bg-red-50"
                            : "border-slate-300 text-[#102B42] hover:bg-slate-100"
                        }`}
                      >
                        {u.activo ? "Deshabilitar" : "Habilitar"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-xl max-w-md w-full border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">Nuevo usuario</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={newUser.nombre}
                onChange={(e) => setNewUser({ ...newUser, nombre: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Correo electrónico *
              </label>
              <input
                type="email"
                required
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rol *</label>
              <select
                value={newUser.rol}
                onChange={(e) =>
                  setNewUser({ ...newUser, rol: e.target.value as UserRole })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="EMISOR">EMISOR (Emitir e historial)</option>
                <option value="ADMIN">ADMIN (Acceso total)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Contraseña inicial * (mín. 8 caracteres)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={creating}
                className="px-4 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {creating ? "Creando..." : "Crear usuario"}
              </button>
            </div>
          </form>
        </div>
      )}

      {editTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white rounded-xl max-w-md w-full border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">Editar usuario</h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Usuario: <strong className="text-slate-900">{editTarget.email}</strong>
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={editNombre}
                onChange={(e) => setEditNombre(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nueva contraseña (opcional, mín. 8 caracteres)
              </label>
              <input
                type="password"
                minLength={8}
                placeholder="Dejar en blanco para mantener la contraseña actual"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

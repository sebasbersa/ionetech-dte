"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  FilePlus2,
  FileKey2,
  FileText,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { UserRole } from "@/domain/auth";

interface AppShellProps {
  user: {
    nombre: string;
    email: string;
    rol: UserRole;
  };
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  const navItems = [
    { href: "/", label: "Resumen", icon: LayoutDashboard, adminOnly: false },
    { href: "/emitir", label: "Emitir DTE", icon: FilePlus2, adminOnly: false },
    { href: "/historial", label: "Historial DTE", icon: FileText, adminOnly: false },
    { href: "/empresa", label: "Datos Empresa", icon: Building2, adminOnly: true },
    { href: "/caf", label: "Folios CAF", icon: FileKey2, adminOnly: true },
  ].filter((item) => !item.adminOnly || user.rol === "ADMIN");

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 h-screen sticky top-0 bg-[#102B42] text-white flex flex-col justify-between shrink-0 print:hidden">
        <div>
          <div className="p-6 border-b border-slate-700/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-sky-500/20 border border-sky-400/30 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5 text-sky-300" />
              </div>
              <div>
                <h1 className="font-bold text-base tracking-tight">Ionetech DTE</h1>
                <p className="text-xs text-slate-300">Facturación Electrónica</p>
              </div>
            </div>
          </div>

          <nav className="p-4 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "bg-sky-600 text-white shadow-sm"
                      : "text-slate-200 hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-700/60 space-y-3">
          <div className="px-2">
            <p className="text-xs font-semibold text-white truncate">{user.nombre}</p>
            <p className="text-[11px] text-slate-300 truncate">{user.email}</p>
            <span className="inline-block mt-1.5 px-2 py-0.5 text-[10px] font-semibold rounded bg-sky-500/25 text-sky-200 border border-sky-400/30">
              {user.rol === "ADMIN" ? "Administrador" : "Emisor"}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800/80 hover:bg-red-600/80 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="flex-1 p-6 md:p-8 overflow-y-auto min-w-0">{children}</main>
    </div>
  );
}

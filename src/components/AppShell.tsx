"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  Contact,
  FilePlus2,
  FileKey2,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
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
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", label: "Resumen", icon: LayoutDashboard, adminOnly: false },
    { href: "/emitir", label: "Emitir DTE", icon: FilePlus2, adminOnly: false },
    { href: "/historial", label: "Historial DTE", icon: FileText, adminOnly: false },
    { href: "/clientes", label: "Clientes", icon: Contact, adminOnly: false },
    { href: "/empresa", label: "Datos Empresa", icon: Building2, adminOnly: true },
    { href: "/caf", label: "Folios CAF", icon: FileKey2, adminOnly: true },
    { href: "/certificados", label: "Certificados", icon: ShieldCheck, adminOnly: true },
    { href: "/usuarios", label: "Usuarios", icon: Users, adminOnly: true },
    { href: "/perfil", label: "Mi perfil", icon: KeyRound, adminOnly: false },
  ].filter((item) => !item.adminOnly || user.rol === "ADMIN");

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const sidebarContent = (
    <>
      <div>
        <div className="p-5 border-b border-slate-700/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-ionetech-cuadrado.png"
              alt="iOneTech"
              className="w-8 h-8 rounded-lg object-contain shrink-0"
            />
            <div>
              <h1 className="font-bold text-sm tracking-tight">Ionetech DTE</h1>
              <p className="text-[11px] text-slate-300">Facturación Electrónica</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
            className="md:hidden text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-600 text-white"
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
        <div className="px-1 flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-white truncate">{user.nombre}</p>
          <span className="text-[10px] font-medium text-slate-300 shrink-0">
            {user.rol === "ADMIN" ? "Admin" : "Emisor"}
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
    </>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      <header className="md:hidden bg-[#102B42] text-white px-4 py-3 flex items-center justify-between print:hidden">
        <div className="flex items-center gap-2">
          <img
            src="/logo-ionetech-cuadrado.png"
            alt="iOneTech"
            className="w-7 h-7 rounded-md object-contain shrink-0"
          />
          <span className="font-bold text-sm">Ionetech DTE</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Abrir menú"
          className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-[#102B42] text-white flex flex-col justify-between h-full">
            {sidebarContent}
          </aside>
        </div>
      )}

      <aside className="hidden md:flex w-60 h-screen sticky top-0 bg-[#102B42] text-white flex-col justify-between shrink-0 print:hidden">
        {sidebarContent}
      </aside>

      <main className="flex-1 p-5 md:p-8 overflow-y-auto min-w-0">{children}</main>
    </div>
  );
}

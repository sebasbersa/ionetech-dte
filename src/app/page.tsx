import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, FilePlus2, FileText, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CafPolicy } from "@/domain/caf";
import { RutValidator } from "@/domain/rut";
import { AppShell } from "@/components/AppShell";
import { getIonetaxClient, type CertificadoApiItem } from "@/services/ionetax-client";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const params = await searchParams;

  const [empresa, cafs, ultimosDtes] = await Promise.all([
    prisma.empresa.findUnique({ where: { id: session.empresaId } }),
    prisma.archivoCaf.findMany({
      where: { empresaId: session.empresaId },
      orderBy: [{ tipoDte: "asc" }, { createdAt: "desc" }],
    }),
    prisma.documentoTributario.findMany({
      where: { empresaId: session.empresaId },
      include: { cliente: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  let apiCerts: CertificadoApiItem[] = [];
  if (empresa) {
    try {
      const apiClient = getIonetaxClient();
      apiCerts = (await apiClient.listarCertificados(empresa.rut)).filter(
        (c) => c.activo && c.fechaVencimiento
      );
    } catch {
      apiCerts = [];
    }
  }
  apiCerts.sort((a, b) =>
    String(a.fechaVencimiento || "").localeCompare(String(b.fechaVencimiento || ""))
  );

  // Tomar el lote más reciente por cada tipo de DTE para evitar alertas de CAFs antiguos ya reemplazados
  const latestByType = new Map<number, (typeof cafs)[number]>();
  for (const c of cafs) {
    if (!latestByType.has(c.tipoDte)) {
      latestByType.set(c.tipoDte, c);
    }
  }

  const cafStatuses = Array.from(latestByType.values()).map((c) => ({
    ...c,
    health: CafPolicy.evaluate({
      folioDesde: c.folioDesde,
      folioHasta: c.folioHasta,
      folioActual: c.folioActual,
      fechaVencimiento: c.fechaVencimiento,
    }),
  }));

  const cert = apiCerts[0];
  let certDays: number | null = null;
  if (cert?.fechaVencimiento) {
    const expDate = new Date(`${cert.fechaVencimiento.slice(0, 10)}T00:00:00.000Z`);
    if (!Number.isNaN(expDate.getTime())) {
      const now = new Date();
      const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
      certDays = Math.floor((expDate.getTime() - todayUtc) / (1000 * 60 * 60 * 24));
    }
  }

  return (
    <AppShell user={session}>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Resumen</h2>
            <p className="text-sm text-slate-600">
              {empresa?.razonSocial} — RUT {empresa ? RutValidator.formatDisplay(empresa.rut) : ""}
            </p>
          </div>
          <Link
            href="/emitir"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors"
          >
            <FilePlus2 className="w-4 h-4" />
            Emitir DTE
          </Link>
        </div>

        {params.denied === "1" && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 flex items-center gap-3 text-sm text-amber-900">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0" />
            <span>No tiene permisos para acceder a esa sección.</span>
          </div>
        )}

        <div className="space-y-3">
          {cafStatuses
            .filter((c) => !c.health.vigente || c.health.alertaBajoStock)
            .map((c) => (
              <div
                key={c.id}
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  c.health.vencidoPorFecha || c.health.agotado
                    ? "bg-red-50 border-red-300 text-red-900"
                    : "bg-amber-50 border-amber-300 text-amber-900"
                }`}
              >
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold">
                    DTE Tipo {c.tipoDte}:{" "}
                    {c.health.vencidoPorFecha
                      ? "CAF vencido — emisión bloqueada"
                      : "Quedan pocos folios disponibles (< 10%)"}
                  </p>
                  <p className="text-xs mt-0.5">
                    {c.health.motivoBloqueo ||
                      `Quedan ${c.health.foliosDisponibles} folios disponibles (${c.health.porcentajeDisponible}%).`}
                  </p>
                </div>
              </div>
            ))}

          {cert && certDays !== null && certDays <= 15 && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                <div className="text-sm">
                  <p className="font-bold">
                    {certDays < 0
                      ? `Certificado digital vencido hace ${Math.abs(certDays)} día(s)`
                      : `Certificado digital por vencer en ${certDays} día(s)`}
                  </p>
                  <p className="text-xs mt-0.5">
                    Archivo: {cert.nombreArchivo} — Fecha de vencimiento:{" "}
                    {cert.fechaVencimiento?.slice(0, 10)}.
                  </p>
                </div>
              </div>
              {session.rol === "ADMIN" && (
                <Link
                  href="/certificados"
                  className="text-xs font-semibold text-red-900 underline shrink-0"
                >
                  Gestionar →
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {cafStatuses.map((c) => (
            <div
              key={c.id}
              className={`bg-white rounded-xl border p-5 space-y-3 ${
                !c.health.vigente
                  ? "border-red-300"
                  : c.health.alertaBajoStock
                  ? "border-amber-300"
                  : "border-slate-200"
              }`}
            >
              <div className="flex items-center justify-between">
                <Link
                  href={c.health.vigente ? "/emitir" : "/caf"}
                  className="text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-[#102B42] hover:underline"
                >
                  DTE Tipo {c.tipoDte}
                </Link>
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
                    ? "Stock bajo"
                    : "Vigente"}
                </span>
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  {c.health.foliosDisponibles}{" "}
                  <span className="text-xs font-normal text-slate-500">
                    / {c.health.totalFolios} folios
                  </span>
                </p>
                <div className="flex items-center justify-between gap-2 mt-1">
                  <p className="text-xs text-slate-500 tabular-nums">
                    Próx. #{c.folioActual} · Vence{" "}
                    {c.fechaVencimiento.toISOString().slice(0, 10)}
                  </p>
                  {(!c.health.vigente || c.health.alertaBajoStock) && (
                    <Link
                      href="/caf"
                      className="text-[11px] font-semibold text-[#102B42] hover:underline shrink-0"
                    >
                      Renovar →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#102B42]" />
              Últimos documentos emitidos
            </h3>
            <Link
              href="/historial"
              className="text-xs font-semibold text-[#102B42] hover:underline"
            >
              Ver historial completo →
            </Link>
          </div>
          {ultimosDtes.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Aún no hay documentos emitidos.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-6 py-3">Tipo / Folio</th>
                    <th className="px-6 py-3">Fecha</th>
                    <th className="px-6 py-3">Receptor</th>
                    <th className="px-6 py-3 text-right">Total</th>
                    <th className="px-6 py-3">Estado</th>
                    <th className="px-6 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ultimosDtes.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        DTE {d.tipoDte} #{d.folio}
                        {d.esPrueba && (
                          <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            PRUEBA
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-slate-600 whitespace-nowrap tabular-nums">
                        {d.fechaEmision.toISOString().slice(0, 10)}
                      </td>
                      <td className="px-6 py-3 text-slate-700">
                        {d.cliente
                          ? `${d.cliente.razonSocial} (${d.cliente.rut})`
                          : "Consumidor Final"}
                      </td>
                      <td className="px-6 py-3 text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                        ${d.mntTotal.toLocaleString("es-CL")}
                      </td>
                      <td className="px-6 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center text-xs font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded-full">
                          {d.estadoSii}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap space-x-2">
                        <Link
                          href={`/emitir?duplicar=${d.id}`}
                          className="text-xs font-semibold text-[#102B42] hover:underline"
                        >
                          Duplicar
                        </Link>
                        <a
                          href={`/api/dtes/${d.id}/xml`}
                          className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                        >
                          XML
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

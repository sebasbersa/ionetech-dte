"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  FilePlus2,
  Info,
  Plus,
  Trash2,
} from "lucide-react";
import {
  DteCalculator,
  getDteTypeLabel,
  isReferenceRequired,
  type CodRefType,
  type SupportedDteType,
} from "@/domain/dte";
import type { EmissionPrefill } from "@/domain/historial";
import { RutValidator } from "@/domain/rut";

interface CafSummary {
  tipoDte: number;
  vigente: boolean;
  foliosDisponibles: number;
  motivoBloqueo?: string;
}

interface FrequentClient {
  id: string;
  rut: string;
  razonSocial: string;
  giro: string;
  correo: string;
  direccion: string;
  comuna: string;
  ciudad: string;
}

interface ReferenceOption {
  id: string;
  tipoDte: number;
  folio: number;
  fechaEmision: string;
  razonSocial: string;
  mntTotal: number;
  cliente: Omit<FrequentClient, "id"> | null;
  detalles: Array<{
    vlrCodigo: string;
    nmbItem: string;
    qtyItem: number;
    unmdItem: string;
    prcItem: number;
  }>;
}

interface ItemRow {
  vlrCodigo: string;
  nmbItem: string;
  qtyItem: number;
  unmdItem: string;
  prcItem: number;
}

function getLocalChileDate(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Santiago" });
}

interface EmpresaSummary {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  ciudad: string;
}

export function EmitirClient({
  empresa = null,
  cafSummaries,
  initialPrefill = null,
  prefillNotice = null,
  referenceOptions = [],
  frequentClients = [],
}: {
  empresa?: EmpresaSummary | null;
  cafSummaries: CafSummary[];
  initialPrefill?: EmissionPrefill | null;
  prefillNotice?: string | null;
  referenceOptions?: ReferenceOption[];
  frequentClients?: FrequentClient[];
}) {
  const router = useRouter();
  const [showPreview, setShowPreview] = useState(false);
  const [tipoDte, setTipoDte] = useState<SupportedDteType>(
    initialPrefill?.tipoDte ?? 33
  );
  const [isTesting, setIsTesting] = useState(false);
  const [esExento, setEsExento] = useState(
    initialPrefill?.referencia?.tpoDocRef === 34
  );
  const [fechaEmision, setFechaEmision] = useState(getLocalChileDate);
  const [receptor, setReceptor] = useState({
    rutRecep: initialPrefill?.receptor?.rutRecep ?? "",
    rznSocRecep: initialPrefill?.receptor?.rznSocRecep ?? "",
    giroRecep: initialPrefill?.receptor?.giroRecep ?? "",
    correoRecep: initialPrefill?.receptor?.correoRecep ?? "",
    dirRecep: initialPrefill?.receptor?.dirRecep ?? "",
    cmnaRecep: initialPrefill?.receptor?.cmnaRecep ?? "",
    ciudadRecep: initialPrefill?.receptor?.ciudadRecep ?? "SANTIAGO",
  });
  const [referencia, setReferencia] = useState<{
    tpoDocRef: SupportedDteType;
    folioRef: number;
    fchRef: string;
    codRef: CodRefType;
    razonRef: string;
  }>({
    tpoDocRef: initialPrefill?.referencia?.tpoDocRef ?? 33,
    folioRef: initialPrefill?.referencia?.folioRef ?? 0,
    fchRef: initialPrefill?.referencia?.fchRef ?? getLocalChileDate(),
    codRef: initialPrefill?.referencia?.codRef ?? 1,
    razonRef: initialPrefill?.referencia?.razonRef ?? "",
  });
  const [items, setItems] = useState<ItemRow[]>(
    initialPrefill?.items.map((it) => ({
      vlrCodigo: it.vlrCodigo ?? "",
      nmbItem: it.nmbItem,
      qtyItem: it.qtyItem,
      unmdItem: it.unmdItem ?? "UN",
      prcItem: it.prcItem,
    })) ?? [
      {
        vlrCodigo: "",
        nmbItem: "",
        qtyItem: 1,
        unmdItem: "UN",
        prcItem: 0,
      },
    ]
  );

  const [submitting, setSubmitting] = useState(false);
  const [pdfFormato, setPdfFormato] = useState<"carta" | "termico">("carta");
  const [error, setError] = useState("");
  const [pdfNotice, setPdfNotice] = useState("");
  const [result, setResult] = useState<{
    id: string;
    folio: number;
    trackId: string;
    estado: string;
  } | null>(null);

  async function downloadPdfFromApi(docId: string, docFolio: number, fmt: "carta" | "termico") {
    setPdfNotice("");
    try {
      const pdfRes = await fetch(`/api/dtes/${docId}/pdf?formato=${fmt}`);
      if (!pdfRes.ok) {
        const errData = await pdfRes.json().catch(() => ({}));
        setPdfNotice(
          errData.error || "El documento fue emitido, pero no se pudo descargar el PDF desde IoneTax API."
        );
        return;
      }
      const blob = await pdfRes.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `DTE_${tipoDte}_${docFolio}_${fmt}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setPdfNotice("El documento fue emitido, pero falló la conexión al descargar el PDF.");
    }
  }

  const currentCaf = cafSummaries.find((c) => c.tipoDte === tipoDte);
  const cafBlocked = !isTesting && (!currentCaf || !currentCaf.vigente);
  const needsRef = isReferenceRequired(tipoDte);

  const totals = DteCalculator.calculateDisplayTotals(tipoDte, items, {
    esExento: needsRef ? esExento : undefined,
  });
  const rutEmpty = receptor.rutRecep.trim() === "";
  const rutValid = tipoDte === 39 || (!rutEmpty && RutValidator.isValid(receptor.rutRecep));
  const showRutInvalidError = tipoDte !== 39 && !rutEmpty && !RutValidator.isValid(receptor.rutRecep);

  function updateItem(idx: number, patch: Partial<ItemRow>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { vlrCodigo: "", nmbItem: "", qtyItem: 1, unmdItem: "UN", prcItem: 0 },
    ]);
  }

  function removeItem(idx: number) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function handleSelectFrequentClient(clientId: string) {
    const c = frequentClients.find((item) => item.id === clientId);
    if (!c) return;
    setReceptor({
      rutRecep: RutValidator.formatDisplay(c.rut),
      rznSocRecep: c.razonSocial,
      giroRecep: c.giro,
      correoRecep: c.correo,
      dirRecep: c.direccion,
      cmnaRecep: c.comuna,
      ciudadRecep: c.ciudad,
    });
  }

  function handleSelectReferenceDoc(docId: string) {
    const found = referenceOptions.find((o) => o.id === docId);
    if (!found) return;
    setReferencia((prev) => ({
      ...prev,
      tpoDocRef: found.tipoDte as SupportedDteType,
      folioRef: found.folio,
      fchRef: found.fechaEmision,
      razonRef:
        tipoDte === 61
          ? `Anula DTE ${found.tipoDte} folio ${found.folio}`
          : `Ajuste DTE ${found.tipoDte} folio ${found.folio}`,
    }));
    if (found.tipoDte === 34) {
      setEsExento(true);
    }
    if (found.cliente) {
      setReceptor({
        rutRecep: RutValidator.formatDisplay(found.cliente.rut),
        rznSocRecep: found.cliente.razonSocial,
        giroRecep: found.cliente.giro,
        correoRecep: found.cliente.correo,
        dirRecep: found.cliente.direccion,
        cmnaRecep: found.cliente.comuna,
        ciudadRecep: found.cliente.ciudad,
      });
    }
    if (found.detalles.length > 0) {
      setItems(found.detalles);
    }
  }

  function handleOpenPreview(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (cafBlocked || !rutValid) return;
    setShowPreview(true);
  }

  async function handleConfirmEmit() {
    setError("");
    setResult(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/dtes/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipoDte,
          fechaEmision,
          formaPago: initialPrefill?.formaPago ?? 1,
          isTesting,
          esExento: needsRef ? esExento : undefined,
          receptor: tipoDte === 39 ? undefined : receptor,
          referencia: needsRef ? referencia : undefined,
          items,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShowPreview(false);
        setError(data.error || "Error al emitir documento");
      } else {
        const docId: string = data.documento.id;
        const docFolio: number = data.documento.folio;
        setShowPreview(false);
        setResult({
          id: docId,
          folio: docFolio,
          trackId: data.documento.trackId,
          estado: data.documento.estadoSii,
        });
        // Descarga automática del PDF oficial desde IoneTax API con manejo de error visible
        await downloadPdfFromApi(docId, docFolio, pdfFormato);
        router.refresh();
      }
    } catch {
      setShowPreview(false);
      setError("No se pudo conectar con el servidor");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FilePlus2 className="w-6 h-6 text-[#102B42]" />
          Emitir DTE
        </h2>

        <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={isTesting}
            onChange={(e) => setIsTesting(e.target.checked)}
            className="rounded border-slate-300"
          />
          Emitir como prueba
        </label>
      </div>

      {prefillNotice && (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 flex items-center gap-2.5 text-sm">
          <Copy className="w-4 h-4 text-sky-700 shrink-0" />
          <span>{prefillNotice}</span>
        </div>
      )}

      {cafBlocked && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
            <div>
              <p className="font-bold">Emisión bloqueada para DTE Tipo {tipoDte}</p>
              <p className="text-xs mt-0.5">
                {currentCaf?.motivoBloqueo ||
                  `No hay un archivo CAF vigente para el tipo DTE ${tipoDte}. Cargue un CAF o active "Emitir como prueba".`}
              </p>
            </div>
          </div>
          <Link
            href="/caf"
            className="text-xs font-semibold text-red-900 underline shrink-0 mt-0.5"
          >
            Ir a Folios CAF →
          </Link>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}

      {pdfNotice && (
        <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-sm text-amber-900">
          {pdfNotice}
        </div>
      )}

      {result && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-emerald-900 text-sm">
          <div className="flex items-center gap-2 font-semibold tabular-nums">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span>
              Documento emitido — Folio #{result.folio} · Track ID: {result.trackId} ({result.estado})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => downloadPdfFromApi(result.id, result.folio, "carta")}
              className="px-3 py-1.5 rounded-lg bg-[#102B42] text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              PDF Carta
            </button>
            <button
              type="button"
              onClick={() => downloadPdfFromApi(result.id, result.folio, "termico")}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              PDF 80mm
            </button>
            <a
              href={`/api/dtes/${result.id}/xml`}
              className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Descargar XML
            </a>
            <Link
              href="/historial"
              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Ir al Historial
            </Link>
          </div>
        </div>
      )}

      <form
        onSubmit={handleOpenPreview}
        className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-200"
      >
        <section className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tipo de documento *
            </label>
            <select
              value={tipoDte}
              onChange={(e) => setTipoDte(Number(e.target.value) as SupportedDteType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42]"
            >
              <option value={33}>33 — Factura Electrónica Afecta</option>
              <option value={34}>34 — Factura Exenta Electrónica</option>
              <option value={39}>39 — Boleta Electrónica</option>
              <option value={61}>61 — Nota de Crédito Electrónica</option>
              <option value={56}>56 — Nota de Débito Electrónica</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Fecha de emisión *
            </label>
            <input
              type="date"
              required
              value={fechaEmision}
              onChange={(e) => setFechaEmision(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#102B42] tabular-nums"
            />
          </div>
        </section>

        {needsRef && (
          <section className="p-5 bg-amber-50/30 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-600" />
                Referencia Tributaria SII
              </h3>
              {referenceOptions.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => handleSelectReferenceDoc(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="" disabled>
                    Cargar DTE desde historial...
                  </option>
                  {referenceOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      Tipo {opt.tipoDte} #{opt.folio} — {opt.razonSocial} ($
                      {opt.mntTotal.toLocaleString("es-CL")})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tipo Doc. Ref *
                </label>
                <select
                  value={referencia.tpoDocRef}
                  onChange={(e) =>
                    setReferencia({
                      ...referencia,
                      tpoDocRef: Number(e.target.value) as SupportedDteType,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={33}>33 — Factura Afecta</option>
                  <option value={34}>34 — Factura Exenta</option>
                  <option value={39}>39 — Boleta</option>
                  <option value={56}>56 — Nota de Débito</option>
                  <option value={61}>61 — Nota de Crédito</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Folio Ref *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={referencia.folioRef || ""}
                  onChange={(e) =>
                    setReferencia({ ...referencia, folioRef: Number(e.target.value) })
                  }
                  placeholder="Ej. 105"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fecha Doc. Ref *
                </label>
                <input
                  type="date"
                  required
                  value={referencia.fchRef}
                  onChange={(e) =>
                    setReferencia({ ...referencia, fchRef: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Código Referencia *
                </label>
                <select
                  value={referencia.codRef}
                  onChange={(e) =>
                    setReferencia({
                      ...referencia,
                      codRef: Number(e.target.value) as CodRefType,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value={1}>1 — Anula Documento</option>
                  <option value={2}>2 — Corrige Texto</option>
                  <option value={3}>3 — Corrige Montos</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Razón de Referencia *
                </label>
                <input
                  type="text"
                  required
                  maxLength={90}
                  placeholder="Ej. Anulación por error en glosa o devolución de mercadería"
                  value={referencia.razonRef}
                  onChange={(e) =>
                    setReferencia({ ...referencia, razonRef: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 pt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={esExento}
                  onChange={(e) => setEsExento(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Documento exento de IVA (0%)
              </label>
            </div>
          </section>
        )}

        {tipoDte !== 39 && (
          <section className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-sm text-slate-800">Datos del receptor</h3>
              {frequentClients.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => handleSelectFrequentClient(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50"
                >
                  <option value="" disabled>
                    Autocompletar cliente frecuente...
                  </option>
                  {frequentClients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.razonSocial} ({RutValidator.formatDisplay(c.rut)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  RUT Receptor *
                </label>
                <input
                  type="text"
                  required
                  placeholder="76192083-9"
                  value={receptor.rutRecep}
                  onChange={(e) => setReceptor({ ...receptor, rutRecep: e.target.value })}
                  className={`w-full px-3 py-2 text-sm border rounded-lg tabular-nums ${
                    showRutInvalidError ? "border-red-400" : "border-slate-300"
                  }`}
                />
                {showRutInvalidError && (
                  <p className="text-[11px] text-red-600 mt-1">
                    RUT inválido (revise dígito verificador)
                  </p>
                )}
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Razón Social *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Nombre o razón social del cliente"
                  value={receptor.rznSocRecep}
                  onChange={(e) =>
                    setReceptor({ ...receptor, rznSocRecep: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Giro *</label>
                <input
                  type="text"
                  required
                  placeholder="Actividad o giro comercial"
                  value={receptor.giroRecep}
                  onChange={(e) =>
                    setReceptor({ ...receptor, giroRecep: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Correo (opcional)
                </label>
                <input
                  type="email"
                  placeholder="contacto@cliente.cl"
                  value={receptor.correoRecep}
                  onChange={(e) =>
                    setReceptor({ ...receptor, correoRecep: e.target.value })
                  }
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
                  placeholder="Calle y número"
                  value={receptor.dirRecep}
                  onChange={(e) =>
                    setReceptor({ ...receptor, dirRecep: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Comuna *</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Providencia"
                  value={receptor.cmnaRecep}
                  onChange={(e) =>
                    setReceptor({ ...receptor, cmnaRecep: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ciudad *</label>
                <input
                  type="text"
                  required
                  value={receptor.ciudadRecep}
                  onChange={(e) =>
                    setReceptor({ ...receptor, ciudadRecep: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </section>
        )}

        <section className="p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-800">Detalle de ítems</h3>
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#102B42] hover:underline cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar línea
            </button>
          </div>

          <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold uppercase text-slate-500 px-0.5">
            <span className="col-span-2">Código</span>
            <span className="col-span-5">Descripción *</span>
            <span className="col-span-2 text-right">Cant. *</span>
            <span className="col-span-2 text-right">Precio Unit. *</span>
            <span className="col-span-1" />
          </div>

          <div className="space-y-2.5">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  placeholder="SKU"
                  value={item.vlrCodigo}
                  onChange={(e) => updateItem(idx, { vlrCodigo: e.target.value })}
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Nombre del producto o servicio"
                  value={item.nmbItem}
                  onChange={(e) => updateItem(idx, { nmbItem: e.target.value })}
                  className="col-span-5 px-2.5 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={Number.isFinite(item.qtyItem) ? item.qtyItem : ""}
                  onChange={(e) =>
                    updateItem(idx, {
                      qtyItem: e.target.value === "" ? 0 : Number(e.target.value),
                    })
                  }
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg text-right tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={Number.isFinite(item.prcItem) ? item.prcItem : ""}
                  onChange={(e) =>
                    updateItem(idx, {
                      prcItem: e.target.value === "" ? 0 : Number(e.target.value),
                    })
                  }
                  className="col-span-2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg text-right tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  aria-label="Eliminar línea"
                  className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-end justify-between gap-4">
            <div className="text-xs text-slate-500">
              {!rutValid && "Complete un RUT de receptor válido para habilitar el envío."}
            </div>
            <div className="flex flex-col items-end space-y-1 text-sm tabular-nums">
              <p className="text-slate-600">
                {totals.tasaIVA === 0 ? "Exento:" : "Neto:"}{" "}
                <strong className="text-slate-900">
                  ${(totals.mntNeto + totals.mntExe).toLocaleString("es-CL")}
                </strong>
              </p>
              <p className="text-slate-600">
                IVA ({totals.tasaIVA}%):{" "}
                <strong className="text-slate-900">${totals.iva.toLocaleString("es-CL")}</strong>
              </p>
              <p className="text-lg font-bold text-[#102B42]">
                Total: ${totals.mntTotal.toLocaleString("es-CL")}
              </p>
            </div>
          </div>
        </section>

        <div className="px-5 py-4 bg-slate-50/70 flex justify-end rounded-b-xl">
          <button
            type="submit"
            disabled={submitting || cafBlocked || !rutValid}
            className="px-6 py-2.5 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-sm font-semibold transition-colors disabled:opacity-40 cursor-pointer"
          >
            Continuar
          </button>
        </div>
      </form>

      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xs font-bold uppercase text-slate-800">
                  {empresa?.razonSocial || "Ionetech SpA"}
                </p>
                {empresa && (
                  <>
                    <p className="text-xs text-slate-500">{empresa.giro}</p>
                    <p className="text-xs text-slate-500">
                      {empresa.direccion}, {empresa.comuna}, {empresa.ciudad}
                    </p>
                  </>
                )}
                {isTesting && (
                  <p className="text-[11px] font-bold text-amber-700 mt-1">
                    MODO PRUEBA — SIN VALIDEZ TRIBUTARIA
                  </p>
                )}
              </div>
              <div className="border-2 border-red-700 text-red-700 px-4 py-2 text-center rounded shrink-0">
                <p className="text-[10px] font-bold uppercase tabular-nums">
                  R.U.T.: {empresa ? RutValidator.formatDisplay(empresa.rut) : "11.111.111-1"}
                </p>
                <p className="text-xs font-bold uppercase">
                  {getDteTypeLabel(tipoDte)}
                </p>
                <p className="text-[11px] font-semibold mt-0.5">Folio por asignar</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-lg">
              <div>
                <span className="font-semibold text-slate-600">Fecha Emisión:</span>{" "}
                <span className="tabular-nums">{fechaEmision}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-600">Tipo DTE:</span>{" "}
                {tipoDte}
              </div>
              {tipoDte !== 39 && (
                <>
                  <div>
                    <span className="font-semibold text-slate-600">Receptor:</span>{" "}
                    {receptor.rznSocRecep}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-600">RUT:</span>{" "}
                    <span className="tabular-nums">{receptor.rutRecep}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="font-semibold text-slate-600">Giro:</span>{" "}
                    {receptor.giroRecep}
                  </div>
                  <div className="col-span-2">
                    <span className="font-semibold text-slate-600">Dirección:</span>{" "}
                    {receptor.dirRecep}, {receptor.cmnaRecep}, {receptor.ciudadRecep}
                  </div>
                </>
              )}
              {needsRef && (
                <div className="col-span-2 text-amber-800 font-semibold">
                  Referencia SII: Tipo {referencia.tpoDocRef} Folio #{referencia.folioRef} —{" "}
                  {referencia.razonRef}
                </div>
              )}
            </div>

            <table className="w-full text-xs border border-slate-200">
              <thead className="bg-slate-100 text-slate-700">
                <tr>
                  <th className="p-2 text-left">#</th>
                  <th className="p-2 text-left">Descripción</th>
                  <th className="p-2 text-right">Cant.</th>
                  <th className="p-2 text-right">P. Unit</th>
                  <th className="p-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 tabular-nums">
                {items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2">{idx + 1}</td>
                    <td className="p-2">{it.nmbItem}</td>
                    <td className="p-2 text-right">{it.qtyItem}</td>
                    <td className="p-2 text-right">${it.prcItem.toLocaleString("es-CL")}</td>
                    <td className="p-2 text-right font-semibold">
                      ${Math.round(it.qtyItem * it.prcItem).toLocaleString("es-CL")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex flex-col items-end text-xs space-y-1 pt-2 tabular-nums">
              {totals.mntNeto > 0 && (
                <p>
                  Neto: <strong>${totals.mntNeto.toLocaleString("es-CL")}</strong>
                </p>
              )}
              {totals.mntExe > 0 && (
                <p>
                  Exento: <strong>${totals.mntExe.toLocaleString("es-CL")}</strong>
                </p>
              )}
              <p>
                IVA ({totals.tasaIVA}%):{" "}
                <strong>${totals.iva.toLocaleString("es-CL")}</strong>
              </p>
              <p className="text-base font-bold text-[#102B42]">
                TOTAL: ${totals.mntTotal.toLocaleString("es-CL")}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <label className="font-semibold">Formato PDF al emitir:</label>
                <select
                  value={pdfFormato}
                  onChange={(e) => setPdfFormato(e.target.value as "carta" | "termico")}
                  className="px-2 py-1 border border-slate-300 rounded-md bg-white text-xs"
                >
                  <option value="carta">Carta</option>
                  <option value="termico">Térmico 80mm</option>
                </select>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowPreview(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Volver a editar
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmEmit}
                  className="px-5 py-2 rounded-lg bg-[#102B42] hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? "Emitiendo y descargando PDF..." : "Confirmar y emitir"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

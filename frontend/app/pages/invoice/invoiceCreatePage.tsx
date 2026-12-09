import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { usePublicAppConfig } from "@/features/app-config/hooks";
import {
  useCreateInvoice,
  useNextInvoiceNumber,
} from "@/features/invoice/hooks";
import { parsedInvoiceToPayload } from "@/features/invoice/mappers";
import InvoiceTemplate from "@/features/invoice/components/InvoiceTemplate";
import type {
  InvoiceDocType,
  InvoiceTemplateVariant,
} from "@/features/invoice/components/InvoiceTemplate";
import type { InvoiceData, InvoiceMeta } from "@/features/invoice/types";
import { parseExcelFile } from "@/lib/utils/parseExcel";
import {
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Printer,
  Save,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useReactToPrint } from "react-to-print";

const toISODate = (value: string) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const parts = raw.split(/[\/.-]/);
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }

  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return "";
};

const toDisplayDate = (value: string) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;

  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${d}/${m}/${y}`;
  }

  const parts = raw.split(/[\/.-]/);
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${day.padStart(2, "0")}/${month.padStart(2, "0")}/${year.padStart(4, "0")}`;
  }

  return raw;
};

export default function InvoiceCreatePage() {
  const [data, setData] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [useConfigDefaults, setUseConfigDefaults] = useState(true);
  const [printFriendly, setPrintFriendly] = useState(true);
  const [templateVariant, setTemplateVariant] =
    useState<InvoiceTemplateVariant>("classic");
  const [billedToMode, setBilledToMode] = useState<"magasin" | "client">(
    "magasin",
  );
  const [showHeader, setShowHeader] = useState(true);
  const [showPreview, setShowPreview] = useState(true);

  const [docType, setDocType] = useState<InvoiceDocType>("default");

  const originalMagasinRef = useRef<string>("");
  const navigate = useNavigate();

  // ── printRef points to the HIDDEN full-width div, not the preview card ──
  const printRef = useRef<HTMLDivElement>(null);
  const createInvoice = useCreateInvoice();
  const publicConfigQuery = usePublicAppConfig();

  // Invoice number proposed by the backend (format set in Configuration).
  // The user may override it; an untouched field follows the date's year.
  const [invoiceNumberTouched, setInvoiceNumberTouched] = useState(false);
  const nextNumberQuery = useNextInvoiceNumber(
    data ? toISODate(data.meta.date) || undefined : undefined,
    !!data,
  );
  const suggestedNumber = nextNumberQuery.data?.invoice_number;

  useEffect(() => {
    if (!suggestedNumber || invoiceNumberTouched) return;
    setData((prev) =>
      prev && prev.meta.invoiceNumber !== suggestedNumber
        ? { ...prev, meta: { ...prev.meta, invoiceNumber: suggestedNumber } }
        : prev,
    );
  }, [suggestedNumber, invoiceNumberTouched]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle:
      data?.meta.invoiceNumber || data?.meta.blNum
        ? `Facture-${(data.meta.invoiceNumber || data.meta.blNum).replace(/[\\/:*?"<>|\s]+/g, "-")}`
        : "Facture",
  });

  const handleMetaChange = (patch: Partial<InvoiceMeta>) => {
    setData((prev) =>
      prev ? { ...prev, meta: { ...prev.meta, ...patch } } : prev,
    );
  };

  const loadFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const parsed = await parseExcelFile(file);
      const mode = parsed.meta.magasin ? "magasin" : "client";
      setBilledToMode(mode);
      originalMagasinRef.current = parsed.meta.magasin || "";
      setInvoiceNumberTouched(false);

      setData({
        ...parsed,
        meta: {
          ...parsed.meta,
          date: toISODate(parsed.meta.date),
          dueDate: toISODate(parsed.meta.dueDate || ""),
        },
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erreur inconnue");
    } finally {
      setLoading(false);
    }
  };

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void loadFile(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void loadFile(file);
  };

  const submitInvoice = () => {
    if (!data) return;

    const payload = parsedInvoiceToPayload(
      {
        ...data,
        meta: {
          ...data.meta,
          date: toISODate(data.meta.date),
          dueDate: toISODate(data.meta.dueDate || ""),
        },
      },
      overwriteExisting,
    );

    console.log("Submitting invoice with payload:", payload);

    createInvoice.mutate(payload, {
      onSuccess: (created) => {
        void nextNumberQuery.refetch();
        navigate(`/invoice/${created.id}`);
      },
    });
  };

  const billedToValue =
    billedToMode === "magasin"
      ? data?.meta.magasin || ""
      : data?.meta.client || "";

  // Shared invoice data passed to both preview and print target
  const invoiceDisplayData = data
    ? {
        ...data,
        meta: {
          ...data.meta,
          date: toDisplayDate(data.meta.date),
          dueDate: toDisplayDate(data.meta.dueDate || ""),
        },
      }
    : null;

  return (
    <div className="min-h-full bg-[#eef7fa] p-4 md:p-6 space-y-4">
      {/* ── HIDDEN print target — outside grid, full width, screen:hidden ── */}
      <div ref={printRef} className="hidden print:block w-full">
        <InvoiceTemplate
          data={invoiceDisplayData}
          appConfig={publicConfigQuery.data}
          useConfigDefaults={useConfigDefaults}
          variant={templateVariant}
          printFriendly={printFriendly}
          editable={false}
          billedToMode={billedToMode}
          docType={docType}
        />
      </div>

      <PageHeader
        icon={<FileSpreadsheet size={18} />}
        title="Importer une facture"
        description="Chargez un fichier Excel/CSV, vérifiez le rendu puis enregistrez"
        actions={
          <Button variant="outline" asChild>
            <Link to="/invoice">Retour à la liste</Link>
          </Button>
        }
      />

      {/* ── Sticky toolbar ── */}
      <div className="sticky top-0 z-10 bg-[#0f7a8a] text-white px-4 py-3 rounded-xl shadow flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <label className="flex items-center gap-2 bg-white text-[#0f7a8a] rounded-md px-3 py-1.5 text-sm font-bold cursor-pointer hover:bg-cyan-50 transition">
            <Upload size={14} /> Charger Excel / CSV
            <input
              type="file"
              className="hidden"
              accept=".xlsx,.xls,.csv"
              onChange={onFileChange}
            />
          </label>

          <button
            type="button"
            onClick={() => setOverwriteExisting((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold transition ${
              overwriteExisting
                ? "bg-amber-200 text-amber-900"
                : "bg-white/20 text-white hover:bg-white/30"
            }`}
          >
            <CheckSquare size={14} /> Overwrite if BL exists
          </button>

          <button
            type="button"
            onClick={() => setUseConfigDefaults((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold transition ${
              useConfigDefaults
                ? "bg-sky-200 text-sky-900"
                : "bg-white/20 text-white hover:bg-white/30"
            }`}
          >
            <CheckSquare size={14} /> Use Config Defaults
          </button>

          <button
            type="button"
            onClick={() => setPrintFriendly((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold transition ${
              printFriendly
                ? "bg-slate-200 text-slate-900"
                : "bg-white/20 text-white hover:bg-white/30"
            }`}
          >
            <CheckSquare size={14} /> B/W Print Mode
          </button>

          <div className="inline-flex items-center gap-1 rounded-md bg-white/20 p-1">
            {(["classic", "minimal", "modern"] as InvoiceTemplateVariant[]).map(
              (option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setTemplateVariant(option)}
                  className={`rounded px-2 py-1 text-xs font-semibold transition ${
                    templateVariant === option
                      ? "bg-white text-[#0f7a8a]"
                      : "text-white hover:bg-white/20"
                  }`}
                >
                  {option}
                </button>
              ),
            )}
          </div>

          <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 border border-slate-200">
            {(["default", "bl", "avoir"] as InvoiceDocType[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setDocType(option)}
                className={`
        rounded-md px-3 py-1.5 text-xs font-semibold tracking-wide transition-all duration-200
        ${
          docType === option
            ? "bg-[#1abad3] text-[#284b50] shadow-sm border border-black-500"
            : "text-gray-500 hover:text-slate-700 hover:bg-white/60 hover:border-slate-300 border border-transparent"
        }
      `}
              >
                {option === "default" ? "FA" : option === "bl" ? "BL" : "Avoir"}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {data && (
            <Button
              variant="secondary"
              className="bg-emerald-500 text-white hover:bg-emerald-600"
              onClick={() => handlePrint()}
            >
              <Printer size={14} /> Imprimer
            </Button>
          )}
          <Button
            className="bg-[#052f39] hover:bg-[#041f25]"
            disabled={!data || createInvoice.isPending}
            onClick={submitInvoice}
          >
            <Save size={14} />
            {createInvoice.isPending ? "Enregistrement..." : "Enregistrer"}
          </Button>
        </div>
      </div>

      {/* ── Error ── */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div className="rounded-xl border border-[#d4e4ea] bg-white p-10 text-center text-slate-500">
          Lecture du fichier...
        </div>
      )}

      {/* ── Drop zone ── */}
      {!data && !loading && (
        <div
          className={`border-2 border-dashed rounded-xl p-16 text-center cursor-pointer transition ${
            dragging
              ? "border-[#0f7a8a] bg-cyan-50"
              : "border-[#c4dbe2] bg-white hover:border-[#0f7a8a] hover:bg-cyan-50/30"
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() =>
            document.getElementById("invoice-upload-input")?.click()
          }
        >
          <input
            id="invoice-upload-input"
            type="file"
            className="hidden"
            accept=".xlsx,.xls,.csv"
            onChange={onFileChange}
          />
          <p className="text-lg text-slate-600 font-medium mb-2">
            Glissez votre fichier Excel ici
          </p>
          <p className="text-sm text-slate-400">
            ou cliquez pour sélectionner - formats: .xlsx .xls .csv
          </p>
        </div>
      )}

      {/* ── Main content ── */}
      {data && !loading && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#d4e4ea] bg-white px-4 py-3 text-sm text-slate-600">
            {data.meta.invoiceNumber || "—"} — BL {data.meta.blNum} —{" "}
            {data.items.length} articles — Overwrite:{" "}
            {overwriteExisting ? "Yes" : "No"} — Template: {templateVariant} —
            Print: {printFriendly ? "B/W" : "Color"}
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
            {/* ── Editable header panel ── */}
            <div className="bg-white rounded-xl border border-[#d4e4ea] overflow-hidden h-fit self-start">
              <button
                type="button"
                onClick={() => setShowHeader((prev) => !prev)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition"
              >
                <span className="font-bold text-[#0f7a8a]">
                  En-tête éditable
                </span>
                {showHeader ? (
                  <ChevronUp size={16} className="text-slate-400" />
                ) : (
                  <ChevronDown size={16} className="text-slate-400" />
                )}
              </button>

              {showHeader && (
                <div className="px-4 pb-4">
                  <div className="grid grid-cols-1 gap-3 text-sm">
                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        N° Facture
                      </span>
                      <div className="flex gap-2">
                        <input
                          className="border rounded px-3 py-2 w-full font-semibold"
                          value={data.meta.invoiceNumber || ""}
                          placeholder={
                            nextNumberQuery.isLoading
                              ? "Génération..."
                              : "Automatique"
                          }
                          onChange={(e) => {
                            setInvoiceNumberTouched(true);
                            handleMetaChange({ invoiceNumber: e.target.value });
                          }}
                        />
                        {invoiceNumberTouched && suggestedNumber && (
                          <button
                            type="button"
                            title="Revenir au numéro automatique"
                            onClick={() => {
                              setInvoiceNumberTouched(false);
                              handleMetaChange({
                                invoiceNumber: suggestedNumber,
                              });
                            }}
                            className="text-xs whitespace-nowrap rounded border px-2 text-[#0f7a8a] hover:bg-cyan-50"
                          >
                            Auto
                          </button>
                        )}
                      </div>
                    </label>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        BL N°
                      </span>
                      <input
                        className="border rounded px-3 py-2 w-full"
                        value={data.meta.blNum}
                        onChange={(e) =>
                          handleMetaChange({ blNum: e.target.value })
                        }
                      />
                    </label>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        Date
                      </span>
                      <input
                        className="border rounded px-3 py-2 w-full"
                        type="date"
                        value={toISODate(data.meta.date)}
                        onChange={(e) =>
                          handleMetaChange({ date: e.target.value })
                        }
                      />
                    </label>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        Date Echéance
                      </span>
                      <input
                        className="border rounded px-3 py-2 w-full"
                        type="date"
                        value={toISODate(data.meta.dueDate || "")}
                        onChange={(e) =>
                          handleMetaChange({ dueDate: e.target.value })
                        }
                      />
                    </label>

                    <div className="grid grid-cols-[140px_1fr] items-start gap-2">
                      <div className="flex flex-col gap-1 pt-1">
                        <span className="text-slate-600 whitespace-nowrap">
                          Facture à
                        </span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const restored =
                                data.meta.magasin ||
                                originalMagasinRef.current ||
                                "";
                              setBilledToMode("magasin");
                              handleMetaChange({ magasin: restored });
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded border transition ${
                              billedToMode === "magasin"
                                ? "bg-[#0f7a8a] text-white border-[#0f7a8a]"
                                : "text-gray-400 border-gray-200 hover:border-[#0f7a8a]"
                            }`}
                          >
                            Magasin
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (data.meta.magasin) {
                                originalMagasinRef.current = data.meta.magasin;
                              }
                              setBilledToMode("client");
                              if (!data.meta.client) {
                                handleMetaChange({
                                  client: data.meta.magasin || "",
                                });
                              }
                            }}
                            className={`text-[10px] px-2 py-0.5 rounded border transition ${
                              billedToMode === "client"
                                ? "bg-[#0f7a8a] text-white border-[#0f7a8a]"
                                : "text-gray-400 border-gray-200 hover:border-[#0f7a8a]"
                            }`}
                          >
                            Client
                          </button>
                        </div>
                      </div>

                      <input
                        className="border rounded px-3 py-2 w-full mt-1"
                        value={billedToValue}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (billedToMode === "magasin") {
                            originalMagasinRef.current = value;
                            handleMetaChange({ magasin: value });
                          } else {
                            handleMetaChange({ client: value });
                          }
                        }}
                      />
                    </div>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-500 text-xs whitespace-nowrap">
                        Nom client (ref)
                      </span>
                      <input
                        className="border rounded px-3 py-2 w-full text-slate-500"
                        value={data.meta.client || ""}
                        onChange={(e) =>
                          handleMetaChange({ client: e.target.value })
                        }
                      />
                    </label>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        Code client
                      </span>
                      <input
                        className="border rounded px-3 py-2 w-full"
                        value={data.meta.codeClient || ""}
                        onChange={(e) =>
                          handleMetaChange({ codeClient: e.target.value })
                        }
                      />
                    </label>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        MF / TVA
                      </span>
                      <input
                        className="border rounded px-3 py-2 w-full"
                        value={data.meta.mf || ""}
                        onChange={(e) =>
                          handleMetaChange({ mf: e.target.value })
                        }
                        disabled={true}
                      />
                    </label>

                    <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                      <span className="text-slate-600 whitespace-nowrap">
                        Adresse de facture
                      </span>
                      <textarea
                        className="border rounded px-3 py-2 w-full"
                        value={data.meta.adresse || ""}
                        onChange={(e) =>
                          handleMetaChange({ adresse: e.target.value })
                        }
                      />
                    </label>

                  </div>
                </div>
              )}
            </div>

            {/* ── Invoice preview panel (screen only, NOT the print source) ── */}
            <div className="bg-white rounded-xl border border-[#d4e4ea] overflow-hidden h-fit self-start">
              <button
                type="button"
                onClick={() => setShowPreview((prev) => !prev)}
                className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-slate-50 transition"
              >
                <span className="font-bold text-[#0f7a8a]">Aperçu facture</span>
                {showPreview ? (
                  <ChevronUp size={16} className="text-slate-400" />
                ) : (
                  <ChevronDown size={16} className="text-slate-400" />
                )}
              </button>

              {showPreview && (
                <div className="px-2 pb-4">
                  <InvoiceTemplate
                    data={invoiceDisplayData}
                    appConfig={publicConfigQuery.data}
                    useConfigDefaults={useConfigDefaults}
                    variant={templateVariant}
                    printFriendly={printFriendly}
                    editable={false}
                    billedToMode={billedToMode}
                    docType={docType}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePublicAppConfig } from "@/features/app-config/hooks";
import InvoiceTemplate from "@/features/invoice/components/InvoiceTemplate";
import type {
  InvoiceDocType,
  InvoiceTemplateVariant,
} from "@/features/invoice/components/InvoiceTemplate";
import {
  useDeleteInvoice,
  useInvoiceDetails,
  useUpdateInvoice,
  useUpdateInvoiceStatus,
} from "@/features/invoice/hooks";
import { invoiceRecordToTemplateData } from "@/features/invoice/mappers";
import type {
  InvoiceData,
  InvoiceMeta,
  InvoiceStatus,
} from "@/features/invoice/types";
import {
  ArrowLeft,
  CircleCheckBig,
  Printer,
  Trash2,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useReactToPrint } from "react-to-print";

const STATUS_OPTIONS: InvoiceStatus[] = ["active", "cancelled"];

const STATUS_THEME: Record<
  InvoiceStatus,
  { badge: string; button: string; label: string }
> = {
  active: {
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    button: "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600",
    label: "Active",
  },
  cancelled: {
    badge: "bg-rose-100 text-rose-800 border-rose-200",
    button: "bg-rose-600 hover:bg-rose-700 text-white border-rose-600",
    label: "Cancelled",
  },
};

const toInputDate = (value: string) => {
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

export default function InvoiceDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const numericId = Number(id);
  const validId = Number.isFinite(numericId) ? numericId : undefined;

  const [deleted, setDeleted] = useState(false);

  const detailsQuery = useInvoiceDetails(validId, {
    enabled: !!validId && !deleted,
  });
  const statusMutation = useUpdateInvoiceStatus();
  const updateInvoiceMutation = useUpdateInvoice();
  const deleteInvoiceMutation = useDeleteInvoice();
  const publicConfigQuery = usePublicAppConfig();
  const printRef = useRef<HTMLDivElement>(null);

  const magasinBackupRef = useRef("");

  const [data, setData] = useState<InvoiceData | null>(null);
  const [billedToMode, setBilledToMode] = useState<"magasin" | "client">(
    "magasin",
  );
  const [useConfigDefaults, setUseConfigDefaults] = useState(true);
  const [printFriendly, setPrintFriendly] = useState(true);
  const [templateVariant, setTemplateVariant] =
    useState<InvoiceTemplateVariant>("classic");

  const [docType, setDocType] = useState<InvoiceDocType>("default");

  const [blNumberValue, setBlNumberValue] = useState("");
  const [dateValue, setDateValue] = useState("");
  const [dueDateValue, setDueDateValue] = useState("");

  useEffect(() => {
    if (!detailsQuery.data) return;

    const template = invoiceRecordToTemplateData(detailsQuery.data);
    setData(template);

    const hasMagasin = !!template.meta.magasin;
    setBilledToMode(hasMagasin ? "magasin" : "client");
    magasinBackupRef.current = template.meta.magasin || "";

    setBlNumberValue(detailsQuery.data.bl_number ?? "");
    setDateValue(toInputDate(detailsQuery.data.date ?? ""));
    setDueDateValue(toInputDate(detailsQuery.data.date_echeance ?? ""));
  }, [detailsQuery.data]);

  const handleMetaChange = (patch: Partial<InvoiceMeta>) => {
    setData((prev) =>
      prev ? { ...prev, meta: { ...prev.meta, ...patch } } : prev,
    );
  };

  const previewData = useMemo(() => {
    if (!data) return null;
    return {
      ...data,
      meta: {
        ...data.meta,
        date: toDisplayDate(data.meta.date),
        dueDate: toDisplayDate(data.meta.dueDate || ""),
      },
    };
  }, [data]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: detailsQuery.data
      ? `Facture-${detailsQuery.data.bl_number}`
      : "Facture",
  });

  const currentStatus = detailsQuery.data?.status;

  const billedToValue =
    billedToMode === "magasin"
      ? data?.meta.magasin || ""
      : data?.meta.client || "";

  return (
    <div className="min-h-full bg-[#f4f8fb] p-4 md:p-6 space-y-4">
      <PageHeader
        icon={<CircleCheckBig size={18} />}
        title={
          detailsQuery.data
            ? `Facture BL ${detailsQuery.data.bl_number}`
            : "Détails facture"
        }
        description="Consultez, imprimez et mettez a jour le statut"
        actions={
          <Button variant="outline" asChild>
            <Link to="/invoice">
              <ArrowLeft size={14} /> Retour
            </Link>
          </Button>
        }
      />

      {!validId && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-3 text-sm">
          Invalid invoice id.
        </div>
      )}

      {validId && (
        <>
          <div className="rounded-xl border border-[#425d67] bg-[#79bdd5] p-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant={useConfigDefaults ? "default" : "outline"}
                className={
                  useConfigDefaults
                    ? "bg-sky-600 hover:bg-sky-700 text-white"
                    : "border-slate-300 text-slate-700 hover:bg-slate-50"
                }
                onClick={() => setUseConfigDefaults((prev) => !prev)}
              >
                {useConfigDefaults
                  ? "Config Defaults: ON"
                  : "Config Defaults: OFF"}
              </Button>

              <div className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white p-1">
                {(
                  ["classic", "minimal", "modern"] as InvoiceTemplateVariant[]
                ).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setTemplateVariant(option)}
                    className={`rounded px-2 py-1 text-xs font-semibold transition ${
                      templateVariant === option
                        ? "bg-slate-800 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>

              <Button
                size="sm"
                variant={printFriendly ? "default" : "outline"}
                className={
                  printFriendly
                    ? "bg-slate-800 hover:bg-slate-900 text-white"
                    : "border-slate-300 text-slate-700 hover:bg-slate-50"
                }
                onClick={() => setPrintFriendly((prev) => !prev)}
              >
                {printFriendly ? "B/W Print: ON" : "B/W Print: OFF"}
              </Button>

              {currentStatus && (
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_THEME[currentStatus].badge}`}
                >
                  Current: {STATUS_THEME[currentStatus].label}
                </span>
              )}

              {STATUS_OPTIONS.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={currentStatus === status ? "default" : "outline"}
                  className={
                    currentStatus === status
                      ? STATUS_THEME[status].button
                      : "border-slate-300 text-slate-700 hover:bg-slate-50"
                  }
                  disabled={
                    !detailsQuery.data ||
                    statusMutation.isPending ||
                    currentStatus === status
                  }
                  onClick={() => {
                    if (!detailsQuery.data) return;
                    statusMutation.mutate({ id: detailsQuery.data.id, status });
                  }}
                >
                  {STATUS_THEME[status].label}
                </Button>
              ))}
            </div>

            <div className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 p-1 border border-slate-200">
              {(["default", "bl", "avoir"] as InvoiceDocType[]).map(
                (option) => (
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
                    {option === "default"
                      ? "FA"
                      : option === "bl"
                        ? "BL"
                        : "Avoir"}
                  </button>
                ),
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                className="bg-rose-600 text-white hover:bg-rose-700"
                disabled={!detailsQuery.data || deleteInvoiceMutation.isPending}
                onClick={() => {
                  if (!detailsQuery.data) return;

                  const confirmed = window.confirm(
                    `Delete invoice BL ${detailsQuery.data.bl_number}?`,
                  );
                  if (!confirmed) return;

                  setDeleted(true);
                  deleteInvoiceMutation.mutate(detailsQuery.data.id, {
                    onSuccess: () => {
                      navigate("/invoice", { replace: true });
                    },
                  });
                }}
              >
                <Trash2 size={14} />
                {deleteInvoiceMutation.isPending ? "Deleting..." : "Delete"}
              </Button>

              <Button
                className="bg-emerald-600 text-white hover:bg-emerald-700"
                onClick={() => handlePrint()}
                disabled={!data}
              >
                <Printer size={14} /> Imprimer
              </Button>
            </div>
          </div>

          {detailsQuery.isLoading && (
            <div className="rounded-xl border border-[#d4e4ea] bg-white p-10 text-center text-slate-500">
              Chargement de la facture...
            </div>
          )}

          {detailsQuery.isError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 text-rose-700 px-4 py-3 text-sm flex items-center gap-2">
              <XCircle size={16} />
              Impossible de charger la facture.
            </div>
          )}

          {detailsQuery.data && data && (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-[#d4e4ea] p-4">
                <h3 className="font-bold text-[#0f7a8a] mb-3">
                  En-tête éditable
                </h3>

                <div className="grid grid-cols-1 gap-3 text-sm">
                  <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">
                      BL N°
                    </span>
                    <Input
                      value={blNumberValue}
                      onChange={(e) => {
                        setBlNumberValue(e.target.value);
                        handleMetaChange({ blNum: e.target.value });
                      }}
                    />
                  </label>

                  <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">
                      Date
                    </span>
                    <Input
                      type="date"
                      value={dateValue}
                      onChange={(e) => {
                        setDateValue(e.target.value);
                        handleMetaChange({ date: e.target.value });
                      }}
                    />
                  </label>

                  <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">
                      Date Echéance
                    </span>
                    <Input
                      type="date"
                      value={dueDateValue}
                      onChange={(e) => {
                        setDueDateValue(e.target.value);
                        handleMetaChange({ dueDate: e.target.value });
                      }}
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
                              magasinBackupRef.current ||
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
                              magasinBackupRef.current = data.meta.magasin;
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
                          magasinBackupRef.current = value;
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
                    <Input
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
                    <Input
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
                    <Input
                      value={data.meta.mf || ""}
                      onChange={(e) => handleMetaChange({ mf: e.target.value })}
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

                  <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">
                      Commercial
                    </span>
                    <input
                      className="border rounded px-3 py-2 w-full"
                      value={data.meta.commercial || ""}
                      onChange={(e) =>
                        handleMetaChange({ commercial: e.target.value })
                      }
                    />
                  </label>

                  <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">
                      GSM Commercial
                    </span>
                    <input
                      className="border rounded px-3 py-2 w-full"
                      value={data.meta.commercial_gsm || ""}
                      onChange={(e) =>
                        handleMetaChange({ commercial_gsm: e.target.value })
                      }
                    />
                  </label>

                  <label className="grid grid-cols-[140px_1fr] items-center gap-2">
                    <span className="text-slate-600 whitespace-nowrap">
                      Matricule Camion
                    </span>
                    <input
                      className="border rounded px-3 py-2 w-full"
                      value={data.meta.v_matricule || ""}
                      onChange={(e) =>
                        handleMetaChange({ v_matricule: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="mt-4 flex justify-end">
                  <Button
                    className="bg-[#0f7a8a] hover:bg-[#0d6674] text-white"
                    disabled={updateInvoiceMutation.isPending}
                    onClick={() => {
                      updateInvoiceMutation.mutate({
                        id: detailsQuery.data.id,
                        payload: {
                          bl_number: blNumberValue.trim() || undefined,
                          date: dateValue || undefined,
                          date_echeance: dueDateValue || undefined,
                          customer_code:
                            data.meta.codeClient?.trim() || undefined,
                          customer_name: data.meta.client?.trim() || undefined,
                          magasin: data.meta.magasin?.trim() || undefined,
                          adresse: data.meta.adresse?.trim() || undefined,
                          localite: data.meta.localite?.trim() || undefined,
                          gouvernorat: data.meta.gouvern?.trim() || undefined,
                          matricule_fiscale: data.meta.mf?.trim() || undefined,
                          rc: data.meta.rc?.trim() || undefined,
                          commercial: data.meta.commercial?.trim() || undefined,
                          commercial_code: undefined,
                          sous_societe: data.meta.company?.trim() || undefined,
                          commercial_gsm:
                            data.meta.commercial_gsm?.trim() || undefined,
                          v_matricule:
                            data.meta.v_matricule?.trim() || undefined,
                        },
                      });
                    }}
                  >
                    {updateInvoiceMutation.isPending
                      ? "Enregistrement..."
                      : "Enregistrer"}
                  </Button>
                </div>
              </div>

              <div ref={printRef}>
                <InvoiceTemplate
                  data={previewData}
                  appConfig={publicConfigQuery.data}
                  useConfigDefaults={useConfigDefaults}
                  variant={templateVariant}
                  printFriendly={printFriendly}
                  editable={false}
                  billedToMode={billedToMode}
                  onMetaChange={handleMetaChange}
                  docType={docType}
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

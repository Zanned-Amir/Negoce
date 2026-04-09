import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePublicAppConfig } from "@/features/app-config/hooks";
import InvoiceTemplate from "@/features/invoice/components/InvoiceTemplate";
import type {
  InvoiceLogoPosition,
  InvoiceTemplateVariant,
} from "@/features/invoice/components/InvoiceTemplate";
import {
  useInvoiceDetails,
  useUpdateInvoice,
  useUpdateInvoiceStatus,
} from "@/features/invoice/hooks";
import { invoiceRecordToTemplateData } from "@/features/invoice/mappers";
import type { InvoiceStatus } from "@/features/invoice/types";
import { ArrowLeft, CircleCheckBig, Printer, XCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router";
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

export default function InvoiceDetailsPage() {
  const { id } = useParams();
  const numericId = Number(id);
  const validId = Number.isFinite(numericId) ? numericId : undefined;

  const detailsQuery = useInvoiceDetails(validId);
  const statusMutation = useUpdateInvoiceStatus();
  const updateInvoiceMutation = useUpdateInvoice();
  const publicConfigQuery = usePublicAppConfig();
  const printRef = useRef<HTMLDivElement>(null);
  const [blNumberValue, setBlNumberValue] = useState("");
  const [dateValue, setDateValue] = useState("");
  const [useConfigDefaults, setUseConfigDefaults] = useState(true);
  const [printFriendly, setPrintFriendly] = useState(true);
  const [templateVariant, setTemplateVariant] =
    useState<InvoiceTemplateVariant>("classic");
  const [logoPosition, setLogoPosition] = useState<InvoiceLogoPosition>("left");

  const templateData = useMemo(() => {
    if (!detailsQuery.data) return null;
    return invoiceRecordToTemplateData(detailsQuery.data);
  }, [detailsQuery.data]);

  useEffect(() => {
    if (!detailsQuery.data) return;
    setBlNumberValue(detailsQuery.data.bl_number ?? "");
    setDateValue(detailsQuery.data.date?.slice(0, 10) ?? "");
  }, [detailsQuery.data]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: detailsQuery.data
      ? `Facture-${detailsQuery.data.bl_number}`
      : "Facture",
  });

  const currentStatus = detailsQuery.data?.status;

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
          <div className="rounded-xl border border-[#d4e4ea] bg-white p-4 flex items-center justify-between gap-3 flex-wrap">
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

              <div className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white p-1">
                {(["left", "center", "right"] as InvoiceLogoPosition[]).map(
                  (position) => (
                    <button
                      key={position}
                      type="button"
                      onClick={() => setLogoPosition(position)}
                      className={`rounded px-2 py-1 text-xs font-semibold transition ${
                        logoPosition === position
                          ? "bg-slate-800 text-white"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      logo {position}
                    </button>
                  ),
                )}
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

            <Button
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => handlePrint()}
              disabled={!detailsQuery.data}
            >
              <Printer size={14} /> Imprimer
            </Button>
          </div>

          {detailsQuery.data && (
            <div className="rounded-xl border border-[#d4e4ea] bg-white p-4">
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">
                    BL Number
                  </label>
                  <Input
                    value={blNumberValue}
                    onChange={(event) => setBlNumberValue(event.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">
                    Invoice Date
                  </label>
                  <Input
                    type="date"
                    value={dateValue}
                    onChange={(event) => setDateValue(event.target.value)}
                  />
                </div>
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
                      },
                    });
                  }}
                >
                  Save invoice details
                </Button>
              </div>
            </div>
          )}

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

          {templateData && (
            <div ref={printRef}>
              <InvoiceTemplate
                data={templateData}
                appConfig={publicConfigQuery.data}
                useConfigDefaults={useConfigDefaults}
                variant={templateVariant}
                printFriendly={printFriendly}
                logoPosition={logoPosition}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

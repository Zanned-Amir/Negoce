import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { usePublicAppConfig } from "@/features/app-config/hooks";
import { useCreateInvoice } from "@/features/invoice/hooks";
import { parsedInvoiceToPayload } from "@/features/invoice/mappers";
import InvoiceTemplate from "@/features/invoice/components/InvoiceTemplate";
import type {
  InvoiceLogoPosition,
  InvoiceTemplateVariant,
} from "@/features/invoice/components/InvoiceTemplate";
import type { InvoiceData } from "@/features/invoice/types";
import { parseExcelFile } from "@/lib/utils/parseExcel";
import {
  CheckSquare,
  FileSpreadsheet,
  Printer,
  Save,
  Upload,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useReactToPrint } from "react-to-print";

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
  const [logoPosition, setLogoPosition] = useState<InvoiceLogoPosition>("left");

  const navigate = useNavigate();
  const printRef = useRef<HTMLDivElement>(null);
  const createInvoice = useCreateInvoice();
  const publicConfigQuery = usePublicAppConfig();

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: data ? `Facture-${data.meta.blNum}` : "Facture",
  });

  const loadFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const parsed = await parseExcelFile(file);
      setData(parsed);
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
    const payload = parsedInvoiceToPayload(data, overwriteExisting);
    createInvoice.mutate(payload, {
      onSuccess: (created) => {
        navigate(`/invoice/${created.id}`);
      },
    });
  };

  return (
    <div className="min-h-full bg-[#eef7fa] p-4 md:p-6 space-y-4">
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
            <CheckSquare size={14} />
            Overwrite if BL exists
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
            <CheckSquare size={14} />
            Use Config Defaults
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

          <div className="inline-flex items-center gap-1 rounded-md bg-white/20 p-1">
            {(["left", "center", "right"] as InvoiceLogoPosition[]).map(
              (position) => (
                <button
                  key={position}
                  type="button"
                  onClick={() => setLogoPosition(position)}
                  className={`rounded px-2 py-1 text-xs font-semibold transition ${
                    logoPosition === position
                      ? "bg-white text-[#0f7a8a]"
                      : "text-white hover:bg-white/20"
                  }`}
                >
                  logo {position}
                </button>
              ),
            )}
          </div>

          <button
            type="button"
            onClick={() => setPrintFriendly((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold transition ${
              printFriendly
                ? "bg-slate-200 text-slate-900"
                : "bg-white/20 text-white hover:bg-white/30"
            }`}
          >
            <CheckSquare size={14} />
            B/W Print Mode
          </button>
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

      {error && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="rounded-xl border border-[#d4e4ea] bg-white p-10 text-center text-slate-500">
          Lecture du fichier...
        </div>
      )}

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

      {data && !loading && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#d4e4ea] bg-white px-4 py-3 text-sm text-slate-600">
            BL {data.meta.blNum} - {data.items.length} articles - Overwrite:{" "}
            {overwriteExisting ? "Yes" : "No"} - Config Defaults:{" "}
            {useConfigDefaults ? "Yes" : "No"} - Template: {templateVariant} -
            Logo: {logoPosition} - Print Mode: {printFriendly ? "B/W" : "Color"}
          </div>
          <div ref={printRef}>
            <InvoiceTemplate
              data={data}
              appConfig={publicConfigQuery.data}
              useConfigDefaults={useConfigDefaults}
              variant={templateVariant}
              printFriendly={printFriendly}
              logoPosition={logoPosition}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── InvoiceTemplate.tsx ──────────────────────────────────────────────────────

import { fmt, toWords } from "@/lib/utils/numberToWords";
import type { AppConfigData } from "@/features/app-config/types";
import type { InvoiceData, InvoiceMeta } from "../types";

export type InvoiceTemplateVariant = "classic" | "minimal" | "modern";

interface Props {
  data?: InvoiceData | null;
  appConfig?: AppConfigData;
  useConfigDefaults?: boolean;
  variant?: InvoiceTemplateVariant;
  printFriendly?: boolean;
  editable?: boolean;
  billedToMode?: "magasin" | "client";
  onMetaChange?: (patch: Partial<InvoiceMeta>) => void;
}

const extractYearFromDate = (dateStr: string) => {
  const parts = String(dateStr).match(/(\d{4})/);
  return parts?.[1] || "";
};

const normalizeSeq = (seq: string) => {
  const n = parseInt(seq, 10);
  if (Number.isNaN(n)) return seq;
  return String(n).padStart(3, "0");
};

const formatBlDisplay = (raw: string, dateStr?: string) => {
  const text = String(raw || "").trim();
  if (!text) return "";
  const year = extractYearFromDate(dateStr || "");
  const m = text.match(/^(\d+)-([A-Za-z]+)(\d+)-(\d+)$/i);
  if (m) return year ? `FA ${year}/${normalizeSeq(m[4])}` : text;
  const m2 = text.match(/^(\d{4}).*?(\d+)\s*$/i);
  if (m2) return year ? `FA ${year}/${normalizeSeq(m2[2])}` : text;
  return year ? `FA ${year} - ${text}` : text;
};

export default function InvoiceTemplate({
  data,
  appConfig,
  useConfigDefaults = true,
  variant = "classic",
  printFriendly = false,
  editable = false,
  billedToMode = "magasin",
  onMetaChange,
}: Props) {
  if (!data) return null;

  const {
    meta,
    items,
    totalHT,
    totalTVA,
    totalTTC,
    totalRemise,
    netAPayer,
    timbre,
    tvaMap,
  } = data;

  const companyName =
    useConfigDefaults && appConfig?.app_name
      ? appConfig.app_name
      : meta.company || appConfig?.app_name || "STE AJIM JERBA NEGOCE";

  const companyAddress =
    useConfigDefaults && appConfig?.adresse
      ? appConfig.adresse
      : meta.adresse || appConfig?.adresse || "";

  const companyEmail = appConfig?.email || "";
  const companyPhone = appConfig?.phone_number || "";
  const companyTva =
    useConfigDefaults && appConfig?.tva_number
      ? appConfig.tva_number
      : meta.mf || appConfig?.tva_number || "";

  const companyLogo = appConfig?.logo_url || null;
  const companyDescription =
    (useConfigDefaults && appConfig?.app_description) ||
    "VTE GROS PTS PARFUMERIES ET BEAUT";

  const minimal = variant === "minimal";
  const modern = variant === "modern";

  const inkHeading = printFriendly
    ? "text-black"
    : modern
      ? "text-[#0f7a8a]"
      : "text-[#1a3c5e]";
  const inkMuted = printFriendly ? "text-gray-700" : "text-gray-500";
  const inkSoft = printFriendly ? "text-gray-600" : "text-gray-400";

  const tableHead = printFriendly
    ? "bg-gray-400 text-gray-900"
    : modern
      ? "bg-[#0f7a8a] text-white"
      : minimal
        ? "bg-gray-400 text-gray-900"
        : "bg-gray-400 text-gray-900";

  const altRow = printFriendly
    ? "bg-gray-100"
    : modern
      ? "bg-cyan-50/40"
      : minimal
        ? "bg-gray-100"
        : "bg-gray-100";

  const totalBand = printFriendly
    ? "bg-gray-400 text-gray-900"
    : modern
      ? "bg-[#0f7a8a] text-white"
      : minimal
        ? "bg-gray-400 text-gray-900"
        : "bg-gray-400 text-gray-900 font-bold";

  const columns = [
    { key: "ref", label: "Réf", align: "text-left", width: "8%" },
    { key: "idx", label: "#", align: "text-center", width: "3%" },
    { key: "design", label: "Désignation", align: "text-left", width: "28%" },
    { key: "qty", label: "Qté", align: "text-right", width: "4%" },
    { key: "puHT", label: "P.U. HT", align: "text-right", width: "8%" },
    { key: "rem", label: "% Rem", align: "text-right", width: "6%" },
    { key: "puNet", label: "Uni Net", align: "text-right", width: "8%" },
    { key: "montHT", label: "Mnt HT", align: "text-right", width: "9%" },
    { key: "tva", label: "TVA %", align: "text-right", width: "6%" },
    { key: "puTTC", label: "Uni TTC", align: "text-right", width: "10%" },
  ] as const;

  const formattedBl = formatBlDisplay(meta.blNum || "", meta.date);
  const billedToValue = billedToMode === "magasin" ? meta.magasin : meta.client;

  // Info box — only renders rows with a non-empty value
  const infoFields = [
    { label: "Commercial", value: meta.commercial },
    { label: "Mat Voiture", value: meta.v_matricule },
    { label: "GSM", value: meta.commercial_gsm },
  ].filter((f) => f.value && String(f.value).trim());

  const Field = ({
    field,
    value,
    placeholder = "",
  }: {
    field: keyof InvoiceMeta;
    value: string;
    placeholder?: string;
  }) => {
    if (!editable)
      return <span className="inline-block w-full">{value || ""}</span>;
    return (
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) =>
          onMetaChange?.({ [field]: e.target.value } as Partial<InvoiceMeta>)
        }
        className="w-full min-w-0 bg-transparent text-right outline-none border-b border-dashed border-gray-300 focus:border-[#0f7a8a]"
      />
    );
  };

  const getRemPct = (item: (typeof items)[number]) => {
    if (item.taux && item.taux.trim()) {
      const pct = parseFloat(item.taux.replace("%", "").trim());
      return Number.isFinite(pct) ? pct : 0;
    }
    if (item.remise && Number.isFinite(item.remise)) return item.remise;
    return 0;
  };

  return (
    <div
      id="invoice-print"
      className={`bg-white px-4 py-5 shadow-lg text-sm font-sans w-full mx-auto print:shadow-none print:px-3 print:py-4 print:bg-white print:text-black ${
        modern ? "border border-cyan-100 rounded-xl" : ""
      }`}
    >
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 10mm 6mm 8mm 6mm;
          }

          html, body {
            margin: 0 !important;
            padding: 0 !important;
          }

          #invoice-print {
            padding-top: 0 !important;
            width: 100% !important;
          }

          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }

          #invoice-print table {
            font-size: 9px !important;
          }

          thead tr {
            background-color: #9ca3af !important;
            color: #111827 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          tr.alt-row {
            background-color: #f3f4f6 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          tr.net-a-payer-row {
            background-color: #9ca3af !important;
            color: #111827 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          tr.table-footer-row {
            background-color: #e5e7eb !important;
            color: #111827 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .info-corner-box {
            border: 1px solid #d1d5db !important;
            background-color: #f9fafb !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            display: block !important;
          }

          .invoice-totals-left table,
          .invoice-totals-right table {
            border-collapse: collapse !important;
          }

          .invoice-totals-left td,
          .invoice-totals-left th,
          .invoice-totals-right td,
          .invoice-totals-right th {
            border: 1px solid #d1d5db !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          .net-a-payer-row td {
            border-color: #9ca3af !important;
          }

          .invoice-totals-wrap {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 24px !important;
            align-items: start !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .invoice-totals-left,
          .invoice-totals-right {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .invoice-totals-right {
            page-break-before: avoid !important;
          }

          .invoice-totals-wrap table {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }

          .items-table td,
          .items-table th {
            border-bottom: 1px solid #e5e7eb !important;
          }
        }
      `}</style>

      {/* ── Header ── */}
      <div className="flex flex-row justify-between gap-4 mb-3 w-full">
        <div className="flex flex-col justify-start flex-1 min-w-0">
          {companyLogo && (
            <div className="mb-1 flex h-fit w-fit flex-none justify-start">
              <img
                src={companyLogo}
                alt="Company logo"
                className="block h-16 max-w-[140px] w-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            </div>
          )}

          <h1 className={`text-xl font-semibold leading-tight ${inkHeading}`}>
            {companyName}
          </h1>

          <p className="text-xs mt-1 whitespace-pre-wrap break-words">
            {companyDescription}
          </p>

          <div className="text-xs mt-2 leading-relaxed break-words whitespace-normal">
            {companyAddress && (
              <>
                {companyAddress}
                <br />
              </>
            )}
            {companyEmail && (
              <>
                EMAIL : {companyEmail}
                <br />
              </>
            )}
            {companyTva && <>MF / TVA : {companyTva}</>}
            {companyPhone && (
              <>
                <br />
                GSM : {companyPhone}
              </>
            )}
          </div>
        </div>

        <div className="w-[280px] flex-shrink-0 flex flex-col gap-2">
          <div className="text-right">
            <div className={`text-xl font-semibold leading-none ${inkHeading}`}>
              BL / Facture N°
            </div>
            <div
              className={`text-lg font-semibold leading-none mt-0.5 ${
                printFriendly ? "text-black" : "text-orange-500"
              }`}
            >
              {formattedBl}
            </div>
            <div className="text-[9px] text-gray-400 leading-none mt-0.5">
              {meta.blNum}
            </div>
          </div>

          <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-xs items-start">
            <div className="text-left whitespace-nowrap pt-0.5">
              Facturé à :
            </div>
            <div className="font-bold text-left break-words">
              {editable ? (
                <input
                  value={billedToValue}
                  onChange={(e) => {
                    if (billedToMode === "magasin") {
                      onMetaChange?.({ magasin: e.target.value });
                    } else {
                      onMetaChange?.({ client: e.target.value });
                    }
                  }}
                  className="w-full min-w-0 bg-transparent text-right outline-none border-b border-dashed border-gray-300 focus:border-[#0f7a8a]"
                />
              ) : (
                <span>{billedToValue || ""}</span>
              )}
            </div>

            <div className="text-left whitespace-nowrap pt-0.5">Date :</div>
            <div className="font-bold text-left break-words">
              <Field field="date" value={meta.date} placeholder="00/00/0000" />
            </div>

            <div className="text-left whitespace-nowrap pt-0.5">Adresse :</div>
            <div className="font-bold text-left break-words">
              <Field
                field="adresse"
                value={meta.adresse || ""}
                placeholder="Adresse client"
              />
            </div>

            <div className="text-left whitespace-nowrap pt-0.5">
              Code client :
            </div>
            <div className="font-bold text-left break-words">
              <Field
                field="codeClient"
                value={meta.codeClient || ""}
                placeholder="Code client"
              />
            </div>

            <div className="text-left whitespace-nowrap pt-0.5">MF / TVA :</div>
            <div className="font-bold text-left break-words">
              <Field
                field="mf"
                value={meta.mf}
                placeholder="Matricule fiscale"
              />
            </div>

            <div className="text-left whitespace-nowrap pt-0.5">
              Date Echéance :
            </div>
            <div className="font-bold text-left tabular-nums break-words">
              <Field
                field="dueDate"
                value={meta.dueDate || ""}
                placeholder="00/00/0000"
              />
            </div>
          </div>
        </div>
      </div>

      {/* ── Items table ── */}
      <div className="w-full mb-5">
        <table
          className="items-table w-full border-collapse text-[11px] border border-gray-300"
          style={{ tableLayout: "fixed" }}
        >
          <colgroup>
            {columns.map((c) => (
              <col key={c.key} style={{ width: c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr className={tableHead}>
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={`px-1 py-2 ${c.align} whitespace-nowrap border border-gray-300`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => {
              const remisePct = getRemPct(item);
              const puNetHT = item.puHT * (1 - remisePct / 100);
              const montantHT = item.totalHT || puNetHT * item.qty;
              return (
                <tr
                  key={item.index}
                  className={idx % 2 === 0 ? "bg-white" : `${altRow} alt-row`}
                >
                  <td
                    className={`px-1 py-1.5 text-left text-[9px] leading-tight break-words whitespace-normal border-b border-gray-200 ${inkMuted}`}
                  >
                    {item.code}
                  </td>
                  <td
                    className={`px-1 py-1.5 text-center border-b border-gray-200 ${inkSoft}`}
                  >
                    {item.index}
                  </td>
                  <td className="px-1 py-1.5 font-medium text-[10px] leading-tight break-words whitespace-normal border-b border-gray-200">
                    {item.produit}
                  </td>
                  <td
                    className={`px-1 py-1.5 text-right font-bold border-b border-gray-200 ${inkHeading}`}
                  >
                    {fmt(item.qty, 0)}
                  </td>
                  <td className="px-1 py-1.5 text-right border-b border-gray-200">
                    {fmt(item.puHT, 3)}
                  </td>
                  <td
                    className={`px-1 py-1.5 text-right font-bold border-b border-gray-200 ${inkHeading}`}
                  >
                    {remisePct > 0 ? `${remisePct}%` : "0%"}
                  </td>
                  <td className="px-1 py-1.5 text-right border-b border-gray-200">
                    {fmt(puNetHT, 3)}
                  </td>
                  <td className="px-1 py-1.5 text-right font-semibold border-b border-gray-200">
                    {fmt(montantHT, 3)}
                  </td>
                  <td className="px-1 py-1.5 text-right border-b border-gray-200">
                    {item.tva}%
                  </td>
                  <td
                    className={`px-1 py-1.5 text-right font-bold border-b border-gray-200 ${inkHeading}`}
                  >
                    {fmt(item.puTTC, 3)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── Totals ── */}
      <div className="invoice-totals-wrap flex justify-end gap-10">
        {/* LEFT: TVA table + info box */}
        <div className="invoice-totals-left min-w-72 flex flex-col gap-3">
          <table className="w-full border-collapse text-[11px] border border-gray-300">
            <thead>
              <tr className="bg-gray-400 text-gray-900">
                <th className="px-2 py-1.5 text-right whitespace-nowrap border border-gray-300">
                  Base HT
                </th>
                <th className="px-2 py-1.5 text-right whitespace-nowrap border border-gray-300">
                  Taux TVA
                </th>
                <th className="px-2 py-1.5 text-right whitespace-nowrap border border-gray-300">
                  Montant TVA
                </th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(tvaMap).map(([pct, v]) => (
                <tr key={pct} className="border-b border-gray-200">
                  <td className="px-2 py-1 text-right border border-gray-200">
                    {fmt(v.base)}
                  </td>
                  <td className="px-2 py-1 text-right border border-gray-200">
                    {pct} %
                  </td>
                  <td className="px-2 py-1 text-right border border-gray-200">
                    {fmt(v.tva)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Info box: Commercial, GSM Commercial, Matricule, Mat. Vendeur, GSM */}
          {infoFields.length > 0 && (
            <div className="info-corner-box border border-gray-200 rounded bg-gray-50 px-3 py-2 text-[11px]">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                {infoFields.map((f) => (
                  <div key={f.label} className="contents">
                    <span className={`whitespace-nowrap ${inkMuted}`}>
                      {f.label} :
                    </span>
                    <span className="font-semibold break-words">{f.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: totals */}
        <div className="invoice-totals-right min-w-56">
          <table className="w-full border-collapse text-[12px] border border-gray-300">
            <tbody>
              <tr className="border-b border-gray-200">
                <td className="px-2 py-1.5 whitespace-nowrap border-r border-gray-200">
                  Total HT
                </td>
                <td className="px-2 py-1.5 text-right">{fmt(totalHT)}</td>
              </tr>
              <tr className="border-b border-gray-200">
                <td className="px-2 py-1.5 whitespace-nowrap border-r border-gray-200">
                  Remise
                </td>
                <td className="px-2 py-1.5 text-right">{fmt(totalRemise)}</td>
              </tr>
              <tr className="border-b border-gray-200">
                <td className="px-2 py-1.5 whitespace-nowrap border-r border-gray-200">
                  Net HT
                </td>
                <td className="px-2 py-1.5 text-right">{fmt(totalHT)}</td>
              </tr>
              <tr className="border-b border-gray-200">
                <td className="px-2 py-1.5 whitespace-nowrap border-r border-gray-200">
                  Total TVA
                </td>
                <td className="px-2 py-1.5 text-right">{fmt(totalTVA)}</td>
              </tr>
              <tr className="border-b border-gray-200">
                <td className="px-2 py-1.5 whitespace-nowrap border-r border-gray-200">
                  Timbre Fiscal
                </td>
                <td className="px-2 py-1.5 text-right">{fmt(timbre)}</td>
              </tr>
              <tr className={`${totalBand} net-a-payer-row`}>
                <td className="px-2 py-2 font-bold whitespace-nowrap border-r border-gray-400">
                  NET À PAYER
                </td>
                <td className="px-2 py-2 text-right font-bold">
                  {fmt(netAPayer)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Footer ── */}
      <div
        className={`mt-5 border-t border-gray-200 pt-4 text-center text-[11px] italic ${inkMuted}`}
      >
        Cette facture a eu l'arrêt pour : <strong>{toWords(netAPayer)}</strong>
        <br />
        <br />
        <em>Cachet et Signature</em>
      </div>
    </div>
  );
}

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
  const sectionLine = printFriendly
    ? "border-black"
    : modern
      ? "border-[#0f7a8a]"
      : "border-[#1a3c5e]";
  const tableHead = printFriendly
    ? "bg-black text-white"
    : modern
      ? "bg-[#0f7a8a] text-white"
      : minimal
        ? "bg-gray-700 text-white"
        : "bg-[#1a3c5e] text-white";
  const altRow = printFriendly
    ? "bg-gray-50"
    : modern
      ? "bg-cyan-50/40"
      : minimal
        ? "bg-gray-100/70"
        : "bg-blue-50/40";
  const totalBand = printFriendly
    ? "bg-black text-white"
    : modern
      ? "bg-[#0f7a8a] text-white"
      : minimal
        ? "bg-gray-800 text-white"
        : "bg-[#1a3c5e] text-white";

  const columns = [
    { key: "ref", label: "Réf", align: "text-left", width: 70 },
    { key: "idx", label: "#", align: "text-center", width: 24 },
    { key: "design", label: "Désignation", align: "text-left", width: 180 },
    { key: "qty", label: "Qté", align: "text-right", width: 48 },
    { key: "puHT", label: "P.U. HT", align: "text-right", width: 62 },
    { key: "rem", label: "% Rem", align: "text-right", width: 48 },
    { key: "puNet", label: "Uni Net", align: "text-right", width: 62 },
    { key: "montHT", label: "Mnt HT", align: "text-right", width: 62 },
    { key: "tva", label: "TVA %", align: "text-right", width: 44 },
    { key: "puTTC", label: "Uni TTC", align: "text-right", width: 62 },
  ] as const;

  const formattedBl = formatBlDisplay(meta.blNum || "", meta.date);
  const billedToValue = billedToMode === "magasin" ? meta.magasin : meta.client;

  const headingColor = printFriendly
    ? "#000000"
    : modern
      ? "#0f7a8a"
      : "#1a3c5e";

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
      className={`bg-white p-8 shadow-lg text-sm font-sans max-w-4xl mx-auto print:shadow-none print:p-5 print:bg-white print:text-black ${
        modern ? "border border-cyan-100 rounded-xl" : ""
      }`}
    >
      <style>{`
        @media print {
          @page {
            size: A4;
            margin: 16mm 8mm 10mm 8mm;
          }

          html, body {
            margin: 0 !important;
            padding: 0 !important;
          }

          #invoice-print {
            padding-top: 0 !important;
          }

          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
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
        }
      `}</style>

      {/* ── Repeated BL bar on every printed page (position:fixed repeats in print) ── */}
      <div
        className="hidden print:block"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 9999,
          backgroundColor: "white",
          borderBottom: "1px solid #e5e7eb",
          padding: "3px 8mm",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "9px",
            color: "#6b7280",
          }}
        >
          <span style={{ fontWeight: 700, color: headingColor }}>
            {companyName}
          </span>
          <span>
            BL / Facture N°&nbsp;
            <strong style={{ color: printFriendly ? "#000" : "#f97316" }}>
              {formattedBl}
            </strong>
            &nbsp;·&nbsp;
            <span style={{ color: "#9ca3af" }}>{meta.blNum}</span>
          </span>
          <span>{meta.dueDate ? `Échéance : ${meta.dueDate}` : "\u00A0"}</span>
        </div>
      </div>

      {/* ── Print-only first-page due-date bar ── */}
      <div className="hidden print:flex justify-between items-center text-[10px] text-gray-500 mb-2 border-b border-gray-200 pb-1">
        <span>
          {meta.dueDate ? `Date d'échéance : ${meta.dueDate}` : "\u00A0"}
        </span>
        <span className="text-gray-400">{meta.blNum}</span>
      </div>

      {/* ── Header ── */}
      <div className="relative mb-3 min-h-[170px]">
        {/* LEFT: company block */}
        <div className="flex flex-col justify-start pr-[280px]">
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

          {/* ── Description: respects newlines entered in config ── */}
          <p
            className={`text-xs mt-1 whitespace-pre-wrap break-words ${inkMuted}`}
          >
            {companyDescription}
          </p>

          <div
            className={`text-xs mt-2 leading-relaxed break-words whitespace-normal ${inkMuted}`}
          >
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

        {/* RIGHT: invoice meta */}
        <div className="absolute top-0 right-0 w-[260px] text-right">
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

          <div className="mt-3 grid grid-cols-[110px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs items-start">
            <div className={`text-left ${inkSoft} whitespace-nowrap pt-0.5`}>
              Facture à
            </div>
            <div className="font-bold text-right break-words">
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
                <span>{billedToValue || "—"}</span>
              )}
            </div>

            <div className={`text-left ${inkSoft} whitespace-nowrap pt-0.5`}>
              addresse
            </div>
            <div className="font-bold text-right break-words">
              <Field
                field="adresse"
                value={meta.adresse || ""}
                placeholder="Addresse client"
              />
            </div>

            <div className={`text-left ${inkSoft} whitespace-nowrap pt-0.5`}>
              Code client
            </div>
            <div className="font-bold text-right break-words">
              <Field
                field="codeClient"
                value={meta.codeClient || ""}
                placeholder="Code client"
              />
            </div>

            <div className={`text-left ${inkSoft} whitespace-nowrap pt-0.5`}>
              MF / TVA
            </div>
            <div className="font-bold text-right break-words">
              <Field
                field="mf"
                value={meta.mf}
                placeholder="Matricule fiscale"
              />
            </div>

            <div className={`text-left ${inkSoft} whitespace-nowrap pt-0.5`}>
              Date d'échéance
            </div>
            <div className="font-bold text-right tabular-nums break-words">
              <Field
                field="dueDate"
                value={meta.dueDate || ""}
                placeholder="00/00/0000"
              />
            </div>
          </div>
        </div>
      </div>

      <hr className={`border-t-2 my-3 ${sectionLine}`} />

      {/* ── Items table ── */}
      <div className="overflow-x-auto mb-5">
        <table
          className="w-full border-collapse text-[11px]"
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
                  className={`px-2 py-2 ${c.align} whitespace-nowrap`}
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
                  className={idx % 2 === 0 ? "bg-white" : altRow}
                >
                  <td
                    className={`px-2 py-1.5 text-left text-[10px] truncate ${inkMuted}`}
                  >
                    {item.code}
                  </td>
                  <td className={`px-2 py-1.5 text-center ${inkSoft}`}>
                    {item.index}
                  </td>
                  <td className="px-2 py-1.5 font-medium truncate">
                    {item.produit}
                  </td>
                  <td className="px-2 py-1.5 text-right font-semibold text-slate-800">
                    {fmt(item.qty, 0)}
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    {fmt(item.puHT, 3)}
                  </td>
                  <td className="px-2 py-1.5 text-right font-semibold text-slate-800">
                    {remisePct > 0 ? `${remisePct}%` : "0%"}
                  </td>
                  <td className="px-2 py-1.5 text-right">{fmt(puNetHT, 3)}</td>
                  <td className="px-2 py-1.5 text-right font-semibold">
                    {fmt(montantHT, 3)}
                  </td>
                  <td className="px-2 py-1.5 text-right">{item.tva}%</td>
                  <td
                    className={`px-2 py-1.5 text-right font-bold ${inkHeading}`}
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
        <div className="invoice-totals-left min-w-72">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-2 py-1.5 text-right whitespace-nowrap">
                  Base HT
                </th>
                <th className="px-2 py-1.5 text-right whitespace-nowrap">
                  Taux TVA
                </th>
                <th className="px-2 py-1.5 text-right whitespace-nowrap">
                  Montant TVA
                </th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(tvaMap).map(([pct, v]) => (
                <tr key={pct}>
                  <td className="px-2 py-1 text-right">{fmt(v.base)}</td>
                  <td className="px-2 py-1 text-right">{pct} %</td>
                  <td className="px-2 py-1 text-right">{fmt(v.tva)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="invoice-totals-right min-w-56">
          <table className="w-full border-collapse text-[12px]">
            <tbody>
              <tr>
                <td className="px-2 py-1.5 whitespace-nowrap">Total HT</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalHT)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5 whitespace-nowrap">Remise</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalRemise)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5 whitespace-nowrap">Net HT</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalHT)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5 whitespace-nowrap">Total TVA</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalTVA)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5 whitespace-nowrap">Timbre Fiscal</td>
                <td className="px-2 py-1.5 text-right">{fmt(timbre)}</td>
              </tr>
              <tr className={totalBand}>
                <td className="px-2 py-2 font-bold whitespace-nowrap">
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

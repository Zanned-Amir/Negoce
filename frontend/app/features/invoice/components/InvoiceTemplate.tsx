// ─── InvoiceTemplate.tsx ──────────────────────────────────────────────────────

import { fmt, toWords } from "@/lib/utils/numberToWords";
import type { AppConfigData } from "@/features/app-config/types";
import type { InvoiceData, InvoiceMeta } from "../types";

export type InvoiceTemplateVariant = "classic" | "minimal" | "modern";

export type InvoiceDocType = "default" | "bl" | "avoir";
interface Props {
  data?: InvoiceData | null;
  docType?: InvoiceDocType;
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

const MIN_ROWS = 20;

export default function InvoiceTemplate({
  data,
  appConfig,
  docType = "default",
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

  const modern = variant === "modern";

  const inkHeading = printFriendly
    ? "text-black"
    : modern
      ? "text-[#0f7a8a]"
      : "text-[#1a3c5e]";
  const inkMuted = printFriendly ? "text-gray-700" : "text-gray-500";
  const inkSoft = printFriendly ? "text-gray-600" : "text-gray-400";

  const tableHead = printFriendly
    ? "bg-gray-300 text-gray-900"
    : modern
      ? "bg-[#0f7a8a] text-white"
      : "bg-gray-300 text-gray-900";

  const altRow = printFriendly
    ? "bg-gray-100"
    : modern
      ? "bg-cyan-50/40"
      : "bg-gray-100";

  const totalBand = printFriendly
    ? "bg-gray-300 text-gray-900"
    : modern
      ? "bg-[#0f7a8a] text-white"
      : "bg-gray-300 text-gray-900 font-bold";

  const columns = [
    { key: "ref", label: "Réf", align: "text-center", width: "8%" },
    { key: "idx", label: "#", align: "text-center", width: "3%" },
    { key: "design", label: "Désignation", align: "text-center", width: "28%" },
    { key: "qty", label: "Qté", align: "text-center", width: "4%" },
    { key: "puHT", label: "P.U. HT", align: "text-center", width: "8%" },
    { key: "rem", label: "% Rem", align: "text-center", width: "6%" },
    { key: "puNet", label: "Uni Net", align: "text-center", width: "8%" },
    { key: "montHT", label: "Mnt HT", align: "text-center", width: "9%" },
    { key: "tva", label: "TVA %", align: "text-center", width: "6%" },
    { key: "puTTC", label: "Uni TTC", align: "text-center", width: "10%" },
  ] as const;

  const formattedBl = formatBlDisplay(meta.blNum || "", meta.date);
  const billedToValue = billedToMode === "magasin" ? meta.magasin : meta.client;

  const infoFields = [
    { label: "Commercial", value: meta.commercial },
    { label: "Matricule Camion", value: meta.v_matricule },
    { label: "GSM", value: meta.commercial_gsm },
  ].filter((f) => f.value && String(f.value).trim());

  const fillerCount = Math.max(0, MIN_ROWS - items.length);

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

  const B: React.CSSProperties = { border: "0.3px solid #000" };
  const ROW_H: React.CSSProperties = { height: "22px" };

  return (
    <div
      id="invoice-print"
      className={`bg-white px-4 py-5 shadow-lg text-sm font-sans w-full mx-auto flex flex-col
    print:shadow-none print:px-3 print:py-4 print:bg-transparent print:border-0 ${
      modern ? "border border-cyan-100 rounded-xl" : ""
    }`}
    >
      <style>{`
  @media screen {
    #invoice-print table,
    #invoice-print table th,
    #invoice-print table td {
      border-width: 0.3px !important;
    }
  }

  @media print {
    @page {
      size: A4;
      margin: 10mm 6mm 10mm 6mm;
    }

    html, body {
      margin: 0 !important;
      padding: 0 !important;
    }

#invoice-print {
  padding-top: 0 !important;
  width: 100% !important;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  display: flex !important;
  flex-direction: column !important;
  min-height: 277mm !important;
}

    body {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    #invoice-print table,
    #invoice-print table th,
    #invoice-print table td {
      border-color: #999 !important;
      border-width: 0.3px !important;
    }

    .items-table {
      font-size: 9px !important;
      width: 100% !important;
      table-layout: fixed !important;
    }

    .items-table thead th {
      padding: 3px 3px !important;
      height: 20px !important;
      line-height: 1.3 !important;
      font-size: 9px !important;
      border: 0.3px solid #999 !important;
    }

    .items-table tbody tr {
      height: 20px !important;
    }

    .items-table tbody td {
      padding: 2px 3px !important;
      height: 20px !important;
      line-height: 1.3 !important;
      font-size: 9px !important;
      border: 0.3px solid #999 !important;
    }

    .filler-row td {
      height: 20px !important;
      padding: 0 !important;
      border: 0.3px solid #999 !important;
    }

    thead tr {
      background-color: #d1d5db !important;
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
      background-color: #d1d5db !important;
      color: #111827 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }



    .invoice-totals-wrap {
      display: flex !important;
      justify-content: space-between !important;
      align-items: flex-start !important;
      width: 100% !important;
      gap: 0 !important;
      break-inside: avoid !important;        
      page-break-inside: avoid !important;
    }

    .invoice-totals-left {
      flex: 0 0 42% !important;
      width: 42% !important;
      display: flex !important;
      flex-direction: column !important;
      gap: 4px !important;
      break-inside: avoid !important;
    }

    .invoice-totals-left table {
      font-size: 9px !important;
      width: 100% !important;
      table-layout: fixed !important;
      border-collapse: collapse !important;
    }

    .invoice-totals-left table thead th {
      font-size: 9px !important;
      padding: 3px 3px !important;
      height: 20px !important;
      line-height: 1.3 !important;
    }

    .invoice-totals-left table tbody td {
      font-size: 9px !important;
      padding: 2px 3px !important;
      height: 20px !important;
      line-height: 1.3 !important;
    }

    .invoice-totals-left td,
    .invoice-totals-left th {
      padding: 2px 3px !important;
      height: 20px !important;
      line-height: 1.3 !important;
      border: 0.3px solid #999 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .invoice-totals-left thead tr {
      background-color: #d1d5db !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .info-corner-box {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      display: block !important;
      border: none !important;
      width: 100% !important;
      font-size: 9px !important;
      padding: 2px 3px !important;
      line-height: 1.6 !important;
    }

    .invoice-totals-right {
      flex: 0 0 45% !important;
      width: 45% !important;
      margin-left: auto !important;
      display: block !important;
      break-inside: avoid !important;
    }

    .invoice-totals-right table {
      font-size: 9px !important;
      width: 100% !important;
      table-layout: fixed !important;
      border-collapse: collapse !important;
    }

    .invoice-totals-right table tbody td {
      font-size: 9px !important;
    }

    .invoice-totals-right table td:first-child {
      width: 70% !important;
    }

    .invoice-totals-right table td:last-child {
      width: 30% !important;
      text-align: center !important;
    }

    .invoice-totals-right td,
    .invoice-totals-right th {
      padding: 2px 3px !important;
      height: 20px !important;
      line-height: 1.3 !important;
      border: 0.3px solid #999 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .net-a-payer-row td {
      font-size: 10px !important;
      height: 22px !important;
      border-color: #999 !important;
      font-weight: bold !important;
    }

.totals-footer-block {
  margin-top: 3mm !important;
}

.invoice-footer-note {
  position: fixed !important;
  bottom: 8mm !important;
  left: 6mm !important;
  right: 6mm !important;
  padding-top: 3px !important;
  border-top: 0.3px solid #ccc !important;
  background: white !important;
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
}
    
  }
`}</style>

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
            {docType === "default" ? (
              <>
                <div
                  className={`text-xl font-semibold leading-none ${inkHeading}`}
                >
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
              </>
            ) : (
              <div
                className={`text-xl font-semibold leading-none ${inkHeading}`}
              >
                {docType === "avoir" ? "AVOIR N°" : "BL N°"}{" "}
                <span
                  className={printFriendly ? "text-black" : "text-orange-500"}
                >
                  {meta.blNum}
                </span>
              </div>
            )}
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
                    if (billedToMode === "magasin")
                      onMetaChange?.({ magasin: e.target.value });
                    else onMetaChange?.({ client: e.target.value });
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

      <div className="w-full">
        <table
          className="items-table w-full border-collapse text-[11px]"
          style={{ tableLayout: "fixed", ...B }}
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
                  className={`px-1 py-2 ${c.align} whitespace-nowrap`}
                  style={B}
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
                <tr key={item.index} className={"bg-white"} style={ROW_H}>
                  <td
                    className={`px-1 py-1 text-left text-[9px] leading-tight break-words whitespace-normal ${inkMuted}`}
                    style={B}
                  >
                    {item.code}
                  </td>
                  <td className={`px-1 py-1 text-center ${inkSoft}`} style={B}>
                    {item.index}
                  </td>
                  <td
                    className="px-1 py-1 font-medium text-[10px] leading-tight break-words whitespace-normal"
                    style={B}
                  >
                    {item.produit}
                  </td>
                  <td
                    className={`px-1 py-1 text-center font-bold ${inkHeading}`}
                    style={B}
                  >
                    {fmt(item.qty, 0)}
                  </td>
                  <td className="px-1 py-1 text-center" style={B}>
                    {fmt(item.puHT, 3)}
                  </td>
                  <td
                    className={`px-1 py-1 text-center font-bold ${inkHeading}`}
                    style={B}
                  >
                    {remisePct > 0 ? `${remisePct}%` : "0%"}
                  </td>
                  <td className="px-1 py-1 text-center" style={B}>
                    {fmt(puNetHT, 3)}
                  </td>
                  <td className="px-1 py-1 text-center font-semibold" style={B}>
                    {fmt(montantHT, 3)}
                  </td>
                  <td className="px-1 py-1 text-center" style={B}>
                    {item.tva}%
                  </td>
                  <td
                    className={`px-1 py-1 text-center font-bold ${inkHeading}`}
                    style={B}
                  >
                    {fmt(item.puTTC, 3)}
                  </td>
                </tr>
              );
            })}

            {Array.from({ length: fillerCount }).map((_, i) => (
              <tr key={`filler-${i}`} className="filler-row bg-white">
                {columns.map((c) => (
                  <td key={c.key} style={{ ...B, ...ROW_H }} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="totals-footer-block mt-3 flex flex-col">
        <div className="invoice-totals-wrap flex items-start justify-between w-full gap-8 mb-0">
          {" "}
          <div className="invoice-totals-left w-[46%] flex flex-col gap-2">
            <table
              className="w-full border-collapse"
              style={{ ...B, fontSize: "13px" }}
            >
              <thead>
                <tr className="bg-gray-300 text-gray-900">
                  <th
                    className="px-2 py-2 text-center whitespace-nowrap font-semibold text-[14px]"
                    style={B}
                  >
                    Base HT
                  </th>
                  <th
                    className="px-2 py-2 text-center whitespace-nowrap font-semibold text-[14px]"
                    style={B}
                  >
                    Taux TVA
                  </th>
                  <th
                    className="px-2 py-2 text-center whitespace-nowrap font-semibold text-[14px]"
                    style={B}
                  >
                    Montant TVA
                  </th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(tvaMap).map(([pct, v]) => (
                  <tr key={pct}>
                    <td
                      className="px-2 py-1.5 text-center"
                      style={{ ...B, fontSize: "14px" }}
                    >
                      {fmt(v.base)}
                    </td>
                    <td
                      className="px-2 py-1.5 text-center"
                      style={{ ...B, fontSize: "14px" }}
                    >
                      {pct} %
                    </td>
                    <td
                      className="px-2 py-1.5 text-center"
                      style={{ ...B, fontSize: "14px" }}
                    >
                      {fmt(v.tva)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {infoFields.length > 0 && (
              <div
                className="info-corner-box px-3 py-2"
                style={{ fontSize: "15px" }}
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.4">
                  {infoFields.map((f) => (
                    <div key={f.label} className="contents">
                      <span className="whitespace-nowrap text-black-400 text-[8px]">
                        {" "}
                        {f.label} :
                      </span>
                      <span className="break-words text-[8px] text-black-400 font-medium">
                        {" "}
                        {f.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="invoice-totals-right w-[34%] flex-shrink-0">
            <table
              className="w-full border-collapse"
              style={{ ...B, fontSize: "12px" }}
            >
              <tbody>
                {[
                  { label: "Total HT", value: fmt(totalHT) },
                  { label: "Escompte 2%", value: fmt(totalRemise) },
                  { label: "Net HT", value: fmt(totalHT) },
                  { label: "Total TVA", value: fmt(totalTVA) },
                  { label: "Droit de timbre", value: fmt(timbre) },
                ].map(({ label, value }) => (
                  <tr key={label}>
                    <td
                      className="px-3 py-2 whitespace-nowrap"
                      style={{ ...B, fontSize: "12px" }}
                    >
                      {label}
                    </td>
                    <td
                      className="px-3 py-2 text-center"
                      style={{ ...B, fontSize: "12px" }}
                    >
                      {value}
                    </td>
                  </tr>
                ))}
                <tr className={`${totalBand} net-a-payer-row`}>
                  <td
                    className="px-3 py-2 font-bold whitespace-nowrap"
                    style={{ ...B, fontSize: "13px" }}
                  >
                    NET À PAYER
                  </td>
                  <td
                    className="px-3 py-2 text-center font-bold"
                    style={{ ...B, fontSize: "13px" }}
                  >
                    {fmt(netAPayer)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div
          className={`invoice-footer-note border-t border-gray-200 pt-3 text-center text-[11px] italic ${inkMuted}`}
        >
          Cette facture a eu l'arrêt pour :{" "}
          <strong>{toWords(netAPayer)}</strong>
          <br />
          <br />
          <em>Cachet et Signature</em>
        </div>
      </div>
    </div>
  );
}

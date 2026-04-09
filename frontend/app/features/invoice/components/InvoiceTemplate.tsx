import { fmt, toWords } from "@/lib/utils/numberToWords";
import type { AppConfigData } from "@/features/app-config/types";
import type { InvoiceData } from "../types";

export type InvoiceTemplateVariant = "classic" | "minimal" | "modern";
export type InvoiceLogoPosition = "left" | "center" | "right";

interface Props {
  data: InvoiceData;
  appConfig?: AppConfigData;
  useConfigDefaults?: boolean;
  variant?: InvoiceTemplateVariant;
  printFriendly?: boolean;
  logoPosition?: InvoiceLogoPosition;
}

export default function InvoiceTemplate({
  data,
  appConfig,
  useConfigDefaults = true,
  variant = "classic",
  printFriendly = false,
  logoPosition = "left",
}: Props) {
  const {
    meta,
    items,
    totalHT,
    totalTVA,
    totalTTC,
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

  const logoAlignmentClass =
    logoPosition === "center"
      ? "justify-center"
      : logoPosition === "right"
        ? "justify-end"
        : "justify-start";

  return (
    <div
      id="invoice-print"
      className={`bg-white p-8 shadow-lg text-sm font-sans max-w-4xl mx-auto print:shadow-none print:p-5 print:bg-white print:text-black ${modern ? "border border-cyan-100 rounded-xl" : ""}`}
    >
      {companyLogo && (
        <div className={`mb-3 flex ${logoAlignmentClass}`}>
          <img
            src={companyLogo}
            alt="Company logo"
            className="h-16 w-auto object-contain"
          />
        </div>
      )}

      <div className="flex justify-between mb-5">
        <div>
          <h1 className={`text-xl font-black leading-tight ${inkHeading}`}>
            {companyName}
          </h1>
          <p className={`text-xs mt-1 ${inkMuted}`}>
            VTE GROS PTS PARFUMERIES ET BEAUT
          </p>
          <div className={`text-xs mt-2 leading-relaxed ${inkMuted}`}>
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
            {companyPhone && (
              <>
                GSM : {companyPhone}
                <br />
              </>
            )}
            {companyTva && <>TVA : {companyTva}</>}
          </div>
        </div>

        <div className="text-right">
          <div className={`text-2xl font-black ${inkHeading}`}>Facture N°</div>
          <div
            className={`text-lg font-black mt-1 ${printFriendly ? "text-black" : "text-orange-500"}`}
          >
            {meta.blNum}
          </div>
          <table className="mt-3 ml-auto text-xs">
            <tbody>
              <tr>
                <td className={`pr-3 text-right ${inkSoft}`}>Date</td>
                <td className="font-bold">{meta.date}</td>
              </tr>
              <tr>
                <td className={`pr-3 text-right ${inkSoft}`}>Client N°</td>
                <td className="font-bold">{meta.client}</td>
              </tr>
              <tr>
                <td className={`pr-3 text-right ${inkSoft}`}>Commercial</td>
                <td className="font-bold">{meta.commercial}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <hr className={`border-t-2 my-3 ${sectionLine}`} />

      <div className="flex gap-4 mb-4">
        <div className="flex-1 border border-gray-200 rounded-md p-3 text-xs">
          <div
            className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${inkHeading}`}
          >
            Vendu à
          </div>
          <div className="font-semibold">{meta.magasin || meta.client}</div>
          <div className={inkMuted}>{meta.adresse}</div>
          <div className={inkMuted}>
            {meta.localite}
            {meta.gouvern ? ` — ${meta.gouvern}` : ""}
          </div>
        </div>

        <div
          className={`border border-gray-200 rounded-md p-3 text-xs min-w-50 ${printFriendly ? "bg-white" : "bg-gray-50"}`}
        >
          <div
            className={`text-[10px] font-bold uppercase tracking-widest mb-1 ${inkHeading}`}
          >
            Infos BL
          </div>
          <div>
            <span className={`text-[10px] ${inkSoft}`}>BL N° </span>
            <span className="font-semibold">{meta.blNum}</span>
          </div>
          <div>
            <span className={`text-[10px] ${inkSoft}`}>Date </span>
            <span className="font-semibold">{meta.date}</span>
          </div>
          <div>
            <span className={`text-[10px] ${inkSoft}`}>Société </span>
            <span className="font-semibold text-[10px]">{meta.company}</span>
          </div>
        </div>
      </div>

      <p className={`text-center text-xs mb-3 ${inkSoft}`}>PAGE 1</p>

      <div className="overflow-x-auto mb-5">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className={tableHead}>
              <th className="px-2 py-2 text-left">Réf</th>
              <th className="px-2 py-2 text-center">#</th>
              <th className="px-2 py-2 text-left">Désignation</th>
              <th className="px-2 py-2 text-right">Qté</th>
              <th className="px-2 py-2 text-right">P.U. HT</th>
              <th className="px-2 py-2 text-right">% REM</th>
              <th className="px-2 py-2 text-right">Prix Uni Net</th>
              <th className="px-2 py-2 text-right">Montant HT</th>
              <th className="px-2 py-2 text-right">TVA %</th>
              <th className="px-2 py-2 text-right">Prix Uni TTC</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr
                key={item.index}
                className={idx % 2 === 0 ? "bg-white" : altRow}
              >
                <td className={`px-2 py-1.5 text-left text-[10px] ${inkMuted}`}>
                  {item.code}
                </td>
                <td className={`px-2 py-1.5 text-center ${inkSoft}`}>
                  {item.index}
                </td>
                <td className="px-2 py-1.5 font-medium min-w-40">
                  {item.produit}
                </td>
                <td className="px-2 py-1.5 text-right">{fmt(item.qty, 3)}</td>
                <td className="px-2 py-1.5 text-right">{fmt(item.puHT, 3)}</td>
                <td className="px-2 py-1.5 text-right">{item.taux}</td>
                <td className="px-2 py-1.5 text-right">{fmt(item.puHT, 3)}</td>
                <td className="px-2 py-1.5 text-right font-semibold">
                  {fmt(item.totalHT || item.puHT * item.qty, 3)}
                </td>
                <td className="px-2 py-1.5 text-right">{item.tva}</td>
                <td
                  className={`px-2 py-1.5 text-right font-bold ${inkHeading}`}
                >
                  {fmt(item.puTTC, 3)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex justify-end gap-8">
        <div className="min-w-70">
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-gray-100">
                <th className="px-2 py-1.5 text-left">Code TVA</th>
                <th className="px-2 py-1.5 text-right">Base HT</th>
                <th className="px-2 py-1.5 text-right">Taux TVA</th>
                <th className="px-2 py-1.5 text-right">Montant TVA</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(tvaMap).map(([pct, v]) => (
                <tr key={pct}>
                  <td className="px-2 py-1">{pct}</td>
                  <td className="px-2 py-1 text-right">{fmt(v.base)}</td>
                  <td className="px-2 py-1 text-right">{pct}</td>
                  <td className="px-2 py-1 text-right">{fmt(v.tva)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="min-w-55">
          <table className="w-full border-collapse text-[12px]">
            <tbody>
              <tr>
                <td className="px-2 py-1.5">Total HT</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalHT)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5">Net HT</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalHT)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5">Total TVA</td>
                <td className="px-2 py-1.5 text-right">{fmt(totalTVA)}</td>
              </tr>
              <tr>
                <td className="px-2 py-1.5">Timbre Fiscal</td>
                <td className="px-2 py-1.5 text-right">{fmt(timbre)}</td>
              </tr>
              <tr className={totalBand}>
                <td className="px-2 py-2 font-bold">Total TTC</td>
                <td className="px-2 py-2 text-right font-bold">
                  {fmt(totalTTC)}
                </td>
              </tr>
              <tr className={totalBand}>
                <td className="px-2 py-2 font-bold">NET À PAYER</td>
                <td className="px-2 py-2 text-right font-bold">
                  {fmt(netAPayer)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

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

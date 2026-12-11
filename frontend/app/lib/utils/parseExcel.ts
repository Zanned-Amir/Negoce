import type {
  InvoiceData,
  InvoiceMeta,
  InvoiceItem,
} from "@/features/invoice/types";
import * as XLSX from "xlsx";
import { computeLine, computeTotals } from "@/features/invoice/calc";

/** ---------- Helpers ---------- **/

const round = (v: number, d = 3) => {
  const m = Math.pow(10, d);
  return Math.round((v + Number.EPSILON) * m) / m;
};

const num = (v: unknown): number => {
  const cleaned = String(v).replace(/\s/g, "").replace(",", ".").trim();
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : 0;
};

const formatDateFR = (d: Date): string =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(
    2,
    "0",
  )}/${d.getFullYear()}`;

const toCleanText = (v: unknown): string => {
  if (v == null) return "";
  if (v instanceof Date) return formatDateFR(v);
  const text = String(v).replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  if (!text || ["null", "undefined", "nan"].includes(lower)) return "";
  return text;
};

const hasMeaningfulText = (v: unknown): boolean => toCleanText(v).length > 0;

const parseTaux = (v: unknown): string => {
  const raw = toCleanText(v);
  if (!raw) return "";
  const pct = parseFloat(raw.replace("%", "").replace(",", "."));
  if (!pct || pct <= 0) return "";
  return `${pct}%`;
};

const parseDateToDisplay = (value: unknown): string => {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return formatDateFR(value);
  }

  const raw = toCleanText(value);
  if (!raw) return "";

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) return raw;

  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;

  const d = new Date(raw);
  if (!isNaN(d.getTime())) return formatDateFR(d);

  return raw;
};

/** ---------- Main ---------- **/

/** Parse an .xlsx / .xls (HTML export) / .csv file content. */
export function parseExcelBuffer(buffer: ArrayBuffer): InvoiceData {
  const wb = readWorkbook(buffer);

  const ws = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: "",
    raw: false,
    dateNF: "dd/mm/yyyy",
  });

  return processRows(raw as unknown[][]);
}

/**
 * Binary workbooks (.xlsx = ZIP, legacy .xls = OLE) are read as-is.
 * Text exports (.csv, HTML ".xls") are decoded as UTF-8 first — SheetJS
 * would otherwise read a BOM-less UTF-8 CSV as Latin-1 ("ÉCO MARCHÉ" → "ÃCO MARCHÃ©").
 */
function readWorkbook(buffer: ArrayBuffer): XLSX.WorkBook {
  const head = new Uint8Array(buffer, 0, Math.min(4, buffer.byteLength));
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  const isOle = head[0] === 0xd0 && head[1] === 0xcf;
  if (isZip || isOle) {
    return XLSX.read(buffer, { type: "array", cellDates: true });
  }

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1252").decode(buffer);
  }
  return XLSX.read(text.replace(/^\uFEFF/, ""), { type: "string", cellDates: true });
}

export function parseExcelFile(file: File): Promise<InvoiceData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        resolve(parseExcelBuffer(e.target!.result as ArrayBuffer));
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

/** lower-case, no accents, only [a-z0-9] — "BL_N°" → "bln", "Taux_remise" → "tauxremise" */
const normHeader = (h: unknown) =>
  String(h ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Header aliases: .xls export (first) and .csv export (second). */
const HEADER_ALIASES = {
  code: ["code"],
  codeBarre: ["codeabarre", "codebarreproduit", "codebarre"],
  colisage: ["colisage", "coulissage"],
  produit: ["produit"],
  qty: ["quantite", "qte"],
  puHT: ["puht"],
  puTTC: ["puttc"],
  tvaRate: ["tva", "tauxtva"],
  totalHT: ["totalht"],
  total: ["total"],
  remise: ["remise"],
  taux: ["tauxremise"],
  date: ["date", "datecreation"],
  blN: ["bln", "entetecommercialcode"],
  client: ["client"],
  code_client: ["codeclient"],
  magasin: ["magasin"],
  adresse: ["adresse", "adressefacturation"],
  mf: ["matriculefiscale"],
  rc: ["rc"],
  sousSociete: ["soussociete"],
  commercial: ["commercial"],
  localite: ["localite"],
  gouvern: ["gouvernorat"],
  marque: ["marque"],
  famille: ["famille"],
  dueDate: ["datedecheance", "dateecheance"],
} as const;

/** null when the cell is empty / "null" (≠ 0) */
const numOrNull = (v: unknown): number | null => {
  const text = toCleanText(v).replace(/\s/g, "").replace(",", ".");
  if (!text) return null;
  const n = parseFloat(text.replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

function processRows(raw: unknown[][]): InvoiceData {
  let headerIdx = -1;

  for (let i = 0; i < Math.min(raw.length, 10); i++) {
    const row = raw[i].map(normHeader);
    if (row.includes("produit") && row.includes("code")) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) throw new Error("En-tête non trouvé dans le fichier.");

  const headers = raw[headerIdx].map(normHeader);
  const C = Object.fromEntries(
    Object.entries(HEADER_ALIASES).map(([key, aliases]) => [
      key,
      aliases
        .map((a) => headers.indexOf(a))
        .find((idx) => idx >= 0) ?? -1,
    ]),
  ) as Record<keyof typeof HEADER_ALIASES, number>;

  const cell = (r: unknown[], idx: number) => (idx >= 0 ? r[idx] : "");

  const rows = raw
    .slice(headerIdx + 1)
    .filter((r) => hasMeaningfulText(cell(r, C.produit)));

  if (!rows.length) throw new Error("Aucun produit trouvé.");

  const first = rows[0];

  const meta: InvoiceMeta = {
    blNum: toCleanText(cell(first, C.blN)),
    date: parseDateToDisplay(cell(first, C.date)),
    client: toCleanText(cell(first, C.client)),
    codeClient: toCleanText(cell(first, C.code_client)),
    magasin: toCleanText(cell(first, C.magasin)),
    adresse: toCleanText(cell(first, C.adresse)),
    mf: toCleanText(cell(first, C.mf)),
    rc: toCleanText(cell(first, C.rc)),
    company:
      toCleanText(cell(first, C.sousSociete)) || "Colgate Palmolive Ajim Djerba",
    commercial: toCleanText(cell(first, C.commercial)),
    localite: toCleanText(cell(first, C.localite)),
    gouvern: toCleanText(cell(first, C.gouvern)),
    dueDate: parseDateToDisplay(cell(first, C.dueDate)),
  };

  const items: InvoiceItem[] = rows.map((r, i) => {
    const qty = num(cell(r, C.qty));
    const puTTC = numOrNull(cell(r, C.puTTC));
    let puHT = numOrNull(cell(r, C.puHT));
    // PU HT missing → use "Total HT" / Qté when available
    if ((puHT == null || puHT <= 0) && qty > 0) {
      const totHT = numOrNull(cell(r, C.totalHT));
      if (totHT && totHT > 0) puHT = totHT / qty;
    }

    // discount %: "Taux_remise" column, else derived from "Remise" / "Total" (both TTC)
    // (.csv gives "6", the .xls export gives the fraction 0.06)
    const remiseTTC = numOrNull(cell(r, C.remise));
    const totalTTC = numOrNull(cell(r, C.total));
    const ratioPct =
      remiseTTC && totalTTC && totalTTC > 0
        ? round((remiseTTC / totalTTC) * 100, 2)
        : null;
    let remisePct = parseFloat(parseTaux(cell(r, C.taux))) || 0;
    if (remisePct > 0 && remisePct < 1) {
      const asPercent = round(remisePct * 100, 2);
      // a 0.x % discount is not realistic: treat as a fraction unless the
      // Remise / Total amounts say otherwise
      if (ratioPct == null || Math.abs(ratioPct - asPercent) < 0.5) {
        remisePct = asPercent;
      }
    }
    if (!remisePct && ratioPct) remisePct = ratioPct;

    const line = computeLine({
      qty,
      puHT,
      puTTC,
      tva: numOrNull(cell(r, C.tvaRate)),
      remisePct,
    });

    return {
      index: i + 1,
      code: toCleanText(cell(r, C.code)),
      codeBarre: toCleanText(cell(r, C.codeBarre)),
      colisage: numOrNull(cell(r, C.colisage)),
      produit: toCleanText(cell(r, C.produit)),
      ...line,
      taux: line.remisePct ? `${line.remisePct}%` : "",
      brand: toCleanText(cell(r, C.marque)),
      famille: toCleanText(cell(r, C.famille)),
    };
  });

  const totals = computeTotals(items);

  return {
    meta,
    items,
    totalBrutHT: totals.totalBrutHT,
    totalHT: totals.totalHT,
    totalTVA: totals.totalTVA,
    totalTTC: totals.totalTTC,
    totalRemise: totals.totalRemise,
    netAPayer: totals.netAPayer,
    timbre: totals.timbre,
    tvaMap: totals.tvaMap,
  };
}

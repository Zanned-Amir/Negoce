import type {
  InvoiceData,
  InvoiceMeta,
  InvoiceItem,
} from "@/features/invoice/types";
import * as XLSX from "xlsx";

/** ---------- Helpers ---------- **/

const round = (v: number, d = 3) => {
  const m = Math.pow(10, d);
  return Math.round((v + Number.EPSILON) * m) / m;
};

const int = (v: unknown): number => {
  const cleaned = String(v).replace(/,/g, "").trim();
  const n = parseInt(cleaned, 10);
  return Number.isFinite(n) ? n : 0;
};

const num = (v: unknown): number => {
  const cleaned = String(v).replace(/,/g, "").trim();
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
  const text = String(v).trim();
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

export function parseExcelFile(file: File): Promise<InvoiceData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target!.result as ArrayBuffer, {
          type: "array",
          cellDates: true,
        });

        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, {
          header: 1,
          defval: "",
          raw: false,
          dateNF: "dd/mm/yyyy",
        });

        resolve(processRows(raw as unknown[][]));
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function processRows(raw: unknown[][]): InvoiceData {
  let headerIdx = -1;

  for (let i = 0; i < Math.min(raw.length, 10); i++) {
    const row = raw[i].map((c) => String(c).trim().toLowerCase());
    if (row.includes("produit") || row.includes("code")) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) throw new Error("En-tête non trouvé dans le fichier.");

  const headers = raw[headerIdx].map((c) => String(c).trim());
  const col = (name: string) =>
    headers.findIndex((h) => h.toLowerCase() === name.toLowerCase());

  const C = {
    code: col("Code"),
    produit: col("Produit"),
    qty: col("Quantite"),
    puHT: col("PU_HT"),
    puTTC: col("PU_TTC"),
    tva: col("TVA"),
    pTva: col("p_tva"),
    totalHT: col("Total HT"),
    remise: col("Remise"),
    taux: col("Taux_remise"),

    date: col("DATE"),
    blN: col("BL_N°"),
    client: col("Client"),
    code_client: col("code_client"),
    magasin: col("Magasin"),
    adresse: col("Adresse"),
    mf: col("Matricule fiscale"),
    rc: col("RC"),
    sosSociete: col("Sous societe"),
    commercial: col("Commercial"),
    localite: col("Localite"),
    gouvern: col("Gouvernorat"),
    declarant: col("Déclarant"),
    dueDate: col("Date d'échéance"),
  };

  const rows = raw
    .slice(headerIdx + 1)
    .filter((r) => hasMeaningfulText(r[C.produit]));

  if (!rows.length) throw new Error("Aucun produit trouvé.");

  const first = rows[0];

  const meta: InvoiceMeta = {
    blNum: toCleanText(first[C.blN]),
    date: parseDateToDisplay(first[C.date]),
    client: toCleanText(first[C.client]),
    codeClient: toCleanText(first[C.code_client]),
    magasin: toCleanText(first[C.magasin]),
    adresse: toCleanText(first[C.adresse]),
    mf: toCleanText(first[C.mf]),
    rc: toCleanText(first[C.rc]),
    company:
      toCleanText(first[C.sosSociete]) || "Colgate Palmolive Ajim Djerba",
    commercial: toCleanText(first[C.commercial]),
    localite: toCleanText(first[C.localite]),
    gouvern: toCleanText(first[C.gouvern]),
    declarant: toCleanText(first[C.declarant]),
    dueDate: parseDateToDisplay(first[C.dueDate]),
  };

  let totalHTExact = 0;
  let totalTVAExact = 0;
  let totalRemise = 0;

  const tvaMap: Record<string, { base: number; tva: number }> = {};

  const items: InvoiceItem[] = rows.map((r, i) => {
    const qty = int(r[C.qty]);
    const puHT = num(r[C.puHT]);
    const tva = num(r[C.tva]);
    const pTva = num(r[C.pTva]);
    const totHT = num(r[C.totalHT]);
    const remise = num(r[C.remise]);

    const taux = parseTaux(r[C.taux]) || parseTaux(remise);
    const remisePct = taux ? parseFloat(taux.replace("%", "")) : 0;

    const puNetHT = round(puHT * (1 - remisePct / 100));

    const rowTotalHT = totHT > 0 ? round(totHT) : round(puNetHT * qty);

    const rowTVAExact = rowTotalHT * (tva / 100);
    const rowTotalTTCExact = rowTotalHT + rowTVAExact;

    const puTTC = round(puNetHT * (1 + tva / 100));
    const pTvaUnit = round(puNetHT * (tva / 100));

    totalHTExact += rowTotalHT;
    totalTVAExact += rowTVAExact;
    totalRemise += remise;

    const key = `${tva}%`;
    if (!tvaMap[key]) tvaMap[key] = { base: 0, tva: 0 };

    tvaMap[key].base += rowTotalHT;
    tvaMap[key].tva += rowTVAExact;

    return {
      index: i + 1,
      code: toCleanText(r[C.code]),
      produit: toCleanText(r[C.produit]),
      qty,
      puHT: puNetHT,
      puTTC,
      tva,
      pTva: pTvaUnit,
      total: round(rowTotalTTCExact),
      totalHT: rowTotalHT,
      remise,
      taux,
    };
  });

  const totalHT = round(totalHTExact);
  const totalTVA = round(totalTVAExact);
  const totalTTC = round(totalHTExact + totalTVAExact);
  const timbre = 1.0;
  const netAPayer = round(totalTTC + timbre);

  return {
    meta,
    items,
    totalHT,
    totalTVA,
    totalTTC,
    totalRemise: round(totalRemise),
    netAPayer,
    timbre,
    tvaMap,
  };
}

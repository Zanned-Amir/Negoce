import type {
  InvoiceData,
  InvoiceMeta,
  InvoiceItem,
} from "@/features/invoice/types";
import * as XLSX from "xlsx";

const num = (v: unknown): number => {
  const n = parseFloat(String(v));
  return isNaN(n) ? 0 : n;
};

const toCleanText = (v: unknown): string => {
  if (v == null) return "";
  const text = String(v).trim();
  const lower = text.toLowerCase();
  if (!text || lower === "null" || lower === "undefined" || lower === "nan") {
    return "";
  }
  return text;
};

const hasMeaningfulText = (v: unknown): boolean => toCleanText(v).length > 0;

export function parseExcelFile(file: File): Promise<InvoiceData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target!.result as ArrayBuffer, {
          type: "array",
        });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const raw = XLSX.utils.sheet_to_json<unknown[]>(ws, {
          header: 1,
          defval: "",
        });
        resolve(processRows(raw as string[][]));
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
}

function processRows(raw: string[][]): InvoiceData {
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
    total: col("Total"),
    totalHT: col("Total HT"),
    remise: col("Remise"),
    taux: col("Taux_remise"),
    date: col("DATE"),
    blN: col("BL_N°"),
    client: col("Client"),
    magasin: col("Magasin"),
    adresse: col("Adresse"),
    mf: col("Matricule fiscale"),
    rc: col("RC"),
    sosSociete: col("Sous societe"),
    commercial: col("Commercial"),
    localite: col("Localite"),
    gouvern: col("Gouvernorat"),
  };

  const rows = raw
    .slice(headerIdx + 1)
    .filter((r) => hasMeaningfulText(r[C.produit]));
  if (!rows.length) throw new Error("Aucun produit trouvé.");

  const first = rows[0];

  let dateStr = toCleanText(first[C.date]);
  if (dateStr) {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString("fr-TN");
  }

  const meta: InvoiceMeta = {
    blNum: toCleanText(first[C.blN]),
    date: dateStr,
    client: toCleanText(first[C.client]),
    magasin: toCleanText(first[C.magasin]),
    adresse: toCleanText(first[C.adresse]),
    mf: toCleanText(first[C.mf]),
    rc: toCleanText(first[C.rc]),
    company:
      toCleanText(first[C.sosSociete]) || "Colgate Palmolive Ajim Djerba",
    commercial: toCleanText(first[C.commercial]),
    localite: toCleanText(first[C.localite]),
    gouvern: toCleanText(first[C.gouvern]),
  };

  let totalHT = 0,
    totalTVA = 0,
    totalTTC = 0,
    totalRemise = 0;
  const tvaMap: Record<string, { base: number; tva: number }> = {};

  const items: InvoiceItem[] = rows.map((r, i) => {
    const qty = num(r[C.qty]);
    const puHT = num(r[C.puHT]);
    const puTTC = num(r[C.puTTC]);
    const tva = num(r[C.tva]);
    const pTva = num(r[C.pTva]);
    const total = num(r[C.total]);
    const totHT = num(r[C.totalHT]);
    const remise = num(r[C.remise]);
    const taux = toCleanText(r[C.taux]) || "0%";

    totalHT += totHT || puHT * qty;
    totalTVA += pTva * qty;
    totalTTC += total || puTTC * qty;
    totalRemise += remise;

    const tvaPct = tva + "%";
    if (!tvaMap[tvaPct]) tvaMap[tvaPct] = { base: 0, tva: 0 };
    tvaMap[tvaPct].base += totHT || puHT * qty;
    tvaMap[tvaPct].tva += pTva * qty;

    return {
      index: i + 1,
      code: toCleanText(r[C.code]),
      produit: toCleanText(r[C.produit]),
      qty,
      puHT,
      puTTC,
      tva,
      pTva,
      total,
      totalHT: totHT,
      remise,
      taux,
    };
  });

  const timbre = 1.0;
  const netAPayer = totalTTC + timbre;

  return {
    meta,
    items,
    totalHT,
    totalTVA,
    totalTTC,
    totalRemise,
    netAPayer,
    timbre,
    tvaMap,
  };
}

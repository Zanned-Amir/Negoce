import { computeTotals } from "./calc";
import type {
  CreateInvoicePayload,
  InvoiceData,
  InvoiceItem,
  InvoiceItemRecord,
  InvoiceMeta,
  InvoiceRecord,
} from "./types";

const toNumber = (value: unknown) => {
  if (value == null) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  const text = String(value).trim();
  if (!text) return 0;

  const normalized = text
    .replace(/\s/g, "")
    .replace(/,/g, ".")
    .replace(/[^\d.-]/g, "");

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
};

const toText = (value: unknown) => {
  if (value == null) return "";
  const text = String(value).trim();
  const lower = text.toLowerCase();
  if (!text || lower === "null" || lower === "undefined" || lower === "nan") {
    return "";
  }
  return text;
};

const toISODate = (value: string) => {
  const raw = String(value || "").trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;

  const parts = raw.split(/[\/.-]/);
  if (parts.length === 3) {
    const [day, month, year] = parts;
    return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(
      2,
      "0",
    )}`;
  }

  const d = new Date(raw);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return "";
};

export function parsedInvoiceToPayload(
  data: InvoiceData,
  overwriteExisting: boolean,
): CreateInvoicePayload {
  return {
    bl_number: data.meta.blNum.trim(),
    invoice_number: data.meta.invoiceNumber?.trim() || undefined,
    date: toISODate(data.meta.date),
    commercial: data.meta.commercial || undefined,
    commercial_code: data.meta.commercial || undefined,
    sous_societe: data.meta.company,
    customer_code:
      data.meta.codeClient?.trim() ||
      data.meta.client?.trim() ||
      data.meta.magasin?.trim() ||
      "CLIENT",
    customer_name:
      data.meta.client?.trim() || data.meta.magasin?.trim() || "Client",
    magasin: data.meta.magasin || undefined,
    adresse: data.meta.adresse || undefined,
    localite: data.meta.localite || undefined,
    gouvernorat: data.meta.gouvern || undefined,
    matricule_fiscale: data.meta.mf || undefined,
    rc: data.meta.rc || undefined,
    // informative — the backend recomputes all totals
    total_ht: toNumber(data.totalHT),
    total_tva: toNumber(data.totalTVA),
    total_ttc: toNumber(data.totalTTC),
    date_echeance: data.meta.dueDate ? toISODate(data.meta.dueDate) : undefined,
    items: data.items.map((item) => ({
      code: item.code,
      code_barre: item.codeBarre || undefined,
      colisage: item.colisage && item.colisage > 0 ? item.colisage : undefined,
      produit: item.produit,
      qty: toNumber(item.qty),
      pu_ht: toNumber(item.puHT), // gross unit price HT
      pu_ttc: toNumber(item.puTTCBrut) || undefined, // gross unit price TTC (reference)
      tva: toNumber(item.tva),
      remise_pct: toNumber(item.remisePct),
      total_ht: toNumber(item.totalHT),
      brand: item.brand || undefined,
      famille: item.famille || undefined,
    })),
    overwrite_existing: overwriteExisting,
  };
}

const itemRecordToViewItem = (
  item: InvoiceItemRecord,
  index: number,
): InvoiceItem => {
  const puHT = toNumber(item.pu_ht);
  const remisePct = toNumber(item.remise_pct);
  const totalHT = toNumber(item.total_ht);
  const remise = toNumber(item.remise_montant);
  return {
    index: index + 1,
    code: toText(item.product_code),
    codeBarre: toText(item.code_barre),
    colisage: toNumber(item.colisage) || null,
    produit: toText(item.designation),
    qty: toNumber(item.quantity),
    puHT,
    puNetHT: Math.round(puHT * (1 - remisePct / 100) * 1000) / 1000,
    puTTC: toNumber(item.pu_ttc),
    tva: toNumber(item.tva_rate),
    pTva: toNumber(item.tva_montant),
    total: toNumber(item.total_ttc),
    brutHT: Math.round((totalHT + remise) * 1000) / 1000,
    totalHT,
    remise,
    remisePct,
    taux: remisePct ? `${remisePct}%` : "",
  };
};

export function invoiceRecordToTemplateData(
  record: InvoiceRecord,
): InvoiceData {
  const customer = record.customer ?? null;

  const meta: InvoiceMeta = {
    blNum: toText(record.bl_number),
    invoiceNumber: toText(record.invoice_number),
    date: toISODate(record.date ?? ""),
    client: toText(customer?.name),
    codeClient: toText(customer?.code),
    magasin: toText(customer?.magasin),
    adresse: toText(customer?.adresse),
    phoneNumber: toText(customer?.phone_number),
    mf: toText(customer?.matricule_fiscale),
    rc: toText(customer?.rc),
    company: toText(record.sous_societe),
    commercial: toText(record.commercial),
    localite: toText(customer?.localite),
    gouvern: toText(customer?.gouvernorat),
    declarant: "",
    dueDate: toISODate(record.date_echeance ?? ""),
  };

  const items = (record.items ?? []).map(itemRecordToViewItem);
  // per-rate TVA table is derived from the saved lines (same rule as backend)
  const { tvaMap } = computeTotals(items);
  const totalRemise = toNumber(record.total_remise);
  const totalHT = toNumber(record.total_ht);

  return {
    meta,
    items,
    totalBrutHT: Math.round((totalHT + totalRemise) * 1000) / 1000,
    totalHT,
    totalTVA: toNumber(record.total_tva),
    totalTTC: toNumber(record.total_ttc),
    totalRemise,
    netAPayer: toNumber(record.net_a_payer),
    timbre: toNumber(record.timbre_fiscal),
    tvaMap,
  };
}

import type {
  CreateInvoicePayload,
  InvoiceData,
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
    bl_number: data.meta.blNum,
    date: toISODate(data.meta.date),
    commercial: data.meta.commercial,
    commercial_code: data.meta.commercial,
    commercial_gsm: data.meta.commercial_gsm || undefined, // ✅
    v_matricule: data.meta.v_matricule || undefined, // ✅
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
    total_ht: toNumber(data.totalHT),
    total_tva: toNumber(data.totalTVA),
    total_ttc: toNumber(data.totalTTC),
    date_echeance: data.meta.dueDate ? toISODate(data.meta.dueDate) : undefined,
    items: data.items.map((item) => ({
      code: item.code,
      produit: item.produit,
      qty: toNumber(item.qty),
      pu_ht: toNumber(item.puHT),
      pu_ttc: toNumber(item.puTTC),
      tva: toNumber(item.tva),
      p_tva: toNumber(item.pTva),
      total: toNumber(item.total),
      total_ht: toNumber(item.totalHT),
      remise: toNumber(item.remise),
      taux: item.taux,
    })),
    overwrite_existing: overwriteExisting,
  };
}

const itemRecordToViewItem = (item: InvoiceItemRecord, index: number) => ({
  index: index + 1,
  code: toText(item.product_code),
  produit: toText(item.designation),
  qty: toNumber(item.quantity),
  puHT: toNumber(item.pu_ht),
  puTTC: toNumber(item.pu_ttc),
  tva: toNumber(item.tva_rate),
  pTva: toNumber(item.tva_montant),
  total: toNumber(item.total_ttc),
  totalHT: toNumber(item.total_ht),
  remise: toNumber(item.remise_pct),
  taux: `${toNumber(item.remise_pct)}%`,
});

export function invoiceRecordToTemplateData(
  record: InvoiceRecord,
): InvoiceData {
  const customer = record.customer ?? null;

  const meta: InvoiceMeta = {
    blNum: toText(record.bl_number),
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
    commercial_gsm: toText(record.commercial_gsm), // ✅
    v_matricule: toText(record.v_matricule), // ✅
    localite: toText(customer?.localite),
    gouvern: toText(customer?.gouvernorat),
    declarant: "",
    dueDate: toISODate(record.date_echeance ?? ""),
  };

  const items = (record.items ?? []).map(itemRecordToViewItem);

  return {
    meta,
    items,
    totalHT: toNumber(record.total_ht),
    totalTVA: toNumber(record.total_tva),
    totalTTC: toNumber(record.total_ttc),
    totalRemise: 0,
    netAPayer: toNumber(record.net_a_payer),
    timbre: toNumber(record.timbre_fiscal),
    tvaMap: buildTvaMapFromItems(items),
  };
}

export function buildTvaMapFromItems(
  items: {
    tva?: number | string;
    totalHT?: number | string;
    pTva?: number | string;
  }[],
) {
  return items.reduce<Record<string, { base: number; tva: number }>>(
    (acc, item) => {
      const rate = String(toNumber(item.tva));
      const base = toNumber(item.totalHT);
      const tva = toNumber(item.pTva);

      if (!acc[rate]) {
        acc[rate] = { base: 0, tva: 0 };
      }

      acc[rate].base += base;
      acc[rate].tva += tva;

      return acc;
    },
    {},
  );
}

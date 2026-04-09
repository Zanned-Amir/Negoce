import type {
  CreateInvoicePayload,
  InvoiceData,
  InvoiceItemRecord,
  InvoiceRecord,
} from "./types";

const toIsoDate = (rawDate?: string) => {
  if (!rawDate) return new Date().toISOString();

  const parsed = new Date(rawDate);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }

  const parts = rawDate
    .split(/[\/.\-]/)
    .map((part) => Number.parseInt(part, 10));
  if (parts.length === 3) {
    const [a, b, c] = parts;
    const candidate = new Date(c, (b || 1) - 1, a || 1);
    if (!Number.isNaN(candidate.getTime())) {
      return candidate.toISOString();
    }
  }

  return new Date().toISOString();
};

export function parsedInvoiceToPayload(
  data: InvoiceData,
  overwriteExisting: boolean,
): CreateInvoicePayload {
  return {
    bl_number: data.meta.blNum,
    date: toIsoDate(data.meta.date),
    commercial: data.meta.commercial,
    sous_societe: data.meta.company,
    customer_code: data.meta.client || data.meta.magasin || "CLIENT",
    customer_name: data.meta.client || data.meta.magasin || "Client",
    magasin: data.meta.magasin,
    adresse: data.meta.adresse,
    localite: data.meta.localite,
    gouvernorat: data.meta.gouvern,
    total_ht: data.totalHT,
    total_tva: data.totalTVA,
    total_ttc: data.totalTTC,
    items: data.items.map((item) => ({
      code: item.code,
      produit: item.produit,
      qty: item.qty,
      pu_ht: item.puHT,
      pu_ttc: item.puTTC,
      tva: item.tva,
      p_tva: item.pTva,
      total: item.total,
      total_ht: item.totalHT,
      remise: item.remise,
      taux: item.taux,
    })),
    overwrite_existing: overwriteExisting,
  };
}

const toNumber = (value: unknown) => {
  const parsed = Number(value);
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
  remise: toNumber(item.remise_montant),
  taux: `${toNumber(item.remise_pct)}%`,
});

export function invoiceRecordToTemplateData(
  invoice: InvoiceRecord,
): InvoiceData {
  const items = invoice.items.map(itemRecordToViewItem);

  const tvaMap: Record<string, { base: number; tva: number }> = {};
  items.forEach((item) => {
    const key = `${item.tva}%`;
    if (!tvaMap[key]) {
      tvaMap[key] = { base: 0, tva: 0 };
    }
    tvaMap[key].base += item.totalHT;
    tvaMap[key].tva += item.pTva;
  });

  return {
    meta: {
      blNum: toText(invoice.bl_number),
      date: new Date(invoice.date).toLocaleDateString("fr-TN"),
      client: toText(invoice.customer?.code),
      magasin: toText(invoice.customer?.magasin ?? invoice.customer?.name),
      adresse: toText(invoice.customer?.adresse),
      phoneNumber: toText(invoice.customer?.phone_number),
      mf: toText(invoice.customer?.matricule_fiscale),
      rc: toText(invoice.customer?.rc),
      company: toText(invoice.sous_societe),
      commercial: toText(invoice.commercial),
      localite: toText(invoice.customer?.localite),
      gouvern: toText(invoice.customer?.gouvernorat),
    },
    items,
    totalHT: toNumber(invoice.total_ht),
    totalTVA: toNumber(invoice.total_tva),
    totalTTC: toNumber(invoice.total_ttc),
    totalRemise: items.reduce((sum, item) => sum + item.remise, 0),
    netAPayer: toNumber(invoice.net_a_payer),
    timbre: toNumber(invoice.timbre_fiscal),
    tvaMap,
  };
}

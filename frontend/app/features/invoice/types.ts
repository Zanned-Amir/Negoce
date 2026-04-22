export interface InvoiceItem {
  index: number;
  code: string;
  produit: string;
  qty: number;
  puHT: number;
  puTTC: number;
  tva: number;
  pTva: number;
  total: number;
  totalHT: number;
  remise: number;
  taux: string;
}

export interface InvoiceMeta {
  blNum: string;
  date: string;
  client: string;
  codeClient?: string;
  magasin: string;
  adresse: string;
  phoneNumber?: string;
  mf: string;
  rc: string;
  company: string;
  commercial: string;
  commercial_gsm?: string; // ← new
  v_matricule?: string; // ← new
  localite: string;
  gouvern: string;
  declarant?: string;
  dueDate?: string;
}

export interface InvoiceData {
  meta: InvoiceMeta;
  items: InvoiceItem[];
  totalHT: number;
  totalTVA: number;
  totalTTC: number;
  totalRemise: number;
  netAPayer: number;
  timbre: number;
  tvaMap: Record<string, { base: number; tva: number }>;
}

export type InvoiceStatus = "active" | "cancelled";

export interface InvoiceCustomer {
  id: number;
  code: string;
  name: string;
  phone_number?: string | null;
  magasin?: string;
  adresse?: string;
  localite?: string;
  gouvernorat?: string;
  matricule_fiscale?: string;
  rc?: string;
}

export interface InvoiceItemRecord {
  id: number;
  product_code: string;
  designation: string;
  quantity: number | string;
  pu_ht: number | string;
  pu_ttc: number | string;
  tva_rate: number | string;
  tva_montant: number | string;
  remise_pct: number | string;
  remise_montant: number | string;
  total_ht: number | string;
  total_ttc: number | string;
}

export interface InvoiceRecord {
  id: number;
  bl_number: string;
  date: string;
  commercial?: string;
  commercial_code?: string;
  commercial_gsm?: string; // ← new
  v_matricule?: string; // ← new
  sous_societe?: string;
  total_ht: number | string;
  total_tva: number | string;
  total_ttc: number | string;
  timbre_fiscal: number | string;
  net_a_payer: number | string;
  status: InvoiceStatus;
  date_echeance?: string;
  created_at?: string;
  updated_at?: string;
  customer?: InvoiceCustomer | null;
  items: InvoiceItemRecord[];
}

export interface CreateInvoiceItemPayload {
  code: string;
  produit: string;
  qty: number;
  pu_ht: number;
  pu_ttc: number;
  tva: number;
  p_tva: number;
  total: number;
  total_ht: number;
  remise: number;
  taux: string;
  brand?: string;
  famille?: string;
}

export interface CreateInvoicePayload {
  bl_number: string;
  date: string;
  commercial?: string;
  commercial_code?: string;
  commercial_gsm?: string; // ← new
  v_matricule?: string; // ← new
  sous_societe?: string;
  customer_code: string;
  customer_name: string;
  magasin?: string;
  adresse?: string;
  localite?: string;
  gouvernorat?: string;
  matricule_fiscale?: string;
  rc?: string;
  total_ht: number;
  total_tva: number;
  total_ttc: number;
  date_echeance?: string;
  items: CreateInvoiceItemPayload[];
  overwrite_existing?: boolean;
}

export interface UpdateInvoicePayload {
  bl_number?: string;
  date?: string;
  date_echeance?: string;
  customer_code?: string;
  customer_name?: string;
  magasin?: string;
  adresse?: string;
  localite?: string;
  gouvernorat?: string;
  matricule_fiscale?: string;
  rc?: string;
  commercial?: string;
  commercial_code?: string;
  commercial_gsm?: string; // ← new
  v_matricule?: string; // ← new
  sous_societe?: string;
}

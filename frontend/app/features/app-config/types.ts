export interface AppConfigData {
  id: number;
  app_name: string;
  app_description?: string | null;
  tva_number?: string | null;
  email?: string | null;
  phone_number?: string | null;
  adresse?: string | null;
  logo_url?: string | null;
  is_under_maintenance: boolean;
  invoice_number_format?: string;
  invoice_seq_padding?: number;
  invoice_seq_reset_yearly?: boolean;
  invoice_seq_start?: number;
}

export interface UpdateAppConfigPayload {
  app_name?: string;
  app_description?: string;
  tva_number?: string;
  email?: string;
  phone_number?: string;
  adresse?: string;
  is_under_maintenance?: boolean;
  invoice_number_format?: string;
  invoice_seq_padding?: number;
  invoice_seq_reset_yearly?: boolean;
  invoice_seq_start?: number;
}

import type { InvoiceStatus } from "@/features/invoice/types";

export type AnalyticsPeriod = "daily" | "monthly" | "yearly";
export type AnalyticsStatusFilter = "all" | InvoiceStatus;

export interface InvoiceKpis {
  total_invoices: number;
  revenue_ht: number;
  net_a_payer: number;
  paid: { count: number; amount: number };
  pending: { count: number; amount: number };
  cancelled: { count: number };
}

export interface InvoiceTrendPoint {
  label: string;
  invoice_count: number;
  total_ht: number;
  total_tva: number;
  net_a_payer: number;
  avg_invoice_value: number;
}

export interface InvoiceTrendResponse {
  period: AnalyticsPeriod;
  status: AnalyticsStatusFilter;
  series: InvoiceTrendPoint[];
}

export interface SummaryDistributionItem {
  status: InvoiceStatus;
  count: number;
  amount: number;
}

export interface RecentInvoiceSummary {
  id: number;
  bl_number: string;
  date: string;
  customer?: {
    id?: number;
    code?: string;
    name?: string;
    phone_number?: string | null;
  };
  total_ht: number;
  total_tva: number;
  net_a_payer: number;
  status: InvoiceStatus;
}

export interface InvoiceSummaryResponse {
  period: AnalyticsPeriod;
  status: AnalyticsStatusFilter;
  distribution: SummaryDistributionItem[];
  recent_invoices: RecentInvoiceSummary[];
  total_count: number;
}

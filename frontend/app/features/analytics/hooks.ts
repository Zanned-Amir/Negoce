import { useQuery } from "@tanstack/react-query";

import {
  fetchInvoiceKpis,
  fetchInvoiceSummary,
  fetchInvoiceTrend,
} from "./api";
import type { AnalyticsPeriod, AnalyticsStatusFilter } from "./types";

export function useInvoiceAnalyticsKpis() {
  return useQuery({
    queryKey: ["analytics", "invoices", "kpis"],
    queryFn: fetchInvoiceKpis,
  });
}

export function useInvoiceAnalyticsTrend(
  period: AnalyticsPeriod,
  status: AnalyticsStatusFilter,
) {
  return useQuery({
    queryKey: ["analytics", "invoices", "trend", period, status],
    queryFn: () => fetchInvoiceTrend(period, status),
  });
}

export function useInvoiceAnalyticsSummary(
  period: AnalyticsPeriod,
  status: AnalyticsStatusFilter,
) {
  return useQuery({
    queryKey: ["analytics", "invoices", "summary", period, status],
    queryFn: () => fetchInvoiceSummary(period, status),
  });
}

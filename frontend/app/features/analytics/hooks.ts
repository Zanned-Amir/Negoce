import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  fetchInvoiceKpis,
  fetchInvoiceSummary,
  fetchInvoiceTrend,
} from "./api";
import type {
  AnalyticsPeriod,
  AnalyticsRange,
  AnalyticsStatusFilter,
} from "./types";

export function useInvoiceAnalyticsKpis(
  range: AnalyticsRange,
  status: AnalyticsStatusFilter,
) {
  return useQuery({
    queryKey: ["analytics", "invoices", "kpis", range.from, range.to, status],
    queryFn: () => fetchInvoiceKpis(range, status),
    placeholderData: keepPreviousData,
  });
}

export function useInvoiceAnalyticsTrend(
  period: AnalyticsPeriod,
  status: AnalyticsStatusFilter,
  range: AnalyticsRange,
) {
  return useQuery({
    queryKey: ["analytics", "invoices", "trend", period, status, range.from, range.to],
    queryFn: () => fetchInvoiceTrend(period, status, range),
    placeholderData: keepPreviousData,
  });
}

export function useInvoiceAnalyticsSummary(
  period: AnalyticsPeriod,
  status: AnalyticsStatusFilter,
  range: AnalyticsRange,
) {
  return useQuery({
    queryKey: ["analytics", "invoices", "summary", period, status, range.from, range.to],
    queryFn: () => fetchInvoiceSummary(period, status, range),
    placeholderData: keepPreviousData,
  });
}

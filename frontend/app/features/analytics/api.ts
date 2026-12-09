import { api } from "@/lib/axios";
import type { ApiResponse } from "@/lib/types/pagination.types";

import type {
  AnalyticsPeriod,
  AnalyticsRange,
  AnalyticsStatusFilter,
  InvoiceKpis,
  InvoiceSummaryResponse,
  InvoiceTrendResponse,
} from "./types";

function unwrapData<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    "data" in (payload as Record<string, unknown>)
  ) {
    return (payload as { data: T }).data;
  }

  return payload as T;
}

export async function fetchInvoiceKpis(
  range: AnalyticsRange,
  status: AnalyticsStatusFilter,
) {
  const response = await api.get<ApiResponse<InvoiceKpis>>(
    "/analytics/invoices/kpis",
    { params: { ...range, status } },
  );
  return unwrapData<InvoiceKpis>(response.data);
}

export async function fetchInvoiceTrend(
  period: AnalyticsPeriod,
  status: AnalyticsStatusFilter,
  range: AnalyticsRange,
) {
  const response = await api.get<ApiResponse<InvoiceTrendResponse>>(
    "/analytics/invoices/trend",
    {
      params: { period, status, ...range },
    },
  );
  return unwrapData<InvoiceTrendResponse>(response.data);
}

export async function fetchInvoiceSummary(
  period: AnalyticsPeriod,
  status: AnalyticsStatusFilter,
  range: AnalyticsRange,
) {
  const response = await api.get<ApiResponse<InvoiceSummaryResponse>>(
    "/analytics/invoices/summary",
    {
      params: { period, status, ...range },
    },
  );
  return unwrapData<InvoiceSummaryResponse>(response.data);
}

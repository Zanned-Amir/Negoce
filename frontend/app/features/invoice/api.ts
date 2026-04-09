import { api } from "@/lib/axios";
import type { ApiResponse } from "@/lib/types/pagination.types";
import type {
  CreateInvoicePayload,
  InvoiceListResponse,
  InvoiceRecord,
  InvoiceStatus,
  UpdateInvoicePayload,
} from "./types";

export async function fetchInvoices(params: Record<string, unknown>) {
  const response = await api.get<ApiResponse<InvoiceListResponse>>(
    "/invoices",
    {
      params,
    },
  );
  return response.data.data;
}

export async function fetchInvoiceById(id: number) {
  const response = await api.get<ApiResponse<InvoiceRecord>>(`/invoices/${id}`);
  return response.data.data;
}

export async function createInvoice(payload: CreateInvoicePayload) {
  const response = await api.post<ApiResponse<InvoiceRecord>>(
    "/invoices",
    payload,
  );
  return response.data.data;
}

export async function updateInvoiceStatus({
  id,
  status,
}: {
  id: number;
  status: InvoiceStatus;
}) {
  const response = await api.patch<ApiResponse<InvoiceRecord>>(
    `/invoices/${id}/status`,
    {
      status,
    },
  );
  return response.data.data;
}

export async function updateInvoice({
  id,
  payload,
}: {
  id: number;
  payload: UpdateInvoicePayload;
}) {
  const response = await api.patch<ApiResponse<InvoiceRecord>>(
    `/invoices/${id}`,
    payload,
  );
  return response.data.data;
}

export async function removeInvoice(id: number) {
  await api.delete(`/invoices/${id}`);
}

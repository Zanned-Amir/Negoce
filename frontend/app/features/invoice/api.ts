import { api } from "@/lib/axios";
import type { ApiResponse } from "@/lib/types/pagination.types";
import type {
  CreateInvoicePayload,
  InvoiceRecord,
  InvoiceStatus,
  UpdateInvoicePayload,
} from "./types";

export async function fetchInvoices(params: Record<string, unknown>) {
  const response = await api.get<ApiResponse<InvoiceRecord[]>>("/invoices", {
    params,
  });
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

export interface NextInvoiceNumber {
  invoice_number: string;
  invoice_seq: number;
  invoice_year: number;
}

export async function fetchNextInvoiceNumber(date?: string) {
  const response = await api.get<ApiResponse<NextInvoiceNumber>>(
    "/invoices/next-number",
    { params: date ? { date } : {} },
  );
  return response.data.data;
}

/** Each id is processed on its own — a batch can partially succeed. */
export interface BulkActionResult {
  succeeded: number[];
  failed: { id: number; reason: string }[];
}

export async function bulkDeleteInvoices(ids: number[]) {
  const response = await api.post<ApiResponse<BulkActionResult>>(
    "/invoices/bulk/delete",
    { ids },
  );
  return response.data.data;
}

export async function bulkUpdateInvoiceStatus(
  ids: number[],
  status: InvoiceStatus,
) {
  const response = await api.post<ApiResponse<BulkActionResult>>(
    "/invoices/bulk/status",
    { ids, status },
  );
  return response.data.data;
}

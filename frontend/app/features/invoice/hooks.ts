import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  bulkDeleteInvoices,
  bulkUpdateInvoiceStatus,
  createInvoice,
  fetchInvoiceById,
  fetchNextInvoiceNumber,
  removeInvoice,
  updateInvoice,
  updateInvoiceStatus,
} from "./api";
import { queryClient } from "@/lib/queryClient";
import { QUERY_KEYS } from "@/lib/queryKeys";
import { errorHandler } from "@/lib/utils/ErrorHandler";
import type {
  CreateInvoicePayload,
  InvoiceStatus,
  UpdateInvoicePayload,
} from "./types";

export function useInvoiceDetails(
  id?: number,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: QUERY_KEYS.invoice.detail(id ?? 0),
    queryFn: () => fetchInvoiceById(id as number),
    enabled: Number.isFinite(id) && options?.enabled !== false,
  });
}

export function useNextInvoiceNumber(date?: string, enabled = true) {
  return useQuery({
    queryKey: ["invoice", "next-number", date ?? ""],
    queryFn: () => fetchNextInvoiceNumber(date),
    enabled,
    staleTime: 0,
  });
}

export function useCreateInvoice() {
  return useMutation({
    mutationFn: (payload: CreateInvoicePayload) => createInvoice(payload),
    onSuccess(data) {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.list() });
      toast.success("Invoice saved", {
        description: `BL ${data.bl_number} has been saved successfully.`,
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to save invoice.",
        text1: "Invoice Save Failed",
        service: "Create Invoice",
      });
    },
  });
}

export function useDeleteInvoice() {
  return useMutation({
    mutationFn: (id: number) => removeInvoice(id),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.list() });
      toast.success("Invoice deleted", {
        description: "The invoice has been removed.",
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to delete invoice.",
        text1: "Delete Failed",
        service: "Delete Invoice",
      });
    },
  });
}

export function useUpdateInvoiceStatus() {
  return useMutation({
    mutationFn: ({ id, status }: { id: number; status: InvoiceStatus }) =>
      updateInvoiceStatus({ id, status }),
    onSuccess(data) {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.list() });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.invoice.detail(data.id),
      });
      toast.success("Status updated", {
        description: `Invoice BL ${data.bl_number} is now ${data.status}.`,
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to update invoice status.",
        text1: "Status Update Failed",
        service: "Update Invoice Status",
      });
    },
  });
}

export function useUpdateInvoice() {
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number;
      payload: UpdateInvoicePayload;
    }) => updateInvoice({ id, payload }),
    onSuccess(data) {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.all() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.list() });
      queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.invoice.detail(data.id),
      });
      toast.success("Invoice updated", {
        description: `Invoice BL ${data.bl_number} updated successfully.`,
      });
    },
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Failed to update invoice details.",
        text1: "Invoice Update Failed",
        service: "Update Invoice",
      });
    },
  });
}

// ─── Bulk actions ─────────────────────────────────────────────

const invalidateInvoices = () => {
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.all() });
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.invoice.list() });
};

export function useBulkDeleteInvoices() {
  return useMutation({
    mutationFn: (ids: number[]) => bulkDeleteInvoices(ids),
    onSettled: invalidateInvoices,
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "La suppression groupée a échoué.",
        text1: "Suppression échouée",
        service: "Bulk Delete Invoices",
      });
    },
  });
}

export function useBulkUpdateInvoiceStatus() {
  return useMutation({
    mutationFn: ({ ids, status }: { ids: number[]; status: InvoiceStatus }) =>
      bulkUpdateInvoiceStatus(ids, status),
    onSettled: invalidateInvoices,
    onError(error) {
      errorHandler({
        error,
        defaultMessage: "Le changement de statut groupé a échoué.",
        text1: "Mise à jour échouée",
        service: "Bulk Update Invoice Status",
      });
    },
  });
}

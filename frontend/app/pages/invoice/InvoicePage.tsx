import { DataTable } from "@/components/common/DataTable";
import {
  type FilterConfig,
  DataTableFilters,
} from "@/components/common/DataTableFilters";
import PageHeader from "@/components/common/PageHeader";
import {
  BulkActionBar,
  BulkActionButton,
} from "@/components/common/BulkActionBar";
import { Button } from "@/components/ui/button";
import type { BulkActionResult } from "@/features/invoice/api";
import {
  useBulkDeleteInvoices,
  useBulkUpdateInvoiceStatus,
  useDeleteInvoice,
} from "@/features/invoice/hooks";
import type { InvoiceRecord, InvoiceStatus } from "@/features/invoice/types";
import { useDataTableFilters } from "@/lib/hooks/useDataTableFilters";
import { usePaginatedQuery } from "@/lib/hooks/usePaginatedQuery";
import { QUERY_KEYS } from "@/lib/queryKeys";
import {
  Ban,
  CheckCircle2,
  Download,
  FileText,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";

const statusTheme: Record<InvoiceStatus, string> = {
  active: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-rose-100 text-rose-700",
};

const buildFilterParamKey = (key: string): `filter.${string}` => {
  const baseKey = key.replace(/_(gte|lte|min|max)$/, "");
  return `filter.${baseKey}`;
};

const amountFormatter = new Intl.NumberFormat("fr-TN", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

const csvAmount = (v: unknown) => Number(v ?? 0).toFixed(3).replace(".", ",");
const csvCell = (v: unknown) => {
  const text = String(v ?? "");
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** CSV (";" + BOM so Excel FR opens it directly) of the selected invoices. */
function exportInvoicesCsv(rows: InvoiceRecord[]) {
  const header = [
    "N° Facture",
    "BL",
    "Date",
    "Client",
    "Statut",
    "Total HT",
    "TVA",
    "Total TTC",
    "Timbre",
    "Net à payer",
  ];
  const lines = rows.map((r) =>
    [
      r.invoice_number ?? "",
      r.bl_number,
      r.date ? new Date(r.date).toLocaleDateString("fr-TN") : "",
      r.customer?.name ?? "",
      r.status === "cancelled" ? "Annulée" : "Active",
      csvAmount(r.total_ht),
      csvAmount(r.total_tva),
      csvAmount(r.total_ttc),
      csvAmount(r.timbre_fiscal),
      csvAmount(r.net_a_payer),
    ]
      .map(csvCell)
      .join(";"),
  );
  const csv = "\uFEFF" + [header.join(";"), ...lines].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `factures-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function reportBulkResult(result: BulkActionResult, done: string) {
  const { succeeded, failed } = result;
  if (failed.length === 0) {
    toast.success(`${succeeded.length} facture(s) ${done}`);
    return;
  }
  const reasons = failed.map((f) => `#${f.id} : ${f.reason}`).join(" · ");
  if (succeeded.length === 0) {
    toast.error(`Aucune facture ${done} (${failed.length} échec(s))`, {
      description: reasons,
    });
  } else {
    toast.warning(
      `${succeeded.length} facture(s) ${done}, ${failed.length} en échec`,
      { description: reasons },
    );
  }
}

export default function InvoicePage() {
  const {
    activeFilters,
    handleFilterChange,
    handleClearAll: resetActiveFilters,
  } = useDataTableFilters();

  const {
    items,
    meta,
    isLoading,
    refetch,
    goToPage,
    setLimit,
    setSort,
    setSearch,
    setFilter,
    clearFilter,
    clearAllFilters,
  } = usePaginatedQuery<InvoiceRecord>({
    queryKey: QUERY_KEYS.invoice.all()[0],
    endpoint: "/invoices",
    initialParams: { sortBy: "created_at:DESC" },
  });

  const deleteInvoice = useDeleteInvoice();
  const bulkDelete = useBulkDeleteInvoices();
  const bulkStatus = useBulkUpdateInvoiceStatus();
  const bulkBusy = bulkDelete.isPending || bulkStatus.isPending;

  // Selection survives paging; rows are remembered so CSV export works
  // for invoices selected on other pages.
  const [selected, setSelected] = useState<Map<number, InvoiceRecord>>(
    new Map(),
  );
  const selectedIds = new Set(selected.keys());

  const handleSelectionChange = (ids: Set<number>) => {
    setSelected((prev) => {
      const next = new Map<number, InvoiceRecord>();
      for (const id of ids) {
        const row = items.find((r) => r.id === id) ?? prev.get(id);
        if (row) next.set(id, row);
      }
      return next;
    });
  };
  const clearSelection = () => setSelected(new Map());

  const runBulkStatus = async (status: InvoiceStatus) => {
    const ids = [...selected.keys()];
    try {
      const result = await bulkStatus.mutateAsync({ ids, status });
      reportBulkResult(result, status === "active" ? "activée(s)" : "annulée(s)");
      clearSelection();
    } catch {
      // error toast already shown by the mutation
    }
  };

  const runBulkDelete = async () => {
    const ids = [...selected.keys()];
    const ok = window.confirm(
      `Supprimer définitivement ${ids.length} facture(s) ? Cette action est irréversible.`,
    );
    if (!ok) return;
    try {
      const result = await bulkDelete.mutateAsync(ids);
      reportBulkResult(result, "supprimée(s)");
      clearSelection();
    } catch {
      // error toast already shown by the mutation
    }
  };

  const applyFilterChange = (key: string, value: string | undefined) => {
    handleFilterChange(key, value);

    const filterKey = buildFilterParamKey(key);
    if (!value) {
      clearFilter(filterKey);
      return;
    }

    setFilter({ [filterKey]: value });
  };

  const clearAllTableFilters = () => {
    resetActiveFilters();
    clearAllFilters();
  };

  const filterConfig: FilterConfig[] = [
    {
      key: "status",
      label: "Status",
      type: "multi-select",
      options: [
        { value: "active", label: "Active" },
        { value: "cancelled", label: "Cancelled" },
      ],
      multiOperator: "$in",
    },
    {
      key: "invoice_number",
      label: "N° Facture",
      type: "text",
      operator: "$ilike",
    },
    {
      key: "bl_number",
      label: "BL Number",
      type: "text",
      operator: "$ilike",
    },
    {
      key: "date",
      label: "Date",
      type: "date-range",
      useBtw: true,
    },
    {
      key: "net_a_payer",
      label: "Net à payer",
      type: "number-range",
      useBtw: true,
    },
  ];

  return (
    <div className="p-4 md:p-6 space-y-4 bg-[#f4f8fb] min-h-full">
      <PageHeader
        icon={<FileText size={18} />}
        title="Factures"
        description="Liste, recherche et suivi des factures"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => void refetch()}>
              Refresh
            </Button>
            <Button asChild className="bg-[#0f7a8a] hover:bg-[#0d6674]">
              <Link to="/invoice/create">
                <Plus size={16} />
                Importer une facture
              </Link>
            </Button>
          </div>
        }
      />

      <div className="rounded-xl border border-[#d4e4ea] bg-white p-4 space-y-4">
        <DataTableFilters
          filters={filterConfig}
          activeFilters={activeFilters}
          onFilterChange={applyFilterChange}
          onClearAll={clearAllTableFilters}
          enableDebounce
        />

        <BulkActionBar
          count={selected.size}
          noun={["facture", "factures"]}
          onDeselectAll={clearSelection}
        >
          <BulkActionButton
            disabled={bulkBusy}
            onClick={() => void runBulkStatus("active")}
          >
            <CheckCircle2 size={15} />
            Marquer active
          </BulkActionButton>
          <BulkActionButton
            disabled={bulkBusy}
            onClick={() => void runBulkStatus("cancelled")}
          >
            <Ban size={15} />
            Annuler
          </BulkActionButton>
          <BulkActionButton
            disabled={bulkBusy}
            onClick={() => exportInvoicesCsv([...selected.values()])}
          >
            <Download size={15} />
            Exporter CSV
          </BulkActionButton>
          <BulkActionButton
            variant="destructive"
            disabled={bulkBusy}
            onClick={() => void runBulkDelete()}
          >
            <Trash2 size={15} />
            Supprimer
          </BulkActionButton>
        </BulkActionBar>

        <DataTable
          data={items}
          selectedIds={selectedIds}
          onSelectionChange={handleSelectionChange}
          columns={[
            {
              key: "invoice_seq",
              label: "#",
              sortable: true,
              render: (value) =>
                value != null && value !== ""
                  ? `#${String(value).padStart(3, "0")}`
                  : "—",
            },
            {
              key: "invoice_number",
              label: "N° Facture",
              sortable: true,
              render: (value) => (
                <span className="font-semibold text-[#0f7a8a]">
                  {value ? String(value) : "—"}
                </span>
              ),
            },
            { key: "bl_number", label: "BL", sortable: true },
            {
              key: "date",
              label: "Date",
              sortable: true,
              render: (value) =>
                new Date(String(value)).toLocaleDateString("fr-TN"),
            },
            {
              key: "customer_name",
              label: "Client",
              computed: (row) => row.customer?.name ?? "",
            },
            {
              key: "status",
              label: "Status",
              sortable: true,
              render: (value) => {
                const status = String(value) as InvoiceStatus;
                return (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${statusTheme[status] ?? "bg-slate-100 text-slate-700"}`}
                  >
                    {status}
                  </span>
                );
              },
            },
            {
              key: "net_a_payer",
              label: "Net à payer",
              sortable: true,
              render: (value) => `${amountFormatter.format(Number(value))} TND`,
            },
          ]}
          meta={meta}
          isLoading={isLoading}
          onPageChange={goToPage}
          onPageSizeChange={setLimit}
          onSortChange={setSort}
          onSearchChange={setSearch}
          actions={(item) => (
            <div className="inline-flex items-center gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link to={`/invoice/${item.id}`}>Détails</Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:text-rose-700"
                disabled={deleteInvoice.isPending}
                onClick={() => {
                  const confirmed = window.confirm(
                    `Supprimer la facture ${item.invoice_number ?? ""} (BL ${item.bl_number}) ?`,
                  );
                  if (!confirmed) return;
                  deleteInvoice.mutate(item.id);
                }}
              >
                <Trash2 size={16} />
              </Button>
            </div>
          )}
        />
      </div>
    </div>
  );
}

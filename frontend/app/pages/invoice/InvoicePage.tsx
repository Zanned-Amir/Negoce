import { DataTable } from "@/components/common/DataTable";
import {
  type FilterConfig,
  DataTableFilters,
} from "@/components/common/DataTableFilters";
import PageHeader from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { useDeleteInvoice } from "@/features/invoice/hooks";
import type { InvoiceRecord, InvoiceStatus } from "@/features/invoice/types";
import { useDataTableFilters } from "@/lib/hooks/useDataTableFilters";
import { usePaginatedQuery } from "@/lib/hooks/usePaginatedQuery";
import { QUERY_KEYS } from "@/lib/queryKeys";
import { FileText, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router";

const statusTheme: Record<InvoiceStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  paid: "bg-emerald-100 text-emerald-700",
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
        { value: "pending", label: "Pending" },
        { value: "paid", label: "Paid" },
        { value: "cancelled", label: "Cancelled" },
      ],
      multiOperator: "$in",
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
      key: "total_ttc",
      label: "Total TTC",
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

        <DataTable
          data={items}
          columns={[
            { key: "id", label: "ID", sortable: true },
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
              computed: (row) => row.customer?.name ?? "-",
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
              key: "total_ttc",
              label: "Total TTC",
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
                    `Delete invoice BL ${item.bl_number}?`,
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

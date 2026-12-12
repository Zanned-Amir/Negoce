import { useState, useEffect, useRef } from "react";
import { Checkbox } from "~/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Input } from "~/components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from "~/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Loader2,
  Inbox,
} from "lucide-react";
import type { PaginatedMeta } from "@/lib/types/pagination.types";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useTranslation } from "react-i18next";

const isDisplayEmpty = (value: unknown) => {
  if (value == null) return true;
  if (typeof value !== "string") return false;

  const normalized = value.trim();
  return (
    normalized === "" ||
    normalized === "_" ||
    normalized === "__" ||
    normalized === "-" ||
    normalized === "--"
  );
};

interface Column<T> {
  key: keyof T | string; // ← string allows computed-only virtual columns
  label: string;
  sortable?: boolean;
  defaultValue?: React.ReactNode;
  computed?: (item: T) => unknown;
  render?: (value: any, item: T) => React.ReactNode;
}

interface DataTableProps<T extends { id: number | string }> {
  data: T[];
  columns: Column<T>[];
  meta?: PaginatedMeta;
  isLoading?: boolean;
  pageSizeOptions?: number[];
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
  onSortChange?: (sortBy: string) => void;
  onSearchChange?: (search: string) => void;
  actions?: (item: T) => React.ReactNode;
  /** Multi-select: pass both to show a checkbox column (Shift+click selects a range). */
  selectedIds?: Set<T["id"]>;
  onSelectionChange?: (ids: Set<T["id"]>) => void;
}

// ─── Pagination Bar ───────────────────────────────────────────────────────────
function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  itemsPerPage,
  isLoading,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
}: {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  itemsPerPage: number;
  isLoading?: boolean;
  pageSizeOptions?: number[];
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}) {
  const { t } = useTranslation();
  const getPageNumbers = () => {
    const pages: (number | "ellipsis")[] = [];

    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    pages.push(1);
    if (currentPage > 3) pages.push("ellipsis");

    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);

    if (currentPage < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);

    return pages;
  };

  return (
    <div className="flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3">
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {t("common.showing")} {(currentPage - 1) * itemsPerPage + 1}{" "}
          {t("common.toWord")}{" "}
          {Math.min(currentPage * itemsPerPage, totalItems)} {t("common.of")}{" "}
          {totalItems}
        </span>

        {pageSizeOptions && onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {t("common.rowsPerPage")}
            </span>
            <Select
              value={String(itemsPerPage)}
              onValueChange={(val) => onPageSizeChange(Number(val))}
            >
              <SelectTrigger className="h-7 w-16 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((size) => (
                  <SelectItem
                    key={size}
                    value={String(size)}
                    className="text-xs"
                  >
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <Pagination>
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              onClick={() => onPageChange?.(currentPage - 1)}
              aria-disabled={currentPage === 1 || isLoading}
              className={
                currentPage === 1 || isLoading
                  ? "pointer-events-none opacity-50"
                  : "cursor-pointer"
              }
            />
          </PaginationItem>

          {getPageNumbers().map((page, i) =>
            page === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${i}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={page}>
                <PaginationLink
                  isActive={page === currentPage}
                  onClick={() => onPageChange?.(page)}
                  className={
                    isLoading ? "pointer-events-none" : "cursor-pointer"
                  }
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            ),
          )}

          <PaginationItem>
            <PaginationNext
              onClick={() => onPageChange?.(currentPage + 1)}
              aria-disabled={currentPage === totalPages || isLoading}
              className={
                currentPage === totalPages || isLoading
                  ? "pointer-events-none opacity-50"
                  : "cursor-pointer"
              }
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}

// ─── Resolve cell value ───────────────────────────────────────────────────────
function resolveCellValue<T>(item: T, column: Column<T>): unknown {
  if (column.computed) return column.computed(item);
  const raw = (item as any)[column.key as string];
  return raw ?? column.defaultValue ?? null;
}

// ─── DataTable ────────────────────────────────────────────────────────────────
export function DataTable<T extends { id: number | string }>({
  data,
  columns,
  meta,
  isLoading,
  pageSizeOptions = [10, 20, 50, 100],
  onPageChange,
  onPageSizeChange,
  onSortChange,
  onSearchChange,
  actions,
  selectedIds,
  onSelectionChange,
}: DataTableProps<T>) {
  const { t } = useTranslation();
  const currentPage = meta?.currentPage ?? 1;
  const totalPages = meta?.totalPages ?? 1;
  const totalItems = meta?.totalItems ?? data.length;
  const itemsPerPage = meta?.itemsPerPage ?? 20;

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebounce(searchInput, 500);

  useEffect(() => {
    onSearchChange?.(debouncedSearch);
  }, [debouncedSearch]);

  const handleSort = (key: string) => {
    if (!onSortChange) return;
    const current = meta?.sortBy?.find(([col]) => col === key);
    const direction = current?.[1] === "ASC" ? "DESC" : "ASC";
    onSortChange(`${key}:${direction}`);
  };

  const getSortDirection = (key: string) =>
    meta?.sortBy?.find(([col]) => col === key)?.[1];

  const renderSortIcon = (key: string) => {
    const dir = getSortDirection(key);
    if (dir === "ASC") return <ArrowUp className="h-3 w-3 text-primary" />;
    if (dir === "DESC") return <ArrowDown className="h-3 w-3 text-primary" />;
    return <ArrowUpDown className="h-3 w-3 opacity-30" />;
  };

  // ─── Selection ──────────────────────────────────────────────
  const selectable = !!onSelectionChange;
  const selected = selectedIds ?? new Set<T["id"]>();
  const lastClickedIndex = useRef<number | null>(null);
  const pageIds = data.map((item) => item.id);
  const selectedOnPage = pageIds.filter((id) => selected.has(id)).length;
  const headerChecked: boolean | "indeterminate" =
    pageIds.length > 0 && selectedOnPage === pageIds.length
      ? true
      : selectedOnPage > 0
        ? "indeterminate"
        : false;

  const toggleAllOnPage = () => {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    if (headerChecked === true) pageIds.forEach((id) => next.delete(id));
    else pageIds.forEach((id) => next.add(id));
    onSelectionChange(next);
  };

  const toggleRow = (index: number, shiftKey: boolean) => {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    const id = pageIds[index];
    const select = !selected.has(id);
    const from = lastClickedIndex.current;
    if (shiftKey && from != null && from !== index) {
      const [a, b] = from < index ? [from, index] : [index, from];
      for (let i = a; i <= b; i++) {
        if (select) next.add(pageIds[i]);
        else next.delete(pageIds[i]);
      }
    } else if (select) next.add(id);
    else next.delete(id);
    lastClickedIndex.current = index;
    onSelectionChange(next);
  };

  useEffect(() => {
    lastClickedIndex.current = null;
  }, [currentPage]);

  const extraCols = (actions ? 1 : 0) + (selectable ? 1 : 0);

  const paginationProps = {
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage,
    isLoading,
    pageSizeOptions: onPageSizeChange ? pageSizeOptions : undefined,
    onPageChange,
    onPageSizeChange,
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Search */}
      {onSearchChange && (
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("common.search")}
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="max-w-xs"
          />
          {searchInput && (
            <span className="text-xs text-muted-foreground">
              {searchInput !== debouncedSearch
                ? t("common.searching")
                : `${totalItems} ${totalItems !== 1 ? t("common.results") : t("common.result")}`}
            </span>
          )}
        </div>
      )}

      {/* Top Pagination */}
      {totalPages > 1 && <PaginationBar {...paginationProps} />}

      {/* Table */}
      <div className="rounded-lg border bg-card overflow-hidden relative min-h-50">
        {/* ─── Loading overlay — sits inside the table box ── */}
        {isLoading && (
          <div className="absolute inset-0 bg-background/60 flex items-center justify-center z-10 rounded-lg">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              {selectable && (
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Tout sélectionner sur la page"
                    checked={headerChecked}
                    onCheckedChange={toggleAllOnPage}
                    disabled={data.length === 0}
                  />
                </TableHead>
              )}
              {columns.map((column) => (
                <TableHead key={String(column.key)}>
                  {column.sortable ? (
                    <button
                      onClick={() => handleSort(String(column.key))}
                      className={`flex items-center gap-1 font-semibold transition-colors hover:text-foreground ${
                        getSortDirection(String(column.key))
                          ? "text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {column.label}
                      {renderSortIcon(String(column.key))}
                    </button>
                  ) : (
                    <span className="font-semibold">{column.label}</span>
                  )}
                </TableHead>
              ))}
              {actions && (
                <TableHead className="text-right">
                  {t("common.actions")}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.length === 0 && !isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={columns.length + extraCols}
                  className="py-14"
                >
                  <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                      <Inbox className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      {t("common.nothingToShow")}
                    </p>
                    <p className="text-xs">{t("common.tryChangingFilters")}</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              data.map((item, index) => (
                <TableRow
                  key={item.id}
                  data-state={selected.has(item.id) ? "selected" : undefined}
                >
                  {selectable && (
                    <TableCell className="w-10">
                      <Checkbox
                        aria-label="Sélectionner la ligne"
                        checked={selected.has(item.id)}
                        onClick={(e) => {
                          e.preventDefault();
                          toggleRow(index, e.shiftKey);
                        }}
                      />
                    </TableCell>
                  )}
                  {columns.map((column) => {
                    const value = resolveCellValue(item, column);
                    return (
                      <TableCell key={String(column.key)}>
                        {column.render ? (
                          column.render(value, item)
                        ) : !isDisplayEmpty(value) ? (
                          String(value)
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                            Not set
                          </span>
                        )}
                      </TableCell>
                    );
                  })}
                  {actions && (
                    <TableCell className="text-right">
                      {actions(item)}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Bottom Pagination */}
      {totalPages > 1 && <PaginationBar {...paginationProps} />}
    </div>
  );
}

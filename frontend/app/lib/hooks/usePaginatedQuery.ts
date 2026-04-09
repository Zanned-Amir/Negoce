// hooks/usePaginatedQuery.ts
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { api } from "~/lib/axios";
import type { ApiResponse, PaginatedResponse } from "../types/pagination.types";

type FilterParams = {
  [key: `filter.${string}`]: string | number | boolean;
};

type ExtraParams = {
  [key: string]: string | number | boolean | undefined;
};

type PaginationParams = {
  page: number;
  limit: number;
  sortBy?: string;
  search?: string;
} & FilterParams &
  ExtraParams;

type UsePaginatedQueryOptions = {
  queryKey: string;
  endpoint: string;
  initialParams?: Partial<PaginationParams>;
};

export function usePaginatedQuery<T>({
  queryKey,
  endpoint,
  initialParams,
}: UsePaginatedQueryOptions) {
  const [params, setParams] = useState<PaginationParams>({
    page: 1,
    limit: 20,
    sortBy: "created_at:DESC",
    ...initialParams,
  });

  const query = useQuery({
    queryKey: [queryKey, params],
    queryFn: async () => {
      const res = await api.get<ApiResponse<PaginatedResponse<T>>>(endpoint, {
        params,
      });
      return res.data.data;
    },
    placeholderData: keepPreviousData,
  });

  const goToPage = (page: number) => setParams((prev) => ({ ...prev, page }));

  const setLimit = (limit: number) =>
    setParams((prev) => ({ ...prev, page: 1, limit }));

  const setSort = (sortBy: string) =>
    setParams((prev) => ({ ...prev, page: 1, sortBy }));

  const setSearch = (search: string) =>
    setParams((prev) => ({ ...prev, page: 1, search: search || undefined }));

  // nestjs-paginate filters → filter.key=value
  const setFilter = (filter: FilterParams) =>
    setParams((prev) => ({ ...prev, page: 1, ...filter }));

  const clearFilter = (key: `filter.${string}`) =>
    setParams((prev) => {
      const next = { ...prev } as PaginationParams;
      delete next[key];
      return { ...next, page: 1 };
    });

  const clearAllFilters = () =>
    setParams((prev) => {
      const next = { ...prev } as PaginationParams;
      Object.keys(next).forEach((key) => {
        if (key.startsWith("filter.")) delete next[key as `filter.${string}`];
      });
      return { ...next, page: 1 };
    });

  // Any custom query param (non nestjs-paginate)
  // e.g. setQuery({ status: 'active', warehouse_id: 3 })
  const setQuery = (extra: ExtraParams) =>
    setParams((prev) => ({ ...prev, page: 1, ...extra }));

  const clearQuery = (key: string) =>
    setParams((prev) => {
      const next = { ...prev };
      delete next[key];
      return { ...next, page: 1 };
    });

  return {
    ...query,
    params,
    // Data
    items: query.data?.data ?? [],
    meta: query.data?.meta,
    links: query.data?.links,
    // nestjs-paginate actions
    goToPage,
    setLimit,
    setSort,
    setSearch,
    setFilter,
    clearFilter,
    clearAllFilters,
    // Custom query actions
    setQuery,
    clearQuery,
  };
}

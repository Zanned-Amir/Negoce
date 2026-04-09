export const QUERY_KEYS = {
  auth: {
    all: () => ["auth"] as const,
    me: (params: any = {}) => ["auth", "me", params],
  },
  invoice: {
    all: () => ["invoice"] as const,
    list: (params: Record<string, unknown> = {}) =>
      ["invoice", "list", params] as const,
    detail: (id: number) => ["invoice", "detail", id] as const,
  },
  users: {
    all: () => ["users"] as const,
    list: (params: Record<string, unknown> = {}) =>
      ["users", "list", params] as const,
    detail: (id: number) => ["users", "detail", id] as const,
  },
  analytics: {
    all: () => ["analytics"] as const,
    invoicesKpis: () => ["analytics", "invoices", "kpis"] as const,
    invoicesTrend: (period: string, status: string) =>
      ["analytics", "invoices", "trend", period, status] as const,
    invoicesSummary: (period: string, status: string) =>
      ["analytics", "invoices", "summary", period, status] as const,
  },
  appConfig: {
    all: () => ["app-config"] as const,
    detail: () => ["app-config", "detail"] as const,
    public: () => ["app-config", "public"] as const,
  },
};

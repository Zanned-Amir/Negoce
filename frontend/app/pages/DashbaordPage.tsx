import { useMemo, useState } from "react";
import type { Route } from "./+types/DashbaordPage";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpCircle,
  Ban,
  CircleDollarSign,
  FileText,
  Percent,
  RefreshCw,
  Wallet,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  useInvoiceAnalyticsKpis,
  useInvoiceAnalyticsSummary,
  useInvoiceAnalyticsTrend,
} from "@/features/analytics/hooks";
import { useTranslation } from "react-i18next";
import type {
  AnalyticsPeriod,
  AnalyticsRange,
  AnalyticsStatusFilter,
} from "@/features/analytics/types";
import type { InvoiceStatus } from "@/features/invoice/types";

// ─── Meta ────────────────────────────────────────────────────────────────────
export function meta(_args: Route.MetaArgs) {
  return [
    { title: "Invoice Analytics Dashboard" },
    {
      name: "description",
      content: "Invoice KPIs, trends, and status analytics.",
    },
  ];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
const formatAmount = (value: number) =>
  new Intl.NumberFormat("fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(value) + " TND";

const statusColors: Record<InvoiceStatus, string> = {
  active: "#16a34a",
  cancelled: "#e11d48",
};

const statusBadgeVariant: Record<
  InvoiceStatus,
  "default" | "secondary" | "destructive" | "outline"
> = {
  active: "default",
  cancelled: "destructive",
};

// ─── Date range helpers ──────────────────────────────────────────────────────
const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoMonth = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const lastDayOfMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${ym}-${pad(new Date(y, m, 0).getDate())}`;
};

function buildRange(
  period: AnalyticsPeriod,
  days: { from: string; to: string },
  months: { from: string; to: string },
  years: { from: number; to: number },
): AnalyticsRange {
  if (period === "daily") {
    return { from: days.from || undefined, to: days.to || undefined };
  }
  if (period === "monthly") {
    return {
      from: months.from ? `${months.from}-01` : undefined,
      to: months.to ? lastDayOfMonth(months.to) : undefined,
    };
  }
  return {
    from: years.from ? `${years.from}-01-01` : undefined,
    to: years.to ? `${years.to}-12-31` : undefined,
  };
}

const pickerClass =
  "h-8 rounded-md border bg-background px-2 text-xs tabular-nums";

// ─── KPI Card ────────────────────────────────────────────────────────────────
function KpiCard({
  icon: Icon,
  label,
  value,
  sub,
  loading,
  valueClass,
}: {
  icon: React.ElementType;
  label: string;
  value: string | number;
  sub: string;
  loading?: boolean;
  valueClass?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription className="flex items-center gap-2 text-xs">
          <Icon size={14} />
          {label}
        </CardDescription>
        {loading ? (
          <Skeleton className="h-8 w-32 mt-1" />
        ) : (
          <CardTitle className={`text-2xl tabular-nums ${valueClass ?? ""}`}>
            {value}
          </CardTitle>
        )}
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{sub}</CardContent>
    </Card>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { t } = useTranslation();
  const [period, setPeriod] = useState<AnalyticsPeriod>("monthly");
  const [status, setStatus] = useState<AnalyticsStatusFilter>("all");

  const statusLabel: Record<InvoiceStatus, string> = {
    active: t("dashboard.status.active"),
    cancelled: t("dashboard.status.cancelled"),
  };

  const today = new Date();
  const [days, setDays] = useState({
    from: isoDay(new Date(today.getFullYear(), today.getMonth(), 1)),
    to: isoDay(today),
  });
  const [months, setMonths] = useState({
    from: `${today.getFullYear()}-01`,
    to: isoMonth(today),
  });
  const [years, setYears] = useState({
    from: today.getFullYear() - 4,
    to: today.getFullYear(),
  });

  const range = useMemo(
    () => buildRange(period, days, months, years),
    [period, days, months, years],
  );

  const kpisQuery = useInvoiceAnalyticsKpis(range, status);
  const trendQuery = useInvoiceAnalyticsTrend(period, status, range);
  const summaryQuery = useInvoiceAnalyticsSummary(period, status, range);

  const trendSeries = trendQuery.data?.series ?? [];
  const distribution = summaryQuery.data?.distribution ?? [];
  const recentInvoices = summaryQuery.data?.recent_invoices ?? [];
  const chartDataLast12 = trendSeries.slice(-12);

  const distributionTotal =
    summaryQuery.data?.total_count ??
    distribution.reduce((sum, item) => sum + item.count, 0);

  const isLoading =
    kpisQuery.isLoading || trendQuery.isLoading || summaryQuery.isLoading;

  function handleRefresh() {
    void kpisQuery.refetch();
    void trendQuery.refetch();
    void summaryQuery.refetch();
  }

  return (
    <div className="min-h-full space-y-6 bg-muted/40 p-4 md:p-6">
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            {t("dashboard.header.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("dashboard.header.description")}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Tabs
            value={period}
            onValueChange={(v) => setPeriod(v as AnalyticsPeriod)}
          >
            <TabsList>
              <TabsTrigger value="daily">
                {t("dashboard.period.daily")}
              </TabsTrigger>
              <TabsTrigger value="monthly">
                {t("dashboard.period.monthly")}
              </TabsTrigger>
              <TabsTrigger value="yearly">
                {t("dashboard.period.yearly")}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {/* ── Date / month / year selection ── */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {period === "daily" && (
              <>
                <span>Du</span>
                <input
                  type="date"
                  className={pickerClass}
                  value={days.from}
                  max={days.to || undefined}
                  onChange={(e) =>
                    setDays((p) => ({ ...p, from: e.target.value }))
                  }
                />
                <span>au</span>
                <input
                  type="date"
                  className={pickerClass}
                  value={days.to}
                  min={days.from || undefined}
                  onChange={(e) =>
                    setDays((p) => ({ ...p, to: e.target.value }))
                  }
                />
              </>
            )}
            {period === "monthly" && (
              <>
                <span>De</span>
                <input
                  type="month"
                  className={pickerClass}
                  value={months.from}
                  max={months.to || undefined}
                  onChange={(e) =>
                    setMonths((p) => ({ ...p, from: e.target.value }))
                  }
                />
                <span>à</span>
                <input
                  type="month"
                  className={pickerClass}
                  value={months.to}
                  min={months.from || undefined}
                  onChange={(e) =>
                    setMonths((p) => ({ ...p, to: e.target.value }))
                  }
                />
              </>
            )}
            {period === "yearly" && (
              <>
                <span>De</span>
                <input
                  type="number"
                  className={`${pickerClass} w-20`}
                  value={years.from}
                  min={2000}
                  max={years.to}
                  onChange={(e) =>
                    setYears((p) => ({ ...p, from: Number(e.target.value) }))
                  }
                />
                <span>à</span>
                <input
                  type="number"
                  className={`${pickerClass} w-20`}
                  value={years.to}
                  min={years.from}
                  onChange={(e) =>
                    setYears((p) => ({ ...p, to: Number(e.target.value) }))
                  }
                />
              </>
            )}
          </div>

          <Separator orientation="vertical" className="h-8 hidden sm:block" />

          <ToggleGroup
            type="single"
            value={status}
            onValueChange={(v) => {
              if (v) setStatus(v as AnalyticsStatusFilter);
            }}
            className="border rounded-md p-0.5 bg-background"
          >
            <ToggleGroupItem value="all" className="text-xs px-3">
              {t("dashboard.filters.all")}
            </ToggleGroupItem>
            <ToggleGroupItem value="active" className="text-xs px-3">
              {t("dashboard.status.active")}
            </ToggleGroupItem>
            <ToggleGroupItem value="cancelled" className="text-xs px-3">
              {t("dashboard.status.cancelled")}
            </ToggleGroupItem>
          </ToggleGroup>

          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isLoading}
            className="gap-2"
          >
            <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
            {t("dashboard.actions.refresh")}
          </Button>
        </div>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <KpiCard
          icon={FileText}
          label={t("dashboard.kpi.totalInvoices")}
          value={kpisQuery.data?.total_invoices ?? 0}
          sub={t("dashboard.kpi.totalInvoicesSub")}
          loading={kpisQuery.isLoading}
        />
        <KpiCard
          icon={CircleDollarSign}
          label={t("dashboard.kpi.revenueHt")}
          value={formatAmount(kpisQuery.data?.revenue_ht ?? 0)}
          sub={t("dashboard.kpi.revenueHtSub")}
          loading={kpisQuery.isLoading}
        />
        <KpiCard
          icon={Wallet}
          label={t("dashboard.kpi.netToPay")}
          value={formatAmount(kpisQuery.data?.net_a_payer ?? 0)}
          sub={t("dashboard.kpi.netToPaySub")}
          loading={kpisQuery.isLoading}
        />
        <KpiCard
          icon={ArrowUpCircle}
          label={t("dashboard.kpi.activeAmount")}
          value={formatAmount(kpisQuery.data?.active.amount ?? 0)}
          sub={t("dashboard.kpi.activeAmountSub", {
            count: kpisQuery.data?.active.count ?? 0,
          })}
          loading={kpisQuery.isLoading}
          valueClass="text-emerald-600"
        />
        <KpiCard
          icon={Ban}
          label={t("dashboard.kpi.cancelledAmount")}
          value={formatAmount(kpisQuery.data?.cancelled.amount ?? 0)}
          sub={t("dashboard.kpi.cancelledAmountSub", {
            count: kpisQuery.data?.cancelled.count ?? 0,
          })}
          loading={kpisQuery.isLoading}
          valueClass="text-rose-600"
        />
        <KpiCard
          icon={Percent}
          label={t("dashboard.kpi.tvaValue")}
          value={formatAmount(kpisQuery.data?.total_tva ?? 0)}
          sub={t("dashboard.kpi.tvaValueSub")}
          loading={kpisQuery.isLoading}
          valueClass="text-sky-700"
        />
      </div>

      {/* ── Charts Row 1 ── */}
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.charts.invoicesVsRevenue")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.invoicesVsRevenueSub")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {trendQuery.isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trendSeries}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis
                    yAxisId="left"
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid hsl(var(--border))",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    yAxisId="left"
                    dataKey="invoice_count"
                    fill="hsl(var(--primary))"
                    name={t("dashboard.legend.invoices")}
                    radius={[3, 3, 0, 0]}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="total_ht"
                    stroke="#16a34a"
                    strokeWidth={2}
                    dot={false}
                    name={t("dashboard.legend.totalHt")}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.charts.statusDistribution")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.statusDistributionSub")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {summaryQuery.isLoading ? (
              <Skeleton className="h-56 w-full rounded-lg" />
            ) : (
              <>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Tooltip
                        contentStyle={{
                          borderRadius: "8px",
                          border: "1px solid hsl(var(--border))",
                          fontSize: 12,
                        }}
                      />
                      <Pie
                        data={distribution}
                        dataKey="count"
                        nameKey="status"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                      >
                        {distribution.map((item) => (
                          <Cell
                            key={item.status}
                            fill={statusColors[item.status]}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-3">
                  {distribution.map((item) => {
                    const pct =
                      distributionTotal > 0
                        ? (item.count / distributionTotal) * 100
                        : 0;
                    return (
                      <div key={item.status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium">
                            {statusLabel[item.status]}
                          </span>
                          <span className="text-muted-foreground tabular-nums">
                            {item.count} ({pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: statusColors[item.status],
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Charts Row 2 ── */}
      <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.charts.htVsTva")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.htVsTvaSub")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {trendQuery.isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartDataLast12}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid hsl(var(--border))",
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="total_ht"
                    stackId="a"
                    fill="hsl(var(--primary))"
                    name={t("dashboard.legend.ht")}
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="total_tva"
                    stackId="a"
                    fill="#22c55e"
                    name={t("dashboard.legend.tva")}
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("dashboard.charts.avgInvoiceValue")}</CardTitle>
            <CardDescription>
              {t("dashboard.charts.avgInvoiceValueSub")}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {trendQuery.isLoading ? (
              <Skeleton className="h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendSeries}>
                  <defs>
                    <linearGradient
                      id="avgGradient"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="5%"
                        stopColor="hsl(var(--primary))"
                        stopOpacity={0.5}
                      />
                      <stop
                        offset="95%"
                        stopColor="hsl(var(--primary))"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "8px",
                      border: "1px solid hsl(var(--border))",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="avg_invoice_value"
                    stroke="hsl(var(--primary))"
                    fill="url(#avgGradient)"
                    strokeWidth={2}
                    dot={false}
                    name={t("dashboard.legend.avgInvoiceValue")}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ── Recent Invoices Table ── */}
      <Card>
        <CardHeader>
          <CardTitle>{t("dashboard.recent.title")}</CardTitle>
          <CardDescription>{t("dashboard.recent.subtitle")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {summaryQuery.isLoading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-8 w-full" />
              ))}
            </div>
          ) : recentInvoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
              <FileText size={32} strokeWidth={1.5} />
              <p className="text-sm">{t("dashboard.recent.noInvoices")}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("dashboard.table.blNumber")}</TableHead>
                  <TableHead>{t("dashboard.table.date")}</TableHead>
                  <TableHead>{t("dashboard.table.customer")}</TableHead>
                  <TableHead className="tabular-nums text-right">
                    {t("dashboard.table.totalHt")}
                  </TableHead>
                  <TableHead className="tabular-nums text-right">
                    {t("dashboard.table.tva")}
                  </TableHead>
                  <TableHead className="tabular-nums text-right">
                    {t("dashboard.table.netToPay")}
                  </TableHead>
                  <TableHead>{t("dashboard.table.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentInvoices.slice(0, 10).map((inv) => (
                  <TableRow key={inv.id}>
                    <TableCell className="font-medium">
                      {inv.invoice_number || inv.bl_number}
                      {inv.invoice_number && (
                        <span className="block text-[10px] text-muted-foreground">
                          BL {inv.bl_number}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {new Date(inv.date).toLocaleDateString("fr-TN")}
                    </TableCell>
                    <TableCell>{inv.customer?.name ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatAmount(inv.total_ht)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatAmount(inv.total_tva)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-semibold">
                      {formatAmount(inv.net_a_payer)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadgeVariant[inv.status]}>
                        {statusLabel[inv.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

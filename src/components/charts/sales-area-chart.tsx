"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import { Button, Card } from "@/components/ui/primitives";
import { formatRupiah } from "@/lib/utils";
import {
  formatSalesChartAxisBucket,
  formatSalesChartBucket,
  parseSalesChartBucket,
} from "./sales-chart-date";

export type SalesGranularity = "daily" | "monthly";
export type SalesPeriod = "7d" | "14d" | "30d" | "6m" | "12m";

export interface SalesChartPoint {
  /** API contract: YYYY-MM-DD for daily buckets, YYYY-MM for monthly buckets. */
  date: string;
  total: number;
  count: number;
}

export interface SalesChartMeta {
  granularity: SalesGranularity;
  period: SalesPeriod;
  rangeStart: string;
  rangeEnd: string;
  timezone: "Asia/Jakarta";
  averageRevenue: number;
  currentPeriod: string;
  currentPeriodIncomplete: boolean;
}

interface SalesAreaChartProps {
  initialData: SalesChartPoint[];
  initialMeta: SalesChartMeta;
  refreshKey: number;
}

interface ChartResponse {
  data?: {
    salesChart?: SalesChartPoint[];
    salesChartMeta?: SalesChartMeta;
  };
}

interface ValidChartPayload {
  salesChart: SalesChartPoint[];
  salesChartMeta: SalesChartMeta;
}

const DAILY_PERIODS: Array<{ value: SalesPeriod; label: string }> = [
  { value: "7d", label: "7 Hari Terakhir" },
  { value: "14d", label: "14 Hari Terakhir" },
  { value: "30d", label: "30 Hari Terakhir" },
];

const MONTHLY_PERIODS: Array<{ value: SalesPeriod; label: string }> = [
  { value: "6m", label: "6 Bulan Terakhir" },
  { value: "12m", label: "12 Bulan Terakhir" },
];

const rupiahCompact = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 1,
});

function isValidChartPayload(
  value: unknown,
  granularity: SalesGranularity,
  period: SalesPeriod
): value is ValidChartPayload {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<ValidChartPayload>;
  const points = payload.salesChart;
  const meta = payload.salesChartMeta;
  if (!Array.isArray(points) || !meta || typeof meta !== "object") return false;

  const expectedCount = Number(period.slice(0, -1));
  if (points.length !== expectedCount) return false;
  if (
    meta.granularity !== granularity ||
    meta.period !== period ||
    meta.timezone !== "Asia/Jakarta" ||
    !Number.isFinite(meta.averageRevenue) ||
    meta.averageRevenue < 0 ||
    meta.currentPeriodIncomplete !== true
  ) {
    return false;
  }

  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (
      !point ||
      !parseSalesChartBucket(point.date, granularity) ||
      !Number.isFinite(point.total) ||
      point.total < 0 ||
      !Number.isInteger(point.count) ||
      point.count < 0 ||
      (index > 0 && points[index - 1].date >= point.date)
    ) {
      return false;
    }
  }

  return (
    meta.rangeStart === points[0].date &&
    meta.rangeEnd === points[points.length - 1].date &&
    meta.currentPeriod === meta.rangeEnd
  );
}

function SalesTooltip({
  active,
  payload,
  granularity,
  currentPeriod,
}: TooltipProps<number, string> & {
  granularity: SalesGranularity;
  currentPeriod: string;
}) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as SalesChartPoint | undefined;
  if (!point) return null;

  const periodLabel =
    point.date === currentPeriod
      ? granularity === "daily"
        ? "Hari Ini"
        : "Bulan Ini"
      : formatSalesChartBucket(point.date, granularity);

  return (
    <div className="min-w-44 rounded-lg bg-heading px-3 py-2.5 text-white shadow-lg">
      <p className="text-xs font-medium text-slate-300">{periodLabel}</p>
      <p className="mt-1 text-sm font-semibold tabular-nums">
        {formatRupiah(point.total)}
      </p>
      <p className="mt-1 text-xs text-slate-300">
        {point.count} transaksi selesai
      </p>
    </div>
  );
}

export function SalesAreaChart({
  initialData,
  initialMeta,
  refreshKey,
}: SalesAreaChartProps) {
  const [granularity, setGranularity] = useState<SalesGranularity>(
    initialMeta.granularity
  );
  const [period, setPeriod] = useState<SalesPeriod>(initialMeta.period);
  const initialIsValid = isValidChartPayload(
    { salesChart: initialData, salesChartMeta: initialMeta },
    initialMeta.granularity,
    initialMeta.period
  );
  const [chartView, setChartView] = useState(() => ({
    data: initialIsValid ? initialData : [],
    meta: initialMeta,
  }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(!initialIsValid);
  const [retryCount, setRetryCount] = useState(0);
  const firstEffect = useRef(true);
  const currentRequest = useRef<AbortController | null>(null);
  const requestIdentity = useRef(0);

  const chartData = chartView.data;
  const meta = chartView.meta;
  // Keep rendering the previous response with its own format until the next
  // response atomically replaces both the points and their metadata.
  const renderedGranularity = meta.granularity;

  const loadChart = useCallback(async () => {
    currentRequest.current?.abort();
    const controller = new AbortController();
    const requestId = ++requestIdentity.current;
    currentRequest.current = controller;
    setLoading(true);
    setError(false);
    try {
      const params = new URLSearchParams({
        granularity,
        period,
        chartOnly: "true",
      });
      const response = await fetch(`/api/dashboard?${params.toString()}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Gagal memuat grafik penjualan");
      const json = (await response.json()) as ChartResponse;
      if (
        !isValidChartPayload(json.data, granularity, period) ||
        controller.signal.aborted ||
        requestId !== requestIdentity.current
      ) {
        if (!controller.signal.aborted && requestId === requestIdentity.current) {
          setError(true);
        }
        return;
      }
      setChartView({
        data: json.data.salesChart,
        meta: json.data.salesChartMeta,
      });
    } catch (requestError) {
      if (requestError instanceof Error && requestError.name === "AbortError") {
        return;
      }
      if (requestId === requestIdentity.current) setError(true);
    } finally {
      if (!controller.signal.aborted && requestId === requestIdentity.current) {
        setLoading(false);
      }
    }
  }, [granularity, period]);

  useEffect(() => {
    if (firstEffect.current) {
      firstEffect.current = false;
      return;
    }
    void loadChart();
    return () => currentRequest.current?.abort();
  }, [loadChart, refreshKey, retryCount]);

  const periodOptions =
    granularity === "daily" ? DAILY_PERIODS : MONTHLY_PERIODS;
  const totalRevenue = chartData.reduce((sum, point) => sum + point.total, 0);
  const allZero = chartData.length > 0 && chartData.every((point) => point.total === 0);
  const periodLabel =
    renderedGranularity === "daily" ? "Rata-rata Harian" : "Rata-rata Bulanan";
  const yAxisDomain: [number, (dataMax: number) => number] = [
    0,
    (dataMax) => (dataMax === 0 ? 1 : Math.ceil(dataMax * 1.1)),
  ];

  return (
    <Card className="p-4 sm:p-6 lg:col-span-8">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold text-heading">
            Tren Penjualan
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Penjualan selesai · {meta.rangeStart} — {meta.rangeEnd} WIB
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2" aria-label="Filter grafik penjualan">
          <label className="sr-only" htmlFor="sales-granularity">
            Periode grafik
          </label>
          <select
            id="sales-granularity"
            value={granularity}
            onChange={(event) => {
              const next = event.target.value as SalesGranularity;
              setGranularity(next);
              setPeriod(next === "daily" ? "7d" : "6m");
            }}
            className="h-11 rounded-md border border-input bg-card px-3 text-sm text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <option value="daily">Harian</option>
            <option value="monthly">Bulanan</option>
          </select>
          <label className="sr-only" htmlFor="sales-period">
            Rentang grafik
          </label>
          <select
            id="sales-period"
            value={period}
            onChange={(event) => setPeriod(event.target.value as SalesPeriod)}
            className="h-11 max-w-44 rounded-md border border-input bg-card px-3 text-sm text-body focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {periodOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {meta.currentPeriodIncomplete && (
        <p className="mb-2 text-xs text-muted-foreground">
          {renderedGranularity === "daily"
            ? "Hari ini masih berjalan."
            : "Bulan berjalan belum merupakan satu bulan penuh."}
        </p>
      )}

      <div className="relative" aria-busy={loading}>
        <div className="h-[280px] w-full sm:h-[310px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              key={`${meta.granularity}-${meta.period}-${meta.rangeStart}-${meta.rangeEnd}`}
              data={chartData}
              accessibilityLayer
              margin={{ top: 16, right: 12, left: 4, bottom: 4 }}
              aria-label={`Grafik omzet ${renderedGranularity === "daily" ? "harian" : "bulanan"} dari ${meta.rangeStart} sampai ${meta.rangeEnd}`}
            >
              <defs>
                <linearGradient id="sales-area-gradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                stroke="hsl(var(--border))"
                strokeDasharray="3 3"
              />
              <XAxis
                dataKey="date"
                tickFormatter={(value: string) =>
                  formatSalesChartAxisBucket(value, renderedGranularity)
                }
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                minTickGap={
                  renderedGranularity === "daily" && meta.period === "30d"
                    ? 18
                    : 8
                }
                interval="preserveStartEnd"
              />
              <YAxis
                domain={yAxisDomain}
                tickFormatter={(value: number) => rupiahCompact.format(value)}
                tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                width={52}
              />
              <Tooltip<number, string>
                content={(props) => (
                  <SalesTooltip
                    {...props}
                    currentPeriod={meta.currentPeriod}
                    granularity={renderedGranularity}
                  />
                )}
                allowEscapeViewBox={{ x: true, y: true }}
                wrapperStyle={{ zIndex: 20, outline: "none" }}
                cursor={{ stroke: "hsl(var(--border))", strokeDasharray: "3 3" }}
              />
              <ReferenceLine
                y={meta.averageRevenue}
                stroke="hsl(var(--warning))"
                strokeDasharray="6 4"
                ifOverflow="extendDomain"
              />
              <Area
                type="monotone"
                dataKey="total"
                name="Pendapatan"
                stroke="hsl(var(--primary))"
                strokeWidth={3}
                fill="url(#sales-area-gradient)"
                activeDot={{ r: 6, fill: "hsl(var(--primary))", stroke: "hsl(var(--card))", strokeWidth: 3 }}
                dot={{ r: 3, fill: "hsl(var(--card))", stroke: "hsl(var(--primary))", strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-card/70 text-sm text-muted-foreground">
            Memuat grafik…
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-body">
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-4 bg-primary" aria-hidden="true" />
          Pendapatan
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-4 border-t-2 border-dashed border-warning" aria-hidden="true" />
          {periodLabel}
        </span>
        <span className="text-muted-foreground">
          Rata-rata {formatRupiah(meta.averageRevenue)} · {chartData.length}{" "}
          {renderedGranularity === "daily" ? "hari kalender" : "bulan"}
        </span>
      </div>

      {allZero && !loading && !error && (
        <p className="mt-3 text-sm text-muted-foreground" role="status">
          Belum ada penjualan pada periode ini.
        </p>
      )}
      {error && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2" role="alert">
          <p className="text-sm text-danger-foreground">
            Grafik gagal dimuat. Data sebelumnya tetap ditampilkan.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRetryCount((count) => count + 1)}
          >
            Coba Lagi
          </Button>
        </div>
      )}

      <details className="mt-3 text-xs text-muted-foreground">
        <summary className="w-fit cursor-pointer rounded-sm py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
          Lihat data grafik dalam daftar
        </summary>
        <ul className="mt-2 space-y-1">
          {chartData.map((point) => (
            <li key={point.date}>
              {formatSalesChartBucket(point.date, renderedGranularity)}:{" "}
              {formatRupiah(point.total)},{" "}
              {point.count} transaksi selesai
            </li>
          ))}
        </ul>
        <p className="sr-only">
          Total pendapatan pada periode ini {formatRupiah(totalRevenue)}.
        </p>
      </details>
    </Card>
  );
}

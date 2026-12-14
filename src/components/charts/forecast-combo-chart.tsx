"use client";

import { useEffect, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Info,
  PackageCheck,
  TrendingDown,
  TrendingUp,
  Truck,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/primitives";
import { FilterDropdown } from "@/components/ui/filter-dropdown";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";

export interface ForecastSkuOption {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  status?: string;
}

interface ChartPoint {
  date: string;
  actual: number | null;
  forecast: number | null;
  lower: number | null;
  upper: number | null;
  band: [number, number] | null;
}

interface DepletionPoint {
  day: number;
  date: string;
  projectedStock: number;
  dailyDemand: number;
}

interface ForecastDetailPayload {
  product: {
    id: string;
    sku: string;
    name: string;
    unit: string;
    currentStock: number;
    minStock: number;
  };
  forecast: {
    tanggalPrediksi: string;
    stokSaatIni: number;
    prediksi7Hari: number;
    leadTimeHari: number;
    safetyStock: number;
    saranRestock: number;
    status: string;
  } | null;
  insight: {
    predicted7dTotal: number;
    avgDailyDemand: number;
    currentStock: number;
    minStock: number;
    reorderPoint: number;
    recommendedOrderQty: number;
    supplierName: string | null;
    supplierDeliveryDays: string | null;
    leadTimeDays: number;
    orderInDays: number;
    recommendedOrderDate: string;
    daysUntilMinStock: number | null;
    daysUntilStockout: number | null;
    estStockoutDate: string | null;
  };
  chartSeries: ChartPoint[];
  depletionSeries: DepletionPoint[];
}

interface ForecastComboChartProps {
  options: ForecastSkuOption[];
}

function formatShortDate(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function formatLongDate(dateStr: string): string {
  const d = new Date(`${dateStr}T12:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(d);
}

function CustomForecastTooltip({
  active,
  payload,
  unit,
}: TooltipProps<number, string> & { unit: string }) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload as ChartPoint | undefined;
  if (!point) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur">
      <p className="font-semibold text-slate-900">
        {formatLongDate(point.date)}
      </p>
      <div className="mt-1.5 space-y-1 text-slate-700">
        {point.actual !== null && (
          <p className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-teal-600" />
              Terjual (Aktual)
            </span>
            <span className="font-semibold tabular-nums">
              {point.actual} {unit}
            </span>
          </p>
        )}
        {point.forecast !== null && (
          <p className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />
              Perkiraan Keluar
            </span>
            <span className="font-semibold tabular-nums">
              {point.forecast} {unit}
            </span>
          </p>
        )}
        {point.lower !== null &&
          point.upper !== null &&
          point.actual === null && (
            <p className="flex items-center justify-between gap-4 text-slate-500">
              <span>Rentang Perkiraan</span>
              <span className="tabular-nums">
                {point.lower}–{point.upper} {unit}
              </span>
            </p>
          )}
      </div>
    </div>
  );
}

function CustomDepletionTooltip({
  active,
  payload,
  unit,
}: TooltipProps<number, string> & { unit: string }) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload as DepletionPoint | undefined;
  if (!point) return null;

  return (
    <div className="min-w-48 rounded-lg bg-slate-900 px-3 py-2.5 text-white shadow-lg">
      <p className="text-xs font-medium text-slate-300">
        {point.day === 0
          ? `Hari Ini (${formatLongDate(point.date)})`
          : `Hari +${point.day} (${formatLongDate(point.date)})`}
      </p>
      <div className="mt-1.5 space-y-1 text-xs">
        <p className="flex items-center justify-between gap-4">
          <span className="text-sky-300">Estimasi Sisa Stok</span>
          <span className="font-semibold tabular-nums">
            {point.projectedStock} {unit}
          </span>
        </p>
        {point.day > 0 && (
          <p className="flex items-center justify-between gap-4">
            <span className="text-amber-300">Perkiraan Keluar</span>
            <span className="font-semibold tabular-nums">
              -{point.dailyDemand} {unit}
            </span>
          </p>
        )}
      </div>
    </div>
  );
}

export function ForecastComboChart({ options }: ForecastComboChartProps) {
  const [chartTab, setChartTab] = useState<"demand" | "depletion">("demand");
  const [selectedProductId, setSelectedProductId] = useState<string>(
    options[0]?.productId ?? ""
  );
  const [detail, setDetail] = useState<ForecastDetailPayload | null>(null);
  const [loadedProductId, setLoadedProductId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  const effectiveProductId = options.some(
    (opt) => opt.productId === selectedProductId
  )
    ? selectedProductId
    : (options[0]?.productId ?? "");

  const loading =
    Boolean(effectiveProductId) &&
    loadedProductId !== effectiveProductId &&
    !error;

  useEffect(() => {
    if (!effectiveProductId) return;
    let active = true;

    apiClient
      .get<{ data: ForecastDetailPayload }>("/api/forecasts/detail", {
        params: { productId: effectiveProductId },
      })
      .then(({ data: res }) => {
        if (active) {
          setError(null);
          setDetail(res.data);
          setLoadedProductId(effectiveProductId);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            getApiErrorMessage(err, "Gagal memuat grafik perkiraan produk.")
          );
          setLoadedProductId(effectiveProductId);
        }
      });

    return () => {
      active = false;
    };
  }, [effectiveProductId]);

  if (!options.length) return null;

  const unit = detail?.product.unit ?? "unit";
  const status = detail?.forecast?.status ?? "AMAN";
  const insight = detail?.insight;
  const needsRestock = (insight?.recommendedOrderQty ?? 0) > 0;

  const insightAccent =
    status === "KRITIS" && needsRestock
      ? {
          card: "border-slate-200 border-l-4 border-l-rose-500 bg-slate-50/80 text-slate-900",
          iconBox: "bg-rose-100 text-rose-700",
          badgeVariant: "danger" as const,
          badgeLabel: "Perlu Segera Kulakan",
        }
      : status === "KRITIS" || status === "WASPADA"
        ? {
            card: "border-slate-200 border-l-4 border-l-amber-500 bg-amber-50/40 text-slate-900",
            iconBox: "bg-amber-100 text-amber-700",
            badgeVariant: "warning" as const,
            badgeLabel: needsRestock
              ? "Siapkan Kulakan"
              : "Stok Di Bawah Batas Aman",
          }
        : {
            card: "border-slate-200 border-l-4 border-l-teal-500 bg-teal-50/40 text-slate-900",
            iconBox: "bg-teal-100 text-teal-700",
            badgeVariant: "success" as const,
            badgeLabel: "Stok Aman",
          };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Demand Forecast &amp; Restock Insight
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Bandingkan penjualan 14 hari terakhir dengan perkiraan kebutuhan 7
            hari ke depan.
          </p>
        </div>

        <div className="w-full sm:w-72">
          <span className="mb-1 block text-xs font-medium text-slate-600">
            Pilih Produk (SKU)
          </span>
          <FilterDropdown
            ariaLabel="Pilih Produk (SKU)"
            value={effectiveProductId}
            defaultValue={effectiveProductId}
            searchable
            searchPlaceholder="Cari nama produk atau SKU..."
            align="right"
            className="w-full"
            onChange={(val) => {
              setError(null);
              setSelectedProductId(val);
            }}
            options={options.map((opt) => ({
              value: opt.productId,
              label: opt.name,
              description: opt.sku,
              dotClassName:
                opt.status === "KRITIS"
                  ? "bg-red-500"
                  : opt.status === "WASPADA"
                  ? "bg-slate-900"
                  : "bg-emerald-500",
            }))}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
          <button
            type="button"
            onClick={() => setChartTab("demand")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              chartTab === "demand"
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Permintaan (7 Hari)
          </button>
          <button
            type="button"
            onClick={() => setChartTab("depletion")}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              chartTab === "depletion"
                ? "bg-primary text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <TrendingDown className="h-3.5 w-3.5" />
            Simulasi Penurunan Stok (14 Hari)
          </button>
        </div>

        {insight && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600 tabular-nums">
              Rata-rata keluar:{" "}
              <strong className="text-slate-900">
                {insight.avgDailyDemand} {unit}/hari
              </strong>
            </span>
            <span
              className={`rounded-lg border px-2.5 py-1 font-medium tabular-nums ${
                insight.currentStock <= 0 ||
                (insight.daysUntilStockout !== null &&
                  insight.daysUntilStockout <= 7)
                  ? "border-rose-200 bg-rose-50 text-rose-700"
                  : (insight.daysUntilStockout !== null &&
                      insight.daysUntilStockout <= 14) ||
                    insight.currentStock <= insight.minStock
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }`}
            >
              {insight.currentStock <= 0 || insight.daysUntilStockout === 0
                ? "Stok sudah habis"
                : insight.daysUntilStockout !== null
                ? `Estimasi habis: ${insight.daysUntilStockout} hari lagi`
                : insight.currentStock <= insight.minStock
                ? "Stok di bawah batas minimum"
                : "Stok aman (>90 hari)"}
            </span>
          </div>
        )}
      </div>

      <div className="mt-4">
        {loading ? (
          <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500">
            Memuat grafik permintaan produk...
          </div>
        ) : error ? (
          <div className="flex h-72 items-center justify-center rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : detail ? (
          <>
            {chartTab === "demand" ? (
              <>
                <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 bg-teal-600" />
                    Penjualan Aktual (14 hari)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
                    Perkiraan 7 Hari ke Depan
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-4 rounded-sm bg-amber-200/70" />
                    Rentang Perkiraan
                  </span>
                  {insight && (
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-rose-500" />
                      Batas Aman Stok ({insight.reorderPoint} {unit})
                    </span>
                  )}
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={detail.chartSeries}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatShortDate}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={{ stroke: "#e2e8f0" }}
                        minTickGap={20}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        content={<CustomForecastTooltip unit={unit} />}
                      />
                      <Area
                        type="monotone"
                        dataKey="band"
                        stroke="none"
                        fill="#fde68a"
                        fillOpacity={0.45}
                        connectNulls={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        stroke="#0d9488"
                        strokeWidth={2.5}
                        dot={{ r: 2.5, fill: "#0d9488" }}
                        activeDot={{ r: 5 }}
                        connectNulls={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="forecast"
                        stroke="#f59e0b"
                        strokeWidth={2.5}
                        strokeDasharray="5 5"
                        dot={{ r: 3, fill: "#f59e0b" }}
                        activeDot={{ r: 5 }}
                        connectNulls={false}
                      />
                      {insight && insight.reorderPoint > 0 && (
                        <ReferenceLine
                          y={insight.reorderPoint}
                          stroke="#f43f5e"
                          strokeDasharray="3 3"
                          label={{
                            value: `Batas Aman (${insight.reorderPoint})`,
                            position: "insideTopRight",
                            fill: "#e11d48",
                            fontSize: 11,
                          }}
                        />
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <>
                {insight && (
                  <div className="mb-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        Stok Saat Ini
                      </p>
                      <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                        {insight.currentStock}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          {unit}
                        </span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        Batas Reorder (ROP)
                      </p>
                      <p className="mt-0.5 text-base font-bold text-amber-700 tabular-nums">
                        {insight.reorderPoint}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          {unit}
                        </span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        Sentuh Stok Min ({detail.product.minStock})
                      </p>
                      <p className="mt-0.5 text-base font-bold text-slate-900 tabular-nums">
                        {insight.daysUntilMinStock === 0
                          ? "Sudah lewat"
                          : insight.daysUntilMinStock !== null
                          ? `${insight.daysUntilMinStock} hari lagi`
                          : "> 90 hari"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
                      <p className="text-[11px] font-medium text-slate-500">
                        Perkiraan Habis
                      </p>
                      <p
                        className={`mt-0.5 text-base font-bold tabular-nums ${
                          insight.currentStock <= 0 ||
                          (insight.daysUntilStockout !== null &&
                            insight.daysUntilStockout <= 7)
                            ? "text-rose-600"
                            : insight.daysUntilStockout !== null &&
                              insight.daysUntilStockout <= 14
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {insight.currentStock <= 0 ||
                        insight.daysUntilStockout === 0
                          ? "Habis"
                          : insight.daysUntilStockout !== null
                          ? `${insight.daysUntilStockout} hari`
                          : "> 90 hari"}
                      </p>
                      {insight.estStockoutDate &&
                        insight.daysUntilStockout !== 0 && (
                          <p className="text-[11px] text-slate-500">
                            {formatShortDate(insight.estStockoutDate)}
                          </p>
                        )}
                    </div>
                  </div>
                )}

                <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2.5 w-4 rounded-sm bg-blue-500/25 border border-primary" />
                    Proyeksi Sisa Stok (14 Hari)
                  </span>
                  {insight && (
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-500" />
                      Batas Aman / Reorder ({insight.reorderPoint} {unit})
                    </span>
                  )}
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-0.5 w-4 border-t-2 border-dotted border-rose-500" />
                    Stok Minimum ({detail.product.minStock} {unit})
                  </span>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={detail.depletionSeries ?? []}
                      margin={{ top: 10, right: 16, left: -12, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="depletionFill"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="#2563eb"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#2563eb"
                            stopOpacity={0.02}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="#e2e8f0"
                      />
                      <XAxis
                        dataKey="date"
                        tickFormatter={formatShortDate}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={{ stroke: "#e2e8f0" }}
                        minTickGap={16}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        content={<CustomDepletionTooltip unit={unit} />}
                      />
                      <Area
                        type="monotone"
                        dataKey="projectedStock"
                        stroke="#2563eb"
                        strokeWidth={2.5}
                        fill="url(#depletionFill)"
                        dot={{ r: 3, fill: "#2563eb" }}
                        activeDot={{ r: 5 }}
                      />
                      {insight && insight.reorderPoint > 0 && (
                        <ReferenceLine
                          y={insight.reorderPoint}
                          stroke="#f59e0b"
                          strokeDasharray="5 5"
                          label={{
                            value: `Reorder (${insight.reorderPoint})`,
                            position: "insideTopRight",
                            fill: "#b45309",
                            fontSize: 11,
                          }}
                        />
                      )}
                      {detail.product.minStock > 0 && (
                        <ReferenceLine
                          y={detail.product.minStock}
                          stroke="#f43f5e"
                          strokeDasharray="3 3"
                          ifOverflow="extendDomain"
                          label={{
                            value: `Stok Min (${detail.product.minStock})`,
                            position: "insideBottomRight",
                            fill: "#e11d48",
                            fontSize: 11,
                          }}
                        />
                      )}
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}

            {insight && (
              <div
                className={`mt-4 rounded-xl border p-4 ${insightAccent.card}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${insightAccent.iconBox}`}
                    >
                      {status === "KRITIS" && needsRestock ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : status === "KRITIS" || status === "WASPADA" ? (
                        <Info className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          1 Actionable Insight — {detail.product.name}
                        </span>
                        <Badge variant={insightAccent.badgeVariant}>
                          {insightAccent.badgeLabel}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed">
                        Perkiraan permintaan 7 hari ke depan sekitar{" "}
                        <strong className="tabular-nums">
                          {insight.predicted7dTotal} {unit}
                        </strong>
                        , sedangkan sisa stok di toko saat ini{" "}
                        <strong className="tabular-nums">
                          {insight.currentStock} {unit}
                        </strong>
                        .{" "}
                        {insight.recommendedOrderQty > 0 ? (
                          <>
                            Disarankan pesan{" "}
                            <strong className="tabular-nums">
                              {insight.recommendedOrderQty} {unit}
                            </strong>{" "}
                            {insight.orderInDays === 0
                              ? "hari ini juga"
                              : `paling lambat ${formatLongDate(insight.recommendedOrderDate)} (${insight.orderInDays} hari lagi)`}
                            .
                          </>
                        ) : (
                          <>
                            Stok masih mencukupi untuk kebutuhan 7 hari ke
                            depan, belum perlu kulakan baru.
                          </>
                        )}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs opacity-85">
                        <span className="flex items-center gap-1.5">
                          <Truck className="h-3.5 w-3.5" />
                          Supplier Utama:{" "}
                          <strong>
                            {insight.supplierName ?? "Belum ditautkan"}
                          </strong>{" "}
                          (kirim {insight.leadTimeDays} hari
                          {insight.supplierDeliveryDays
                            ? ` · ${insight.supplierDeliveryDays}`
                            : ""}
                          )
                        </span>
                        <span className="flex items-center gap-1.5">
                          <PackageCheck className="h-3.5 w-3.5" />
                          Batas Aman Stok:{" "}
                          <strong>
                            {insight.reorderPoint} {unit}
                          </strong>
                        </span>
                        {insight.estStockoutDate && (
                          <span className="flex items-center gap-1.5">
                            <CalendarClock className="h-3.5 w-3.5" />
                            Perkiraan Habis:{" "}
                            <strong>
                              {insight.daysUntilStockout === 0
                                ? "Stok sudah habis hari ini"
                                : `${formatLongDate(insight.estStockoutDate)} (${insight.daysUntilStockout} hari lagi)`}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>
    </Card>
  );
}

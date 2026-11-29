"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  ShoppingBag,
  AlertTriangle,
  Package,
  ArrowUpRight,
  RefreshCw,
  Wallet,
  MessageCircle,
  Store,
} from "lucide-react";
import { Card, Badge, Button } from "@/components/ui/primitives";
import { ProductColorBadge } from "@/components/ui/product-icon";
import { formatRupiah, formatDateTimeJakarta, formatNumber } from "@/lib/utils";

interface DashboardData {
  summary: {
    todaySalesTotal: number;
    todayTxCount: number;
    monthSalesTotal: number;
    monthTxCount: number;
    allTimeSalesTotal: number;
    totalCompletedSales: number;
    activeProductsCount: number;
    lowStockCount: number;
    categoriesCount: number;
    suppliersCount: number;
  };
  lowStockProducts: Array<{
    id: string;
    sku: string;
    name: string;
    unit: string;
    current_stock: number;
    min_stock: number;
    icon: string;
    color: string;
    image_url?: string | null;
  }>;
  salesChart: Array<{ date: string; total: number; count: number }>;
  topProducts: Array<{
    sku: string;
    name: string;
    unit: string;
    color: string;
    icon: string;
    image_url?: string | null;
    qty: number;
    revenue: number;
  }>;
  sourceBreakdown: {
    "walk-in": number;
    WhatsApp: number;
  };
  recentTransactions: Array<{
    id: string;
    code: string;
    type: string;
    source: string;
    payment_method: string;
    status: string;
    total: number;
    created_at: string;
    users?: { name: string } | null;
  }>;
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchDashboard() {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-slate-200" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!data) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-slate-600">Gagal memuat data dasbor.</p>
        <Button className="mt-4" onClick={fetchDashboard}>
          Coba Lagi
        </Button>
      </Card>
    );
  }

  const { summary } = data;
  const maxChartVal = Math.max(1, ...data.salesChart.map((d) => d.total));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Dasbor Rekap Toko Warky
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pantauan penjualan harian, bulanan, dan status stok real-time.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={fetchDashboard}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Segarkan
          </Button>
          <Link href="/pos">
            <Button size="sm">
              Buka Kasir POS
              <ArrowUpRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Omzet Hari Ini
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-50 text-primary">
              <TrendingUp className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(summary.todaySalesTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.todayTxCount} transaksi hari ini
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Omzet Bulan Ini
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <ShoppingBag className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(summary.monthSalesTotal)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {summary.monthTxCount} transaksi bulan ini · Historis:{" "}
            {formatRupiah(summary.allTimeSalesTotal)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Produk Aktif
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Package className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {summary.activeProductsCount} SKU
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.categoriesCount} kategori · {summary.suppliersCount} supplier
          </p>
        </Card>

        <Card
          className={`p-5 ${
            summary.lowStockCount > 0 ? "border-amber-300 bg-amber-50/40" : ""
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">
              Peringatan Stok Tipis
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-slate-900 tabular-nums">
            {summary.lowStockCount} SKU
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {summary.lowStockCount > 0
              ? "Perlu segera kulakan / restok"
              : "Semua stok di atas batas minimum"}
          </p>
        </Card>
      </div>

      {/* Lightweight Pure-CSS Bar Chart + Channel Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-8">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Tren Penjualan (14 Hari Aktif Terakhir)
              </h2>
              <p className="text-xs text-slate-500">
                Total omzet transaksi penjualan berstatus selesai
              </p>
            </div>
            <Badge variant="info" className="tabular-nums">
              {formatNumber(summary.totalCompletedSales)} transaksi
            </Badge>
          </div>

          {data.salesChart.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-sm text-slate-400">
              Belum ada data penjualan.
            </div>
          ) : (
            <div className="flex h-56 items-end gap-2 pt-6 pb-2">
              {data.salesChart.map((d) => {
                const heightPct = Math.max(
                  6,
                  Math.round((d.total / maxChartVal) * 100)
                );
                return (
                  <div
                    key={d.date}
                    className="group relative flex flex-1 flex-col items-center justify-end h-full"
                  >
                    {/* Hover Tooltip */}
                    <div className="pointer-events-none absolute -top-11 z-10 hidden whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-md group-hover:block">
                      {d.date}: {formatRupiah(d.total)} ({d.count}x)
                    </div>
                    <div
                      className="w-full max-w-[34px] rounded-t-lg bg-primary/85 transition-colors group-hover:bg-primary"
                      style={{ height: `${heightPct}%` }}
                    />
                    <span className="mt-2 font-mono text-[10px] text-slate-400">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-4">
          <Card className="p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Pembayaran Tunai
            </h3>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 text-slate-600">
                <Wallet className="h-4 w-4 text-emerald-600" />
                Total Tunai (CASH)
              </span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatRupiah(summary.allTimeSalesTotal)}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Seluruh transaksi POS dicatat dengan pembayaran tunai.
            </p>
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Kanal Pesanan
            </h3>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <Store className="h-4 w-4 text-primary" />
                  Walk-in (Toko)
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(data.sourceBreakdown["walk-in"])}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <MessageCircle className="h-4 w-4 text-emerald-600" />
                  WhatsApp
                </span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(data.sourceBreakdown.WhatsApp)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Bottom Grid: Top Products + Recent Transactions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Produk Terlaris
            </h3>
            <Link
              href="/products"
              className="text-xs font-medium text-primary hover:underline"
            >
              Lihat semua
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.topProducts.map((p) => (
              <div
                key={p.sku}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ProductColorBadge
                    icon={p.icon}
                    color={p.color}
                    imageUrl={p.image_url}
                    alt={p.name}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {p.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {formatNumber(p.qty)} {p.unit} terjual
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                  {formatRupiah(p.revenue)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Transaksi Terbaru
            </h3>
            <Link
              href="/transactions"
              className="text-xs font-medium text-primary hover:underline"
            >
              Riwayat lengkap
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="pb-2 font-medium">Kode</th>
                  <th className="pb-2 font-medium">Kanal / Bayar</th>
                  <th className="pb-2 font-medium">Status</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.recentTransactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5">
                      <p className="font-mono font-semibold text-slate-900">
                        {tx.code}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateTimeJakarta(tx.created_at)}
                      </p>
                    </td>
                    <td className="py-2.5 text-slate-600">
                      {tx.type === "purchase"
                        ? "Kulakan"
                        : `${tx.source} · Tunai`}
                    </td>
                    <td className="py-2.5">
                      <Badge
                        variant={
                          tx.status === "void"
                            ? "danger"
                            : tx.type === "purchase"
                            ? "info"
                            : "success"
                        }
                      >
                        {tx.status === "void"
                          ? "Void"
                          : tx.type === "purchase"
                          ? "Kulakan"
                          : "Selesai"}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(tx.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}

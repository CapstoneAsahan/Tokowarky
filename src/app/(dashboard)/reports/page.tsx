"use client";

import { useEffect, useState, useCallback } from "react";
import Papa from "papaparse";
import { Download, FileText, Filter } from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Input, Label, Badge } from "@/components/ui/primitives";
import { formatRupiah, formatNumber } from "@/lib/utils";

interface ReportData {
  summary: {
    totalTransactions: number;
    totalRevenue: number;
    totalCost: number;
    estimatedProfit: number;
    totalItemsSold: number;
  };
  bySku: Array<{
    sku: string;
    name: string;
    category: string;
    unit: string;
    qty: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
  byDate: Array<{
    date: string;
    transactions: number;
    revenue: number;
    cost: number;
    profit: number;
  }>;
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [prefix, setPrefix] = useState("ALL");
  const [view, setView] = useState<"sku" | "date">("sku");

  const loadReport = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (prefix !== "ALL") params.set("prefix", prefix);

      const res = await fetch(`/api/reports?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, prefix]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  function exportCsv() {
    if (!data) return;
    const csv =
      view === "sku"
        ? Papa.unparse(
            data.bySku.map((r) => ({
              SKU: r.sku,
              Nama_Barang: r.name,
              Kategori: r.category,
              Satuan: r.unit,
              Qty_Terjual: r.qty,
              Omzet_Rp: r.revenue,
              Modal_Rp: r.cost,
              Estimasi_Laba_Rp: r.profit,
            }))
          )
        : Papa.unparse(
            data.byDate.map((r) => ({
              Tanggal: r.date,
              Jumlah_Transaksi: r.transactions,
              Omzet_Rp: r.revenue,
              Modal_Rp: r.cost,
              Estimasi_Laba_Rp: r.profit,
            }))
          );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-toko-warky-${view}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Laporan CSV berhasil diunduh.");
  }

  async function exportPdf() {
    if (!data) return;
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Laporan Rekap Penjualan — Toko Warky", 14, 18);
    doc.setFontSize(10);
    doc.text(
      `Periode: ${startDate || "Semua"} s/d ${endDate || "Sekarang"} | Sumber: ${prefix}`,
      14,
      25
    );
    doc.text(
      `Total Transaksi: ${data.summary.totalTransactions} | Total Omzet: ${formatRupiah(
        data.summary.totalRevenue
      )} | Estimasi Laba: ${formatRupiah(data.summary.estimatedProfit)}`,
      14,
      31
    );

    if (view === "sku") {
      autoTable(doc, {
        startY: 38,
        head: [["SKU", "Barang", "Kategori", "Qty", "Omzet", "Est. Laba"]],
        body: data.bySku.map((r) => [
          r.sku,
          r.name,
          r.category,
          `${formatNumber(r.qty)} ${r.unit}`,
          formatRupiah(r.revenue),
          formatRupiah(r.profit),
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [15, 118, 110] },
      });
    } else {
      autoTable(doc, {
        startY: 38,
        head: [["Tanggal", "Transaksi", "Omzet", "Modal", "Est. Laba"]],
        body: data.byDate.map((r) => [
          r.date,
          String(r.transactions),
          formatRupiah(r.revenue),
          formatRupiah(r.cost),
          formatRupiah(r.profit),
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [15, 118, 110] },
      });
    }

    doc.save(
      `laporan-toko-warky-${view}-${new Date().toISOString().slice(0, 10)}.pdf`
    );
    toast.success("Laporan PDF berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] leading-9 font-semibold text-heading">
            Laporan Rekap &amp; Ekspor
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Rekapitulasi penjualan harian dan per SKU lengkap dengan ekspor CSV
            dan PDF.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={!data}>
            <Download className="h-3.5 w-3.5" />
            Ekspor CSV
          </Button>
          <Button size="sm" onClick={exportPdf} disabled={!data}>
            <FileText className="h-3.5 w-3.5" />
            Ekspor PDF
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 items-end">
          <div>
            <Label htmlFor="startDate">Dari Tanggal</Label>
            <Input
              id="startDate"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="endDate">Sampai Tanggal</Label>
            <Input
              id="endDate"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="prefix">Filter Kode Transaksi</Label>
            <select
              id="prefix"
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              <option value="ALL">Semua Penjualan</option>
              <option value="POS-">POS Baru (POS-)</option>
              <option value="HIST-">Data Historis Asli (HIST-)</option>
              <option value="SYN-">Data Sintetis (SYN-)</option>
            </select>
          </div>
          <Button variant="secondary" onClick={loadReport}>
            <Filter className="h-4 w-4" />
            Terapkan Filter
          </Button>
        </div>
      </Card>

      {/* Summary Cards */}
      {data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs text-slate-500">Total Transaksi</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {formatNumber(data.summary.totalTransactions)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Total Omzet</p>
            <p className="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
              {formatRupiah(data.summary.totalRevenue)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Estimasi Modal (HPP)</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-700 tabular-nums">
              {formatRupiah(data.summary.totalCost)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs text-slate-500">Estimasi Laba Kotor</p>
            <p className="mt-1 font-display text-2xl font-bold text-success-foreground tabular-nums">
              {formatRupiah(data.summary.estimatedProfit)}
            </p>
          </Card>
        </div>
      )}

      {/* View Switch */}
      <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
        <button
          type="button"
          onClick={() => setView("sku")}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            view === "sku" ? "bg-primary text-white" : "text-slate-600"
          }`}
        >
          Rekap per SKU
        </button>
        <button
          type="button"
          onClick={() => setView("date")}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold ${
            view === "date" ? "bg-primary text-white" : "text-slate-600"
          }`}
        >
          Rekap Harian
        </button>
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          {loading || !data ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Menghitung rekapitulasi laporan...
            </div>
          ) : view === "sku" ? (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 font-medium">Nama Barang</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">Terjual</th>
                  <th className="px-4 py-3 text-right font-medium">Omzet</th>
                  <th className="px-4 py-3 text-right font-medium">Est. Laba</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.bySku.map((row) => (
                  <tr key={row.sku}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {row.sku}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.name}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{row.category}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {formatNumber(row.qty)} {row.unit}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(row.revenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                      {formatRupiah(row.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Tanggal</th>
                  <th className="px-4 py-3 text-right font-medium">Transaksi</th>
                  <th className="px-4 py-3 text-right font-medium">Omzet</th>
                  <th className="px-4 py-3 text-right font-medium">Modal</th>
                  <th className="px-4 py-3 text-right font-medium">Est. Laba</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.byDate.map((row) => (
                  <tr key={row.date}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-900">
                      {row.date}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                      {row.transactions}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(row.revenue)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {formatRupiah(row.cost)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                      {formatRupiah(row.profit)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}

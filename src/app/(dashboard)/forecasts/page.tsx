"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BarChart3, RefreshCw, Search } from "lucide-react";
import { Button, Card, Input, Badge } from "@/components/ui/primitives";

interface Forecast {
  id: string;
  tanggalPrediksi: string;
  stokSaatIni: number;
  prediksi7Hari: number;
  leadTimeHari: number;
  safetyStock: number;
  saranRestock: number;
  status: string;
  products: {
    sku: string;
    name: string;
    unit: string;
  };
}

interface ForecastResponse {
  data: Forecast[];
  forecastDate: string | null;
  error?: string;
}

const statusLabels: Record<string, string> = {
  KRITIS: "Kritis",
  WASPADA: "Waspada",
  AMAN: "Aman",
};

const statusVariants: Record<
  string,
  "danger" | "warning" | "success" | "outline"
> = {
  KRITIS: "danger",
  WASPADA: "warning",
  AMAN: "success",
};

function formatForecastDate(value: string) {
  const date = new Date(`${value.slice(0, 10)}T12:00:00+07:00`);
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeZone: "Asia/Jakarta",
  }).format(date);
}

export default function ForecastsPage() {
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [forecastDate, setForecastDate] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadForecasts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/forecasts", { cache: "no-store" });
      const result = (await response.json()) as ForecastResponse;
      if (!response.ok) {
        throw new Error(result.error ?? "Gagal memuat hasil prediksi stok.");
      }
      setForecasts(result.data);
      setForecastDate(result.forecastDate);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Terjadi kesalahan saat memuat hasil prediksi stok."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadForecasts();
  }, [loadForecasts]);

  const filteredForecasts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("id");
    return forecasts.filter((forecast) => {
      const matchesQuery =
        !normalizedQuery ||
        forecast.products.name.toLocaleLowerCase("id").includes(normalizedQuery) ||
        forecast.products.sku.toLocaleLowerCase("id").includes(normalizedQuery);
      return (
        matchesQuery &&
        (!statusFilter || forecast.status === statusFilter)
      );
    });
  }, [forecasts, query, statusFilter]);

  const restockCount = forecasts.filter((forecast) => forecast.saranRestock > 0).length;
  const criticalCount = forecasts.filter(
    (forecast) => forecast.status === "KRITIS"
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Prediksi Stok
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Perkiraan kebutuhan barang untuk 7 hari ke depan dan saran jumlah
            restok.
          </p>
          {forecastDate && (
            <p className="mt-2 text-xs text-slate-500">
              Data prediksi: {formatForecastDate(forecastDate)}
            </p>
          )}
        </div>
        <Button
          variant="outline"
          onClick={loadForecasts}
          disabled={loading}
          className="min-h-11"
          aria-label="Segarkan hasil prediksi"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Segarkan
        </Button>
      </div>

      {error ? (
        <div role="alert">
          <Card className="p-6 sm:p-8">
            <h2 className="font-semibold text-slate-900">
              Hasil prediksi gagal dimuat
            </h2>
            <p className="mt-1 text-sm text-slate-600">{error}</p>
            <Button onClick={loadForecasts} className="mt-4 min-h-11">
              Coba lagi
            </Button>
          </Card>
        </div>
      ) : loading ? (
        <div role="status" aria-live="polite">
          <Card className="flex min-h-40 items-center justify-center p-6 text-sm text-slate-600">
            Memuat hasil prediksi stok...
          </Card>
        </div>
      ) : forecasts.length === 0 ? (
        <Card className="flex min-h-64 flex-col items-center justify-center p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-primary">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-semibold text-slate-900">
            Belum ada hasil prediksi
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Hasil akan tampil setelah proses prediksi stok berhasil dijalankan.
          </p>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
            <p>
              <span className="font-semibold tabular-nums">{restockCount}</span>{" "}
              produk disarankan untuk restok
            </p>
            <p>
              <span className="font-semibold tabular-nums">{criticalCount}</span>{" "}
              produk berstatus kritis
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="w-full sm:max-w-sm">
              <label
                htmlFor="forecast-search"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Cari produk
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  id="forecast-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Nama produk atau SKU"
                  className="pl-9"
                />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <label
                htmlFor="forecast-status"
                className="mb-1.5 block text-xs font-medium text-slate-700"
              >
                Status
              </label>
              <select
                id="forecast-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <option value="">Semua status</option>
                <option value="KRITIS">Kritis</option>
                <option value="WASPADA">Waspada</option>
                <option value="AMAN">Aman</option>
              </select>
            </div>
          </div>

          {filteredForecasts.length === 0 ? (
            <Card className="p-8 text-center">
              <p className="font-medium text-slate-900">
                Produk tidak ditemukan
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Ubah kata pencarian atau filter status untuk melihat hasil lain.
              </p>
              <Button
                variant="outline"
                className="mt-4 min-h-11"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("");
                }}
              >
                Hapus filter
              </Button>
            </Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="hidden grid-cols-[minmax(0,1fr)_repeat(4,110px)] gap-4 border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-xs font-medium text-slate-600 sm:grid">
                <span>Produk</span>
                <span className="text-right">Stok saat ini</span>
                <span className="text-right">Prediksi 7 hari</span>
                <span className="text-right">Saran restok</span>
                <span className="text-right">Status</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {filteredForecasts.map((forecast) => (
                  <li
                    key={forecast.id}
                    className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_repeat(4,110px)] sm:items-center"
                  >
                    <div className="col-span-2 flex min-w-0 items-start justify-between gap-3 sm:col-span-1">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {forecast.products.name}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-600">
                          {forecast.products.sku}
                        </p>
                      </div>
                      <Badge
                        variant={statusVariants[forecast.status] ?? "outline"}
                        className="shrink-0 sm:hidden"
                      >
                        {statusLabels[forecast.status] ?? forecast.status}
                      </Badge>
                    </div>

                    <div className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">
                      {forecast.stokSaatIni} {forecast.products.unit}
                    </div>
                    <div className="hidden text-right text-sm tabular-nums text-slate-700 sm:block">
                      {forecast.prediksi7Hari} {forecast.products.unit}
                    </div>
                    <div className="hidden text-right text-sm font-semibold tabular-nums text-slate-900 sm:block">
                      {forecast.saranRestock} {forecast.products.unit}
                    </div>
                    <div className="hidden justify-end sm:flex">
                      <Badge
                        variant={statusVariants[forecast.status] ?? "outline"}
                      >
                        {statusLabels[forecast.status] ?? forecast.status}
                      </Badge>
                    </div>

                    <div className="col-span-2 grid grid-cols-3 gap-2 text-xs sm:hidden">
                      <div>
                        <p className="text-slate-600">Stok saat ini</p>
                        <p className="mt-1 font-medium tabular-nums text-slate-900">
                          {forecast.stokSaatIni} {forecast.products.unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">Prediksi 7 hari</p>
                        <p className="mt-1 font-medium tabular-nums text-slate-900">
                          {forecast.prediksi7Hari} {forecast.products.unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">Saran restok</p>
                        <p className="mt-1 font-semibold tabular-nums text-slate-900">
                          {forecast.saranRestock} {forecast.products.unit}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

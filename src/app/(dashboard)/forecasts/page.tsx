"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
  BarChart3,
  CheckCircle2,
  CircleDot,
  Loader2,
  Play,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Badge } from "@/components/ui/primitives";
import { FilterDropdown } from "@/components/ui/filter-dropdown";
import { ForecastComboChart } from "@/components/charts/forecast-combo-chart";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";

interface Forecast {
  id: string;
  productId: string;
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
  unavailableProducts: ForecastProduct[];
  error?: string;
}

interface ForecastProduct {
  id: string;
  sku: string;
  name: string;
  unit: string;
}

interface ForecastStatusResponse {
  data?: {
    configured: boolean;
    run: {
      id: number;
      status: string;
      conclusion: string | null;
      createdAt: string;
      updatedAt: string;
    } | null;
  };
}

type RunPhase = "idle" | "queued" | "in_progress" | "success" | "failed";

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
  const { data: session } = useSession();
  const isOwner = session?.user?.role === "owner";
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [unavailableProducts, setUnavailableProducts] = useState<
    ForecastProduct[]
  >([]);
  const [forecastDate, setForecastDate] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [runPhase, setRunPhase] = useState<RunPhase>("idle");
  const [runError, setRunError] = useState<string | null>(null);
  const requestedAtRef = useRef<number>(0);

  const fetchForecasts = useCallback(async () => {
    try {
      const { data: result } = await apiClient.get<ForecastResponse>(
        "/api/forecasts"
      );
      return result;
    } catch (err) {
      throw new Error(
        getApiErrorMessage(err, "Gagal memuat hasil prediksi stok.")
      );
    }
  }, []);

  const loadForecasts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchForecasts();
      setForecasts(result.data);
      setForecastDate(result.forecastDate);
      setUnavailableProducts(result.unavailableProducts);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Terjadi kesalahan saat memuat hasil prediksi stok."
      );
    } finally {
      setLoading(false);
    }
  }, [fetchForecasts]);

  const requestForecastRun = useCallback(async () => {
    setDispatching(true);
    setRunError(null);
    try {
      await apiClient.post("/api/forecasts/run", {});
      requestedAtRef.current = Date.now();
      setRunPhase("queued");
      toast.success("Prediksi AI dimulai. Hasil akan muncul otomatis.");
    } catch (err) {
      setRunError(
        getApiErrorMessage(err, "Gagal memulai prediksi stok.")
      );
    } finally {
      setDispatching(false);
    }
  }, []);

  // Check once on mount if a forecast job is already running
  useEffect(() => {
    let active = true;
    void apiClient
      .get<ForecastStatusResponse>("/api/forecasts/status")
      .then(({ data: json }) => {
        if (!active) return;
        const run = json?.data?.run;
        if (run && (run.status === "queued" || run.status === "in_progress")) {
          setRunPhase(run.status === "in_progress" ? "in_progress" : "queued");
        }
      })
      .catch(() => {
        // silent background check
      });
    return () => {
      active = false;
    };
  }, []);

  // Lightweight polling (8s, active tab only) ONLY while a forecast job is running
  useEffect(() => {
    if (runPhase !== "queued" && runPhase !== "in_progress") return;
    let active = true;

    const pollStatus = async () => {
      if (!active || document.visibilityState !== "visible") return;
      try {
        const { data: json } = await apiClient.get<ForecastStatusResponse>(
          "/api/forecasts/status"
        );
        const run = json.data?.run;
        if (!active || !run) return;

        // If user just clicked Run, ignore an older completed run while GitHub registers the new job
        const runCreatedMs = new Date(run.createdAt).getTime();
        if (
          requestedAtRef.current > 0 &&
          run.status === "completed" &&
          runCreatedMs < requestedAtRef.current - 15_000
        ) {
          return;
        }

        if (run.status === "queued") {
          setRunPhase("queued");
        } else if (run.status === "in_progress") {
          setRunPhase("in_progress");
        } else if (run.status === "completed") {
          requestedAtRef.current = 0;
          if (run.conclusion === "success") {
            setRunPhase("success");
            toast.success("Prediksi stok selesai! Daftar diperbarui otomatis.");
            void loadForecasts();
          } else {
            setRunPhase("failed");
            setRunError(
              "Proses prediksi AI berhenti sebelum selesai. Silakan coba jalankan ulang."
            );
          }
        }
      } catch {
        // retry on next tick
      }
    };

    const intervalId = window.setInterval(() => {
      void pollStatus();
    }, 8_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void pollStatus();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [runPhase, loadForecasts]);

  useEffect(() => {
    let active = true;
    void fetchForecasts()
      .then((result) => {
        if (!active) return;
        setForecasts(result.data);
        setForecastDate(result.forecastDate);
        setUnavailableProducts(result.unavailableProducts);
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Terjadi kesalahan saat memuat hasil prediksi stok."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchForecasts]);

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

  const filteredUnavailableProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("id");
    if (statusFilter) return [];
    return unavailableProducts.filter(
      (product) =>
        !normalizedQuery ||
        product.name.toLocaleLowerCase("id").includes(normalizedQuery) ||
        product.sku.toLocaleLowerCase("id").includes(normalizedQuery)
    );
  }, [query, statusFilter, unavailableProducts]);

  const restockCount = forecasts.filter((forecast) => forecast.saranRestock > 0).length;
  const criticalCount = forecasts.filter(
    (forecast) => forecast.status === "KRITIS"
  ).length;
  const skuOptions = useMemo(
    () => [
      ...forecasts.map((f) => ({
        productId: f.productId,
        sku: f.products.sku,
        name: f.products.name,
        unit: f.products.unit,
        status: f.status,
      })),
      ...unavailableProducts.map((p) => ({
        productId: p.id,
        sku: p.sku,
        name: p.name,
        unit: p.unit,
      })),
    ],
    [forecasts, unavailableProducts]
  );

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
              Pembaruan terakhir: {formatForecastDate(forecastDate)}
            </p>
          )}
        </div>
        <div className="flex w-full md:w-auto flex-wrap gap-2">
          {isOwner && (
            <Button
              onClick={requestForecastRun}
              disabled={
                dispatching ||
                runPhase === "queued" ||
                runPhase === "in_progress"
              }
              className="min-h-11 flex-1 md:flex-none"
              aria-label="Jalankan prediksi stok untuk semua produk"
            >
              {dispatching ||
              runPhase === "queued" ||
              runPhase === "in_progress" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
              {dispatching
                ? "Mengirim..."
                : runPhase === "queued"
                  ? "Menunggu Antrian..."
                  : runPhase === "in_progress"
                    ? "Menghitung AI..."
                    : "Jalankan Prediksi"}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={loadForecasts}
            disabled={loading}
            className="min-h-11 flex-1 md:flex-none"
            aria-label="Segarkan hasil prediksi"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Segarkan
          </Button>
        </div>
      </div>

      {(runPhase === "queued" || runPhase === "in_progress") && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary-subtle p-4 text-sm text-heading"
        >
          <div className="flex items-center gap-3">
            <Loader2
              className="h-4 w-4 shrink-0 animate-spin text-primary"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-primary">
                {runPhase === "queued"
                  ? "Menunggu antrian proses prediksi AI..."
                  : "Sedang menghitung prediksi kebutuhan stok..."}
              </p>
              <p className="text-xs text-muted-foreground">
                Hasil akan otomatis muncul di tabel ini begitu proses selesai
                (sekitar 1–3 menit). Kamu tidak perlu pindah halaman.
              </p>
            </div>
          </div>
          <Badge variant="info">
            {runPhase === "queued" ? "Antrian" : "Memproses"}
          </Badge>
        </div>
      )}

      {runPhase === "success" && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-success/30 bg-success-subtle p-4 text-sm font-medium text-success-foreground"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Prediksi stok AI selesai dijalankan dan hasil terbaru sudah
            ditampilkan di bawah.
          </span>
        </div>
      )}
      {runError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          Prediksi tidak berhasil dimulai: {runError}
        </div>
      )}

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
      ) : forecasts.length === 0 && unavailableProducts.length === 0 ? (
        <Card className="flex min-h-64 flex-col items-center justify-center p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-primary">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-semibold text-slate-900">
            Belum ada hasil prediksi
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Belum ada produk aktif untuk ditampilkan. Tambahkan produk untuk
            memulai.
          </p>
        </Card>
      ) : (
        <>
          <ForecastComboChart options={skuOptions} />

          {forecasts.length > 0 && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
              <p>
                <span className="font-semibold tabular-nums">
                  {restockCount}
                </span>{" "}
                produk disarankan untuk restok
              </p>
              <p>
                <span className="font-semibold tabular-nums">
                  {criticalCount}
                </span>{" "}
                produk berstatus kritis
              </p>
            </div>
          )}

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
              <span className="mb-1.5 block text-xs font-medium text-slate-700">
                Status
              </span>
              <FilterDropdown
                ariaLabel="Filter status prediksi"
                value={statusFilter}
                onChange={setStatusFilter}
                className="w-full"
                options={[
                  { value: "", label: "Semua Status", icon: CircleDot },
                  {
                    value: "KRITIS",
                    label: "Kritis",
                    dotClassName: "bg-red-500",
                  },
                  {
                    value: "WASPADA",
                    label: "Waspada",
                    dotClassName: "bg-slate-900",
                  },
                  {
                    value: "AMAN",
                    label: "Aman",
                    dotClassName: "bg-emerald-500",
                  },
                ]}
              />
            </div>
          </div>

          {filteredForecasts.length === 0 &&
          filteredUnavailableProducts.length === 0 ? (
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
          ) : filteredForecasts.length > 0 ? (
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
                        <p className="mt-0.5 text-xs text-slate-500">
                          Prediksi: {formatForecastDate(forecast.tanggalPrediksi)}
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
          ) : null}

          {filteredUnavailableProducts.length > 0 && (
            <Card className="overflow-hidden">
              <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Prediksi belum tersedia
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Belum ada hasil prediksi tersimpan untuk produk berikut.
                </p>
              </div>
              <ul className="divide-y divide-slate-100">
                {filteredUnavailableProducts.map((product) => (
                  <li
                    key={product.id}
                    className="flex min-w-0 items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {product.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-600">
                        {product.sku} · {product.unit}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0">
                      Belum tersedia
                    </Badge>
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

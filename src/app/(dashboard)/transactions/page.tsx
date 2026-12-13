"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Search,
  Eye,
  Ban,
  RefreshCw,
  Wallet,
  QrCode,
  Layers,
  ShoppingCart,
  PackagePlus,
  CreditCard,
  CircleDot,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { FilterDropdown } from "@/components/ui/filter-dropdown";
import { formatRupiah, formatDateTimeJakarta } from "@/lib/utils";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { useSession } from "next-auth/react";

interface TxRecord {
  id: string;
  code: string;
  type: string;
  source: string;
  payment_method: string;
  cash_received: number | null;
  change_amount: number | null;
  payment_confirmed: boolean | null;
  is_reconciled?: boolean;
  status: string;
  total: number;
  void_reason: string | null;
  created_at: string;
  users?: { name: string; username: string; role: string } | null;
  transaction_items: Array<{
    id: string;
    qty: string | number;
    unit_price: number;
    subtotal: number;
    products: { sku: string; name: string; unit: string };
  }>;
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<TxRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const { data: session } = useSession();
  const isOwner = session?.user?.role === "owner";

  const [selectedTx, setSelectedTx] = useState<TxRecord | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  const loadTx = useCallback(async () => {
    try {
      const params: Record<string, string> = {
        limit: "100",
        page: String(page),
      };
      if (q.trim()) params.q = q.trim();
      if (statusFilter) params.status = statusFilter;
      if (typeFilter) params.type = typeFilter;
      if (paymentFilter) params.paymentMethod = paymentFilter;

      const { data: json } = await apiClient.get<{
        data?: TxRecord[];
        pagination?: { totalPages?: number };
      }>("/api/transactions", { params });
      setTransactions(json.data ?? []);
      setTotalPages(json.pagination?.totalPages ?? 1);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal memuat riwayat transaksi"));
    } finally {
      setLoading(false);
    }
  }, [q, statusFilter, typeFilter, paymentFilter, page]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadTx();
    });
    return () => {
      active = false;
    };
  }, [loadTx]);

  async function handleVoid() {
    if (!selectedTx) return;
    if (voidReason.trim().length < 3) {
      toast.error("Alasan pembatalan wajib diisi minimal 3 karakter.");
      return;
    }

    setVoiding(true);
    try {
      const { data: json } = await apiClient.post<{ data: TxRecord }>(
        `/api/transactions/${selectedTx.id}/void`,
        { reason: voidReason.trim() }
      );

      toast.success("Transaksi dibatalkan (void) & stok otomatis dikembalikan.");
      window.dispatchEvent(new Event("warky:stock-updated"));
      setSelectedTx(json.data);
      setVoidReason("");
      loadTx();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal membatalkan transaksi"));
    } finally {
      setVoiding(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div>
          <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
            Riwayat Transaksi
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Catatan transaksi bersifat append-only. Pembatalan dilakukan melalui
            mekanisme Void/Reversal.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadTx}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Segarkan
        </Button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap md:items-center md:gap-3">
        <div className="relative col-span-2 md:flex-1 md:min-w-[220px] md:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            placeholder="Cari kode transaksi, SKU, atau nama barang..."
            className="pl-9"
            value={q}
            onChange={(e) => {
              setPage(1);
              setQ(e.target.value);
            }}
          />
        </div>
        <FilterDropdown
          ariaLabel="Filter jenis transaksi"
          value={typeFilter}
          onChange={(val) => {
            setPage(1);
            setTypeFilter(val);
          }}
          options={[
            { value: "", label: "Semua Jenis", icon: Layers },
            {
              value: "sale",
              label: "Penjualan",
              icon: ShoppingCart,
              iconClassName: "text-primary",
            },
            {
              value: "purchase",
              label: "Kulakan",
              icon: PackagePlus,
              iconClassName: "text-sky-600",
            },
          ]}
        />
        <FilterDropdown
          ariaLabel="Filter status transaksi"
          value={statusFilter}
          onChange={(val) => {
            setPage(1);
            setStatusFilter(val);
          }}
          options={[
            { value: "", label: "Semua Status", icon: CircleDot },
            {
              value: "completed",
              label: "Selesai",
              dotClassName: "bg-emerald-500",
            },
            {
              value: "void",
              label: "Void",
              dotClassName: "bg-red-500",
            },
          ]}
        />
        <FilterDropdown
          ariaLabel="Filter metode pembayaran"
          value={paymentFilter}
          onChange={(val) => {
            setPage(1);
            setPaymentFilter(val);
          }}
          options={[
            { value: "", label: "Semua Metode", icon: CreditCard },
            {
              value: "CASH",
              label: "Tunai",
              icon: Wallet,
              iconClassName: "text-emerald-600",
            },
            {
              value: "QRIS",
              label: "QRIS",
              icon: QrCode,
              iconClassName: "text-sky-600",
            },
          ]}
        />
      </div>

      {/* Table */}
      <Card className="overflow-hidden">
        {/* Mobile Transaction Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Memuat transaksi...
            </div>
          ) : transactions.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Tidak ada transaksi yang cocok.
            </div>
          ) : (
            transactions.map((tx) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => {
                  setSelectedTx(tx);
                  setVoidReason("");
                }}
                className="w-full p-3.5 text-left transition-colors active:bg-slate-50 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-mono text-xs font-semibold text-slate-900">
                      {tx.code}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDateTimeJakarta(tx.created_at)}
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-slate-900 tabular-nums shrink-0">
                    {formatRupiah(tx.total)}
                  </span>
                </div>

                {tx.transaction_items.length > 0 && (
                  <p className="truncate text-xs text-slate-600">
                    {tx.transaction_items
                      .map((i) => `${i.products.name} (${Number(i.qty)})`)
                      .join(", ")}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={tx.type === "purchase" ? "info" : "default"}>
                    {tx.type === "purchase" ? "Kulakan" : "Penjualan"}
                  </Badge>
                  {tx.payment_method === "CASH" ? (
                    <Badge variant="success">
                      <Wallet className="h-3 w-3" />
                      Tunai
                    </Badge>
                  ) : tx.payment_method === "QRIS" ? (
                    <Badge variant="info">
                      <QrCode className="h-3 w-3" />
                      QRIS
                    </Badge>
                  ) : null}
                  <Badge variant={tx.status === "void" ? "danger" : "success"}>
                    {tx.status === "void" ? "Void" : "Selesai"}
                  </Badge>
                </div>
              </button>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">Kode &amp; Waktu</th>
                <th className="px-4 py-3 font-medium">Jenis</th>
                <th className="px-4 py-3 font-medium">Kanal</th>
                <th className="px-4 py-3 font-medium">Metode Pembayaran</th>
                <th className="px-4 py-3 font-medium">Item</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Total</th>
                <th className="px-4 py-3 text-right font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Memuat transaksi...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    Tidak ada transaksi yang cocok.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/80 cursor-pointer"
                    onClick={() => {
                      setSelectedTx(tx);
                      setVoidReason("");
                    }}
                  >
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold text-slate-900">
                        {tx.code}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatDateTimeJakarta(tx.created_at)}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <Badge variant={tx.type === "purchase" ? "info" : "default"}>
                        {tx.type === "purchase" ? "Kulakan" : "Penjualan"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {tx.source === "walk-in" ? "Walk-in (Toko)" : tx.source}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {tx.payment_method === "CASH" ? (
                        <Badge variant="success"><Wallet className="h-3 w-3" />Tunai</Badge>
                      ) : tx.payment_method === "QRIS" ? (
                        <Badge variant="info"><QrCode className="h-3 w-3" />QRIS</Badge>
                      ) : (
                        "Tidak tersedia"
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-[200px] truncate">
                      {tx.transaction_items
                        .map((i) => `${i.products.name} (${Number(i.qty)})`)
                        .join(", ")}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={tx.status === "void" ? "danger" : "success"}
                      >
                        {tx.status === "void" ? "Void" : "Selesai"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(tx.total)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="icon" variant="ghost">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <div className="flex items-center justify-between md:justify-end gap-3 text-xs md:text-sm text-slate-600">
        <span>Halaman {page} dari {totalPages}</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPage((current) => Math.max(1, current - 1))}
          disabled={page <= 1 || loading}
        >
          Sebelumnya
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
          disabled={page >= totalPages || loading}
        >
          Berikutnya
        </Button>
      </div>

      {/* Transaction Detail & Void Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedTx)}
        onClose={() => setSelectedTx(null)}
        title={selectedTx ? `Detail Transaksi ${selectedTx.code}` : ""}
        description={
          selectedTx
            ? `${formatDateTimeJakarta(selectedTx.created_at)} · Kasir: ${
                selectedTx.users?.name ?? "Sistem/Historis"
              }`
            : ""
        }
      >
        {selectedTx && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={selectedTx.status === "void" ? "danger" : "success"}
              >
                {selectedTx.status === "void" ? "Dibatalkan (Void)" : "Selesai"}
              </Badge>
              <Badge variant="outline">{selectedTx.source}</Badge>
              <Badge variant="outline">
                {selectedTx.payment_method === "CASH"
                  ? "Tunai"
                  : selectedTx.payment_method === "QRIS"
                  ? "QRIS"
                  : "Tidak tersedia"}
              </Badge>
            </div>

            {selectedTx.void_reason && (
              <div className="rounded-xl border border-danger/20 bg-danger-subtle p-3 text-xs text-danger-foreground">
                <strong>Alasan Void:</strong> {selectedTx.void_reason}
              </div>
            )}

            {selectedTx.payment_method === "CASH" && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p>
                  Uang diterima:{" "}
                  {selectedTx.cash_received == null
                    ? "Tidak tersedia"
                    : formatRupiah(selectedTx.cash_received)}
                </p>
                <p>
                  Kembalian:{" "}
                  {selectedTx.change_amount == null
                    ? "Tidak tersedia"
                    : formatRupiah(selectedTx.change_amount)}
                </p>
              </div>
            )}
            {selectedTx.payment_method === "QRIS" && (
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm">
                <p>
                  Konfirmasi manual kasir:{" "}
                  {selectedTx.payment_confirmed === true
                    ? "Dikonfirmasi"
                    : selectedTx.payment_confirmed === false
                    ? "Belum dikonfirmasi"
                    : "Tidak tersedia"}
                </p>
                {isOwner && (
                  <p>
                    Rekonsiliasi Owner:{" "}
                    {selectedTx.is_reconciled === undefined
                      ? "Tidak tersedia"
                      : selectedTx.is_reconciled
                      ? "Sudah direkonsiliasi"
                      : "Belum direkonsiliasi"}
                  </p>
                )}
              </div>
            )}

            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4">
              {selectedTx.transaction_items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-3 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.products.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      {item.products.sku} · {Number(item.qty)}{" "}
                      {item.products.unit} × {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between py-3 font-bold">
                <span>Total</span>
                <span className="font-mono text-base text-primary tabular-nums">
                  {formatRupiah(selectedTx.total)}
                </span>
              </div>
            </div>

            {isOwner && selectedTx.type === "sale" && selectedTx.status === "completed" && (
              <div className="rounded-2xl border border-red-200/80 bg-red-50/40 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-red-700">
                  <Ban className="h-4 w-4" />
                  Batalkan Transaksi (Void &amp; Kembalikan Stok)
                </div>
                <div>
                  <Label htmlFor="voidReason">Alasan Pembatalan (Wajib)</Label>
                  <Input
                    id="voidReason"
                    placeholder="Contoh: Pembeli batal / salah input qty"
                    value={voidReason}
                    onChange={(e) => setVoidReason(e.target.value)}
                  />
                </div>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={voiding}
                  onClick={handleVoid}
                >
                  {voiding ? "Memproses Void..." : "Konfirmasi Void Transaksi"}
                </Button>
              </div>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

"use client";

import { useEffect, useState, useCallback } from "react";
import {
  PackagePlus,
  ClipboardCheck,
  Plus,
  Minus,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ProductColorBadge } from "@/components/ui/product-icon";
import { ProductCombobox } from "@/components/ui/product-combobox";
import { formatDateTimeJakarta, formatRupiah } from "@/lib/utils";
import type { ProductDTO, SupplierDTO } from "@/types";

interface MovementRecord {
  id: string;
  type: "sale" | "purchase" | "adjustment" | "void";
  qty_delta: string | number;
  reason: string | null;
  created_at: string;
  products: { sku: string; name: string; unit: string; icon: string; color: string };
  users?: { name: string; username: string } | null;
}

export default function StockPage() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierDTO[]>([]);
  const [movements, setMovements] = useState<MovementRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("");

  // Stock In (Kulakan) Bottom Sheet
  const [stockInOpen, setStockInOpen] = useState(false);
  const [supplierId, setSupplierId] = useState("");
  const [stockInNote, setStockInNote] = useState("");
  const [stockInItems, setStockInItems] = useState<
    Array<{ product_id: string; qty: string; cost_price: string }>
  >([]);
  const [saving, setSaving] = useState(false);

  // Opname Bottom Sheet
  const [opnameOpen, setOpnameOpen] = useState(false);
  const [opnameProductId, setOpnameProductId] = useState("");
  const [physicalStock, setPhysicalStock] = useState("0");
  const [opnameReason, setOpnameReason] = useState("");

  const loadData = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.set("type", typeFilter);

      const [pRes, sRes, mRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/suppliers", { cache: "no-store" }),
        fetch(`/api/stock/movements?${params.toString()}`, { cache: "no-store" }),
      ]);
      if (pRes.ok) {
        const j = await pRes.json();
        setProducts(j.data ?? []);
      }
      if (sRes.ok) {
        const j = await sRes.json();
        setSuppliers(j.data ?? []);
      }
      if (mRes.ok) {
        const j = await mRes.json();
        setMovements(j.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [typeFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openStockIn() {
    setSupplierId(suppliers[0]?.id ?? "");
    setStockInNote("");
    const first = products[0];
    setStockInItems(
      first
        ? [
            {
              product_id: first.id,
              qty: "10",
              cost_price: String(first.cost_price),
            },
          ]
        : []
    );
    setStockInOpen(true);
  }

  function openOpname() {
    const first = products[0];
    if (first) {
      setOpnameProductId(first.id);
      setPhysicalStock(String(first.current_stock));
    }
    setOpnameReason("");
    setOpnameOpen(true);
  }

  async function submitStockIn(e: React.FormEvent) {
    e.preventDefault();
    if (stockInItems.length === 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/stock/in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplier_id: supplierId || null,
          note: stockInNote.trim() || undefined,
          items: stockInItems.map((i) => ({
            product_id: i.product_id,
            qty: Number(i.qty),
            cost_price: Number(i.cost_price),
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal mencatat barang masuk");
        return;
      }
      toast.success("Barang masuk (kulakan) berhasil dicatat!");
      window.dispatchEvent(new Event("warky:stock-updated"));
      setStockInOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function submitOpname(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/stock/opname", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: opnameProductId,
          physical_stock: Number(physicalStock),
          reason: opnameReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal menyimpan opname stok");
        return;
      }
      toast.success("Opname stok tersimpan & tercatat di Audit Trail.");
      window.dispatchEvent(new Event("warky:stock-updated"));
      setOpnameOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  const selectedOpnameProduct = products.find((p) => p.id === opnameProductId);
  const opnameDelta = selectedOpnameProduct
    ? Number(physicalStock || 0) - selectedOpnameProduct.current_stock
    : 0;

  const badgeByType: Record<
    string,
    { label: string; variant: "success" | "danger" | "warning" | "info" }
  > = {
    purchase: { label: "Masuk (Kulakan)", variant: "success" },
    sale: { label: "Keluar (Penjualan)", variant: "danger" },
    void: { label: "Pembatalan", variant: "info" },
    adjustment: { label: "Opname", variant: "warning" },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div>
          <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
            Barang Masuk (Kulakan) &amp; Opname Stok
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Catat restok dari agen/supplier, sesuaikan stok fisik dengan alasan
            wajib, dan pantau riwayat mutasi.
          </p>
        </div>

        <div className="flex w-full md:w-auto items-center gap-2">
          <Button variant="outline" size="sm" onClick={openOpname} className="flex-1 md:flex-none">
            <ClipboardCheck className="h-4 w-4" />
            Opname Stok
          </Button>
          <Button size="sm" onClick={openStockIn} className="flex-1 md:flex-none">
            <PackagePlus className="h-4 w-4" />
            Catat Kulakan
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex w-full md:w-auto items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
          {[
            { value: "", label: "Semua Mutasi" },
            { value: "purchase", label: "Masuk" },
            { value: "sale", label: "Keluar" },
            { value: "void", label: "Pembatalan" },
            { value: "adjustment", label: "Opname" },
          ].map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setTypeFilter(f.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                typeFilter === f.value
                  ? "bg-primary text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" onClick={loadData}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Segarkan
        </Button>
      </div>

      {/* Movements Table */}
      <Card className="overflow-hidden">
        {/* Mobile Stock Movement Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Memuat riwayat mutasi stok...
            </div>
          ) : movements.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Belum ada riwayat mutasi stok.
            </div>
          ) : (
            movements.map((m) => {
              const delta = Number(m.qty_delta);
              const badge = badgeByType[m.type] ?? {
                label: m.type,
                variant: "default" as const,
              };
              return (
                <div key={m.id} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ProductColorBadge
                        icon={m.products.icon}
                        color={m.products.color}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {m.products.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {m.products.sku}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                        delta > 0
                          ? "text-emerald-600"
                          : delta < 0
                          ? "text-red-600"
                          : "text-slate-500"
                      }`}
                    >
                      {delta > 0 ? `+${delta}` : delta} {m.products.unit}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTimeJakarta(m.created_at)} ·{" "}
                      {m.users?.name ?? "Sistem"}
                    </span>
                  </div>

                  {m.reason && (
                    <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">
                      {m.reason}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">Produk</th>
                <th className="px-4 py-3 font-medium">Jenis Mutasi</th>
                <th className="px-4 py-3 text-right font-medium">Perubahan</th>
                <th className="px-4 py-3 font-medium">Alasan / Keterangan</th>
                <th className="px-4 py-3 font-medium">Petugas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Memuat riwayat mutasi stok...
                  </td>
                </tr>
              ) : movements.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Belum ada riwayat mutasi stok.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const delta = Number(m.qty_delta);
                  const badge = badgeByType[m.type] ?? {
                    label: m.type,
                    variant: "default" as const,
                  };
                  return (
                    <tr key={m.id}>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTimeJakarta(m.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <ProductColorBadge
                            icon={m.products.icon}
                            color={m.products.color}
                            size="sm"
                          />
                          <div>
                            <p className="text-xs font-semibold text-slate-900">
                              {m.products.name}
                            </p>
                            <p className="font-mono text-[11px] text-slate-400">
                              {m.products.sku}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono text-xs font-bold tabular-nums ${
                          delta > 0
                            ? "text-emerald-600"
                            : delta < 0
                            ? "text-red-600"
                            : "text-slate-500"
                        }`}
                      >
                        {delta > 0 ? `+${delta}` : delta} {m.products.unit}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                        {m.reason || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {m.users?.name ?? "Sistem"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Kulakan (Stock IN) Bottom Sheet */}
      <BottomSheet
        open={stockInOpen}
        onClose={() => setStockInOpen(false)}
        title="Catat Barang Masuk (Kulakan)"
        description="Stok produk otomatis bertambah dan transaksi kulakan tercatat secara atomik."
        hideCloseButton
      >
        <form onSubmit={submitStockIn} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="supplier">Supplier / Agen</Label>
              <select
                id="supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="">-- Supplier Umum --</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="stockInNote">Catatan (Opsional)</Label>
              <Input
                id="stockInNote"
                placeholder="Contoh: Nota #102 dari Agen LPG"
                value={stockInNote}
                onChange={(e) => setStockInNote(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="mb-0">Daftar Barang Masuk</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const p = products[0];
                  if (!p) return;
                  setStockInItems([
                    ...stockInItems,
                    {
                      product_id: p.id,
                      qty: "5",
                      cost_price: String(p.cost_price),
                    },
                  ]);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah Baris
              </Button>
            </div>

            {stockInItems.map((row, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <Label>Produk</Label>
                    <ProductCombobox
                      products={products}
                      value={row.product_id}
                      compact
                      onChange={(productId) => {
                        const prod = products.find((p) => p.id === productId);
                        const next = [...stockInItems];
                        next[idx] = {
                          ...row,
                          product_id: productId,
                          cost_price: String(prod?.cost_price ?? 0),
                        };
                        setStockInItems(next);
                      }}
                    />
                  </div>
                  <div className="pt-5">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setStockInItems(stockInItems.filter((_, i) => i !== idx))
                      }
                      aria-label="Hapus baris"
                    >
                      <Trash2 className="h-4 w-4 text-red-500" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label>Qty Masuk</Label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...stockInItems];
                          const current = Math.max(1, Number(row.qty || 1) - 1);
                          next[idx] = { ...row, qty: String(current) };
                          setStockInItems(next);
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card text-heading transition-colors hover:bg-hover-surface"
                        aria-label="Kurangi jumlah masuk"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <Input
                        type="number"
                        min={1}
                        className="h-10 text-center font-mono font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        value={row.qty}
                        onChange={(e) => {
                          const next = [...stockInItems];
                          next[idx] = { ...row, qty: e.target.value };
                          setStockInItems(next);
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...stockInItems];
                          const current = Math.max(1, Number(row.qty || 0) + 1);
                          next[idx] = { ...row, qty: String(current) };
                          setStockInItems(next);
                        }}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card text-heading transition-colors hover:bg-hover-surface"
                        aria-label="Tambah jumlah masuk"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <Label>Harga Beli (Rp)</Label>
                    <Input
                      type="number"
                      min={0}
                      className="h-10 font-mono text-sm [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      value={row.cost_price}
                      onChange={(e) => {
                        const next = [...stockInItems];
                        next[idx] = { ...row, cost_price: e.target.value };
                        setStockInItems(next);
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">
              Estimasi Total Kulakan:{" "}
              <strong className="font-mono text-slate-900">
                {formatRupiah(
                  stockInItems.reduce(
                    (s, i) => s + Number(i.qty || 0) * Number(i.cost_price || 0),
                    0
                  )
                )}
              </strong>
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStockInOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Barang Masuk"}
              </Button>
            </div>
          </div>
        </form>
      </BottomSheet>

      {/* Opname Stok Bottom Sheet */}
      <BottomSheet
        open={opnameOpen}
        onClose={() => setOpnameOpen(false)}
        title="Opname Stok Fisik"
        description="Sesuaikan stok sistem dengan hasil hitung fisik di toko. Alasan perubahan wajib diisi."
        hideCloseButton
      >
        <form onSubmit={submitOpname} className="space-y-4">
          <div>
            <Label>Pilih Barang</Label>
            <ProductCombobox
              products={products}
              value={opnameProductId}
              onChange={(productId) => {
                setOpnameProductId(productId);
                const p = products.find((x) => x.id === productId);
                if (p) setPhysicalStock(String(p.current_stock));
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 items-center rounded-2xl border border-border bg-secondary/50 p-4 text-center">
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Stok Sistem
              </p>
              <p className="mt-1 font-mono text-xl font-bold text-heading tabular-nums">
                {selectedOpnameProduct?.current_stock ?? 0}
              </p>
              {selectedOpnameProduct && (
                <p className="text-[11px] text-muted-foreground">
                  {selectedOpnameProduct.unit}
                </p>
              )}
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Stok Fisik
              </p>
              <div className="mt-1.5 flex items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPhysicalStock((prev) =>
                      String(Math.max(0, Number(prev || 0) - 1))
                    )
                  }
                  disabled={Number(physicalStock || 0) <= 0}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card text-heading transition-colors hover:bg-hover-surface disabled:opacity-40"
                  aria-label="Kurangi stok fisik"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <Input
                  type="number"
                  min={0}
                  required
                  className="h-10 w-20 text-center font-mono text-base font-bold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  value={physicalStock}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      setPhysicalStock("");
                      return;
                    }
                    const num = Math.max(0, Math.floor(Number(raw)));
                    setPhysicalStock(Number.isNaN(num) ? "0" : String(num));
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setPhysicalStock((prev) =>
                      String(Math.max(0, Number(prev || 0) + 1))
                    )
                  }
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-input bg-card text-heading transition-colors hover:bg-hover-surface"
                  aria-label="Tambah stok fisik"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-medium text-muted-foreground">
                Selisih
              </p>
              <p
                className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                  opnameDelta > 0
                    ? "text-emerald-600"
                    : opnameDelta < 0
                    ? "text-red-600"
                    : "text-muted-foreground"
                }`}
              >
                {opnameDelta > 0 ? `+${opnameDelta}` : opnameDelta}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {opnameDelta === 0
                  ? "Sesuai"
                  : opnameDelta > 0
                  ? "Bertambah"
                  : "Berkurang"}
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="opnameReason">Alasan Opname (Wajib)</Label>
            <Input
              id="opnameReason"
              required
              minLength={5}
              placeholder="Contoh: Hitung fisik akhir minggu, 1 galon bocor / rusak"
              value={opnameReason}
              onChange={(e) => setOpnameReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpnameOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Opname Stok"}
            </Button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}

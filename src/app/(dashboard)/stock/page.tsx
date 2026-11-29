"use client";

import { useEffect, useState, useCallback } from "react";
import {
  PackagePlus,
  ClipboardCheck,
  Plus,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ProductColorBadge } from "@/components/ui/product-icon";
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
    setLoading(true);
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
    purchase: { label: "IN (Kulakan)", variant: "success" },
    sale: { label: "OUT (Penjualan)", variant: "danger" },
    void: { label: "REVERSAL (Void)", variant: "info" },
    adjustment: { label: "OPNAME", variant: "warning" },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Barang Masuk (Kulakan) &amp; Opname Stok
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Catat restok dari agen/supplier, sesuaikan stok fisik dengan alasan
            wajib, dan pantau riwayat mutasi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={openOpname}>
            <ClipboardCheck className="h-4 w-4" />
            Opname Stok
          </Button>
          <Button size="sm" onClick={openStockIn}>
            <PackagePlus className="h-4 w-4" />
            Catat Kulakan (IN)
          </Button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { value: "", label: "Semua Mutasi" },
            { value: "purchase", label: "Masuk (IN)" },
            { value: "sale", label: "Keluar (OUT)" },
            { value: "void", label: "Reversal (Void)" },
            { value: "adjustment", label: "Opname" },
          ].map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setTypeFilter(f.value)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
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
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">Produk</th>
                <th className="px-4 py-3 font-medium">Jenis Mutasi</th>
                <th className="px-4 py-3 text-right font-medium">Delta</th>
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
                className="grid grid-cols-12 gap-2 items-end rounded-xl border border-slate-200 bg-slate-50/70 p-3"
              >
                <div className="col-span-6">
                  <Label>Produk</Label>
                  <select
                    value={row.product_id}
                    onChange={(e) => {
                      const prod = products.find((p) => p.id === e.target.value);
                      const next = [...stockInItems];
                      next[idx] = {
                        ...row,
                        product_id: e.target.value,
                        cost_price: String(prod?.cost_price ?? 0),
                      };
                      setStockInItems(next);
                    }}
                    className="flex h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stok: {p.current_stock})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <Label>Qty</Label>
                  <Input
                    type="number"
                    min={1}
                    className="h-9 text-xs"
                    value={row.qty}
                    onChange={(e) => {
                      const next = [...stockInItems];
                      next[idx] = { ...row, qty: e.target.value };
                      setStockInItems(next);
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <Label>Harga Beli</Label>
                  <Input
                    type="number"
                    min={0}
                    className="h-9 text-xs"
                    value={row.cost_price}
                    onChange={(e) => {
                      const next = [...stockInItems];
                      next[idx] = { ...row, cost_price: e.target.value };
                      setStockInItems(next);
                    }}
                  />
                </div>
                <div className="col-span-1 flex justify-end">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() =>
                      setStockInItems(stockInItems.filter((_, i) => i !== idx))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  </Button>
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
      >
        <form onSubmit={submitOpname} className="space-y-4">
          <div>
            <Label htmlFor="opnameProduct">Pilih Barang</Label>
            <select
              id="opnameProduct"
              value={opnameProductId}
              onChange={(e) => {
                setOpnameProductId(e.target.value);
                const p = products.find((x) => x.id === e.target.value);
                if (p) setPhysicalStock(String(p.current_stock));
              }}
              className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku}) — Stok sistem: {p.current_stock} {p.unit}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
            <div>
              <p className="text-[11px] text-slate-500">Stok Sistem</p>
              <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {selectedOpnameProduct?.current_stock ?? 0}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Stok Fisik</p>
              <Input
                type="number"
                min={0}
                required
                className="mt-1 text-center font-mono font-bold"
                value={physicalStock}
                onChange={(e) => setPhysicalStock(e.target.value)}
              />
            </div>
            <div>
              <p className="text-[11px] text-slate-500">Selisih (Delta)</p>
              <p
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  opnameDelta > 0
                    ? "text-emerald-600"
                    : opnameDelta < 0
                    ? "text-red-600"
                    : "text-slate-500"
                }`}
              >
                {opnameDelta > 0 ? `+${opnameDelta}` : opnameDelta}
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

"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Truck,
  Plus,
  Pencil,
  Phone,
  Clock,
  CalendarDays,
  RotateCcw,
  Archive,
  Package,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import type { CategoryDTO, ProductDTO } from "@/types";

interface SupplierWithProducts {
  id: string;
  name: string;
  contact: string | null;
  lead_time_days: number;
  delivery_days: string | null;
  notes: string | null;
  is_active: boolean;
  product_suppliers: Array<{
    product_id: string;
    is_primary: boolean;
    products: {
      id: string;
      sku: string;
      name: string;
      unit: string;
    };
  }>;
}

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<SupplierWithProducts[]>([]);
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInactive, setShowInactive] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierWithProducts | null>(null);
  const [saving, setSaving] = useState(false);

  // Quick Add / Manage Supplied Products Sheet
  const [productSheetSupplier, setProductSheetSupplier] =
    useState<SupplierWithProducts | null>(null);
  const [quickProductIds, setQuickProductIds] = useState<string[]>([]);
  const [quickProductQuery, setQuickProductQuery] = useState("");
  const [savingProducts, setSavingProducts] = useState(false);
  const [quickSheetTab, setQuickSheetTab] = useState<"select" | "create">("select");
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [newProdForm, setNewProdForm] = useState({
    sku: "",
    name: "",
    category_id: "",
    unit: "pcs",
    cost_price: "0",
    sell_price: "0",
    current_stock: "0",
    min_stock: "5",
  });

  const [formProductQuery, setFormProductQuery] = useState("");

  const [form, setForm] = useState({
    name: "",
    contact: "",
    lead_time_days: "1",
    delivery_days: "",
    notes: "",
    product_ids: [] as string[],
  });

  const loadData = useCallback(async () => {
    try {
      const [sRes, pRes, cRes] = await Promise.all([
        fetch(`/api/suppliers?includeInactive=${showInactive}`, {
          cache: "no-store",
        }),
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        const j = await sRes.json();
        setSuppliers(j.data ?? []);
      }
      if (pRes.ok) {
        const j = await pRes.json();
        setProducts(j.data ?? []);
      }
      if (cRes.ok) {
        const j = await cRes.json();
        setCategories(j.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [showInactive]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function openCreate() {
    setEditing(null);
    setFormProductQuery("");
    setForm({
      name: "",
      contact: "",
      lead_time_days: "1",
      delivery_days: "",
      notes: "",
      product_ids: [],
    });
    setSheetOpen(true);
  }

  function openEdit(s: SupplierWithProducts) {
    setEditing(s);
    setFormProductQuery("");
    setForm({
      name: s.name,
      contact: s.contact ?? "",
      lead_time_days: String(s.lead_time_days),
      delivery_days: s.delivery_days ?? "",
      notes: s.notes ?? "",
      product_ids: s.product_suppliers.map((ps) => ps.product_id),
    });
    setSheetOpen(true);
  }

  function openQuickProducts(s: SupplierWithProducts) {
    setProductSheetSupplier(s);
    setQuickProductIds(s.product_suppliers.map((ps) => ps.product_id));
    setQuickProductQuery("");
    setQuickSheetTab("select");
    setNewProdForm({
      sku: "",
      name: "",
      category_id: categories[0]?.id ?? "",
      unit: "pcs",
      cost_price: "0",
      sell_price: "0",
      current_stock: "0",
      min_stock: "5",
    });
  }

  async function createAndLinkProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!productSheetSupplier) return;
    setCreatingProduct(true);
    try {
      const selectedCat = categories.find((c) => c.id === newProdForm.category_id);
      const createRes = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: newProdForm.sku,
          name: newProdForm.name,
          category_id: newProdForm.category_id,
          unit: newProdForm.unit,
          cost_price: Number(newProdForm.cost_price),
          sell_price: Number(newProdForm.sell_price),
          current_stock: Number(newProdForm.current_stock),
          min_stock: Number(newProdForm.min_stock),
          icon: selectedCat?.icon ?? "package",
          color: selectedCat?.color ?? "#0F766E",
        }),
      });
      const createJson = await createRes.json();
      if (!createRes.ok) {
        toast.error(createJson.error ?? "Gagal membuat produk baru");
        return;
      }

      const createdId = createJson.data?.id as string | undefined;
      if (!createdId) {
        toast.error("Produk dibuat tetapi ID tidak ditemukan");
        return;
      }

      const nextIds = Array.from(new Set([...quickProductIds, createdId]));
      const linkRes = await fetch(`/api/suppliers/${productSheetSupplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_ids: nextIds }),
      });
      if (!linkRes.ok) {
        const linkJson = await linkRes.json();
        toast.error(
          linkJson.error ?? "Produk dibuat, tapi gagal ditautkan ke supplier"
        );
        return;
      }

      setQuickProductIds(nextIds);
      toast.success(
        `${newProdForm.name} dibuat & ditambahkan ke ${productSheetSupplier.name}`
      );
      setNewProdForm({
        sku: "",
        name: "",
        category_id: categories[0]?.id ?? "",
        unit: "pcs",
        cost_price: "0",
        sell_price: "0",
        current_stock: "0",
        min_stock: "5",
      });
      setQuickSheetTab("select");
      await loadData();
    } finally {
      setCreatingProduct(false);
    }
  }

  function toggleQuickProduct(productId: string) {
    setQuickProductIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  }

  async function saveQuickProducts(e: React.FormEvent) {
    e.preventDefault();
    if (!productSheetSupplier) return;
    setSavingProducts(true);
    try {
      const res = await fetch(`/api/suppliers/${productSheetSupplier.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_ids: quickProductIds }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal memperbarui produk pasokan");
        return;
      }
      toast.success(
        `Produk pasokan untuk ${productSheetSupplier.name} diperbarui`
      );
      setProductSheetSupplier(null);
      loadData();
    } finally {
      setSavingProducts(false);
    }
  }

  function toggleDay(day: string) {
    const currentDays = form.delivery_days
      .split(",")
      .map((d) => d.trim())
      .filter(Boolean);
    const exists = currentDays.some(
      (d) => d.toLowerCase() === day.toLowerCase()
    );
    const next = exists
      ? currentDays.filter((d) => d.toLowerCase() !== day.toLowerCase())
      : [...currentDays, day];
    setForm({ ...form, delivery_days: next.join(", ") });
  }

  function toggleProduct(productId: string) {
    setForm((prev) => ({
      ...prev,
      product_ids: prev.product_ids.includes(productId)
        ? prev.product_ids.filter((id) => id !== productId)
        : [...prev.product_ids, productId],
    }));
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/suppliers/${editing.id}` : "/api/suppliers";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          contact: form.contact || null,
          lead_time_days: Number(form.lead_time_days),
          delivery_days: form.delivery_days || null,
          notes: form.notes || null,
          product_ids: form.product_ids,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal menyimpan supplier");
        return;
      }

      toast.success(
        editing
          ? "Data supplier berhasil diperbarui"
          : "Supplier baru berhasil ditambahkan"
      );
      setSheetOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(s: SupplierWithProducts) {
    const res = await fetch(`/api/suppliers/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !s.is_active }),
    });
    if (res.ok) {
      toast.success(
        s.is_active
          ? `${s.name} dinonaktifkan`
          : `${s.name} diaktifkan kembali`
      );
      loadData();
    }
  }

  const selectedDaySet = new Set(
    form.delivery_days
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean)
  );

  const filteredFormProducts = products.filter((p) => {
    const q = formProductQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  });

  const filteredQuickProducts = products.filter((p) => {
    const q = quickProductQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div>
          <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
            Master Supplier, Lead Time &amp; Jadwal Agen
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Kelola agen pemasok Gas LPG, Air Galon, dan minuman beserta waktu
            tunggu (lead time) serta hari pengiriman.
          </p>
        </div>
        <div className="flex w-full md:w-auto items-center justify-between md:justify-end gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => setShowInactive(e.target.checked)}
              className="rounded accent-primary"
            />
            Tampilkan nonaktif
          </label>
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Supplier
          </Button>
        </div>
      </div>

      {/* Supplier Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : suppliers.length === 0 ? (
        <Card className="p-10 text-center">
          <Truck className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm text-slate-500">
            Belum ada data supplier. Klik &ldquo;Tambah Supplier&rdquo; untuk
            menambahkan agen pertama.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {suppliers.map((s) => (
            <Card
              key={s.id}
              className={`p-5 flex flex-col justify-between gap-4 ${
                !s.is_active ? "opacity-60 bg-slate-50" : ""
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 border border-orange-200/70">
                      <Truck className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        {s.name}
                        {!s.is_active && (
                          <Badge variant="outline" className="ml-2">
                            Nonaktif
                          </Badge>
                        )}
                      </h2>
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Phone className="h-3 w-3" />
                        {s.contact || "Belum ada kontak"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => openEdit(s)}
                      title="Edit supplier"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => toggleActive(s)}
                      title={s.is_active ? "Nonaktifkan" : "Aktifkan kembali"}
                    >
                      {s.is_active ? (
                        <Archive className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                      )}
                    </Button>
                  </div>
                </div>

                {/* Lead Time & Delivery Schedule Badges */}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info" className="tabular-nums">
                    <Clock className="h-3 w-3" />
                    Lead Time: {s.lead_time_days} hari
                  </Badge>
                  <Badge variant="warning">
                    <CalendarDays className="h-3 w-3" />
                    Jadwal: {s.delivery_days || "Fleksibel / Setiap Hari"}
                  </Badge>
                </div>

                {s.notes && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {s.notes}
                  </p>
                )}
              </div>

              {/* Linked Products */}
              <div className="border-t border-slate-100 pt-3 space-y-2.5">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <Package className="h-3 w-3" />
                  Produk yang Dipasok ({s.product_suppliers.length})
                </p>
                {s.product_suppliers.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Belum ada produk ditautkan.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {s.product_suppliers.map((ps) => (
                      <span
                        key={ps.product_id}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                      >
                        {ps.products.name}
                      </span>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => openQuickProducts(s)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary-subtle/50 px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Produk Pasok
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Supplier Bottom Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? "Edit Supplier & Jadwal Agen" : "Tambah Supplier Baru"}
        description="Atur lead time pengiriman dan jadwal kedatangan agen untuk membantu perencanaan restok."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="supName">Nama Supplier / Agen</Label>
              <Input
                id="supName"
                required
                placeholder="Contoh: Agen Gas LPG Maju Jaya"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="supContact">Kontak / No. WhatsApp</Label>
              <Input
                id="supContact"
                placeholder="0812-xxxx-xxxx"
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="leadTime">Lead Time (Hari)</Label>
              <Input
                id="leadTime"
                type="number"
                min={1}
                max={90}
                required
                value={form.lead_time_days}
                onChange={(e) =>
                  setForm({ ...form, lead_time_days: e.target.value })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="deliveryDays">Jadwal Pengiriman Agen</Label>
              <Input
                id="deliveryDays"
                placeholder="Contoh: Senin, Kamis atau Setiap Hari"
                value={form.delivery_days}
                onChange={(e) =>
                  setForm({ ...form, delivery_days: e.target.value })
                }
              />
            </div>
          </div>

          {/* Quick Day Picker */}
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((day) => {
              const active = selectedDaySet.has(day.toLowerCase());
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          <div>
            <Label htmlFor="supNotes">Catatan (Opsional)</Label>
            <Input
              id="supNotes"
              placeholder="Contoh: Minimal order 10 tabung, pembayaran COD"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          {/* Product-Supplier Mapping */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label className="mb-0">
                Produk yang Dipasok ({form.product_ids.length} dipilih)
              </Label>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Cari nama produk atau SKU..."
                className="h-8 bg-white pl-8 text-xs"
                value={formProductQuery}
                onChange={(e) => setFormProductQuery(e.target.value)}
              />
            </div>
            <div className="max-h-44 overflow-y-auto grid grid-cols-1 gap-1.5 sm:grid-cols-2 pr-1">
              {filteredFormProducts.map((p) => {
                const checked = form.product_ids.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs cursor-pointer transition-colors ${
                      checked
                        ? "border-primary bg-primary-subtle text-primary font-semibold"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProduct(p.id)}
                      className="rounded accent-primary"
                    />
                    <span className="truncate">{p.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSheetOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Supplier"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      {/* Quick Add / Manage Supplied Products Bottom Sheet */}
      <BottomSheet
        open={Boolean(productSheetSupplier)}
        onClose={() => setProductSheetSupplier(null)}
        title={
          productSheetSupplier
            ? `Produk Pasok · ${productSheetSupplier.name}`
            : "Tambah Produk Pasok"
        }
        description="Pilih produk yang sudah ada atau buat produk pasok baru untuk agen ini."
      >
        <div className="space-y-4">
          {/* Mode Tabs */}
          <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setQuickSheetTab("select")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                quickSheetTab === "select"
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Pilih dari Katalog ({quickProductIds.length})
            </button>
            <button
              type="button"
              onClick={() => setQuickSheetTab("create")}
              className={`flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                quickSheetTab === "create"
                  ? "bg-primary text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              Buat Produk Baru
            </button>
          </div>

          {quickSheetTab === "select" ? (
            <form onSubmit={saveQuickProducts} className="space-y-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Cari nama produk atau SKU..."
                  className="pl-9"
                  value={quickProductQuery}
                  onChange={(e) => setQuickProductQuery(e.target.value)}
                />
              </div>

              <div className="max-h-72 overflow-y-auto grid grid-cols-1 gap-2 sm:grid-cols-2 pr-1">
                {filteredQuickProducts.length === 0 ? (
                  <p className="col-span-full py-6 text-center text-xs text-slate-400">
                    Produk tidak ditemukan.
                  </p>
                ) : (
                  filteredQuickProducts.map((p) => {
                    const checked = quickProductIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs cursor-pointer transition-colors ${
                          checked
                            ? "border-primary bg-primary-subtle text-primary font-semibold"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleQuickProduct(p.id)}
                            className="rounded accent-primary shrink-0"
                          />
                          <span className="truncate">{p.name}</span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {p.sku}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setProductSheetSupplier(null)}
                >
                  Batal
                </Button>
                <Button type="submit" disabled={savingProducts}>
                  {savingProducts ? "Menyimpan..." : "Simpan Produk Pasok"}
                </Button>
              </div>
            </form>
          ) : (
            <form onSubmit={createAndLinkProduct} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="quickProdName">Nama Produk</Label>
                  <Input
                    id="quickProdName"
                    required
                    placeholder="Contoh: Gas 3kg"
                    value={newProdForm.name}
                    onChange={(e) =>
                      setNewProdForm({ ...newProdForm, name: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="quickProdSku">SKU</Label>
                  <Input
                    id="quickProdSku"
                    required
                    placeholder="Contoh: WKY-GAS-3KG"
                    value={newProdForm.sku}
                    onChange={(e) =>
                      setNewProdForm({ ...newProdForm, sku: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="quickProdCategory">Kategori</Label>
                  <select
                    id="quickProdCategory"
                    required
                    value={newProdForm.category_id}
                    onChange={(e) =>
                      setNewProdForm({
                        ...newProdForm,
                        category_id: e.target.value,
                      })
                    }
                    className="flex h-10 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm text-heading focus:outline-none focus:ring-2 focus:ring-focus"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="quickProdUnit">Satuan</Label>
                  <Input
                    id="quickProdUnit"
                    required
                    placeholder="pcs / tabung / galon / dus"
                    value={newProdForm.unit}
                    onChange={(e) =>
                      setNewProdForm({ ...newProdForm, unit: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <Label htmlFor="quickProdCost">Harga Modal (Rp)</Label>
                  <Input
                    id="quickProdCost"
                    type="number"
                    min={0}
                    required
                    value={newProdForm.cost_price}
                    onChange={(e) =>
                      setNewProdForm({
                        ...newProdForm,
                        cost_price: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="quickProdSell">Harga Jual (Rp)</Label>
                  <Input
                    id="quickProdSell"
                    type="number"
                    min={0}
                    required
                    value={newProdForm.sell_price}
                    onChange={(e) =>
                      setNewProdForm({
                        ...newProdForm,
                        sell_price: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="quickProdStock">Stok Awal</Label>
                  <Input
                    id="quickProdStock"
                    type="number"
                    min={0}
                    required
                    value={newProdForm.current_stock}
                    onChange={(e) =>
                      setNewProdForm({
                        ...newProdForm,
                        current_stock: e.target.value,
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="quickProdMin">Stok Min</Label>
                  <Input
                    id="quickProdMin"
                    type="number"
                    min={0}
                    required
                    value={newProdForm.min_stock}
                    onChange={(e) =>
                      setNewProdForm({
                        ...newProdForm,
                        min_stock: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setQuickSheetTab("select")}
                >
                  Kembali
                </Button>
                <Button type="submit" disabled={creatingProduct}>
                  {creatingProduct ? "Menyimpan..." : "Buat & Tautkan Produk"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}

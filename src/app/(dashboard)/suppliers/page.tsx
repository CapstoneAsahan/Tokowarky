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
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import type { ProductDTO } from "@/types";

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
  const [loading, setLoading] = useState(true);
  const [showInactive, setShowInactive] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierWithProducts | null>(null);
  const [saving, setSaving] = useState(false);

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
      const [sRes, pRes] = await Promise.all([
        fetch(`/api/suppliers?includeInactive=${showInactive}`, {
          cache: "no-store",
        }),
        fetch("/api/products", { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        const j = await sRes.json();
        setSuppliers(j.data ?? []);
      }
      if (pRes.ok) {
        const j = await pRes.json();
        setProducts(j.data ?? []);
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
              <div className="border-t border-slate-100 pt-3">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 mb-2">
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
            <Label className="mb-0">
              Produk yang Dipasok ({form.product_ids.length} dipilih)
            </Label>
            <div className="max-h-44 overflow-y-auto grid grid-cols-1 gap-1.5 sm:grid-cols-2 pr-1">
              {products.map((p) => {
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
    </div>
  );
}

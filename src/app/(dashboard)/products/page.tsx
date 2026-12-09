"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSession } from "next-auth/react";
import Papa from "papaparse";
import productCatalog from "@/data/product-catalog.json";
import {
  Plus,
  Search,
  Upload,
  Pencil,
  Archive,
  RotateCcw,
  Tag,
  Package,
  Download,
  ImagePlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  ProductColorBadge,
  AVAILABLE_ICONS,
  CONTRAST_COLORS,
} from "@/components/ui/product-icon";
import { formatRupiah } from "@/lib/utils";
import type { ProductDTO, CategoryDTO } from "@/types";

const PRODUCT_SUGGESTION_LIMIT = 5;

export default function ProductsPage() {
  const { data: session } = useSession();
  const isOwner = session?.user?.role === "owner";

  const [tab, setTab] = useState<"products" | "categories">("products");
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  // Product Bottom Sheet
  const [productSheetOpen, setProductSheetOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductDTO | null>(null);
  const [form, setForm] = useState({
    sku: "",
    name: "",
    category_id: "",
    unit: "pcs",
    variant: "",
    cost_price: "0",
    sell_price: "0",
    current_stock: "0",
    min_stock: "5",
    icon: "package",
    color: "#0F766E",
    image_url: "",
  });
  const [selectedCatalogProductId, setSelectedCatalogProductId] = useState<
    string | null
  >(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Category Bottom Sheet
  const [catSheetOpen, setCatSheetOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryDTO | null>(null);
  const [catForm, setCatForm] = useState({
    name: "",
    icon: "tag",
    color: "#0F766E",
  });

  // CSV Import Bottom Sheet
  const [importSheetOpen, setImportSheetOpen] = useState(false);
  const [csvRows, setCsvRows] = useState<Record<string, string>[]>([]);
  const [importing, setImporting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/products?includeArchived=${showArchived}`, {
          cache: "no-store",
        }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);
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
  }, [showArchived]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = products.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.categories?.name ?? "").toLowerCase().includes(q)
    );
  });

  const productSuggestions = useMemo(() => {
    const search = form.name.trim().toLocaleLowerCase("id");
    if (editingProduct || selectedCatalogProductId || !search) return [];

    return productCatalog
      .filter((product) => product.name.toLocaleLowerCase("id").includes(search))
      .slice(0, PRODUCT_SUGGESTION_LIMIT);
  }, [editingProduct, form.name, selectedCatalogProductId]);

  function openNewProduct() {
    setEditingProduct(null);
    setSelectedCatalogProductId(null);
    setForm({
      sku: "",
      name: "",
      category_id: categories[0]?.id ?? "",
      unit: "pcs",
      variant: "",
      cost_price: "0",
      sell_price: "0",
      current_stock: "0",
      min_stock: "5",
      icon: "package",
      color: "#0F766E",
      image_url: "",
    });
    setProductSheetOpen(true);
  }

  function openEditProduct(p: ProductDTO) {
    setEditingProduct(p);
    setSelectedCatalogProductId(null);
    setForm({
      sku: p.sku,
      name: p.name,
      category_id: p.category_id,
      unit: p.unit,
      variant: p.variant ?? "",
      cost_price: String(p.cost_price),
      sell_price: String(p.sell_price),
      current_stock: String(p.current_stock),
      min_stock: String(p.min_stock),
      icon: p.icon,
      color: p.color,
      image_url: p.image_url ?? "",
    });
    setProductSheetOpen(true);
  }

  async function compressAndUploadImage(file: File) {
    setUploadingImage(true);
    try {
      // Compress/resize image client-side (max 480px WebP) to keep app ultra-light
      const bitmap = await createImageBitmap(file);
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas tidak tersedia");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("Gagal kompres gambar"))),
          "image/webp",
          0.82
        );
      });

      const fd = new FormData();
      fd.append("file", new File([blob], "product.webp", { type: "image/webp" }));

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal mengunggah gambar");
        return;
      }

      setForm((prev) => ({ ...prev, image_url: json.url }));
      toast.success("Foto produk berhasil diunggah!");
    } catch {
      toast.error("Gagal memproses gambar. Pastikan format JPG/PNG/WebP.");
    } finally {
      setUploadingImage(false);
    }
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingProduct
        ? `/api/products/${editingProduct.id}`
        : "/api/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: form.sku,
          name: form.name,
          category_id: form.category_id,
          unit: form.unit,
          variant: form.variant || null,
          cost_price: Number(form.cost_price),
          sell_price: Number(form.sell_price),
          current_stock: editingProduct ? undefined : Number(form.current_stock),
          min_stock: Number(form.min_stock),
          icon: form.icon,
          color: form.color,
          image_url: form.image_url.trim() || null,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal menyimpan barang");
        return;
      }

      if (editingProduct) {
        toast.success("Data barang berhasil diperbarui");
      } else if (json.forecastTrigger?.status === "requested") {
        toast.success(
          "Barang berhasil ditambahkan. Prediksi stok otomatis sudah diminta."
        );
      } else {
        toast.error(
          `Barang berhasil ditambahkan, tetapi prediksi otomatis gagal dipicu: ${
            json.forecastTrigger?.error ?? "Status pemicu tidak tersedia."
          }`
        );
      }
      setProductSheetOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveOrDelete(p: ProductDTO) {
    const res = await fetch(`/api/products/${p.id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "Gagal memproses");
      return;
    }
    toast.success(json.message ?? "Berhasil diarsipkan");
    loadData();
  }

  async function handleRestore(p: ProductDTO) {
    const res = await fetch(`/api/products/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_archived: false }),
    });
    if (res.ok) {
      toast.success(`${p.name} diaktifkan kembali`);
      loadData();
    }
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingCat
        ? `/api/categories/${editingCat.id}`
        : "/api/categories";
      const method = editingCat ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(catForm),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal menyimpan kategori");
        return;
      }
      toast.success(
        editingCat ? "Kategori diperbarui" : "Kategori baru ditambahkan"
      );
      setCatSheetOpen(false);
      loadData();
    } finally {
      setSaving(false);
    }
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setCsvRows(results.data ?? []);
      },
      error: () => {
        toast.error("Gagal membaca file CSV.");
      },
    });
  }

  function downloadCsvTemplate() {
    const csv =
      "sku,name,category,unit,variant,cost_price,sell_price,current_stock,min_stock,icon,color\n" +
      "WKY-GAS-12KG,Gas LPG 12kg Biru,Gas LPG,tabung,12kg,185000,200000,4,2,flame,#EF4444\n";
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-produk-toko-warky.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submitImportCsv() {
    if (csvRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/products/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: csvRows }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Impor CSV gagal");
        return;
      }
      const importMessage = `Impor selesai: ${json.data.created} ditambahkan, ${json.data.skipped} dilewati.`;
      if (
        json.data.created > 0 &&
        json.forecastTrigger?.status === "failed"
      ) {
        toast.error(
          `${importMessage} Prediksi otomatis gagal dipicu: ${json.forecastTrigger.error}`
        );
      } else {
        toast.success(
          `${importMessage}${
            json.forecastTrigger?.status === "requested"
              ? " Prediksi otomatis sudah diminta."
              : ""
          }`
        );
      }
      setImportSheetOpen(false);
      setCsvRows([]);
      loadData();
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div>
          <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
            Master Data Barang &amp; Kategori
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Kelola katalog SKU, warna pembeda produk mirip, dan batas stok minimum.
          </p>
        </div>

        {isOwner && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setCsvRows([]);
                setImportSheetOpen(true);
              }}
            >
              <Upload className="h-3.5 w-3.5" />
              Impor CSV
            </Button>
            {tab === "products" ? (
              <Button size="sm" onClick={openNewProduct}>
                <Plus className="h-4 w-4" />
                Tambah Barang
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => {
                  setEditingCat(null);
                  setCatForm({ name: "", icon: "tag", color: "#0F766E" });
                  setCatSheetOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Tambah Kategori
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "products"
                ? "bg-primary text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Daftar Barang ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("categories")}
            className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
              tab === "categories"
                ? "bg-primary text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Tag className="h-3.5 w-3.5" />
            Kategori ({categories.length})
          </button>
        </div>

        {tab === "products" && (
          <div className="flex w-full md:w-auto flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="rounded accent-primary"
              />
              Tampilkan arsip
            </label>
            <div className="relative flex-1 min-w-[200px] md:flex-none md:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Cari SKU / nama..."
                className="pl-9 h-9"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Content */}
      {tab === "products" ? (
        <Card className="overflow-hidden">
          {/* Mobile Product Card List */}
          <div className="md:hidden divide-y divide-slate-100">
            {loading ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                Memuat daftar barang...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="px-4 py-8 text-center text-sm text-slate-400">
                Tidak ada barang ditemukan.
              </div>
            ) : (
              filteredProducts.map((p) => {
                const isLow = !p.is_archived && p.current_stock <= p.min_stock;
                return (
                  <div
                    key={p.id}
                    className={`p-3.5 space-y-2.5 ${
                      p.is_archived ? "bg-slate-50/80 opacity-65" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <ProductColorBadge
                          icon={p.icon}
                          color={p.color}
                          imageUrl={p.image_url}
                          alt={p.name}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {p.name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {p.sku} · {p.categories?.name ?? "-"}
                          </p>
                        </div>
                      </div>
                      {isOwner && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditProduct(p)}
                            title="Edit barang"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {p.is_archived ? (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleRestore(p)}
                              title="Aktifkan kembali"
                            >
                              <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                            </Button>
                          ) : (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleArchiveOrDelete(p)}
                              title="Arsipkan / Hapus aman"
                            >
                              <Archive className="h-3.5 w-3.5 text-amber-600" />
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5 text-xs">
                      <div className="flex items-center gap-3">
                        <div>
                          <span className="text-[10px] text-slate-400 block">
                            Harga Jual
                          </span>
                          <span className="font-mono font-semibold text-slate-900 tabular-nums">
                            {formatRupiah(p.sell_price)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 block">
                            Modal
                          </span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {formatRupiah(p.cost_price)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {p.is_archived && (
                          <Badge variant="outline">Arsip</Badge>
                        )}
                        <Badge
                          variant={
                            p.current_stock === 0
                              ? "danger"
                              : isLow
                              ? "warning"
                              : "success"
                          }
                          className="tabular-nums"
                        >
                          Stok {p.current_stock} / min {p.min_stock}
                        </Badge>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Product Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <th className="px-4 py-3 font-medium">Barang &amp; SKU</th>
                  <th className="px-4 py-3 font-medium">Kategori</th>
                  <th className="px-4 py-3 text-right font-medium">Modal</th>
                  <th className="px-4 py-3 text-right font-medium">Harga Jual</th>
                  <th className="px-4 py-3 text-center font-medium">Stok / Min</th>
                  {isOwner && (
                    <th className="px-4 py-3 text-right font-medium">Aksi</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Memuat daftar barang...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Tidak ada barang ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isLow = !p.is_archived && p.current_stock <= p.min_stock;
                    return (
                      <tr
                        key={p.id}
                        className={p.is_archived ? "bg-slate-50/80 opacity-65" : ""}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <ProductColorBadge
                              icon={p.icon}
                              color={p.color}
                              imageUrl={p.image_url}
                              alt={p.name}
                              size="sm"
                            />
                            <div>
                              <p className="font-semibold text-slate-900">
                                {p.name}
                                {p.is_archived && (
                                  <Badge variant="outline" className="ml-2">
                                    Arsip
                                  </Badge>
                                )}
                              </p>
                              <p className="font-mono text-xs text-slate-500">
                                {p.sku} · {p.unit}
                                {p.variant ? ` (${p.variant})` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {p.categories?.name ?? "-"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                          {formatRupiah(p.cost_price)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {formatRupiah(p.sell_price)}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge
                            variant={
                              p.current_stock === 0
                                ? "danger"
                                : isLow
                                ? "warning"
                                : "success"
                            }
                            className="tabular-nums"
                          >
                            {p.current_stock} / min {p.min_stock}
                          </Badge>
                        </td>
                        {isOwner && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => openEditProduct(p)}
                                title="Edit barang"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </Button>
                              {p.is_archived ? (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleRestore(p)}
                                  title="Aktifkan kembali"
                                >
                                  <RotateCcw className="h-3.5 w-3.5 text-emerald-600" />
                                </Button>
                              ) : (
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleArchiveOrDelete(p)}
                                  title="Arsipkan / Hapus aman"
                                >
                                  <Archive className="h-3.5 w-3.5 text-amber-600" />
                                </Button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => (
            <Card key={cat.id} className="p-5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ProductColorBadge icon={cat.icon} color={cat.color} size="md" />
                <div>
                  <p className="font-semibold text-slate-900">{cat.name}</p>
                  <p className="text-xs text-slate-500">
                    {cat._count?.products ?? 0} SKU terdaftar
                  </p>
                </div>
              </div>
              {isOwner && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setEditingCat(cat);
                    setCatForm({
                      name: cat.name,
                      icon: cat.icon,
                      color: cat.color,
                    });
                    setCatSheetOpen(true);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Product Bottom Sheet */}
      <BottomSheet
        open={productSheetOpen}
        onClose={() => setProductSheetOpen(false)}
        title={editingProduct ? "Edit Data Barang" : "Tambah Barang Baru"}
        description="Gunakan ikon dan warna kontras berbeda untuk produk mirip seperti Gas LPG dan Air Galon."
      >
        <form onSubmit={saveProduct} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="sku">Kode SKU (Unik)</Label>
              <Input
                id="sku"
                required
                placeholder="WKY-GAS-3KG"
                className="font-mono uppercase"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="category_id">Kategori</Label>
              <select
                id="category_id"
                required
                value={form.category_id}
                onChange={(e) =>
                  setForm({ ...form, category_id: e.target.value })
                }
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-primary focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <Label htmlFor="name">Nama Barang</Label>
            <Input
              id="name"
              required
              placeholder="Contoh: Gas LPG 3kg Melon"
              value={form.name}
              onChange={(e) => {
                setSelectedCatalogProductId(null);
                setForm((prev) => ({ ...prev, name: e.target.value }));
              }}
            />
            {!editingProduct && form.name.trim() && (
              <div className="mt-2">
                {productSuggestions.length > 0 ? (
                  <>
                    <p className="mb-1.5 text-xs text-slate-600">
                      Rekomendasi barang, pilih untuk mengisi nama dan SKU
                    </p>
                    <ul className="max-h-52 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1">
                      {productSuggestions.map((product) => (
                        <li key={product.productId}>
                          <button
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({
                                ...prev,
                                name: product.name,
                                sku: product.productId,
                              }));
                              setSelectedCatalogProductId(product.productId);
                            }}
                            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-slate-50 active:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                            aria-label={`${product.name}, SKU ${product.productId}, kategori ${product.category}`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-sm font-medium text-slate-900">
                                {product.name}
                              </span>
                              <span className="block truncate text-xs text-slate-600">
                                {product.category}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-xs text-slate-600">
                              {product.productId}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : !selectedCatalogProductId ? (
                  <p className="text-xs text-slate-600">
                    Tidak ada rekomendasi yang cocok.
                  </p>
                ) : null}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="unit">Satuan</Label>
              <Input
                id="unit"
                required
                placeholder="tabung / galon / dus / pcs"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="variant">Varian (Opsional)</Label>
              <Input
                id="variant"
                placeholder="3kg / 19L / 330ml"
                value={form.variant}
                onChange={(e) => setForm({ ...form, variant: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <Label htmlFor="cost_price">Harga Modal</Label>
              <Input
                id="cost_price"
                type="number"
                min={0}
                value={form.cost_price}
                onChange={(e) =>
                  setForm({ ...form, cost_price: e.target.value })
                }
              />
            </div>
            <div>
              <Label htmlFor="sell_price">Harga Jual</Label>
              <Input
                id="sell_price"
                type="number"
                min={0}
                required
                value={form.sell_price}
                onChange={(e) =>
                  setForm({ ...form, sell_price: e.target.value })
                }
              />
            </div>
            {!editingProduct && (
              <div>
                <Label htmlFor="current_stock">Stok Awal</Label>
                <Input
                  id="current_stock"
                  type="number"
                  min={0}
                  value={form.current_stock}
                  onChange={(e) =>
                    setForm({ ...form, current_stock: e.target.value })
                  }
                />
              </div>
            )}
            <div>
              <Label htmlFor="min_stock">Batas Min (Alert)</Label>
              <Input
                id="min_stock"
                type="number"
                min={0}
                value={form.min_stock}
                onChange={(e) =>
                  setForm({ ...form, min_stock: e.target.value })
                }
              />
            </div>
          </div>

          {/* Product Photo Upload */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <Label className="mb-0">Foto Produk (Opsional)</Label>
              {form.image_url && (
                <button
                  type="button"
                  onClick={() => setForm({ ...form, image_url: "" })}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
                >
                  <X className="h-3.5 w-3.5" />
                  Hapus Foto
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <ProductColorBadge
                icon={form.icon}
                color={form.color}
                imageUrl={form.image_url || null}
                alt={form.name || "Preview"}
                size="lg"
              />
              <div className="flex-1 min-w-[200px] space-y-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                  <ImagePlus className="h-4 w-4 text-primary" />
                  <span>
                    {uploadingImage
                      ? "Mengompres & mengunggah..."
                      : "Pilih Gambar (JPG/PNG/WebP)"}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploadingImage}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) compressAndUploadImage(file);
                      e.target.value = "";
                    }}
                  />
                </label>
                <Input
                  placeholder="Atau tempel URL gambar (https://...)"
                  className="h-8 text-xs"
                  value={form.image_url}
                  onChange={(e) =>
                    setForm({ ...form, image_url: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          {/* Visual Differentiator */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div>
              <Label htmlFor="icon">Ikon Pembeda</Label>
              <select
                id="icon"
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic.value} value={ic.value}>
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Warna Kontras</Label>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {CONTRAST_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setForm({ ...form, color: c.value })}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      form.color === c.value
                        ? "border-slate-900 scale-110"
                        : "border-white"
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setProductSheetOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Barang"}
            </Button>
          </div>
        </form>
      </BottomSheet>

      {/* Category Bottom Sheet */}
      <BottomSheet
        open={catSheetOpen}
        onClose={() => setCatSheetOpen(false)}
        title={editingCat ? "Edit Kategori" : "Tambah Kategori Baru"}
      >
        <form onSubmit={saveCategory} className="space-y-4">
          <div>
            <Label htmlFor="catName">Nama Kategori</Label>
            <Input
              id="catName"
              required
              placeholder="Contoh: Es Krim"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="catIcon">Ikon</Label>
              <select
                id="catIcon"
                value={catForm.icon}
                onChange={(e) =>
                  setCatForm({ ...catForm, icon: e.target.value })
                }
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                {AVAILABLE_ICONS.map((ic) => (
                  <option key={ic.value} value={ic.value}>
                    {ic.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Warna</Label>
              <div className="flex flex-wrap gap-2 pt-1">
                {CONTRAST_COLORS.slice(0, 6).map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setCatForm({ ...catForm, color: c.value })}
                    className={`h-7 w-7 rounded-full border-2 ${
                      catForm.color === c.value
                        ? "border-slate-900 scale-110"
                        : "border-white"
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCatSheetOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              Simpan Kategori
            </Button>
          </div>
        </form>
      </BottomSheet>

      {/* CSV Import Bottom Sheet */}
      <BottomSheet
        open={importSheetOpen}
        onClose={() => setImportSheetOpen(false)}
        title="Impor Master Barang via CSV"
        description="Unggah file CSV untuk menambahkan banyak produk sekaligus. SKU yang sudah ada otomatis dilewati."
        footer={
          <div className="flex items-center justify-between">
            <Button variant="outline" size="sm" onClick={downloadCsvTemplate}>
              <Download className="h-3.5 w-3.5" />
              Unduh Template CSV
            </Button>
            <Button
              size="sm"
              disabled={csvRows.length === 0 || importing}
              onClick={submitImportCsv}
            >
              {importing
                ? "Mengimpor..."
                : `Impor ${csvRows.length} Baris`}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input type="file" accept=".csv" onChange={handleCsvFile} />
          {csvRows.length > 0 && (
            <div className="rounded-xl border border-slate-200 p-3 text-xs">
              <p className="font-semibold text-slate-800 mb-2">
                Pratinjau ({csvRows.length} baris terbaca):
              </p>
              <div className="max-h-48 overflow-auto space-y-1 font-mono text-[11px] text-slate-600">
                {csvRows.slice(0, 10).map((r, i) => (
                  <div key={i} className="truncate">
                    {i + 1}. {r.sku} — {r.name} ({r.category}) Rp{r.sell_price}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </BottomSheet>
    </div>
  );
}

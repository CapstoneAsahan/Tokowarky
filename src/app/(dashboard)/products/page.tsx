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
  FileSpreadsheet,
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
import {
  apiClient,
  getApiErrorMessage,
  getApiErrorStatus,
} from "@/lib/api-client";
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
  const [csvFileName, setCsvFileName] = useState("");
  const [csvValidationErrors, setCsvValidationErrors] = useState<string[]>([]);
  const [csvValidationStatus, setCsvValidationStatus] = useState("");
  const [importResult, setImportResult] = useState<{
    created: number;
    skipped: number;
    errors: string[];
    total: number;
    kind: "full" | "partial" | "skipped";
  } | null>(null);
  const [importRequestError, setImportRequestError] = useState("");
  const [importUncertain, setImportUncertain] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [draggingCsv, setDraggingCsv] = useState(false);
  const [csvFileSize, setCsvFileSize] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [pRes, cRes] = await Promise.all([
        apiClient.get<{ data?: ProductDTO[] }>("/api/products", {
          params: { includeArchived: String(showArchived) },
        }),
        apiClient.get<{ data?: CategoryDTO[] }>("/api/categories"),
      ]);
      setProducts(pRes.data.data ?? []);
      setCategories(cRes.data.data ?? []);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal memuat data barang"));
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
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

      const { data: json } = await apiClient.post<{ url: string }>(
        "/api/upload",
        fd
      );

      setForm((prev) => ({ ...prev, image_url: json.url }));
      toast.success("Foto produk berhasil diunggah!");
    } catch (err) {
      toast.error(
        getApiErrorMessage(
          err,
          "Gagal memproses gambar. Pastikan format JPG/PNG/WebP."
        )
      );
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
      const payload = {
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
      };

      const { data: json } = editingProduct
        ? await apiClient.patch<{
            forecastTrigger?: { status?: string; error?: string };
          }>(url, payload)
        : await apiClient.post<{
            forecastTrigger?: { status?: string; error?: string };
          }>(url, payload);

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
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal menyimpan barang"));
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveOrDelete(p: ProductDTO) {
    try {
      const { data: json } = await apiClient.delete<{ message?: string }>(
        `/api/products/${p.id}`
      );
      toast.success(json.message ?? "Berhasil diarsipkan");
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal memproses"));
    }
  }

  async function handleRestore(p: ProductDTO) {
    try {
      await apiClient.patch(`/api/products/${p.id}`, { is_archived: false });
      toast.success(`${p.name} diaktifkan kembali`);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal mengaktifkan barang"));
    }
  }

  async function saveCategory(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingCat
        ? `/api/categories/${editingCat.id}`
        : "/api/categories";
      if (editingCat) {
        await apiClient.patch(url, catForm);
      } else {
        await apiClient.post(url, catForm);
      }
      toast.success(
        editingCat ? "Kategori diperbarui" : "Kategori baru ditambahkan"
      );
      setCatSheetOpen(false);
      loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Gagal menyimpan kategori"));
    } finally {
      setSaving(false);
    }
  }

  function handleCsvFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    processCsvFile(file);
    e.target.value = "";
  }

  function processCsvFile(file: File) {
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setCsvFileName(file.name);
      setCsvFileSize(file.size);
      setCsvRows([]);
      setCsvValidationErrors(["Pilih file dengan format .csv."]);
      setCsvValidationStatus("Format file tidak sesuai");
      return;
    }
    setCsvFileName(file.name);
    setCsvFileSize(file.size);
    setCsvRows([]);
    setCsvValidationErrors([]);
    setCsvValidationStatus("Memeriksa file...");
    setImportResult(null);
    setImportRequestError("");
    setImportUncertain(false);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const errors: string[] = [];
        const headers = (results.meta.fields ?? []).map((header) => header.trim());
        const requiredHeaders = ["sku", "name", "category"];
        const expectedHeaders = [
          "sku", "name", "category", "unit", "variant", "cost_price",
          "sell_price", "current_stock", "min_stock", "icon", "color",
        ];
        const seenHeaders = new Set<string>();
        for (const header of headers) {
          if (seenHeaders.has(header)) errors.push(`Header "${header}" muncul lebih dari sekali.`);
          seenHeaders.add(header);
        }
        const missing = requiredHeaders.filter((header) => !headers.includes(header));
        if (missing.length) errors.push(`Header wajib hilang atau salah: ${missing.join(", ")}.`);
        const unknown = headers.filter((header) => !expectedHeaders.includes(header));
        if (unknown.length) errors.push(`Header tidak dikenal: ${unknown.join(", ")}. Gunakan nama header template.`);
        if ((results.errors ?? []).length) {
          errors.push(`File memiliki kesalahan parsing CSV: ${results.errors[0].message}`);
        }
        const rows = results.data ?? [];
        if (!rows.length) errors.push("File tidak berisi data produk (hanya header atau kosong).");
        const duplicateSkus = new Set<string>();
        const seenSkus = new Set<string>();
        rows.forEach((row, index) => {
          const values = Object.values(row);
          if (values.length !== headers.length) {
            errors.push(`Data ke-${index + 1}: jumlah kolom tidak sesuai dengan header.`);
          }
          const sku = (row.sku ?? "").trim().toUpperCase();
          if (sku && seenSkus.has(sku)) duplicateSkus.add(sku);
          if (sku) seenSkus.add(sku);
        });
        if (duplicateSkus.size) {
          errors.push(`SKU duplikat dalam file: ${Array.from(duplicateSkus).join(", ")}. Perbaiki sebelum mengimpor.`);
        }
        setCsvRows(rows);
        setCsvValidationErrors(errors);
        setCsvValidationStatus(errors.length ? "Perlu diperbaiki" : "Struktur CSV valid");
      },
      error: (error) => {
        setCsvValidationErrors([`Gagal membaca file CSV: ${error.message}`]);
        setCsvValidationStatus("File tidak dapat dibaca");
      },
    });
  }

  function downloadCsvTemplate() {
    const rows = [
      ["sku","name","category","unit","variant","cost_price","sell_price","current_stock","min_stock","icon","color"],
      ["WKY-GAS-12KG","Gas LPG 12kg Biru","Gas LPG","tabung","12kg","185000","200000","4","2","flame","#EF4444"],
      ["WKY-GAS-3KG","Gas LPG 3kg Melon","Gas LPG","tabung","3kg","18000","22000","12","5","flame","#10B981"],
      ["WKY-AIR-19L","Air Mineral Galon 19L","Air Minum","galon","19L","16000","22000","8","3","droplet","#0EA5E9"],
      ["WKY-MIE-ORI","Mie Instan Original","Makanan","pcs","Original","2500","3500","36","10","cookie","#F59E0B"],
      ["WKY-SABUN-450","Sabun Cuci Cair 450ml","Kebutuhan Rumah Tangga","botol","450ml","12500","16000","6","2","sparkles","#8B5CF6"],
    ];
    const csv = Papa.unparse(rows, { delimiter: ",", newline: "\r\n" });
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-produk-toko-warky.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submitImportCsv() {
    if (csvRows.length === 0 || csvValidationErrors.length > 0 || importing) return;
    setImporting(true);
    setImportRequestError("");
    setImportUncertain(false);
    setImportResult(null);
    try {
      const { data: json } = await apiClient.post<{
        data?: { created?: number; skipped?: number; errors?: string[] };
      }>("/api/products/import", { rows: csvRows });
      const created = Number(json.data?.created ?? 0);
      const skipped = Number(json.data?.skipped ?? 0);
      const errors = Array.isArray(json.data?.errors) ? json.data.errors : [];
      setImportResult({
        created,
        skipped,
        errors,
        total: csvRows.length,
        kind: created === 0 ? "skipped" : skipped > 0 ? "partial" : "full",
      });
      loadData();
      if (created === 0) toast.warning("Tidak ada produk yang ditambahkan.");
      else if (skipped > 0) toast.warning(`Import selesai sebagian: ${created} ditambahkan, ${skipped} dilewati.`);
      else toast.success(`${created} produk berhasil ditambahkan.`);
    } catch (err) {
      const status = getApiErrorStatus(err);
      setImportRequestError(
        getApiErrorMessage(err, "Koneksi terputus saat mengimpor.")
      );
      const uncertain = status === undefined || status >= 500;
      setImportUncertain(uncertain);
      if (uncertain) loadData();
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
        onClose={() => !importing && setImportSheetOpen(false)}
        title="Impor Master Barang via CSV"
        description="Unggah file CSV untuk menambahkan banyak produk sekaligus. SKU yang sudah ada otomatis dilewati."
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportSheetOpen(false)} disabled={importing}>Batal</Button>
            <Button
              size="sm"
              loading={importing}
              disabled={csvRows.length === 0 || csvValidationErrors.length > 0 || importing || !!importResult}
              onClick={submitImportCsv}
            >
              {importing ? "Mengimpor..." : `Impor Produk (${csvRows.length})`}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-primary/15 bg-primary-subtle p-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3"><FileSpreadsheet className="h-6 w-6 text-primary" /><div><p className="text-sm font-semibold text-heading">Template CSV Produk</p><p className="mt-1 text-xs text-body">11 kolom dengan 5 contoh produk</p></div></div>
              <Button onClick={downloadCsvTemplate}><Download className="h-4 w-4" />Unduh Template CSV</Button>
            </div>
            <ol className="mt-4 grid gap-2 border-t border-primary/10 pt-3 text-xs text-body sm:grid-cols-3"><li>1. Unduh dan buka template menggunakan Excel atau Google Sheets.</li><li>2. Ganti contoh produk dengan data barang toko.</li><li>3. Simpan sebagai CSV dan unggah kembali.</li></ol>
          </div>
          <section className="rounded-xl border border-border">
            <button type="button" className="flex min-h-11 w-full items-center justify-between px-4 text-left text-sm font-semibold text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus" aria-expanded={guideOpen} onClick={() => setGuideOpen((open) => !open)}>
              Lihat format dan contoh CSV
              <span aria-hidden="true">{guideOpen ? "−" : "+"}</span>
            </button>
            {guideOpen && <div className="space-y-3 border-t border-border p-4 text-xs text-body">
              <h3 className="font-semibold text-heading">A. Kolom wajib</h3>
              <div className="overflow-x-auto"><table className="w-full min-w-[440px] text-left"><thead><tr>{["Header CSV","Keterangan","Contoh"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{[["sku","Kode unik barang.","WKY-GAS-12KG"],["name","Nama barang.","Gas LPG 12kg"],["category","Kategori barang.","Gas LPG"]].map((r) => <tr key={r[0]} className="border-t border-border"><td className="p-2 font-mono">{r[0]}</td><td className="p-2">{r[1]}</td><td className="p-2">{r[2]}</td></tr>)}</tbody></table></div>
              <h3 className="font-semibold text-heading">B. Kolom opsional</h3>
              <div className="overflow-x-auto"><table className="w-full min-w-[440px] text-left"><thead><tr>{["Header CSV","Keterangan","Contoh"].map((h) => <th key={h} className="p-2">{h}</th>)}</tr></thead><tbody>{[["unit","Satuan barang.","tabung"],["variant","Varian barang.","12kg"],["cost_price","Harga beli.","185000"],["sell_price","Harga jual.","200000"],["current_stock","Stok awal.","4"],["min_stock","Batas minimum stok.","2"],["icon","Ikon produk.","flame"],["color","Warna ikon produk.","#EF4444"]].map((r) => <tr key={r[0]} className="border-t border-border"><td className="p-2 font-mono">{r[0]}</td><td className="p-2">{r[1]}</td><td className="p-2">{r[2]}</td></tr>)}</tbody></table></div>
              <p><strong>Contoh nilai:</strong> SKU <code>WKY-GAS-12KG</code>, nama <code>Gas LPG 12kg</code>, kategori <code>Gas LPG</code>, satuan <code>tabung</code>, varian <code>12kg</code>, harga <code>185000</code>/<code>200000</code>, stok <code>4</code>/<code>2</code>, ikon <code>flame</code>, warna <code>#EF4444</code>.</p>
              <p>Kolom opsional tetap sebaiknya diisi dengan nilai aman; sel kosong tidak selalu memakai default.</p>
              <h3 className="font-semibold text-heading">C. Ketentuan pengisian</h3>
              <ul className="list-inside list-disc space-y-1"><li>Jangan mengubah nama header template.</li><li>Gunakan kode barang yang unik.</li><li>Masukkan harga tanpa simbol Rp atau pemisah ribuan.</li><li>Masukkan stok berupa angka bulat minimal 0.</li><li>SKU yang sudah terdaftar akan dilewati.</li><li>Kategori yang belum tersedia dibuat otomatis.</li><li>Hapus atau ganti seluruh contoh produk sebelum mengunggah file.</li></ul>
              <details className="rounded-lg border border-border p-3"><summary className="cursor-pointer font-semibold text-heading">D. Ketentuan format lanjutan</summary><ul className="mt-3 list-inside list-disc space-y-1"><li>sku 2–50, name 2–150, category 1–100, unit 1–30 karakter.</li><li>variant maksimal 50, icon maksimal 50, color maksimal 20 karakter.</li><li>Jika field tidak disertakan: unit pcs; harga dan stok 0; min_stock 5; icon package; color #0F766E. Variant opsional/null.</li><li>Sel kosong berbeda dengan kolom yang tidak disertakan dan tidak selalu mendapat default; unit kosong gagal validasi.</li><li>Delimiter koma, UTF-8 disarankan. Harga/stok angka bulat nonnegatif tanpa pemisah.</li></ul></details>
              <div className="overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-[11px]">
                sku,name,category,unit,variant,cost_price,sell_price,current_stock,min_stock,icon,color<br />
                WKY-GAS-12KG,Gas LPG 12kg,Gas LPG,tabung,12kg,185000,200000,4,2,flame,#EF4444
              </div>
            </div>}
          </section>
          <div>
            <Label htmlFor="csv-import-file">File produk</Label>
            <div className={`rounded-xl border-2 border-dashed p-5 text-center ${draggingCsv ? "border-primary bg-primary-subtle" : csvValidationErrors.length ? "border-danger bg-danger-subtle" : "border-border bg-slate-50/60"}`} onDragOver={(event) => { event.preventDefault(); setDraggingCsv(true); }} onDragLeave={() => setDraggingCsv(false)} onDrop={(event) => { event.preventDefault(); setDraggingCsv(false); const file = event.dataTransfer.files[0]; if (file) processCsvFile(file); }}>
              <Upload className="mx-auto h-6 w-6 text-primary" aria-hidden="true" /><p className="mt-2 text-sm font-semibold text-heading">Seret file CSV ke sini</p><p className="mt-1 text-xs text-muted-foreground">atau pilih file dari perangkat</p>
              <label htmlFor="csv-import-file" className="mt-3 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm hover:bg-primary-hover focus-within:ring-2 focus-within:ring-focus">Pilih File CSV<input id="csv-import-file" type="file" accept=".csv,text/csv" onChange={handleCsvFile} disabled={importing} className="sr-only" aria-describedby="csv-file-status" /></label>
              {csvFileName && <div className="mx-auto mt-4 flex max-w-lg flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-left text-xs"><span className="min-w-0 flex-1 truncate font-medium text-heading">{csvFileName}</span><span className="text-muted-foreground">{csvFileSize == null ? "" : `${(csvFileSize / 1024).toFixed(1)} KB`}</span><button type="button" disabled={importing} onClick={() => { setCsvFileName(""); setCsvFileSize(null); setCsvRows([]); setCsvValidationErrors([]); setCsvValidationStatus(""); setImportResult(null); }} className="rounded px-2 py-1 font-medium text-danger-foreground hover:bg-danger-subtle">Hapus</button></div>}
            </div>
          </div>
          {csvFileName && <div id="csv-file-status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <span className="truncate font-medium text-heading">{csvFileName}</span>
            <span className={csvValidationErrors.length ? "text-danger" : "text-success-foreground"}>{csvValidationStatus}</span>
            <span className="text-muted-foreground">{csvRows.length} data terbaca</span>
          </div>}
          {csvValidationErrors.length > 0 && <div className="max-h-36 overflow-y-auto rounded-lg border border-danger/20 bg-danger-subtle p-3 text-xs text-danger-foreground" role="alert">
            <p className="mb-1 font-semibold">Periksa file sebelum melanjutkan:</p>
            <ul className="list-inside list-disc space-y-1">{csvValidationErrors.map((error, i) => <li key={i}>{error}</li>)}</ul>
          </div>}
          {csvRows.length > 0 && csvValidationErrors.length === 0 && <div className="overflow-hidden rounded-xl border border-border">
            <p className="border-b border-border bg-slate-50 px-3 py-2 text-xs font-semibold text-heading">Pratinjau · 10 baris pertama dari {csvRows.length}</p>
            <div className="max-h-56 overflow-auto">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead className="sticky top-0 bg-white text-muted-foreground"><tr>{["SKU", "Nama produk", "Kategori", "Harga jual", "Stok awal"].map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-border">{csvRows.slice(0, 10).map((r, i) => <tr key={i}><td className="px-3 py-2 font-mono">{r.sku}</td><td className="px-3 py-2">{r.name}</td><td className="px-3 py-2">{r.category}</td><td className="px-3 py-2 tabular-nums">{r.sell_price}</td><td className="px-3 py-2 tabular-nums">{r.current_stock}</td></tr>)}</tbody>
              </table>
            </div>
          </div>}
          {importRequestError && <div role="alert" className="rounded-lg border border-danger/20 bg-danger-subtle p-3 text-xs text-danger-foreground">
            <p className="font-semibold">{importRequestError}</p>
            {importUncertain && <p className="mt-1">Sebagian data mungkin sudah tersimpan karena proses import tidak atomic. Periksa daftar produk sebelum mencoba kembali.</p>}
          </div>}
          {importResult && <div className={`rounded-xl border p-4 ${importResult.kind === "full" ? "border-success/20 bg-success-subtle" : importResult.kind === "skipped" ? "border-warning/25 bg-warning-subtle" : "border-warning/25 bg-warning-subtle"}`} role="status">
            <p className="text-sm font-semibold text-heading">{importResult.kind === "full" ? "Import berhasil" : importResult.kind === "skipped" ? "Tidak ada produk yang ditambahkan" : "Import selesai sebagian"}</p>
            <p className="mt-1 text-xs text-body">Total data diproses: {importResult.total} · Berhasil ditambahkan: {importResult.created} · Dilewati: {importResult.skipped}</p>
            {importResult.errors.length > 0 && <div className="mt-3 max-h-36 overflow-y-auto rounded-lg bg-white/70 p-3 text-xs text-body">
              <p className="mb-1 font-semibold">Alasan data dilewati</p>
              <ul className="space-y-1">{importResult.errors.map((error, i) => <li key={i}>{error.replace(/^Baris (?=\d+:)/, "Data ke-")}</li>)}</ul>
            </div>}
          </div>}
        </div>
      </BottomSheet>
    </div>
  );
}

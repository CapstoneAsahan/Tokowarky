"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ShieldCheck,
  RefreshCw,
  Eye,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Code2,
  Package,
  User,
  Layers,
  Tag,
} from "lucide-react";
import { Card, Button, Badge } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  formatDateTimeJakarta,
  formatNumber,
  formatRupiah,
} from "@/lib/utils";
import { apiClient } from "@/lib/api-client";

interface AuditRecord {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  before_json: unknown;
  after_json: unknown;
  metadata: unknown;
  created_at: string;
  users?: { name: string; username: string; role: string } | null;
}

interface AuditLookup {
  products: Record<string, { name: string; sku: string; unit: string }>;
  categories: Record<string, string>;
  suppliers: Record<string, string>;
}

type BadgeVariant = "success" | "warning" | "danger" | "info" | "default";

const ACTION_META: Record<string, { label: string; variant: BadgeVariant }> = {
  CREATE_POS_SALE: { label: "Penjualan POS", variant: "success" },
  STOCK_IN_PURCHASE: { label: "Kulakan / Barang Masuk", variant: "info" },
  STOCK_OPNAME: { label: "Opname Stok", variant: "warning" },
  VOID_TRANSACTION: { label: "Pembatalan Transaksi", variant: "danger" },
  CREATE_PRODUCT: { label: "Tambah Produk", variant: "success" },
  UPDATE_PRODUCT: { label: "Ubah Produk", variant: "info" },
  ARCHIVE_PRODUCT: { label: "Arsipkan Produk", variant: "warning" },
  DELETE_PRODUCT: { label: "Hapus Produk", variant: "danger" },
  IMPORT_PRODUCTS_CSV: { label: "Impor Produk CSV", variant: "info" },
  CREATE_CATEGORY: { label: "Tambah Kategori", variant: "success" },
  UPDATE_CATEGORY: { label: "Ubah Kategori", variant: "info" },
  DEACTIVATE_CATEGORY: { label: "Nonaktifkan Kategori", variant: "warning" },
  DELETE_CATEGORY: { label: "Hapus Kategori", variant: "danger" },
  CREATE_SUPPLIER: { label: "Tambah Supplier", variant: "success" },
  UPDATE_SUPPLIER: { label: "Ubah Supplier", variant: "info" },
  DEACTIVATE_SUPPLIER: { label: "Nonaktifkan Supplier", variant: "warning" },
  CREATE_USER: { label: "Tambah Pengguna", variant: "success" },
  UPDATE_USER: { label: "Ubah Pengguna", variant: "info" },
  EXPORT_DB_BACKUP: { label: "Unduh Backup JSON", variant: "default" },
  EXPORT_CSV_PRODUCTS: { label: "Ekspor CSV Produk", variant: "default" },
  EXPORT_CSV_TRANSACTIONS: { label: "Ekspor CSV Transaksi", variant: "default" },
  EXPORT_CSV_STOCK_MOVEMENTS: { label: "Ekspor CSV Mutasi Stok", variant: "default" },
  VERIFY_RESTORE_DRY_RUN: { label: "Uji Pemulihan (Dry-Run)", variant: "info" },
  RESTORE_DB_BACKUP: { label: "Pulihkan Database", variant: "warning" },
  AUTO_DAILY_BACKUP: { label: "Backup Harian Otomatis", variant: "default" },
};

const ENTITY_LABELS: Record<string, string> = {
  transactions: "Transaksi",
  products: "Produk",
  categories: "Kategori",
  suppliers: "Supplier",
  users: "Pengguna",
  stock_movements: "Mutasi Stok",
  system: "Sistem & Backup",
};

const FIELD_LABELS: Record<string, string> = {
  code: "Kode Transaksi",
  supplier: "Supplier",
  supplier_id: "Supplier",
  total: "Total Nominal",
  subtotal: "Subtotal",
  payment_method: "Metode Pembayaran",
  payment_confirmed: "Konfirmasi Pembayaran",
  source: "Saluran Transaksi",
  cash_received: "Uang Diterima",
  change_amount: "Kembalian",
  status: "Status",
  void_reason: "Alasan Pembatalan",
  sku: "Kode Barang (SKU)",
  name: "Nama",
  category_id: "Kategori",
  unit: "Satuan",
  buy_price: "Harga Beli",
  sell_price: "Harga Jual",
  cost_price: "Harga Kulakan",
  unit_price: "Harga Satuan",
  current_stock: "Stok Saat Ini",
  min_stock: "Batas Stok Minimum",
  is_active: "Status Aktif",
  image_url: "Foto Produk",
  lead_time_days: "Waktu Tunggu",
  delivery_days: "Jadwal Pengiriman",
  contact_name: "Nama Kontak",
  phone: "No. Telepon",
  address: "Alamat",
  notes: "Catatan",
  note: "Catatan",
  username: "Username",
  role: "Peran",
  reason: "Alasan",
  delta: "Selisih Stok",
  reversed_items_count: "Jumlah Barang Dikembalikan",
  count: "Jumlah Data",
  exported_at: "Waktu Ekspor Backup",
  imported: "Berhasil Diimpor",
  created: "Ditambahkan",
  updated: "Diperbarui",
  skipped: "Dilewati",
};

const TABLE_LABELS: Record<string, string> = {
  users: "Pengguna",
  categories: "Kategori",
  suppliers: "Supplier",
  products: "Produk",
  product_suppliers: "Relasi Supplier",
  transactions: "Transaksi",
  transaction_items: "Item Transaksi",
  stock_movements: "Mutasi Stok",
  audit_logs: "Audit Log",
  forecasts: "Prediksi Stok",
  settings: "Pengaturan",
};

const CURRENCY_KEYS = new Set([
  "total",
  "subtotal",
  "buy_price",
  "sell_price",
  "cost_price",
  "unit_price",
  "cash_received",
  "change_amount",
]);

const HIDDEN_KEYS = new Set([
  "id",
  "password_hash",
  "created_at",
  "updated_at",
  "idempotency_key",
  "movement_id",
  "items",
  "product_suppliers",
]);

const IDENTITY_KEYS = new Set(["code", "sku", "name", "username"]);

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function getActionMeta(action: string): { label: string; variant: BadgeVariant } {
  if (ACTION_META[action]) return ACTION_META[action];
  const variant: BadgeVariant =
    action.includes("VOID") || action.includes("DELETE")
      ? "danger"
      : action.includes("OPNAME") || action.includes("ARCHIVE")
      ? "warning"
      : action.includes("CREATE")
      ? "success"
      : "info";
  return {
    label: action
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    variant,
  };
}

function getFieldLabel(key: string): string {
  if (FIELD_LABELS[key]) return FIELD_LABELS[key];
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatFieldValue(
  key: string,
  value: unknown,
  lookup: AuditLookup
): string {
  if (value === null || value === undefined || value === "") return "-";

  if (key === "product_id" && typeof value === "string") {
    const p = lookup.products[value];
    return p ? `${p.name} (${p.sku})` : value.slice(0, 8);
  }
  if (key === "category_id" && typeof value === "string") {
    return lookup.categories[value] ?? value.slice(0, 8);
  }
  if (key === "supplier_id" && typeof value === "string") {
    return lookup.suppliers[value] ?? value.slice(0, 8);
  }

  if (CURRENCY_KEYS.has(key)) {
    return formatRupiah(Number(value));
  }

  if (key === "lead_time_days") {
    return `${formatNumber(Number(value))} hari`;
  }

  if (key === "delta") {
    const n = Number(value);
    if (Number.isNaN(n)) return String(value);
    return n > 0 ? `+${formatNumber(n)}` : formatNumber(n);
  }

  if (key === "is_active" && typeof value === "boolean") {
    return value ? "Aktif" : "Nonaktif";
  }
  if (key === "payment_confirmed" && typeof value === "boolean") {
    return value ? "Sudah Dikonfirmasi" : "Belum Dikonfirmasi";
  }
  if (typeof value === "boolean") {
    return value ? "Ya" : "Tidak";
  }

  if (key === "role" && typeof value === "string") {
    return value === "owner" ? "Pemilik" : value === "cashier" ? "Kasir" : value;
  }
  if (key === "payment_method" && typeof value === "string") {
    return value.toUpperCase() === "CASH" ? "Tunai" : value.toUpperCase();
  }
  if (key === "source" && typeof value === "string") {
    return value === "walk-in" ? "Langsung di Toko" : value;
  }
  if (key === "status" && typeof value === "string") {
    const lower = value.toLowerCase();
    if (lower === "completed") return "Selesai";
    if (lower === "void") return "Dibatalkan (Void)";
    return value;
  }
  if (key === "image_url" && typeof value === "string") {
    return value ? "Tersedia" : "Tidak ada";
  }
  if (key === "exported_at" && typeof value === "string") {
    return formatDateTimeJakarta(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "-";
    if (value.every((v) => typeof v === "string" || typeof v === "number")) {
      return value.join(", ");
    }
    return `${value.length} item`;
  }

  if (typeof value === "number") {
    return formatNumber(value);
  }

  if (isRecord(value)) {
    return JSON.stringify(value);
  }

  return String(value);
}

interface LineItem {
  product_id?: string;
  product_name?: string;
  sku?: string;
  qty?: number;
  cost_price?: number;
  unit_price?: number;
  subtotal?: number;
}

function extractLineItems(obj: Record<string, unknown> | null): LineItem[] {
  if (!obj || !Array.isArray(obj.items)) return [];
  return obj.items.filter(isRecord) as LineItem[];
}

function KeyValueGrid({
  data,
  lookup,
  title,
  accent = "slate",
}: {
  data: Record<string, unknown>;
  lookup: AuditLookup;
  title: string;
  accent?: "slate" | "emerald" | "red";
}) {
  const entries = Object.entries(data).filter(
    ([key, val]) =>
      !HIDDEN_KEYS.has(key) &&
      val !== null &&
      val !== undefined &&
      val !== "" &&
      !isRecord(val)
  );

  if (entries.length === 0) return null;

  const borderClass =
    accent === "emerald"
      ? "border-emerald-200/80 bg-emerald-50/30"
      : accent === "red"
      ? "border-red-200/80 bg-red-50/30"
      : "border-slate-200 bg-slate-50/60";

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700">{title}</p>
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 rounded-xl border p-3.5 ${borderClass}`}
      >
        {entries.map(([key, val]) => (
          <div key={key} className="min-w-0">
            <p className="text-[11px] text-slate-500">{getFieldLabel(key)}</p>
            <p
              className={`mt-0.5 text-xs font-semibold text-slate-900 break-words ${
                key === "code" || key === "sku" || CURRENCY_KEYS.has(key)
                  ? "font-mono tabular-nums"
                  : ""
              }`}
            >
              {formatFieldValue(key, val, lookup)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

function LineItemsTable({
  items,
  lookup,
}: {
  items: LineItem[];
  lookup: AuditLookup;
}) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Package className="h-3.5 w-3.5 text-primary" />
          Daftar Barang ({items.length} item)
        </p>
      </div>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50 text-[11px] text-slate-500">
              <th className="px-3 py-2 font-medium">Barang</th>
              <th className="px-3 py-2 text-right font-medium">Qty</th>
              <th className="px-3 py-2 text-right font-medium">Harga</th>
              <th className="px-3 py-2 text-right font-medium">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item, idx) => {
              const resolved = item.product_id
                ? lookup.products[item.product_id]
                : undefined;
              const name =
                resolved?.name ??
                item.product_name ??
                (item.product_id
                  ? `Produk #${item.product_id.slice(0, 8)}`
                  : "Produk");
              const sku = resolved?.sku ?? item.sku;
              const unit = resolved?.unit;
              const price = item.unit_price ?? item.cost_price;

              return (
                <tr key={`${item.product_id ?? idx}-${idx}`}>
                  <td className="px-3 py-2.5">
                    <p className="font-medium text-slate-900">{name}</p>
                    {sku && (
                      <p className="font-mono text-[10px] text-slate-400">
                        {sku}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {formatNumber(item.qty ?? 0)}
                    {unit ? ` ${unit}` : ""}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {price !== undefined ? formatRupiah(price) : "-"}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {item.subtotal !== undefined
                      ? formatRupiah(item.subtotal)
                      : "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DiffComparison({
  before,
  after,
  lookup,
}: {
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  lookup: AuditLookup;
}) {
  const allKeys = Array.from(
    new Set([...Object.keys(before), ...Object.keys(after)])
  ).filter((k) => !HIDDEN_KEYS.has(k));

  const identityEntries = allKeys
    .filter((k) => IDENTITY_KEYS.has(k))
    .map((k) => [k, after[k] ?? before[k]] as const)
    .filter(([, v]) => v !== null && v !== undefined && v !== "");

  const changedRows = allKeys
    .filter((k) => {
      const bVal = before[k];
      const aVal = after[k];
      if (isRecord(bVal) || isRecord(aVal)) return false;
      return JSON.stringify(bVal ?? null) !== JSON.stringify(aVal ?? null);
    })
    .map((k) => ({
      key: k,
      label: getFieldLabel(k),
      beforeText: formatFieldValue(k, before[k], lookup),
      afterText: formatFieldValue(k, after[k], lookup),
    }));

  return (
    <div className="space-y-3">
      {identityEntries.length > 0 && (
        <div className="flex flex-wrap gap-x-5 gap-y-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
          {identityEntries.map(([key, val]) => (
            <div key={key}>
              <p className="text-[10px] text-slate-500">{getFieldLabel(key)}</p>
              <p className="text-xs font-semibold text-slate-900">
                {formatFieldValue(key, val, lookup)}
              </p>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-700">
          Perubahan Data ({changedRows.length} kolom)
        </p>
        {changedRows.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-500">
            Tidak ada perbedaan nilai kolom yang tercatat.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
            {changedRows.map((row) => (
              <div
                key={row.key}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
              >
                <span className="text-xs font-medium text-slate-600">
                  {row.label}
                </span>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-md bg-red-50 px-2 py-0.5 font-medium text-red-700 line-through decoration-red-300">
                    {row.beforeText}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    {row.afterText}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MetadataSection({
  metadata,
  lookup,
}: {
  metadata: unknown;
  lookup: AuditLookup;
}) {
  if (!isRecord(metadata)) return null;

  const countsObj = isRecord(metadata.counts) ? metadata.counts : null;
  const scalarEntries = Object.entries(metadata).filter(
    ([key, val]) =>
      !HIDDEN_KEYS.has(key) &&
      key !== "counts" &&
      val !== null &&
      val !== undefined &&
      val !== "" &&
      !isRecord(val)
  );

  if (scalarEntries.length === 0 && !countsObj) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-slate-700">Informasi Tambahan</p>
      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
        {scalarEntries.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
            {scalarEntries.map(([key, val]) => {
              const isDelta = key === "delta";
              const deltaNum = isDelta ? Number(val) : 0;
              return (
                <div key={key}>
                  <p className="text-[11px] text-slate-500">
                    {getFieldLabel(key)}
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-semibold ${
                      isDelta
                        ? deltaNum > 0
                          ? "text-emerald-700 font-mono"
                          : deltaNum < 0
                          ? "text-red-700 font-mono"
                          : "text-slate-700 font-mono"
                        : "text-slate-900"
                    }`}
                  >
                    {formatFieldValue(key, val, lookup)}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {countsObj && (
          <div>
            <p className="mb-2 text-[11px] text-slate-500">
              Ringkasan Jumlah Data per Tabel
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(countsObj).map(([table, count]) => (
                <div
                  key={table}
                  className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5"
                >
                  <span className="truncate text-[11px] text-slate-600">
                    {TABLE_LABELS[table] ?? table}
                  </span>
                  <span className="ml-2 font-mono text-xs font-semibold tabular-nums text-slate-900">
                    {formatNumber(Number(count ?? 0))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const [lookup, setLookup] = useState<AuditLookup>({
    products: {},
    categories: {},
    suppliers: {},
  });
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState("");
  const [selected, setSelected] = useState<AuditRecord | null>(null);
  const [showRawJson, setShowRawJson] = useState(false);

  const loadLogs = useCallback(async () => {
    try {
      const { data: json } = await apiClient.get<{
        data?: AuditRecord[];
        lookup?: AuditLookup;
      }>("/api/audit", {
        params: entityFilter ? { entity: entityFilter } : undefined,
      });
      setLogs(json.data ?? []);
      if (json.lookup) {
        setLookup(json.lookup);
      }
    } catch {
      // keep existing logs on network error
    } finally {
      setLoading(false);
    }
  }, [entityFilter]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void loadLogs();
    });
    return () => {
      active = false;
    };
  }, [loadLogs]);

  function openDetail(log: AuditRecord) {
    setShowRawJson(false);
    setSelected(log);
  }

  const selectedMeta = selected ? getActionMeta(selected.action) : null;
  const beforeObj =
    selected && isRecord(selected.before_json) ? selected.before_json : null;
  const afterObj =
    selected && isRecord(selected.after_json) ? selected.after_json : null;
  const afterItems = extractLineItems(afterObj);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div>
          <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
            Audit Trail
          </h1>
          <p className="mt-1 text-xs md:text-sm text-slate-500">
            Jejak otomatis setiap perubahan stok, transaksi POS, void, opname,
            dan master data.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadLogs}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Segarkan
        </Button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
        {[
          { value: "", label: "Semua Entitas" },
          { value: "transactions", label: "Transaksi" },
          { value: "products", label: "Produk & Opname" },
          { value: "categories", label: "Kategori" },
          { value: "suppliers", label: "Supplier" },
          { value: "users", label: "Pengguna" },
          { value: "system", label: "Sistem / Backup" },
        ].map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setEntityFilter(f.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              entityFilter === f.value
                ? "bg-primary text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {/* Mobile Audit Card List */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Memuat log audit...
            </div>
          ) : logs.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <ShieldCheck className="mx-auto h-8 w-8 text-slate-300" />
              <p className="mt-2 text-sm text-slate-500">
                Belum ada aktivitas yang tercatat pada filter ini.
              </p>
            </div>
          ) : (
            logs.map((log) => {
              const meta = getActionMeta(log.action);
              return (
                <button
                  key={log.id}
                  type="button"
                  onClick={() => openDetail(log)}
                  className="w-full p-3.5 text-left transition-colors active:bg-slate-50 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={meta.variant}>{meta.label}</Badge>
                    <span className="text-[11px] text-slate-400">
                      {formatDateTimeJakarta(log.created_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <p className="truncate font-semibold text-slate-900">
                      {log.users?.name ?? "Sistem"}
                    </p>
                    <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                      {ENTITY_LABELS[log.entity] ?? log.entity}
                    </span>
                  </div>
                </button>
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
                <th className="px-4 py-3 font-medium">Pelaku</th>
                <th className="px-4 py-3 font-medium">Aksi</th>
                <th className="px-4 py-3 font-medium">Entitas</th>
                <th className="px-4 py-3 text-right font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-slate-400"
                  >
                    Memuat log audit...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center">
                    <ShieldCheck className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">
                      Belum ada aktivitas yang tercatat pada filter ini.
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const meta = getActionMeta(log.action);
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/80 cursor-pointer"
                      onClick={() => openDetail(log)}
                    >
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {formatDateTimeJakarta(log.created_at)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-900">
                          {log.users?.name ?? "Sistem"}
                        </p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {log.users?.username ?? "-"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={meta.variant}>{meta.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">
                        {ENTITY_LABELS[log.entity] ?? log.entity}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button size="icon" variant="ghost">
                          <Eye className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <BottomSheet
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selectedMeta ? selectedMeta.label : "Detail Aktivitas"}
        description={
          selected
            ? `${formatDateTimeJakarta(selected.created_at)} WIB · Oleh ${
                selected.users?.name ?? "Sistem"
              }`
            : ""
        }
      >
        {selected && selectedMeta && (
          <div className="space-y-4 text-xs">
            {/* Ringkasan Aktivitas */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <User className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500">Pelaku</p>
                  <p className="truncate font-semibold text-slate-900">
                    {selected.users?.name ?? "Sistem"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Layers className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500">Entitas</p>
                  <p className="truncate font-semibold text-slate-900">
                    {ENTITY_LABELS[selected.entity] ?? selected.entity}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Tag className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-500">Kategori Aksi</p>
                  <div className="mt-0.5">
                    <Badge variant={selectedMeta.variant}>
                      {selectedMeta.label}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            {/* Detail Perubahan / Ringkasan Data */}
            {beforeObj && afterObj ? (
              <DiffComparison
                before={beforeObj}
                after={afterObj}
                lookup={lookup}
              />
            ) : afterObj ? (
              <>
                <KeyValueGrid
                  title="Detail Data"
                  data={afterObj}
                  lookup={lookup}
                  accent="emerald"
                />
                <LineItemsTable items={afterItems} lookup={lookup} />
              </>
            ) : beforeObj ? (
              <KeyValueGrid
                title="Data Sebelum Dihapus / Diarsipkan"
                data={beforeObj}
                lookup={lookup}
                accent="red"
              />
            ) : null}

            {/* Metadata */}
            <MetadataSection metadata={selected.metadata} lookup={lookup} />

            {/* Optional Technical JSON Toggle */}
            {(selected.before_json !== null ||
              selected.after_json !== null ||
              selected.metadata !== null) && (
              <div className="border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowRawJson((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
                >
                  <span className="flex items-center gap-1.5">
                    <Code2 className="h-3.5 w-3.5" />
                    Data Teknis (JSON)
                  </span>
                  {showRawJson ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>

                {showRawJson && (
                  <div className="mt-2 space-y-2.5">
                    {selected.before_json !== null && (
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-slate-500">
                          Sebelum (before_json)
                        </p>
                        <pre className="max-h-48 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                          {JSON.stringify(selected.before_json, null, 2)}
                        </pre>
                      </div>
                    )}
                    {selected.after_json !== null && (
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-slate-500">
                          Sesudah (after_json)
                        </p>
                        <pre className="max-h-48 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-emerald-300">
                          {JSON.stringify(selected.after_json, null, 2)}
                        </pre>
                      </div>
                    )}
                    {selected.metadata !== null && (
                      <div>
                        <p className="mb-1 text-[11px] font-medium text-slate-500">
                          Metadata
                        </p>
                        <pre className="max-h-48 overflow-auto rounded-xl bg-slate-100 p-3 font-mono text-[11px] text-slate-800">
                          {JSON.stringify(selected.metadata, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

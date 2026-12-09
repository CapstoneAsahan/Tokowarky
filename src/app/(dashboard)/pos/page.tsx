"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Wallet,
  Store,
  MessageCircle,
  CheckCircle2,
  QrCode,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { ProductColorBadge } from "@/components/ui/product-icon";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { formatRupiah, formatDateTimeJakarta } from "@/lib/utils";
import type { ProductDTO, CategoryDTO, CartItem } from "@/types";

interface CompletedReceipt {
  id: string;
  code: string;
  source: string;
  payment_method: string;
  cash_received: number | null;
  change_amount: number | null;
  total: number;
  created_at: string;
  transaction_items: Array<{
    id: string;
    qty: string | number;
    unit_price: number;
    subtotal: number;
    products: { name: string; sku: string; unit: string };
  }>;
}

export default function PosPage() {
  const [products, setProducts] = useState<ProductDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [cart, setCart] = useState<CartItem[]>([]);

  // Checkout Bottom Sheet states
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [source, setSource] = useState<"walk-in" | "WhatsApp">("walk-in");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "QRIS">("CASH");
  const [qrisConfirmed, setQrisConfirmed] = useState(false);
  const idempotencyKey = useRef<string | null>(null);
  const [cashReceived, setCashReceived] = useState<string>("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<CompletedReceipt | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        fetch("/api/products", { cache: "no-store" }),
        fetch("/api/categories", { cache: "no-store" }),
      ]);
      if (prodRes.ok) {
        const j = await prodRes.json();
        setProducts(j.data ?? []);
      }
      if (catRes.ok) {
        const j = await catRes.json();
        setCategories(j.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== "ALL" && p.category_id !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.variant ?? "").toLowerCase().includes(q) ||
        (p.categories?.name ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, query, selectedCategory]);

  const cartTotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.sell_price * item.qty, 0),
    [cart]
  );

  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart]
  );
  const cashReceivedAmount = Number(cashReceived);
  const validCashPayment =
    Number.isInteger(cashReceivedAmount) && cashReceivedAmount >= cartTotal;

  function addToCart(product: ProductDTO) {
    if (product.current_stock <= 0) {
      toast.error(`Stok ${product.name} habis!`);
      return;
    }
    setQrisConfirmed(false);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        if (existing.qty >= product.current_stock) {
          toast.warning(
            `Stok maksimal ${product.name} (${product.current_stock} ${product.unit})`
          );
          return prev;
        }
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  }

  function updateQty(productId: string, delta: number) {
    setQrisConfirmed(false);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty > item.product.current_stock) {
            toast.warning(
              `Stok tersedia hanya ${item.product.current_stock} ${item.product.unit}`
            );
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((item) => item.qty > 0)
    );
  }

  function openCheckout() {
    if (cart.length === 0) return;
    setReceipt(null);
    setPaymentMethod("CASH");
    setQrisConfirmed(false);
    idempotencyKey.current = crypto.randomUUID();
    setCashReceived(String(cartTotal));
    setNote("");
    setCheckoutOpen(true);
  }

  async function submitCheckout() {
    if (
      paymentMethod === "CASH" &&
      !validCashPayment
    ) {
      toast.error("Uang tunai yang diterima kurang dari total belanja.");
      return;
    }
    if (paymentMethod === "QRIS" && !qrisConfirmed) {
      toast.error("Konfirmasi penerimaan pembayaran QRIS terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source,
          payment_method: paymentMethod,
          cash_received:
            paymentMethod === "CASH" ? Number(cashReceived) : undefined,
          payment_confirmed: paymentMethod === "QRIS" ? qrisConfirmed : undefined,
          idempotency_key: idempotencyKey.current,
          note: note.trim() || undefined,
          items: cart.map((c) => ({
            product_id: c.product.id,
            qty: c.qty,
          })),
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Transaksi gagal diproses");
        await loadData();
        return;
      }

      setReceipt(json.data);
      setCart([]);
      idempotencyKey.current = null;
      toast.success(`Transaksi ${json.data.code} berhasil dicatat!`);
      window.dispatchEvent(new Event("warky:stock-updated"));
      await loadData();
    } catch {
      toast.error("Koneksi gagal saat menyimpan transaksi.");
    } finally {
      setSubmitting(false);
    }
  }

  const changeAmount = Math.max(0, Number(cashReceived || 0) - cartTotal);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
            Kasir POS Toko Warky
          </h1>
          <p className="mt-0.5 text-xs md:text-sm text-slate-500">
            Pilih barang untuk transaksi Walk-in &amp; WhatsApp (pembayaran
            Tunai atau QRIS).
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2">
          <Badge variant="outline">Pemotongan Stok Atomik</Badge>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Left: Product Catalog */}
        <div className="lg:col-span-8 space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Cari nama barang, SKU, atau varian (contoh: Gas, Galon, Aqua)..."
              className="pl-10 h-11 rounded-2xl bg-white"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory("ALL")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                selectedCategory === "ALL"
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              Semua ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedCategory === cat.id
                    ? "text-white shadow-sm"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
                style={
                  selectedCategory === cat.id
                    ? { backgroundColor: cat.color }
                    : undefined
                }
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      selectedCategory === cat.id ? "#FFFFFF" : cat.color,
                  }}
                />
                {cat.name}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          {loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  className="h-36 rounded-2xl bg-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <Card className="p-10 text-center text-sm text-slate-500">
              Tidak ada barang yang cocok dengan pencarian &ldquo;{query}&rdquo;.
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.product.id === product.id);
                const outOfStock = product.current_stock <= 0;
                const isLow = product.current_stock <= product.min_stock;

                return (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => addToCart(product)}
                    disabled={outOfStock}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-3 md:p-4 text-left transition-colors ${
                      outOfStock
                        ? "border-slate-200 bg-slate-50 opacity-55 cursor-not-allowed"
                        : inCart
                        ? "border-primary bg-primary-subtle ring-2 ring-primary/20"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    {/* Top color bar for instant Gas vs Galon distinction */}
                    <div
                      className="absolute inset-x-3 md:inset-x-4 top-0 h-1 rounded-b-full"
                      style={{ backgroundColor: product.color }}
                    />

                    <div className="flex items-start justify-between gap-1.5 md:gap-2 pt-1">
                      <ProductColorBadge
                        icon={product.icon}
                        color={product.color}
                        imageUrl={product.image_url}
                        alt={product.name}
                        size="lg"
                      />
                      <Badge
                        variant={
                          outOfStock
                            ? "danger"
                            : isLow
                            ? "warning"
                            : "default"
                        }
                        className="tabular-nums text-[10px] md:text-xs"
                      >
                        Stok {product.current_stock}
                      </Badge>
                    </div>

                    <div className="mt-2.5 md:mt-3">
                      <p className="font-semibold text-xs md:text-sm text-slate-900 line-clamp-2">
                        {product.name}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] md:text-[11px] text-slate-400 truncate">
                        {product.sku}
                      </p>
                    </div>

                    <div className="mt-2.5 md:mt-3 flex items-center justify-between gap-1">
                      <span className="font-display text-sm md:text-base font-bold text-slate-900 tabular-nums">
                        {formatRupiah(product.sell_price)}
                      </span>
                      {inCart ? (
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-2 text-xs font-bold text-white tabular-nums">
                          {inCart.qty}x
                        </span>
                      ) : (
                        <span className="text-[10px] md:text-[11px] text-slate-400">
                          /{product.unit}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Active Cart (Desktop & Tablet) */}
        <Card className="hidden md:block lg:col-span-4 lg:sticky lg:top-24 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-primary" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Keranjang Belanja
              </h2>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          {cart.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-600">
                Keranjang masih kosong
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Klik barang di sebelah kiri untuk menambahkan ke transaksi.
              </p>
            </div>
          ) : (
            <>
              <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
                {cart.map(({ product, qty }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-900">
                        {product.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatRupiah(product.sell_price)} × {qty} ={" "}
                        <span className="font-semibold text-slate-800">
                          {formatRupiah(product.sell_price * qty)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, -1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        aria-label="Kurangi"
                      >
                        {qty === 1 ? (
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <span className="w-6 text-center font-mono text-xs font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(product.id, 1)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                        aria-label="Tambah"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-slate-100 pt-3 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Total Item</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {totalItems} item
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">
                    Total Tagihan
                  </span>
                  <span className="font-display text-xl font-bold text-primary tabular-nums">
                    {formatRupiah(cartTotal)}
                  </span>
                </div>
              </div>

              <Button size="lg" className="w-full" onClick={openCheckout}>
                Konfirmasi Pembayaran
              </Button>
            </>
          )}
        </Card>
      </div>

      {/* Mobile Floating Sticky Cart Bar (sits cleanly beside the bottom-left Sidebar FAB) */}
      {cart.length > 0 && !mobileCartOpen && !checkoutOpen && (
        <div className="md:hidden fixed bottom-5 left-[76px] right-4 z-40">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex h-12 w-full items-center justify-between rounded-2xl bg-primary px-4 text-white shadow-lg shadow-primary/30 transition-transform active:scale-[0.98]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-white/20 px-1.5 text-xs font-bold tabular-nums">
                {totalItems}
              </span>
              <span className="truncate text-xs font-medium text-white/90">
                Keranjang
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-display text-sm font-bold tabular-nums">
                {formatRupiah(cartTotal)}
              </span>
              <ShoppingCart className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      {/* Mobile Cart Bottom Sheet */}
      <BottomSheet
        open={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        title={`Keranjang Belanja (${totalItems} item)`}
        description="Sesuaikan jumlah barang lalu lanjut ke pembayaran."
        footer={
          cart.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  Total Tagihan
                </span>
                <span className="font-display text-lg font-bold text-primary tabular-nums">
                  {formatRupiah(cartTotal)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setCart([]);
                    setMobileCartOpen(false);
                  }}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                >
                  Kosongkan
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setMobileCartOpen(false);
                    openCheckout();
                  }}
                >
                  Konfirmasi Pembayaran
                </Button>
              </div>
            </div>
          ) : undefined
        }
      >
        {cart.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            Keranjang masih kosong.
          </div>
        ) : (
          <div className="space-y-2.5">
            {cart.map(({ product, qty }) => (
              <div
                key={product.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {product.name}
                  </p>
                  <p className="font-mono text-xs text-slate-500 tabular-nums">
                    {formatRupiah(product.sell_price)} × {qty} ={" "}
                    <span className="font-semibold text-slate-800">
                      {formatRupiah(product.sell_price * qty)}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateQty(product.id, -1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 active:bg-slate-100"
                    aria-label="Kurangi"
                  >
                    {qty === 1 ? (
                      <Trash2 className="h-4 w-4 text-red-500" />
                    ) : (
                      <Minus className="h-4 w-4" />
                    )}
                  </button>
                  <span className="w-7 text-center font-mono text-sm font-bold tabular-nums">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(product.id, 1)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 active:bg-slate-100"
                    aria-label="Tambah"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </BottomSheet>

      {/* POS Checkout & Receipt Bottom Sheet */}
      <BottomSheet
        open={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        title={receipt ? "Struk Transaksi Berhasil" : "Konfirmasi Pembayaran"}
        description={
          receipt
            ? `Kode transaksi ${receipt.code} — stok telah dipotong secara atomik.`
            : "Pilih kanal pesanan dan metode pembayaran."
        }
        footer={
          receipt ? (
            <div className="flex justify-end gap-2">
              <Button onClick={() => setCheckoutOpen(false)}>
                Transaksi Baru
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] text-slate-500">Total Pembayaran</p>
                <p className="font-display text-lg font-bold text-primary tabular-nums">
                  {formatRupiah(cartTotal)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => setCheckoutOpen(false)}
                  disabled={submitting}
                >
                  Batal
                </Button>
                <Button
                  onClick={submitCheckout}
                  disabled={
                    submitting ||
                    (paymentMethod === "CASH" &&
                      !validCashPayment) ||
                    (paymentMethod === "QRIS" && !qrisConfirmed)
                  }
                >
                  {submitting ? "Memproses..." : "Selesaikan Transaksi"}
                </Button>
              </div>
            </div>
          )
        }
      >
        {receipt ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800">
              <CheckCircle2 className="h-6 w-6 shrink-0" />
              <div>
                <p className="font-semibold text-sm">
                  Pembayaran {receipt.payment_method === "QRIS" ? "QRIS" : "Tunai"} Tercatat
                </p>
                <p className="text-xs">
                  {receipt.code} · {formatDateTimeJakarta(receipt.created_at)} ·{" "}
                  {receipt.source}
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
              {receipt.transaction_items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-slate-900">
                      {item.products.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      {Number(item.qty)} {item.products.unit} ×{" "}
                      {formatRupiah(item.unit_price)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {formatRupiah(item.subtotal)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between py-3 font-bold text-slate-900">
                <span>Total</span>
                <span className="font-mono text-base text-primary tabular-nums">
                  {formatRupiah(receipt.total)}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Order Channel */}
            <div>
              <Label>Kanal Pesanan</Label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSource("walk-in")}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                    source === "walk-in"
                      ? "border-primary bg-primary-subtle text-primary"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <Store className="h-4 w-4" />
                  Walk-in (Toko)
                </button>
                <button
                  type="button"
                  onClick={() => setSource("WhatsApp")}
                  className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                    source === "WhatsApp"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <MessageCircle className="h-4 w-4" />
                  WhatsApp
                </button>
              </div>
            </div>

            {/* Payment method */}
            <div>
              <Label>Metode Pembayaran</Label>
              <div className="grid grid-cols-2 gap-3">
                {(["CASH", "QRIS"] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => {
                      setQrisConfirmed(false);
                      setPaymentMethod(method);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-colors ${
                      paymentMethod === method
                        ? "border-primary bg-primary-subtle text-primary"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {method === "CASH" ? (
                      <Wallet className="h-4 w-4" />
                    ) : (
                      <QrCode className="h-4 w-4" />
                    )}
                    {method === "CASH" ? "Tunai" : "QRIS"}
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic payment section */}
            {paymentMethod === "CASH" ? (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <Wallet className="h-4 w-4" />
                Pembayaran Tunai (CASH)
              </div>
              <div>
                <Label htmlFor="cashReceived">Uang Diterima (Rp)</Label>
                <Input
                  id="cashReceived"
                  type="number"
                  min={0}
                  step={1}
                  value={cashReceived}
                  onChange={(e) => setCashReceived(e.target.value)}
                  className="font-mono text-base font-semibold"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                {[...new Set([cartTotal, 20000, 50000, 100000])].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setCashReceived(String(preset))}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-mono font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {formatRupiah(preset)}
                  </button>
                ))}
              </div>
              {!validCashPayment && (
                <p className="text-xs font-medium text-red-600" role="alert">
                  Uang diterima kurang dari total pembayaran.
                </p>
              )}
              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm">
                <span className="text-slate-600">Kembalian</span>
                <span className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                  {formatRupiah(changeAmount)}
                </span>
              </div>
            </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <QrCode className="h-4 w-4" />
                  <h3>Pembayaran QRIS</h3>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <span className="text-sm text-slate-600">Total pembayaran</span>
                  <span className="font-display text-lg font-bold text-primary tabular-nums">
                    {formatRupiah(cartTotal)}
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  Pastikan pembayaran melalui QRIS milik toko telah diterima dengan nominal yang sesuai.
                </p>
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={qrisConfirmed}
                    onChange={(e) => setQrisConfirmed(e.target.checked)}
                    className="mt-0.5 accent-teal-700"
                  />
                  Pembayaran QRIS telah diterima dan diverifikasi secara manual.
                </label>
              </div>
            )}

            <div>
              <Label htmlFor="posNote">Catatan Opsional (misal: nama pemesan WA)</Label>
              <Input
                id="posNote"
                placeholder="Contoh: Antar ke rumah Pak Budi blok C"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

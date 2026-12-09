"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "./primitives";
import { ProductColorBadge } from "./product-icon";
import type { ProductDTO } from "@/types";

interface ProductComboboxProps {
  products: ProductDTO[];
  value: string;
  onChange: (productId: string) => void;
  placeholder?: string;
  compact?: boolean;
}

export function ProductCombobox({
  products,
  value,
  onChange,
  placeholder = "Cari atau pilih barang...",
  compact = false,
}: ProductComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => products.find((p) => p.id === value) ?? null,
    [products, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.variant ?? "").toLowerCase().includes(q) ||
        (p.categories?.name ?? "").toLowerCase().includes(q)
    );
  }, [products, query]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function getStockVariant(p: ProductDTO): "danger" | "warning" | "success" {
    if (p.current_stock <= 0) return "danger";
    if (p.current_stock <= p.min_stock) return "warning";
    return "success";
  }

  function handleOpenToggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setQuery("");
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      return next;
    });
  }

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        onClick={handleOpenToggle}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-xl border bg-card text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open ? "border-primary ring-2 ring-focus/15" : "border-input hover:bg-hover-surface/60",
          compact ? "min-h-10 px-2.5 py-1.5" : "min-h-12 px-3 py-2"
        )}
      >
        {selected ? (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            {!compact && (
              <ProductColorBadge
                icon={selected.icon}
                color={selected.color}
                imageUrl={selected.image_url}
                alt={selected.name}
                size="sm"
              />
            )}
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "truncate font-semibold text-heading",
                  compact ? "text-xs" : "text-sm"
                )}
              >
                {selected.name}
              </p>
              <p className="truncate font-mono text-[11px] text-muted-foreground">
                {selected.sku}
                {selected.variant ? ` · ${selected.variant}` : ""}
              </p>
            </div>
            <Badge
              variant={getStockVariant(selected)}
              className="shrink-0 tabular-nums"
            >
              Stok {selected.current_stock} {selected.unit}
            </Badge>
          </div>
        ) : (
          <span className="text-sm text-muted-foreground">{placeholder}</span>
        )}
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150",
            open && "rotate-180 text-primary"
          )}
        />
      </button>

      {/* Dropdown Search + List */}
      {open && (
        <div
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl border border-border bg-card shadow-xl shadow-slate-900/10"
        >
          {/* Search input */}
          <div className="flex items-center gap-2 border-b border-border bg-secondary/40 px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik nama barang atau kode SKU..."
              className="w-full bg-transparent text-sm text-heading placeholder:text-muted-foreground focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="rounded-md p-0.5 text-muted-foreground hover:bg-hover-surface hover:text-heading"
                aria-label="Hapus pencarian"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Product options */}
          <div className="max-h-56 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                Barang &ldquo;{query}&rdquo; tidak ditemukan.
              </p>
            ) : (
              filtered.map((p) => {
                const isSelected = p.id === value;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(p.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors",
                      isSelected
                        ? "bg-primary-subtle text-heading"
                        : "hover:bg-hover-surface"
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <ProductColorBadge
                        icon={p.icon}
                        color={p.color}
                        imageUrl={p.image_url}
                        alt={p.name}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-heading">
                          {p.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-muted-foreground">
                          {p.sku}
                          {p.categories?.name ? ` · ${p.categories.name}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <Badge
                        variant={getStockVariant(p)}
                        className="tabular-nums"
                      >
                        {p.current_stock} {p.unit}
                      </Badge>
                      {isSelected && (
                        <Check className="h-4 w-4 text-primary shrink-0" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

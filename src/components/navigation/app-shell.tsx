"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, PackageCheck } from "lucide-react";
import { FloatingPillNavbar } from "./floating-pill-navbar";
import { RadialSidebar } from "./radial-sidebar";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ProductColorBadge } from "@/components/ui/product-icon";
import { Badge, Button } from "@/components/ui/primitives";
import type { ProductDTO, SessionUser } from "@/types";

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const [lowStock, setLowStock] = useState<ProductDTO[]>([]);
  const [lowStockOpen, setLowStockOpen] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/products?lowStockOnly=true", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((json) => {
        if (active && json) setLowStock(json.data ?? []);
      })
      .catch(() => {
        // silent background check
      });
    return () => {
      active = false;
    };
  }, []);

  const loadLowStock = useCallback(async () => {
    try {
      const res = await fetch("/api/products?lowStockOnly=true", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = await res.json();
      setLowStock(json.data ?? []);
    } catch {
      // silent background check
    }
  }, []);

  return (
    <div className="min-h-screen bg-background pb-16">
      <FloatingPillNavbar
        user={user}
        lowStockCount={lowStock.length}
        onOpenLowStock={() => {
          loadLowStock();
          setLowStockOpen(true);
        }}
      />

      <RadialSidebar role={user.role} />

      <main className="mx-auto mt-6 w-full max-w-6xl px-4 sm:px-6 md:pl-20">
        {children}
      </main>

      {/* Global Low-Stock Alert Bottom Sheet */}
      <BottomSheet
        open={lowStockOpen}
        onClose={() => setLowStockOpen(false)}
        title="Peringatan Stok Menipis"
        description="Produk aktif dengan stok saat ini di bawah atau sama dengan batas minimum (threshold)."
        footer={
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Total {lowStock.length} SKU perlu perhatian
            </p>
            {user.role === "owner" ? (
              <Link href="/stock" onClick={() => setLowStockOpen(false)}>
                <Button size="sm">
                  Catat Kulakan / Restok
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLowStockOpen(false)}
              >
                Tutup
              </Button>
            )}
          </div>
        }
      >
        {lowStock.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <PackageCheck className="h-6 w-6" />
            </div>
            <p className="mt-3 font-medium text-slate-900">
              Semua stok dalam kondisi aman
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Tidak ada SKU yang berada di bawah batas minimum saat ini.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {lowStock.map((item) => {
              const deficit = item.min_stock - item.current_stock;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ProductColorBadge
                      icon={item.icon}
                      color={item.color}
                      imageUrl={item.image_url}
                      alt={item.name}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.name}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {item.sku} · Min: {item.min_stock} {item.unit}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={item.current_stock === 0 ? "danger" : "warning"}
                      className="tabular-nums"
                    >
                      <AlertTriangle className="h-3 w-3" />
                      Sisa {item.current_stock} {item.unit}
                    </Badge>
                    {deficit > 0 && (
                      <span className="text-xs font-mono text-red-600">
                        -{deficit}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

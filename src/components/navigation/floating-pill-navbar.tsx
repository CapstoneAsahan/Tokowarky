"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ReceiptText,
  TrendingUp,
  AlertTriangle,
  LogOut,
  Store,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface FloatingPillNavbarProps {
  user: SessionUser;
  lowStockCount: number;
  onOpenLowStock: () => void;
}

export function FloatingPillNavbar({
  user,
  lowStockCount,
  onOpenLowStock,
}: FloatingPillNavbarProps) {
  const pathname = usePathname();

  const coreLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/pos", label: "Kasir POS", icon: ShoppingCart },
    { href: "/products", label: "Produk", icon: Package },
    { href: "/transactions", label: "Riwayat", icon: ReceiptText },
    { href: "/forecasts", label: "Prediksi Stok", icon: TrendingUp },
  ];

  return (
    <header className="hidden md:block sticky top-3 z-40 mx-auto w-full max-w-6xl px-4">
      <nav
        aria-label="Navigasi utama"
        className="flex items-center justify-between gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3 py-2 shadow-md shadow-slate-900/[0.04]"
      >
        {/* Brand pill */}
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 rounded-full py-1 pl-1.5 pr-3 transition-colors hover:bg-slate-100/80"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-sm">
            <Store className="h-4 w-4" />
          </div>
          <div className="hidden sm:block leading-tight">
            <p className="font-display text-sm font-bold text-slate-900">
              Toko Warky
            </p>
            <p className="text-[11px] text-slate-500">
              {user.role === "owner" ? "Pemilik" : "Kasir"}
            </p>
          </div>
        </Link>

        {/* Center Pill Links */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {coreLinks.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                  active
                   ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden md:inline">{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Right Actions: Low-Stock Alert + User + Logout */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenLowStock}
            className={cn(
              "relative flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold transition-colors",
              lowStockCount > 0
                ? "bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
            )}
            title="Peringatan stok menipis"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Stok Tipis</span>
            <span
              className={cn(
                "flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums",
                lowStockCount > 0
                  ? "bg-amber-600 text-white"
                  : "bg-slate-200 text-slate-700"
              )}
            >
              {lowStockCount}
            </span>
          </button>

          <div className="hidden xl:flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="max-w-[120px] truncate text-xs font-medium text-slate-700">
              {user.name}
            </span>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
            title="Keluar (Logout)"
            aria-label="Keluar"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </nav>
    </header>
  );
}

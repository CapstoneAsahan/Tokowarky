"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  ReceiptText,
  ArrowDownUp,
  Truck,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Settings,
  PanelLeftOpen,
  PanelLeftClose,
  Menu,
  X,
  Store,
  AlertTriangle,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SessionUser, UserRole } from "@/types";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
}

const CORE_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dasbor", icon: LayoutDashboard },
  { href: "/pos", label: "Kasir POS", icon: ShoppingCart },
  { href: "/products", label: "Produk", icon: Package },
  { href: "/transactions", label: "Riwayat", icon: ReceiptText },
  { href: "/forecasts", label: "Prediksi Stok", icon: TrendingUp },
];

const OWNER_ITEMS: NavItem[] = [
  { href: "/stock", label: "Stok & Opname", icon: ArrowDownUp, ownerOnly: true },
  { href: "/suppliers", label: "Supplier", icon: Truck, ownerOnly: true },
  { href: "/reports", label: "Laporan", icon: BarChart3, ownerOnly: true },
  { href: "/audit", label: "Audit Trail", icon: ShieldCheck, ownerOnly: true },
  { href: "/settings", label: "Pengaturan", icon: Settings, ownerOnly: true },
];

interface MinimalistFloatingSidebarProps {
  role: UserRole;
  user?: SessionUser;
  lowStockCount?: number;
  onOpenLowStock?: () => void;
}

export function MinimalistFloatingSidebar({
  role,
  user,
  lowStockCount = 0,
  onOpenLowStock,
}: MinimalistFloatingSidebarProps) {
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isOwner = role === "owner";
  const isSidebarFocused = expanded || mobileOpen;

  // Escape key closes sidebar
  useEffect(() => {
    if (!isSidebarFocused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setExpanded(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isSidebarFocused]);

  // Lock background page scrolling while sidebar is expanded/open
  useEffect(() => {
    if (!isSidebarFocused) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [isSidebarFocused]);

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderDesktopItem(item: NavItem) {
    const Icon = item.icon;
    const active = isActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setExpanded(false)}
        aria-current={active ? "page" : undefined}
        title={!expanded ? item.label : undefined}
        className={cn(
          "group relative flex h-10 items-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          expanded ? "gap-3 px-3" : "w-10 justify-center",
          active
            ? "bg-primary text-primary-foreground shadow-subtle"
            : "text-muted-foreground hover:bg-hover-surface hover:text-heading"
        )}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" />
        {expanded ? (
          <span className="truncate text-[13px] font-medium">{item.label}</span>
        ) : (
          <span
            role="tooltip"
            className="pointer-events-none absolute left-full ml-3 whitespace-nowrap rounded-lg border border-border bg-heading px-2.5 py-1 text-xs font-medium text-white opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100"
          >
            {item.label}
          </span>
        )}
      </Link>
    );
  }

  function renderMobileItem(item: NavItem) {
    const Icon = item.icon;
    const active = isActive(item.href);

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={() => setMobileOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-medium transition-colors",
          active
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-body hover:bg-hover-surface hover:text-heading active:bg-slate-100"
        )}
      >
        <Icon className="h-[18px] w-[18px] shrink-0" />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  return (
    <>
      {/* Click-outside backdrop when sidebar is open (desktop & mobile) */}
      {isSidebarFocused && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/35 backdrop-blur-[1px] md:bg-slate-950/15 md:backdrop-blur-none"
          onClick={() => {
            setExpanded(false);
            setMobileOpen(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* Desktop Minimalist Floating Sidebar (left-docked floating rail) */}
      <aside
        aria-label="Navigasi samping"
        className={cn(
          "fixed left-4 top-1/2 hidden -translate-y-1/2 md:flex flex-col rounded-2xl border border-border bg-card p-1.5 shadow-subtle transition-[width] duration-150",
          expanded
            ? "z-50 w-52 shadow-lg shadow-slate-900/[0.08]"
            : "z-40 w-[54px]"
        )}
      >
        {/* Expand / Collapse toggle */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          aria-label={expanded ? "Kecilkan sidebar" : "Perluas sidebar"}
          title={expanded ? "Kecilkan sidebar" : "Perluas sidebar"}
          className={cn(
            "mb-1 flex h-9 items-center rounded-xl text-muted-foreground transition-colors hover:bg-hover-surface hover:text-heading focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
            expanded ? "justify-between px-3" : "w-10 justify-center"
          )}
        >
          {expanded && (
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Menu
            </span>
          )}
          {expanded ? (
            <PanelLeftClose className="h-4 w-4 shrink-0" />
          ) : (
            <PanelLeftOpen className="h-4 w-4 shrink-0" />
          )}
        </button>

        <div className="mx-1.5 mb-1.5 h-px bg-border" />

        <nav className="flex flex-col gap-1">
          {CORE_ITEMS.map(renderDesktopItem)}

          {isOwner && (
            <>
              <div className="mx-1.5 my-1.5 h-px bg-border" />
              {OWNER_ITEMS.map(renderDesktopItem)}
            </>
          )}
        </nav>
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer (Navbar is hidden on mobile) */}
      <div className="md:hidden">
        <aside
          aria-label="Sidebar navigasi mobile"
          aria-hidden={!mobileOpen}
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[84vw] flex-col border-r border-border bg-card shadow-2xl transition-transform duration-200 ease-out",
            mobileOpen ? "translate-x-0" : "-translate-x-full pointer-events-none"
          )}
        >
          {/* Drawer Brand Header */}
          <div className="flex items-center justify-between border-b border-border px-4 py-4">
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 min-w-0"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-sm">
                <Store className="h-4 w-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="truncate font-display text-sm font-bold text-heading">
                  Toko Warky
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {isOwner ? "Pemilik" : "Kasir"}
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup sidebar"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-hover-surface hover:text-heading"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Low-Stock Alert Trigger inside Mobile Sidebar */}
          {onOpenLowStock && (
            <div className="px-3 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenLowStock();
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition-colors",
                  lowStockCount > 0
                    ? "border-amber-200 bg-amber-50 text-amber-900 active:bg-amber-100"
                    : "border-border bg-slate-50 text-slate-600 active:bg-slate-100"
                )}
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle
                    className={cn(
                      "h-4 w-4 shrink-0",
                      lowStockCount > 0 ? "text-amber-600" : "text-slate-400"
                    )}
                  />
                  Peringatan Stok Tipis
                </span>
                <span
                  className={cn(
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                    lowStockCount > 0
                      ? "bg-amber-600 text-white"
                      : "bg-slate-200 text-slate-700"
                  )}
                >
                  {lowStockCount}
                </span>
              </button>
            </div>
          )}

          {/* Scrollable Nav Items */}
          <nav
            aria-label="Menu navigasi mobile"
            className="flex-1 overflow-y-auto px-3 py-3 space-y-4"
          >
            <div>
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Menu Utama
              </p>
              <div className="flex flex-col gap-1">
                {CORE_ITEMS.map(renderMobileItem)}
              </div>
            </div>

            {isOwner && (
              <div>
                <div className="mb-3 h-px bg-border" />
                <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Manajemen Pemilik
                </p>
                <div className="flex flex-col gap-1">
                  {OWNER_ITEMS.map(renderMobileItem)}
                </div>
              </div>
            )}
          </nav>

          {/* Footer: Active User + Logout */}
          <div className="border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2 bg-slate-50/70">
            {user && (
              <div className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-white px-3 py-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-semibold text-heading">
                    {user.name}
                  </p>
                  <p className="truncate font-mono text-[10px] text-muted-foreground">
                    @{user.username}
                  </p>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50/80 text-xs font-semibold text-red-700 transition-colors active:bg-red-100"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </div>
        </aside>

        {/* Floating Sidebar Trigger FAB (bottom-left, thumb-friendly) */}
        {!mobileOpen && (
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-label="Buka sidebar menu"
            className="fixed bottom-5 left-4 z-40 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/90 bg-white/95 text-heading shadow-lg shadow-slate-900/15 backdrop-blur-md transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <Menu className="h-5 w-5" />
            {lowStockCount > 0 && (
              <span
                aria-label={`${lowStockCount} stok tipis`}
                className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-amber-500 px-1 text-[10px] font-bold text-white tabular-nums"
              >
                {lowStockCount > 99 ? "99+" : lowStockCount}
              </span>
            )}
          </button>
        )}
      </div>
    </>
  );
}

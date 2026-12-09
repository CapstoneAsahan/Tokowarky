"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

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

export function MinimalistFloatingSidebar({ role }: { role: UserRole }) {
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
          "flex h-10 items-center gap-3 rounded-xl px-3 text-xs font-medium transition-colors",
          active
            ? "bg-primary text-primary-foreground"
            : "text-body hover:bg-hover-surface hover:text-heading"
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span>{item.label}</span>
      </Link>
    );
  }

  return (
    <>
      {/* Click-outside backdrop when sidebar is open (desktop & mobile) */}
      {isSidebarFocused && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/15"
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

      {/* Mobile Minimalist Floating Menu */}
      <div className="md:hidden">
        <div className="fixed bottom-5 left-4 z-50 flex flex-col items-start gap-2">
          {mobileOpen && (
            <nav
              aria-label="Menu navigasi mobile"
              className="w-52 rounded-2xl border border-border bg-card p-2 shadow-lg shadow-slate-900/10"
            >
              <div className="flex flex-col gap-0.5">
                {CORE_ITEMS.map(renderMobileItem)}
                {isOwner && (
                  <>
                    <div className="my-1.5 h-px bg-border" />
                    {OWNER_ITEMS.map(renderMobileItem)}
                  </>
                )}
              </div>
            </nav>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Tutup menu" : "Buka menu"}
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-xl border shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
              mobileOpen
                ? "border-heading bg-heading text-white"
                : "border-border bg-card text-heading hover:bg-hover-surface"
            )}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
    </>
  );
}

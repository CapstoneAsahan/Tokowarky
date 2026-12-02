"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  X,
  LayoutDashboard,
  ShoppingCart,
  Package,
  ArrowDownUp,
  BarChart3,
  ShieldCheck,
  Settings,
  ReceiptText,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

interface RadialItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  ownerOnly?: boolean;
  color: string;
}

const ALL_ITEMS: RadialItem[] = [
  {
    href: "/dashboard",
    label: "Dasbor Rekap",
    shortLabel: "Dasbor",
    icon: LayoutDashboard,
    color: "#0F766E",
  },
  {
    href: "/pos",
    label: "Kasir POS",
    shortLabel: "POS",
    icon: ShoppingCart,
    color: "#0284C7",
  },
  {
    href: "/products",
    label: "Master Barang",
    shortLabel: "Barang",
    icon: Package,
    color: "#10B981",
  },
  {
    href: "/transactions",
    label: "Riwayat Transaksi",
    shortLabel: "Riwayat",
    icon: ReceiptText,
    color: "#6366F1",
  },
  {
    href: "/stock",
    label: "Kulakan & Opname",
    shortLabel: "Stok",
    icon: ArrowDownUp,
    ownerOnly: true,
    color: "#D97706",
  },
  {
    href: "/suppliers",
    label: "Supplier & Jadwal Agen",
    shortLabel: "Supplier",
    icon: Truck,
    ownerOnly: true,
    color: "#EA580C",
  },
  {
    href: "/reports",
    label: "Laporan & Ekspor",
    shortLabel: "Laporan",
    icon: BarChart3,
    ownerOnly: true,
    color: "#0EA5E9",
  },
  {
    href: "/audit",
    label: "Audit Trail",
    shortLabel: "Audit",
    icon: ShieldCheck,
    ownerOnly: true,
    color: "#8B5CF6",
  },
  {
    href: "/settings",
    label: "Pengaturan & Backup",
    shortLabel: "Pengaturan",
    icon: Settings,
    ownerOnly: true,
    color: "#475569",
  },
];

export function RadialSidebar({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  const items = ALL_ITEMS.filter((item) => !item.ownerOnly || role === "owner");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const count = items.length;
  const isOwnerMenu = count > 5;

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/25"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* White Radial Semicircle Panel containing all menu pills cleanly inside */}
      <aside
        aria-label="Radial Sidebar Menu"
        className="fixed left-0 top-1/2 -translate-y-1/2 z-50 pointer-events-none"
      >
        <div className="relative flex items-center">
          {/* Expanding White Semicircle Container */}
          <div
            className={cn(
              "pointer-events-auto relative flex items-center border-y border-r border-slate-200/90 bg-white/95 shadow-2xl shadow-slate-900/10 transition-all duration-200 origin-left",
              open
                ? isOwnerMenu
                  ? "w-[300px] py-8 pl-20 pr-8 rounded-r-[260px] opacity-100 scale-100"
                  : "w-[260px] py-8 pl-20 pr-8 rounded-r-[180px] opacity-100 scale-100"
                : "w-0 py-0 pl-0 pr-0 rounded-r-full opacity-0 scale-75 overflow-hidden pointer-events-none"
            )}
          >
            <nav className="flex flex-col gap-3 w-full">
              {items.map((item, idx) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);

                // Subtle radial curve inside the white semicircle so items follow the arc
                const t = count > 1 ? (idx / (count - 1)) * 2 - 1 : 0;
                const curveIndent = Math.round(
                  Math.sqrt(Math.max(0, 1 - t * t)) * (isOwnerMenu ? 34 : 24)
                );

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    style={{
                      marginLeft: `${curveIndent}px`,
                    }}
                    className={cn(
                      "flex w-fit items-center gap-2.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap",
                      active
                        ? "border-primary bg-primary text-primary-foreground shadow-sm"
                        : "border-slate-200/90 bg-slate-50/80 text-slate-800 hover:border-primary/40 hover:bg-teal-50/50"
                    )}
                    title={item.label}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full shrink-0"
                      style={{
                        backgroundColor: active
                          ? "rgba(255,255,255,0.2)"
                          : `${item.color}18`,
                        color: active ? "#FFFFFF" : item.color,
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <span>{item.shortLabel}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Center Radial Hub Trigger */}
          <div className="pointer-events-auto fixed left-4 bottom-6 md:bottom-auto md:top-1/2 md:-translate-y-1/2 z-50">
            <button
              type="button"
              onClick={() => setOpen((prev) => !prev)}
              className={cn(
                "relative flex h-[52px] w-[52px] items-center justify-center rounded-full border-2 shadow-lg transition-transform duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-focus/25",
                open
                  ? "border-slate-800 bg-slate-900 text-white rotate-90"
                  : "border-white bg-primary text-primary-foreground hover:scale-105"
              )}
              aria-expanded={open}
              aria-label={open ? "Tutup menu radial" : "Buka menu radial"}
              title="Radial Sidebar — Menu Manajemen"
            >
              {open ? (
                <X className="h-5 w-5" />
              ) : (
                <Compass className="h-5 w-5" />
              )}
            </button>

            {!open && (
              <span className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-slate-900/85 px-2 py-0.5 text-[10px] font-medium text-white whitespace-nowrap">
                Menu
              </span>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}

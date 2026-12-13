"use client";

import {
  Droplet,
  Flame,
  ShoppingBag,
  CupSoda,
  Cookie,
  Package,
  IceCream,
  Tag,
  Coffee,
  Milk,
  Utensils,
  Box,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

const ICON_MAP: Record<string, LucideIcon> = {
  droplet: Droplet,
  flame: Flame,
  "shopping-bag": ShoppingBag,
  "cup-soda": CupSoda,
  cookie: Cookie,
  package: Package,
  "ice-cream": IceCream,
  tag: Tag,
  coffee: Coffee,
  milk: Milk,
  utensils: Utensils,
  box: Box,
  sparkles: Sparkles,
};

export const AVAILABLE_ICONS = [
  { value: "flame", label: "Gas LPG (Api)" },
  { value: "droplet", label: "Air Galon (Tetes Air)" },
  { value: "cup-soda", label: "Minuman Kemasan" },
  { value: "ice-cream", label: "Es Krim / Dingin" },
  { value: "cookie", label: "Makanan Ringan" },
  { value: "shopping-bag", label: "Sembako" },
  { value: "package", label: "Dus / Paket" },
  { value: "coffee", label: "Kopi / Teh" },
  { value: "milk", label: "Susu" },
  { value: "tag", label: "Umum" },
];

export const CONTRAST_COLORS = [
  { value: "#EF4444", label: "Merah (Gas)" },
  { value: "#0EA5E9", label: "Biru Langit (Galon)" },
  { value: "#0284C7", label: "Biru Tua (Aqua)" },
  { value: "#10B981", label: "Hijau Emerald" },
  { value: "#059669", label: "Hijau Tua" },
  { value: "#F59E0B", label: "Kuning Amber" },
  { value: "#8B5CF6", label: "Ungu" },
  { value: "#EC4899", label: "Merah Muda" },
  { value: "#0F766E", label: "Teal Warky" },
];

export function ProductIcon({
  name,
  className = "h-5 w-5",
  style,
}: {
  name?: string | null;
  className?: string;
  style?: React.CSSProperties;
}) {
  const key = (name ?? "package").toLowerCase();
  const Icon = ICON_MAP[key] ?? Package;
  return <Icon className={className} style={style} />;
}

export function ProductColorBadge({
  icon,
  color,
  imageUrl,
  alt,
  size = "md",
}: {
  icon?: string | null;
  color?: string | null;
  imageUrl?: string | null;
  alt?: string;
  size?: "sm" | "md" | "lg";
}) {
  const hex = color || "#0F766E";
  const dims =
    size === "sm"
      ? "h-9 w-9 rounded-lg"
      : size === "lg"
      ? "h-14 w-14 rounded-2xl"
      : "h-11 w-11 rounded-xl";
  const iconSize =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-6 w-6" : "h-5 w-5";

  if (imageUrl) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border bg-slate-100 ${dims}`}
        style={{ borderColor: `${hex}55` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={alt ?? "Produk"}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center border ${dims}`}
      style={{
        backgroundColor: `${hex}18`,
        borderColor: `${hex}40`,
        color: hex,
      }}
    >
      <ProductIcon name={icon} className={iconSize} />
    </div>
  );
}

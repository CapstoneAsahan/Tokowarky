import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  return "\uFEFF" + lines.join("\r\n");
}

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const entity = searchParams.get("entity") ?? "products";
  const today = new Date().toISOString().slice(0, 10);

  if (entity === "products") {
    const products = await prisma.products.findMany({
      include: { categories: { select: { name: true } } },
      orderBy: { name: "asc" },
    });

    const csv = toCsv(
      [
        "SKU",
        "Nama Barang",
        "Kategori",
        "Satuan",
        "Varian",
        "Harga Modal",
        "Harga Jual",
        "Stok Saat Ini",
        "Stok Minimum",
        "Arsip",
      ],
      products.map((p) => [
        p.sku,
        p.name,
        p.categories.name,
        p.unit,
        p.variant ?? "",
        p.cost_price,
        p.sell_price,
        p.current_stock,
        p.min_stock,
        p.is_archived ? "Ya" : "Tidak",
      ])
    );

    await recordAuditLog({
      userId: user.id,
      action: "EXPORT_CSV_PRODUCTS",
      entity: "products",
      metadata: { count: products.length },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="toko-warky-produk-${today}.csv"`,
      },
    });
  }

  if (entity === "transactions") {
    const transactions = await prisma.transactions.findMany({
      include: {
        users: { select: { name: true, username: true } },
        transaction_items: {
          include: { products: { select: { sku: true, name: true } } },
        },
      },
      orderBy: { created_at: "desc" },
    });

    const csv = toCsv(
      [
        "Kode",
        "Waktu (ISO)",
        "Jenis",
        "Kanal",
        "Metode Bayar",
        "Status",
        "Total (Rp)",
        "Kasir",
        "Alasan Void",
        "Daftar Item",
      ],
      transactions.map((t) => [
        t.code,
        t.created_at.toISOString(),
        t.type,
        t.source,
        t.payment_method,
        t.status,
        t.total,
        t.users?.name ?? "Sistem/Historis",
        t.void_reason ?? "",
        t.transaction_items
          .map((i) => `${i.products.sku} x${Number(i.qty)}`)
          .join("; "),
      ])
    );

    await recordAuditLog({
      userId: user.id,
      action: "EXPORT_CSV_TRANSACTIONS",
      entity: "transactions",
      metadata: { count: transactions.length },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="toko-warky-transaksi-${today}.csv"`,
      },
    });
  }

  if (entity === "stock_movements") {
    const movements = await prisma.stock_movements.findMany({
      include: {
        products: { select: { sku: true, name: true, unit: true } },
        users: { select: { name: true } },
      },
      orderBy: { created_at: "desc" },
    });

    const csv = toCsv(
      [
        "Waktu (ISO)",
        "SKU",
        "Nama Barang",
        "Jenis Mutasi",
        "Perubahan Stok",
        "Satuan",
        "Alasan",
        "Petugas",
      ],
      movements.map((m) => [
        m.created_at.toISOString(),
        m.products.sku,
        m.products.name,
        m.type,
        Number(m.qty_delta),
        m.products.unit,
        m.reason ?? "",
        m.users?.name ?? "Sistem",
      ])
    );

    await recordAuditLog({
      userId: user.id,
      action: "EXPORT_CSV_STOCK_MOVEMENTS",
      entity: "stock_movements",
      metadata: { count: movements.length },
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="toko-warky-mutasi-stok-${today}.csv"`,
      },
    });
  }

  return NextResponse.json(
    { error: "Parameter entity harus products, transactions, atau stock_movements." },
    { status: 400 }
  );
}

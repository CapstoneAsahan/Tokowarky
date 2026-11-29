import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { getProductImageMap } from "@/lib/product-images";

interface SummaryRow {
  today_total: bigint | number | null;
  today_count: bigint | number | null;
  month_total: bigint | number | null;
  month_count: bigint | number | null;
  all_time_total: bigint | number | null;
  all_time_count: bigint | number | null;
  walkin_total: bigint | number | null;
  whatsapp_total: bigint | number | null;
}

interface DailyRow {
  date: string;
  total: bigint | number;
  count: bigint | number;
}

interface TopProductRow {
  sku: string;
  name: string;
  unit: string;
  color: string;
  icon: string;
  product_id: string;
  qty: string | number;
  revenue: bigint | number;
}

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const [
    summaryRows,
    dailyRows,
    topProductRows,
    activeProducts,
    recentTransactions,
    categoriesCount,
    suppliersCount,
    imageMap,
  ] = await Promise.all([
    prisma.$queryRaw<SummaryRow[]>`
      SELECT
        COALESCE(SUM(CASE WHEN DATE(created_at AT TIME ZONE 'Asia/Jakarta') = DATE(NOW() AT TIME ZONE 'Asia/Jakarta') THEN total ELSE 0 END), 0) AS today_total,
        COUNT(CASE WHEN DATE(created_at AT TIME ZONE 'Asia/Jakarta') = DATE(NOW() AT TIME ZONE 'Asia/Jakarta') THEN 1 END) AS today_count,
        COALESCE(SUM(CASE WHEN TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') = TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') THEN total ELSE 0 END), 0) AS month_total,
        COUNT(CASE WHEN TO_CHAR(created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') = TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM') THEN 1 END) AS month_count,
        COALESCE(SUM(total), 0) AS all_time_total,
        COUNT(*) AS all_time_count,
        COALESCE(SUM(CASE WHEN source = 'walk-in' THEN total ELSE 0 END), 0) AS walkin_total,
        COALESCE(SUM(CASE WHEN source = 'WhatsApp' THEN total ELSE 0 END), 0) AS whatsapp_total
      FROM transactions
      WHERE type = 'sale' AND status = 'completed'
    `,
    prisma.$queryRaw<DailyRow[]>`
      SELECT
        TO_CHAR(DATE(created_at AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM-DD') AS date,
        COALESCE(SUM(total), 0) AS total,
        COUNT(*) AS count
      FROM transactions
      WHERE type = 'sale' AND status = 'completed'
      GROUP BY DATE(created_at AT TIME ZONE 'Asia/Jakarta')
      ORDER BY DATE(created_at AT TIME ZONE 'Asia/Jakarta') DESC
      LIMIT 14
    `,
    prisma.$queryRaw<TopProductRow[]>`
      SELECT
        p.id AS product_id,
        p.sku,
        p.name,
        p.unit,
        p.color,
        p.icon,
        COALESCE(SUM(ti.qty), 0) AS qty,
        COALESCE(SUM(ti.subtotal), 0) AS revenue
      FROM transaction_items ti
      JOIN transactions t ON t.id = ti.transaction_id
      JOIN products p ON p.id = ti.product_id
      WHERE t.type = 'sale' AND t.status = 'completed'
      GROUP BY p.id, p.sku, p.name, p.unit, p.color, p.icon
      ORDER BY revenue DESC
      LIMIT 6
    `,
    prisma.products.findMany({
      where: { is_archived: false },
      select: {
        id: true,
        sku: true,
        name: true,
        unit: true,
        current_stock: true,
        min_stock: true,
        icon: true,
        color: true,
      },
      orderBy: { name: "asc" },
    }),
    prisma.transactions.findMany({
      take: 8,
      orderBy: { created_at: "desc" },
      select: {
        id: true,
        code: true,
        type: true,
        source: true,
        payment_method: true,
        status: true,
        total: true,
        created_at: true,
        users: { select: { name: true } },
      },
    }),
    prisma.categories.count({ where: { is_active: true } }),
    prisma.suppliers.count({ where: { is_active: true } }),
    getProductImageMap(),
  ]);

  const s = summaryRows[0];
  const lowStockProducts = activeProducts
    .filter((p) => p.current_stock <= p.min_stock)
    .sort((a, b) => a.current_stock - a.min_stock - (b.current_stock - b.min_stock))
    .map((p) => ({ ...p, image_url: imageMap[p.id] ?? null }));

  return NextResponse.json({
    data: {
      summary: {
        todaySalesTotal: Number(s?.today_total ?? 0),
        todayTxCount: Number(s?.today_count ?? 0),
        monthSalesTotal: Number(s?.month_total ?? 0),
        monthTxCount: Number(s?.month_count ?? 0),
        allTimeSalesTotal: Number(s?.all_time_total ?? 0),
        totalCompletedSales: Number(s?.all_time_count ?? 0),
        activeProductsCount: activeProducts.length,
        lowStockCount: lowStockProducts.length,
        categoriesCount,
        suppliersCount,
      },
      lowStockProducts,
      salesChart: dailyRows
        .map((r) => ({
          date: r.date,
          total: Number(r.total),
          count: Number(r.count),
        }))
        .reverse(),
      topProducts: topProductRows.map((p) => ({
        sku: p.sku,
        name: p.name,
        unit: p.unit,
        color: p.color,
        icon: p.icon,
        image_url: imageMap[p.product_id] ?? null,
        qty: Number(p.qty),
        revenue: Number(p.revenue),
      })),
      sourceBreakdown: {
        "walk-in": Number(s?.walkin_total ?? 0),
        WhatsApp: Number(s?.whatsapp_total ?? 0),
      },
      recentTransactions,
    },
  });
}

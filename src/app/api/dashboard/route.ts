import { NextResponse } from "next/server";
import { z } from "zod";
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

const dashboardChartQuerySchema = z.object({
  granularity: z.enum(["daily", "monthly"]).optional(),
  period: z.enum(["7d", "14d", "30d", "6m", "12m"]).optional(),
  chartOnly: z.enum(["true", "false"]).optional().transform((value) => value === "true"),
});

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

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const query = dashboardChartQuerySchema.safeParse({
    granularity: searchParams.get("granularity") ?? undefined,
    period: searchParams.get("period") ?? undefined,
    chartOnly: searchParams.get("chartOnly") ?? undefined,
  });
  if (!query.success) {
    return NextResponse.json(
      { error: query.error.issues[0]?.message ?? "Filter grafik tidak valid" },
      { status: 400 }
    );
  }

  const granularity = query.data.granularity ?? "daily";
  const period = query.data.period ?? (granularity === "daily" ? "7d" : "6m");
  const chartOnly = query.data.chartOnly ?? false;
  const validPeriod =
    granularity === "daily"
      ? period === "7d" || period === "14d" || period === "30d"
      : period === "6m" || period === "12m";
  if (!validPeriod) {
    return NextResponse.json(
      { error: "Rentang periode tidak sesuai dengan granularitas grafik" },
      { status: 400 }
    );
  }

  const chartRowsPromise =
    granularity === "daily"
      ? prisma.$queryRaw<DailyRow[]>`
          WITH bounds AS (
            SELECT (NOW() AT TIME ZONE 'Asia/Jakarta')::date AS today
          ),
          buckets AS (
            SELECT generate_series(
              (today - (${Number(period.slice(0, -1))}::integer - 1))::timestamp,
              today::timestamp,
              INTERVAL '1 day'
            )::date AS bucket
            FROM bounds
          )
          SELECT
            TO_CHAR(b.bucket, 'YYYY-MM-DD') AS date,
            COALESCE(SUM(t.total), 0) AS total,
            COUNT(t.id)::bigint AS count
          FROM buckets b
          LEFT JOIN transactions t
            ON t.type = 'sale'
            AND t.status = 'completed'
            AND t.created_at >= (b.bucket::timestamp AT TIME ZONE 'Asia/Jakarta')
            AND t.created_at < ((b.bucket + 1)::timestamp AT TIME ZONE 'Asia/Jakarta')
          GROUP BY b.bucket
          ORDER BY b.bucket ASC
        `
      : prisma.$queryRaw<DailyRow[]>`
          WITH bounds AS (
            SELECT DATE_TRUNC(
              'month',
              NOW() AT TIME ZONE 'Asia/Jakarta'
            ) AS current_month
          ),
          buckets AS (
            SELECT generate_series(
              current_month - (${Number(period.slice(0, -1)) - 1}::integer * INTERVAL '1 month'),
              current_month,
              INTERVAL '1 month'
            ) AS bucket
            FROM bounds
          )
          SELECT
            TO_CHAR(b.bucket, 'YYYY-MM') AS date,
            COALESCE(SUM(t.total), 0) AS total,
            COUNT(t.id)::bigint AS count
          FROM buckets b
          LEFT JOIN transactions t
            ON t.type = 'sale'
            AND t.status = 'completed'
            AND DATE_TRUNC(
              'month',
              t.created_at AT TIME ZONE 'Asia/Jakarta'
            ) = b.bucket
          GROUP BY b.bucket
          ORDER BY b.bucket ASC
        `;

  if (chartOnly) {
    let chartRows: DailyRow[];
    try {
      chartRows = await chartRowsPromise;
    } catch (error) {
      console.error("Dashboard chart query failed", error);
      return NextResponse.json(
        { error: "Gagal memuat grafik penjualan." },
        { status: 500 }
      );
    }
    return NextResponse.json({
      data: createSalesChartPayload(chartRows, granularity, period),
    });
  }

  const dashboardQueries = await Promise.all([
      chartRowsPromise,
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
  ]).catch((error: unknown) => {
    console.error("Dashboard data query failed", error);
    return null;
  });
  if (!dashboardQueries) {
    return NextResponse.json(
      { error: "Gagal memuat data dashboard." },
      { status: 500 }
    );
  }

  const [
    chartRows,
    summaryRows,
    topProductRows,
    activeProducts,
    recentTransactions,
    categoriesCount,
    suppliersCount,
    imageMap,
  ] = dashboardQueries;

  const s = summaryRows[0];
  const chartPayload = createSalesChartPayload(chartRows, granularity, period);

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
      ...chartPayload,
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

function createSalesChartPayload(
  rows: DailyRow[],
  granularity: "daily" | "monthly",
  period: "7d" | "14d" | "30d" | "6m" | "12m"
) {
  const salesChart = rows.map((row) => ({
    date: row.date,
    total: Number(row.total),
    count: Number(row.count),
  }));
  const totalRevenue = salesChart.reduce((total, row) => total + row.total, 0);
  const rangeStart = salesChart[0]?.date ?? "";
  const rangeEnd = salesChart.at(-1)?.date ?? "";

  return {
    salesChart,
    salesChartMeta: {
      granularity,
      period,
      rangeStart,
      rangeEnd,
      timezone: "Asia/Jakarta" as const,
      averageRevenue: salesChart.length ? totalRevenue / salesChart.length : 0,
      currentPeriod: rangeEnd,
      currentPeriodIncomplete: true,
    },
  };
}

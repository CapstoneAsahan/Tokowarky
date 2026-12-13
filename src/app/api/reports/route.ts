import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";

function getJakartaDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate") ?? "";
  const endDate = searchParams.get("endDate") ?? "";
  const prefix = searchParams.get("prefix") ?? "ALL";

  const where: Record<string, unknown> = {
    type: "sale",
    status: "completed",
  };

  if (startDate || endDate) {
    const createdAtFilter: Record<string, Date> = {};
    if (startDate) {
      createdAtFilter.gte = new Date(`${startDate}T00:00:00+07:00`);
    }
    if (endDate) {
      createdAtFilter.lte = new Date(`${endDate}T23:59:59+07:00`);
    }
    where.created_at = createdAtFilter;
  }

  if (prefix !== "ALL") {
    where.code = { startsWith: prefix };
  }

  const transactions = await prisma.transactions.findMany({
    where,
    include: {
      users: { select: { name: true, username: true } },
      transaction_items: {
        include: {
          products: {
            select: {
              id: true,
              sku: true,
              name: true,
              unit: true,
              categories: { select: { name: true } },
            },
          },
        },
      },
    },
    orderBy: { created_at: "desc" },
  });

  let totalRevenue = 0;
  let totalCost = 0;
  let totalItemsSold = 0;

  const bySkuMap = new Map<
    string,
    {
      sku: string;
      name: string;
      category: string;
      unit: string;
      qty: number;
      revenue: number;
      cost: number;
      profit: number;
    }
  >();

  const byDateMap = new Map<
    string,
    { date: string; transactions: number; revenue: number; cost: number; profit: number }
  >();

  for (const tx of transactions) {
    totalRevenue += tx.total;
    const dStr = getJakartaDate(tx.created_at);
    const dayEntry = byDateMap.get(dStr) ?? {
      date: dStr,
      transactions: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
    };
    dayEntry.transactions += 1;
    dayEntry.revenue += tx.total;

    for (const item of tx.transaction_items) {
      const qtyNum = Number(item.qty);
      const itemCost = item.cost_price * qtyNum;
      const itemProfit = item.subtotal - itemCost;
      totalCost += itemCost;
      totalItemsSold += qtyNum;
      dayEntry.cost += itemCost;
      dayEntry.profit += itemProfit;

      const skuEntry = bySkuMap.get(item.products.sku) ?? {
        sku: item.products.sku,
        name: item.products.name,
        category: item.products.categories.name,
        unit: item.products.unit,
        qty: 0,
        revenue: 0,
        cost: 0,
        profit: 0,
      };
      skuEntry.qty += qtyNum;
      skuEntry.revenue += item.subtotal;
      skuEntry.cost += itemCost;
      skuEntry.profit += itemProfit;
      bySkuMap.set(item.products.sku, skuEntry);
    }

    byDateMap.set(dStr, dayEntry);
  }

  return NextResponse.json({
    data: {
      summary: {
        totalTransactions: transactions.length,
        totalRevenue,
        totalCost,
        estimatedProfit: totalRevenue - totalCost,
        totalItemsSold,
      },
      bySku: Array.from(bySkuMap.values()).sort((a, b) => b.revenue - a.revenue),
      byDate: Array.from(byDateMap.values()).sort((a, b) =>
        b.date.localeCompare(a.date)
      ),
    },
  });
}

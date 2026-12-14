import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";

const querySchema = z.object({
  productId: z.string().uuid(),
});

interface LatestForecastRow {
  id: string;
  productId: string;
  tanggalPrediksi: Date;
  stokSaatIni: number;
  prediksi7Hari: number;
  leadTimeHari: number;
  safetyStock: number;
  saranRestock: number;
  status: string;
}

interface DailySaleRow {
  tgl: Date;
  qty: number;
}

function toJakartaDateString(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function getIsoDayOfWeek(dateStr: string): number {
  const d = new Date(`${dateStr}T12:00:00+07:00`);
  return d.getUTCDay(); // 0=Sun .. 6=Sat
}

export async function GET(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    productId: searchParams.get("productId") ?? "",
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Parameter productId tidak valid." },
      { status: 400 }
    );
  }

  const { productId } = parsed.data;

  try {
    const [product, forecastRows, saleRows, latestGlobalRows] =
      await Promise.all([
        prisma.products.findUnique({
          where: { id: productId },
          select: {
            id: true,
            sku: true,
            name: true,
            unit: true,
            current_stock: true,
            min_stock: true,
            is_archived: true,
            product_suppliers: {
              where: { is_primary: true },
              select: {
                suppliers: {
                  select: {
                    name: true,
                    lead_time_days: true,
                    delivery_days: true,
                    is_active: true,
                  },
                },
              },
              take: 1,
            },
          },
        }),
        prisma.$queryRaw<LatestForecastRow[]>`
          SELECT
            id,
            "productId",
            "tanggalPrediksi",
            "stokSaatIni",
            "prediksi7Hari",
            "leadTimeHari",
            "safetyStock",
            "saranRestock",
            status
          FROM "Forecasts"
          WHERE "productId" = ${productId}::uuid
          ORDER BY "tanggalPrediksi" DESC, "createdAt" DESC
          LIMIT 1
        `,
        prisma.$queryRaw<DailySaleRow[]>`
          SELECT
            DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') AS tgl,
            SUM(ti.qty)::double precision AS qty
          FROM transaction_items ti
          JOIN transactions t ON t.id = ti.transaction_id
          WHERE ti.product_id = ${productId}::uuid
            AND t.type = 'sale'
            AND t.status = 'completed'
          GROUP BY 1
          ORDER BY 1 ASC
        `,
        prisma.$queryRaw<Array<{ max_tgl: Date | null }>>`
          SELECT MAX(DATE(created_at AT TIME ZONE 'Asia/Jakarta')) AS max_tgl
          FROM transactions
          WHERE type = 'sale' AND status = 'completed'
        `,
      ]);

    if (!product || product.is_archived) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan atau sudah diarsipkan." },
        { status: 404 }
      );
    }

    const todayStr = toJakartaDateString(new Date());
    const latestSaleDate = latestGlobalRows[0]?.max_tgl
      ? toJakartaDateString(latestGlobalRows[0].max_tgl)
      : todayStr;

    const diffDays = Math.round(
      (new Date(`${todayStr}T12:00:00+07:00`).getTime() -
        new Date(`${latestSaleDate}T12:00:00+07:00`).getTime()) /
        86_400_000
    );
    const anchorDateStr = diffDays <= 14 ? todayStr : latestSaleDate;

    const saleMap = new Map<string, number>();
    for (const row of saleRows) {
      saleMap.set(toJakartaDateString(row.tgl), Number(row.qty) || 0);
    }

    // 14 hari aktual terakhir berakhir di anchorDateStr
    const actualPoints: Array<{ date: string; actual: number }> = [];
    for (let offset = -13; offset <= 0; offset += 1) {
      const dateStr = addDays(anchorDateStr, offset);
      actualPoints.push({
        date: dateStr,
        actual: Number((saleMap.get(dateStr) ?? 0).toFixed(2)),
      });
    }

    const forecast = forecastRows[0] ?? null;
    const primarySupplier =
      product.product_suppliers[0]?.suppliers?.is_active
        ? product.product_suppliers[0].suppliers
        : null;

    const leadTimeDays =
      forecast?.leadTimeHari ?? primarySupplier?.lead_time_days ?? 2;
    const safetyStock = forecast?.safetyStock ?? 0;
    const total7d = forecast?.prediksi7Hari ?? 0;
    const avgDailyDemand = total7d / 7;
    const reorderPoint = Math.max(
      product.min_stock,
      Math.ceil(avgDailyDemand * leadTimeDays + safetyStock)
    );

    // Hitung bobot hari dalam seminggu dari histori penjualan aktual
    const dowTotals = new Array<number>(7).fill(0);
    const dowCounts = new Array<number>(7).fill(0);
    for (const pt of actualPoints) {
      const dow = getIsoDayOfWeek(pt.date);
      dowTotals[dow] += pt.actual;
      dowCounts[dow] += 1;
    }
    const dowMeans = dowTotals.map((sum, i) =>
      dowCounts[i] > 0 ? sum / dowCounts[i] : 0
    );
    const overallMean =
      actualPoints.reduce((acc, p) => acc + p.actual, 0) /
      Math.max(1, actualPoints.length);
    const variance =
      actualPoints.reduce((acc, p) => acc + (p.actual - overallMean) ** 2, 0) /
      Math.max(1, actualPoints.length);
    const stdDev = Math.sqrt(variance);
    const margin = Math.max(0.5, Number((1.28 * stdDev).toFixed(1)));

    const futureDates = Array.from({ length: 7 }, (_, i) =>
      addDays(anchorDateStr, i + 1)
    );
    const rawWeights = futureDates.map((d) => {
      const dow = getIsoDayOfWeek(d);
      return dowMeans[dow] > 0 ? dowMeans[dow] : Math.max(0.1, overallMean);
    });
    const weightSum = rawWeights.reduce((a, b) => a + b, 0);

    const chartSeries: Array<{
      date: string;
      actual: number | null;
      forecast: number | null;
      lower: number | null;
      upper: number | null;
      band: [number, number] | null;
    }> = actualPoints.map((pt, index) => {
      const isLastActual = index === actualPoints.length - 1;
      return {
        date: pt.date,
        actual: pt.actual,
        forecast: isLastActual ? pt.actual : null,
        lower: isLastActual ? pt.actual : null,
        upper: isLastActual ? pt.actual : null,
        band: isLastActual ? [pt.actual, pt.actual] : null,
      };
    });

    const dailyForecasts = futureDates.map((dateStr, idx) => {
      const val =
        total7d <= 0
          ? 0
          : weightSum > 0
            ? Number(((total7d * rawWeights[idx]) / weightSum).toFixed(1))
            : Number((total7d / 7).toFixed(1));
      const low = Math.max(0, Number((val - margin).toFixed(1)));
      const high = Number((val + margin).toFixed(1));
      return { date: dateStr, forecast: val, lower: low, upper: high };
    });

    for (const df of dailyForecasts) {
      chartSeries.push({
        date: df.date,
        actual: null,
        forecast: df.forecast,
        lower: df.lower,
        upper: df.upper,
        band: [df.lower, df.upper],
      });
    }

    // Simulasi penurunan stok harian hingga 90 hari (mengadopsi logika predict.py)
    // serta kurva simulasi 14 hari ke depan untuk visualisasi dashboard.
    const forecastBaseDate = forecast
      ? toJakartaDateString(forecast.tanggalPrediksi)
      : todayStr;
    const fallbackDaily = avgDailyDemand > 0 ? Number(avgDailyDemand.toFixed(2)) : 0;

    let simStock = product.current_stock;
    let daysUntilStockout: number | null =
      product.current_stock <= 0 ? 0 : null;
    let daysUntilMinStock: number | null =
      product.current_stock <= product.min_stock ? 0 : null;
    let daysUntilReorder: number | null =
      product.current_stock <= reorderPoint ? 0 : null;

    const depletionSeries: Array<{
      day: number;
      date: string;
      projectedStock: number;
      dailyDemand: number;
    }> = [
      {
        day: 0,
        date: forecastBaseDate,
        projectedStock: product.current_stock,
        dailyDemand: 0,
      },
    ];

    if (fallbackDaily > 0 || dailyForecasts.some((d) => d.forecast > 0)) {
      for (let d = 1; d <= 90; d += 1) {
        const demand =
          d <= dailyForecasts.length
            ? dailyForecasts[d - 1].forecast
            : fallbackDaily;
        simStock = Math.max(0, Number((simStock - demand).toFixed(1)));

        if (d <= 14) {
          depletionSeries.push({
            day: d,
            date: addDays(forecastBaseDate, d),
            projectedStock: simStock,
            dailyDemand: Number(demand.toFixed(1)),
          });
        }

        if (daysUntilReorder === null && simStock <= reorderPoint) {
          daysUntilReorder = d;
        }
        if (daysUntilMinStock === null && simStock <= product.min_stock) {
          daysUntilMinStock = d;
        }
        if (daysUntilStockout === null && simStock <= 0) {
          daysUntilStockout = d;
        }
      }
    } else {
      // Tidak ada proyeksi penjualan -> stok mendatar selama 14 hari
      for (let d = 1; d <= 14; d += 1) {
        depletionSeries.push({
          day: d,
          date: addDays(forecastBaseDate, d),
          projectedStock: product.current_stock,
          dailyDemand: 0,
        });
      }
    }

    const orderInDays =
      product.current_stock <= reorderPoint
        ? 0
        : daysUntilReorder !== null
          ? Math.max(0, daysUntilReorder - leadTimeDays)
          : Math.max(0, 7 - leadTimeDays);
    const recommendedOrderDate = addDays(forecastBaseDate, orderInDays);
    const estStockoutDate =
      daysUntilStockout !== null
        ? addDays(forecastBaseDate, daysUntilStockout)
        : null;

    return NextResponse.json({
      data: {
        product: {
          id: product.id,
          sku: product.sku,
          name: product.name,
          unit: product.unit,
          currentStock: product.current_stock,
          minStock: product.min_stock,
        },
        forecast: forecast
          ? {
              tanggalPrediksi: forecastBaseDate,
              stokSaatIni: forecast.stokSaatIni,
              prediksi7Hari: forecast.prediksi7Hari,
              leadTimeHari: forecast.leadTimeHari,
              safetyStock: forecast.safetyStock,
              saranRestock: forecast.saranRestock,
              status: forecast.status,
            }
          : null,
        insight: {
          predicted7dTotal: total7d,
          avgDailyDemand: Number(avgDailyDemand.toFixed(1)),
          currentStock: product.current_stock,
          minStock: product.min_stock,
          reorderPoint,
          recommendedOrderQty: forecast?.saranRestock ?? 0,
          supplierName: primarySupplier?.name ?? null,
          supplierDeliveryDays: primarySupplier?.delivery_days ?? null,
          leadTimeDays,
          orderInDays,
          recommendedOrderDate,
          daysUntilMinStock,
          daysUntilStockout,
          estStockoutDate,
        },
        chartSeries,
        depletionSeries,
      },
    });
  } catch (error) {
    console.error("[GET /api/forecasts/detail]", error);
    return NextResponse.json(
      { error: "Gagal memuat detail grafik prediksi." },
      { status: 500 }
    );
  }
}

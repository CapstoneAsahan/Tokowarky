import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";

const statusPriority: Record<string, number> = {
  KRITIS: 0,
  WASPADA: 1,
  AMAN: 2,
};

interface ForecastRow {
  id: string;
  productId: string;
  tanggalPrediksi: Date;
  stokSaatIni: number;
  prediksi7Hari: number;
  leadTimeHari: number;
  safetyStock: number;
  saranRestock: number;
  status: string;
  sku: string;
  productName: string;
  unit: string;
}

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const [rows, activeProducts] = await Promise.all([
      prisma.$queryRaw<ForecastRow[]>`
        SELECT DISTINCT ON (p.id)
          f.id,
          f."productId",
          f."tanggalPrediksi",
          f."stokSaatIni",
          f."prediksi7Hari",
          f."leadTimeHari",
          f."safetyStock",
          f."saranRestock",
          f.status,
          p.sku,
          p.name AS "productName",
          p.unit
        FROM "Forecasts" f
        JOIN products p ON p.id = f."productId"
        WHERE p.is_archived = false
        ORDER BY p.id, f."tanggalPrediksi" DESC, f."createdAt" DESC
      `,
      prisma.products.findMany({
        where: { is_archived: false },
        select: { id: true, sku: true, name: true, unit: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const data = rows.map((row) => ({
      id: row.id,
      productId: row.productId,
      tanggalPrediksi: row.tanggalPrediksi,
      stokSaatIni: row.stokSaatIni,
      prediksi7Hari: row.prediksi7Hari,
      leadTimeHari: row.leadTimeHari,
      safetyStock: row.safetyStock,
      saranRestock: row.saranRestock,
      status: row.status,
      products: {
        sku: row.sku,
        name: row.productName,
        unit: row.unit,
      },
    }));

    data.sort(
      (a, b) =>
        (statusPriority[a.status] ?? 3) - (statusPriority[b.status] ?? 3) ||
        b.saranRestock - a.saranRestock ||
        a.products.name.localeCompare(b.products.name, "id")
    );

    const forecastedProductIds = new Set(data.map((forecast) => forecast.productId));
    const unavailableProducts = activeProducts.filter(
      (product) => !forecastedProductIds.has(product.id)
    );
    const latestForecastDate = rows.reduce<Date | null>(
      (latest, row) =>
        !latest || row.tanggalPrediksi > latest ? row.tanggalPrediksi : latest,
      null
    );

    return NextResponse.json({
      data,
      forecastDate: latestForecastDate?.toISOString().slice(0, 10) ?? null,
      unavailableProducts,
    });
  } catch (error) {
    console.error("[GET /api/forecasts]", error);
    return NextResponse.json(
      { error: "Gagal memuat hasil prediksi stok." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";

const statusPriority: Record<string, number> = {
  KRITIS: 0,
  WASPADA: 1,
  AMAN: 2,
};

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  try {
    const latestForecast = await prisma.forecasts.findFirst({
      where: { products: { is: { is_archived: false } } },
      orderBy: [{ tanggalPrediksi: "desc" }, { createdAt: "desc" }],
      select: { tanggalPrediksi: true },
    });

    if (!latestForecast) {
      return NextResponse.json({ data: [], forecastDate: null });
    }

    const data = await prisma.forecasts.findMany({
      where: {
        tanggalPrediksi: latestForecast.tanggalPrediksi,
        products: { is: { is_archived: false } },
      },
      select: {
        id: true,
        tanggalPrediksi: true,
        stokSaatIni: true,
        prediksi7Hari: true,
        leadTimeHari: true,
        safetyStock: true,
        saranRestock: true,
        status: true,
        products: {
          select: { sku: true, name: true, unit: true },
        },
      },
    });

    data.sort(
      (a, b) =>
        (statusPriority[a.status] ?? 3) - (statusPriority[b.status] ?? 3) ||
        b.saranRestock - a.saranRestock ||
        a.products.name.localeCompare(b.products.name, "id")
    );

    return NextResponse.json({
      data,
      forecastDate: latestForecast.tanggalPrediksi.toISOString().slice(0, 10),
    });
  } catch (error) {
    console.error("[GET /api/forecasts]", error);
    return NextResponse.json(
      { error: "Gagal memuat hasil prediksi stok." },
      { status: 500 }
    );
  }
}

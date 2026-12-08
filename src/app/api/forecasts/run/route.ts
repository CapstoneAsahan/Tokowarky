import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import {
  dispatchForecastWorkflow,
  ForecastWorkflowError,
} from "@/lib/forecast-workflow";

const requestSchema = z.object({
  productId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const { errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Permintaan prediksi tidak valid." },
      { status: 400 }
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "ID produk tidak valid." },
      { status: 400 }
    );
  }

  if (parsed.data.productId) {
    const product = await prisma.products.findFirst({
      where: { id: parsed.data.productId, is_archived: false },
      select: { id: true },
    });
    if (!product) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan atau sudah diarsipkan." },
        { status: 404 }
      );
    }
  }

  try {
    const result = await dispatchForecastWorkflow(parsed.data.productId);
    return NextResponse.json(
      {
        data: {
          status: "requested",
          productId: parsed.data.productId ?? null,
          workflowUrl: result.workflowUrl,
        },
      },
      { status: 202 }
    );
  } catch (error) {
    if (error instanceof ForecastWorkflowError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.statusCode }
      );
    }
    console.error("[POST /api/forecasts/run]", error);
    return NextResponse.json(
      { error: "Gagal memulai proses prediksi stok." },
      { status: 500 }
    );
  }
}

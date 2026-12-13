import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { dispatchForecastWorkflow } from "@/lib/forecast-workflow";
import { getProductImageMap, setProductImage } from "@/lib/product-images";

const createProductSchema = z.object({
  sku: z.string().trim().min(2, "SKU minimal 2 karakter").max(50),
  name: z.string().trim().min(2, "Nama barang minimal 2 karakter").max(150),
  category_id: z.string().uuid("Kategori tidak valid"),
  unit: z.string().trim().min(1, "Satuan wajib diisi").max(30),
  variant: z.string().trim().max(50).optional().nullable(),
  cost_price: z.coerce.number().int().min(0),
  sell_price: z.coerce.number().int().min(0),
  current_stock: z.coerce.number().int().min(0).default(0),
  min_stock: z.coerce.number().int().min(0).default(5),
  icon: z.string().trim().min(1).max(50).default("package"),
  color: z.string().trim().min(3).max(20).default("#0F766E"),
  image_url: z.string().trim().max(500).optional().nullable(),
});

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const categoryId = searchParams.get("categoryId")?.trim() ?? "";
  const includeArchived =
    user.role === "owner" && searchParams.get("includeArchived") === "true";
  const lowStockOnly = searchParams.get("lowStockOnly") === "true";

  const where: Record<string, unknown> = {};
  if (!includeArchived) {
    where.is_archived = false;
  }
  if (categoryId) {
    where.category_id = categoryId;
  }
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { sku: { contains: q, mode: "insensitive" } },
      { variant: { contains: q, mode: "insensitive" } },
    ];
  }

  const [fetchedProducts, imageMap] = await Promise.all([
    prisma.products.findMany({
      where,
      include: {
        categories: {
          select: { id: true, name: true, slug: true, icon: true, color: true },
        },
      },
      orderBy: [{ is_archived: "asc" }, { name: "asc" }],
    }),
    getProductImageMap(),
  ]);

  const products = lowStockOnly
    ? fetchedProducts.filter((p) => p.current_stock <= p.min_stock)
    : fetchedProducts;

  return NextResponse.json({
    data: products.map((p) => ({
      ...p,
      image_url: imageMap[p.id] ?? null,
    })),
  });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data barang tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const normalizedSku = data.sku.toUpperCase();

    const existing = await prisma.products.findFirst({
      where: {
        sku: { equals: normalizedSku, mode: "insensitive" },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: `SKU "${normalizedSku}" sudah digunakan oleh barang lain.` },
        { status: 409 }
      );
    }

    const created = await prisma.products.create({
      data: {
        sku: normalizedSku,
        name: data.name,
        category_id: data.category_id,
        unit: data.unit,
        variant: data.variant || null,
        cost_price: data.cost_price,
        sell_price: data.sell_price,
        current_stock: data.current_stock,
        min_stock: data.min_stock,
        icon: data.icon,
        color: data.color,
      },
      include: { categories: true },
    });

    if (data.image_url) {
      await setProductImage(created.id, data.image_url);
    }

    await recordAuditLog({
      userId: user.id,
      action: "CREATE_PRODUCT",
      entity: "products",
      entityId: created.id,
      afterJson: { ...created, image_url: data.image_url ?? null },
    });

    let forecastTrigger: { status: "requested" } | { status: "failed"; error: string };
    try {
      await dispatchForecastWorkflow(created.id);
      forecastTrigger = { status: "requested" };
    } catch (error) {
      console.error("[POST /api/products] Forecast dispatch failed", error);
      forecastTrigger = {
        status: "failed",
        error:
          error instanceof Error
            ? error.message
            : "Prediksi otomatis gagal dijalankan.",
      };
    }

    return NextResponse.json(
      {
        data: { ...created, image_url: data.image_url ?? null },
        forecastTrigger,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/products]", err);
    return NextResponse.json(
      { error: "Gagal menambahkan barang baru." },
      { status: 500 }
    );
  }
}

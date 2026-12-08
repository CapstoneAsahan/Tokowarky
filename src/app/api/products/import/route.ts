import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { dispatchForecastWorkflow } from "@/lib/forecast-workflow";
import { slugify } from "@/lib/utils";

const importRowSchema = z.object({
  sku: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(150),
  category: z.string().trim().min(1).max(100),
  unit: z.string().trim().min(1).max(30).default("pcs"),
  variant: z.string().trim().max(50).optional().nullable(),
  cost_price: z.coerce.number().int().min(0).default(0),
  sell_price: z.coerce.number().int().min(0).default(0),
  current_stock: z.coerce.number().int().min(0).default(0),
  min_stock: z.coerce.number().int().min(0).default(5),
  icon: z.string().trim().max(50).optional().default("package"),
  color: z.string().trim().max(20).optional().default("#0F766E"),
});

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada baris CSV untuk diimpor." },
        { status: 400 }
      );
    }

    const categories = await prisma.categories.findMany();
    const categoryMap = new Map(
      categories.map((c) => [c.name.toLowerCase(), c.id])
    );

    const results = {
      created: 0,
      skipped: 0,
      errors: [] as string[],
    };

    for (let i = 0; i < rows.length; i++) {
      const parsed = importRowSchema.safeParse(rows[i]);
      if (!parsed.success) {
        results.skipped++;
        results.errors.push(
          `Baris ${i + 1}: ${parsed.error.issues[0]?.message ?? "Format tidak valid"}`
        );
        continue;
      }

      const row = parsed.data;
      const sku = row.sku.toUpperCase();

      const existing = await prisma.products.findFirst({
        where: { sku: { equals: sku, mode: "insensitive" } },
      });
      if (existing) {
        results.skipped++;
        results.errors.push(`Baris ${i + 1}: SKU ${sku} sudah ada (dilewati).`);
        continue;
      }

      let categoryId = categoryMap.get(row.category.toLowerCase());
      if (!categoryId) {
        const newCat = await prisma.categories.create({
          data: {
            name: row.category,
            slug: slugify(row.category) || `cat-${Date.now()}`,
            icon: row.icon || "package",
            color: row.color || "#0F766E",
          },
        });
        categoryId = newCat.id;
        categoryMap.set(newCat.name.toLowerCase(), newCat.id);
      }

      await prisma.products.create({
        data: {
          sku,
          name: row.name,
          category_id: categoryId,
          unit: row.unit,
          variant: row.variant || null,
          cost_price: row.cost_price,
          sell_price: row.sell_price,
          current_stock: row.current_stock,
          min_stock: row.min_stock,
          icon: row.icon || "package",
          color: row.color || "#0F766E",
        },
      });
      results.created++;
    }

    await recordAuditLog({
      userId: user.id,
      action: "IMPORT_PRODUCTS_CSV",
      entity: "products",
      metadata: results,
    });

    let forecastTrigger:
      | { status: "not_needed" }
      | { status: "requested" }
      | { status: "failed"; error: string } = { status: "not_needed" };

    if (results.created > 0) {
      try {
        await dispatchForecastWorkflow();
        forecastTrigger = { status: "requested" };
      } catch (error) {
        console.error(
          "[POST /api/products/import] Forecast dispatch failed",
          error
        );
        forecastTrigger = {
          status: "failed",
          error:
            error instanceof Error
              ? error.message
              : "Prediksi otomatis gagal dijalankan.",
        };
      }
    }

    return NextResponse.json({ data: results, forecastTrigger });
  } catch (err) {
    console.error("[POST /api/products/import]", err);
    return NextResponse.json(
      { error: "Gagal memproses impor CSV." },
      { status: 500 }
    );
  }
}

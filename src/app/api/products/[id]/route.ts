import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { setProductImage } from "@/lib/product-images";

const updateProductSchema = z.object({
  sku: z.string().trim().min(2).max(50).optional(),
  name: z.string().trim().min(2).max(150).optional(),
  category_id: z.string().uuid().optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  variant: z.string().trim().max(50).optional().nullable(),
  cost_price: z.coerce.number().int().min(0).optional(),
  sell_price: z.coerce.number().int().min(0).optional(),
  min_stock: z.coerce.number().int().min(0).optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: z.string().trim().min(3).max(20).optional(),
  image_url: z.string().trim().max(500).optional().nullable(),
  is_archived: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;

  try {
    const before = await prisma.products.findUnique({ where: { id } });
    if (!before) {
      return NextResponse.json(
        { error: "Barang tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.sku) {
      const normalizedSku = data.sku.toUpperCase();
      const duplicate = await prisma.products.findFirst({
        where: {
          sku: { equals: normalizedSku, mode: "insensitive" },
          NOT: { id },
        },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `SKU "${normalizedSku}" sudah dipakai barang lain.` },
          { status: 409 }
        );
      }
      data.sku = normalizedSku;
    }

    const { image_url, ...productUpdateData } = data;

    const updated = await prisma.products.update({
      where: { id },
      data: productUpdateData,
      include: { categories: true },
    });

    if (image_url !== undefined) {
      await setProductImage(id, image_url);
    }

    await recordAuditLog({
      userId: user.id,
      action:
        data.is_archived !== undefined && data.is_archived !== before.is_archived
          ? data.is_archived
            ? "ARCHIVE_PRODUCT"
            : "RESTORE_PRODUCT"
          : "UPDATE_PRODUCT",
      entity: "products",
      entityId: id,
      beforeJson: before,
      afterJson: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("[PATCH /api/products/[id]]", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data barang." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;

  try {
    const existing = await prisma.products.findUnique({
      where: { id },
      include: {
        _count: {
          select: { transaction_items: true, stock_movements: true },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Barang tidak ditemukan." },
        { status: 404 }
      );
    }

    const hasHistory =
      existing._count.transaction_items > 0 || existing._count.stock_movements > 0;

    if (hasHistory) {
      const archived = await prisma.products.update({
        where: { id },
        data: { is_archived: true },
      });

      await recordAuditLog({
        userId: user.id,
        action: "ARCHIVE_PRODUCT",
        entity: "products",
        entityId: id,
        beforeJson: existing,
        afterJson: archived,
        metadata: { reason: "Memiliki riwayat transaksi/mutasi, diarsipkan otomatis." },
      });

      return NextResponse.json({
        data: archived,
        archived: true,
        message: "Barang memiliki riwayat transaksi sehingga diarsipkan secara aman.",
      });
    }

    await prisma.products.delete({ where: { id } });

    await recordAuditLog({
      userId: user.id,
      action: "DELETE_PRODUCT",
      entity: "products",
      entityId: id,
      beforeJson: existing,
    });

    return NextResponse.json({
      deleted: true,
      message: "Barang berhasil dihapus permanen.",
    });
  } catch (err) {
    console.error("[DELETE /api/products/[id]]", err);
    return NextResponse.json(
      { error: "Gagal menghapus atau mengarsipkan barang." },
      { status: 500 }
    );
  }
}

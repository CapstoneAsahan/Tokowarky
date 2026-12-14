import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const opnameSchema = z.object({
  product_id: z.string().uuid("Produk wajib dipilih"),
  physical_stock: z.coerce.number().int().min(0, "Stok fisik tidak boleh negatif"),
  reason: z
    .string()
    .trim()
    .min(5, "Alasan opname wajib diisi minimal 5 karakter")
    .max(300),
});

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = opnameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data opname tidak valid" },
        { status: 400 }
      );
    }

    const { product_id, physical_stock, reason } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const product = await tx.products.findUnique({ where: { id: product_id } });
      if (!product) {
        throw new Error("NOT_FOUND:Produk tidak ditemukan.");
      }

      const oldStock = product.current_stock;
      const delta = physical_stock - oldStock;

      const updatedProduct = await tx.products.update({
        where: { id: product_id },
        data: { current_stock: physical_stock },
      });

      const movement = await tx.stock_movements.create({
        data: {
          product_id,
          type: "adjustment",
          qty_delta: delta,
          reason: `Opname Stok: ${reason}`,
          user_id: user.id,
        },
      });

      await recordAuditLog(
        {
          userId: user.id,
          action: "STOCK_OPNAME",
          entity: "products",
          entityId: product_id,
          beforeJson: { sku: product.sku, name: product.name, current_stock: oldStock },
          afterJson: { sku: product.sku, name: product.name, current_stock: physical_stock },
          metadata: { delta, reason, movement_id: movement.id },
        },
        tx
      );

      return { product: updatedProduct, movement, delta };
    }, { maxWait: 10000, timeout: 20000 });

    return NextResponse.json(
      {
        data: result,
        message: "Opname stok berhasil disimpan dan tercatat di audit trail.",
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal menyimpan opname stok.";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.replace("NOT_FOUND:", "") }, { status: 404 });
    }
    console.error("[POST /api/stock/opname]", err);
    return NextResponse.json(
      { error: "Gagal menyimpan opname stok." },
      { status: 500 }
    );
  }
}

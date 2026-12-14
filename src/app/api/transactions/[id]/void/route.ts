import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const voidSchema = z.object({
  reason: z.string().trim().min(3, "Alasan pembatalan wajib diisi (minimal 3 karakter)").max(300),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = voidSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Alasan pembatalan wajib diisi" },
        { status: 400 }
      );
    }

    const { reason } = parsed.data;

    await prisma.$transaction(
      async (tx) => {
        const existing = await tx.transactions.findUnique({
          where: { id },
          include: { transaction_items: true },
        });

        if (!existing) {
          throw new Error("NOT_FOUND:Transaksi tidak ditemukan.");
        }
        if (existing.status === "void") {
          throw new Error("CONFLICT:Transaksi ini sudah pernah dibatalkan (void).");
        }
        if (existing.type !== "sale") {
          throw new Error("CONFLICT:Hanya transaksi penjualan yang dapat dibatalkan via void POS.");
        }

        await tx.transactions.update({
          where: { id },
          data: {
            status: "void",
            void_reason: reason,
          },
        });

        // Restore stock and write reversal stock_movements
        for (const item of existing.transaction_items) {
          const qtyInt = Math.round(Number(item.qty));
          await tx.products.update({
            where: { id: item.product_id },
            data: {
              current_stock: { increment: qtyInt },
            },
          });
        }

        if (existing.transaction_items.length > 0) {
          await tx.stock_movements.createMany({
            data: existing.transaction_items.map((item) => ({
              product_id: item.product_id,
              type: "void",
              qty_delta: Math.round(Number(item.qty)),
              reference_id: existing.id,
              reason: `Void/Reversal ${existing.code}: ${reason}`,
              user_id: user.id,
            })),
          });
        }

        await recordAuditLog(
          {
            userId: user.id,
            action: "VOID_TRANSACTION",
            entity: "transactions",
            entityId: existing.id,
            beforeJson: { status: existing.status, code: existing.code, total: existing.total },
            afterJson: { status: "void", void_reason: reason },
            metadata: { reversed_items_count: existing.transaction_items.length },
          },
          tx
        );
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const voidedTx = await prisma.transactions.findUnique({
      where: { id },
      include: {
        users: { select: { id: true, name: true, username: true, role: true } },
        transaction_items: {
          include: {
            products: { select: { id: true, sku: true, name: true, unit: true } },
          },
        },
      },
    });

    return NextResponse.json({
      data: voidedTx,
      message: "Transaksi berhasil dibatalkan dan stok telah dikembalikan.",
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gagal membatalkan transaksi.";
    if (msg.startsWith("NOT_FOUND:")) {
      return NextResponse.json({ error: msg.replace("NOT_FOUND:", "") }, { status: 404 });
    }
    if (msg.startsWith("CONFLICT:")) {
      return NextResponse.json({ error: msg.replace("CONFLICT:", "") }, { status: 409 });
    }
    console.error("[POST /api/transactions/[id]/void]", err);
    return NextResponse.json({ error: "Gagal membatalkan transaksi." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { generateTransactionCode } from "@/lib/utils";

const stockInSchema = z.object({
  supplier_id: z.string().uuid().optional().nullable(),
  payment_method: z.enum(["CASH", "QRIS", "UNKNOWN"]).default("CASH"),
  note: z.string().trim().max(300).optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        qty: z.coerce.number().int().min(1, "Jumlah masuk minimal 1"),
        cost_price: z.coerce.number().int().min(0),
      })
    )
    .min(1, "Minimal 1 barang masuk"),
});

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = stockInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data barang masuk tidak valid" },
        { status: 400 }
      );
    }

    const { supplier_id, payment_method, note, items } = parsed.data;

    let supplierName = "Supplier Umum";
    if (supplier_id) {
      const sup = await prisma.suppliers.findUnique({ where: { id: supplier_id } });
      if (sup) supplierName = sup.name;
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const productIds = Array.from(new Set(items.map((i) => i.product_id)));
        const products = await tx.products.findMany({
          where: { id: { in: productIds } },
        });
        const productMap = new Map(products.map((p) => [p.id, p]));

        let grandTotal = 0;
        const lineItems: Array<{
          product_id: string;
          qty: number;
          cost_price: number;
          subtotal: number;
        }> = [];

        for (const item of items) {
          const product = productMap.get(item.product_id);
          if (!product) {
            throw new Error("NOT_FOUND:Produk tidak ditemukan.");
          }

          const subtotal = item.cost_price * item.qty;
          grandTotal += subtotal;

          await tx.products.update({
            where: { id: product.id },
            data: {
              current_stock: { increment: item.qty },
              cost_price: item.cost_price > 0 ? item.cost_price : product.cost_price,
            },
          });

          lineItems.push({
            product_id: product.id,
            qty: item.qty,
            cost_price: item.cost_price,
            subtotal,
          });
        }

        const code = generateTransactionCode("PURCH");

        const transaction = await tx.transactions.create({
          data: {
            code,
            type: "purchase",
            source: "walk-in",
            payment_method,
            status: "completed",
            cashier_id: user.id,
            total: grandTotal,
          },
        });

        await tx.transaction_items.createMany({
          data: lineItems.map((li) => ({
            transaction_id: transaction.id,
            product_id: li.product_id,
            qty: li.qty,
            unit_price: li.cost_price,
            cost_price: li.cost_price,
            subtotal: li.subtotal,
          })),
        });

        await tx.stock_movements.createMany({
          data: lineItems.map((li) => ({
            product_id: li.product_id,
            type: "purchase",
            qty_delta: li.qty,
            reference_id: transaction.id,
            reason: note
              ? `Kulakan dari ${supplierName}: ${note}`
              : `Kulakan dari ${supplierName}`,
            user_id: user.id,
          })),
        });

        await recordAuditLog(
          {
            userId: user.id,
            action: "STOCK_IN_PURCHASE",
            entity: "transactions",
            entityId: transaction.id,
            afterJson: {
              code,
              supplier: supplierName,
              total: grandTotal,
              items: lineItems,
            },
            metadata: note ? { note } : undefined,
          },
          tx
        );

        return transaction;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    return NextResponse.json(
      { data: result, message: "Barang masuk (kulakan) berhasil dicatat." },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/stock/in]", err);
    return NextResponse.json(
      { error: "Gagal mencatat barang masuk." },
      { status: 500 }
    );
  }
}

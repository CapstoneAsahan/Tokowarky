import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { generateTransactionCode } from "@/lib/utils";

const saleItemSchema = z.object({
  product_id: z.string().uuid(),
  qty: z.coerce.number().int().min(1, "Jumlah minimal 1"),
});

const createSaleSchema = z.object({
  source: z.enum(["walk-in", "WhatsApp"]).default("walk-in"),
  payment_method: z.enum(["CASH", "QRIS"]).default("CASH"),
  cash_received: z.coerce.number().int().min(0).optional(),
  payment_confirmed: z.boolean().optional(),
  idempotency_key: z.string().uuid(),
  items: z.array(saleItemSchema).min(1, "Minimal 1 item di keranjang"),
  note: z.string().trim().max(250).optional(),
});

export async function GET(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "";
  const status = searchParams.get("status") ?? "";
  const source = searchParams.get("source") ?? "";
  const paymentMethod = searchParams.get("paymentMethod") ?? "";
  const q = searchParams.get("q")?.trim() ?? "";
  const limit = Math.min(Number(searchParams.get("limit") ?? 50), 200);
  const page = Math.max(Number(searchParams.get("page") ?? 1), 1);

  const where: Record<string, unknown> = {};
  if (type) where.type = type;
  if (status) where.status = status;
  if (source) where.source = source;
  if (paymentMethod) where.payment_method = paymentMethod;
  if (q) {
    where.OR = [
      { code: { contains: q, mode: "insensitive" } },
      {
        transaction_items: {
          some: {
            products: {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { sku: { contains: q, mode: "insensitive" } },
              ],
            },
          },
        },
      },
    ];
  }

  const [totalCount, transactions] = await Promise.all([
    prisma.transactions.count({ where }),
    prisma.transactions.findMany({
      where,
      include: {
        users: { select: { id: true, name: true, username: true, role: true } },
        transaction_items: {
          include: {
            products: {
              select: { id: true, sku: true, name: true, unit: true, icon: true, color: true },
            },
          },
        },
      },
      orderBy: { created_at: "desc" },
      take: limit,
      skip: (page - 1) * limit,
    }),
  ]);

  const data = transactions.map((transaction) => {
    const { is_reconciled, ...rest } = transaction;
    return {
      ...rest,
      ...(user.role === "owner" ? { is_reconciled } : {}),
    };
  });

  return NextResponse.json({
    data,
    pagination: {
      total: totalCount,
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
    },
  });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner", "cashier"]);
  if (errorResponse) return errorResponse;

  let requestIdempotencyKey: string | undefined;
  try {
    const body = await request.json();
    const parsed = createSaleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data transaksi tidak valid" },
        { status: 400 }
      );
    }

    const {
      source,
      payment_method,
      cash_received,
      payment_confirmed,
      idempotency_key,
      items,
      note,
    } = parsed.data;
    requestIdempotencyKey = idempotency_key;

    const existingTx = await prisma.transactions.findUnique({
      where: { idempotency_key },
      include: {
        users: { select: { id: true, name: true, username: true, role: true } },
        transaction_items: {
          include: {
            products: { select: { id: true, sku: true, name: true, unit: true } },
          },
        },
      },
    });
    if (existingTx) {
      if (user.role !== "owner" && existingTx.cashier_id !== user.id) {
        return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
      }
      return NextResponse.json({ data: existingTx, idempotentReplay: true });
    }

    // Aggregate duplicate product_ids in cart
    const qtyByProduct = new Map<string, number>();
    for (const item of items) {
      qtyByProduct.set(
        item.product_id,
        (qtyByProduct.get(item.product_id) ?? 0) + item.qty
      );
    }
    const aggregatedItems = Array.from(qtyByProduct.entries()).map(
      ([product_id, qty]) => ({ product_id, qty })
    );

    const createdTxId = await prisma.$transaction(
      async (tx) => {
        const productIds = aggregatedItems.map((i) => i.product_id);
        const products = await tx.products.findMany({
          where: { id: { in: productIds } },
        });
        const productMap = new Map(products.map((p) => [p.id, p]));

        let grandTotal = 0;
        const lineItems: Array<{
          product_id: string;
          qty: number;
          unit_price: number;
          cost_price: number;
          subtotal: number;
          name: string;
        }> = [];

        for (const item of aggregatedItems) {
          const product = productMap.get(item.product_id);
          if (!product || product.is_archived) {
            throw new Error("STOCK_ERR:Produk tidak ditemukan atau sudah diarsipkan.");
          }
          const subtotal = product.sell_price * item.qty;
          grandTotal += subtotal;
          lineItems.push({
            product_id: product.id,
            qty: item.qty,
            unit_price: product.sell_price,
            cost_price: product.cost_price,
            subtotal,
            name: product.name,
          });
        }

        if (payment_method === "CASH") {
          if (cash_received === undefined || cash_received < grandTotal) {
            throw new Error("PAYMENT_ERR:Uang tunai yang diterima harus mencukupi total pembayaran.");
          }
        } else if (payment_confirmed !== true) {
          throw new Error("PAYMENT_ERR:Konfirmasi penerimaan pembayaran QRIS wajib diberikan.");
        }

        // Atomic stock decrement with race-condition guard (current_stock >= qty)
        for (const item of aggregatedItems) {
          const product = productMap.get(item.product_id);
          if (!product || product.is_archived) {
            throw new Error(
              `STOCK_ERR:Produk tidak ditemukan atau sudah diarsipkan.`
            );
          }

          const updated = await tx.products.updateMany({
            where: {
              id: product.id,
              is_archived: false,
              current_stock: { gte: item.qty },
            },
            data: {
              current_stock: { decrement: item.qty },
            },
          });

          if (updated.count === 0) {
            throw new Error(
              `STOCK_ERR:Stok "${product.name}" tidak mencukupi (tersedia ${product.current_stock} ${product.unit}, diminta ${item.qty}).`
            );
          }
        }

        const code = generateTransactionCode("POS");

        const transaction = await tx.transactions.create({
          data: {
            code,
            type: "sale",
            source,
            payment_method,
            cash_received: payment_method === "CASH" ? cash_received : null,
            change_amount:
              payment_method === "CASH" ? (cash_received ?? 0) - grandTotal : null,
            payment_confirmed: payment_method === "QRIS" ? true : null,
            idempotency_key,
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
            unit_price: li.unit_price,
            cost_price: li.cost_price,
            subtotal: li.subtotal,
          })),
        });

        await tx.stock_movements.createMany({
          data: lineItems.map((li) => ({
            product_id: li.product_id,
            type: "sale",
            qty_delta: -li.qty,
            reference_id: transaction.id,
            reason: note
              ? `Penjualan POS (${source}/${payment_method}) - ${note}`
              : `Penjualan POS (${source}/${payment_method})`,
            user_id: user.id,
          })),
        });

        await recordAuditLog(
          {
            userId: user.id,
            action: "CREATE_POS_SALE",
            entity: "transactions",
            entityId: transaction.id,
            afterJson: {
              code: transaction.code,
              source,
              payment_method,
              total: grandTotal,
              cash_received: payment_method === "CASH" ? cash_received : null,
              change_amount:
                payment_method === "CASH" ? (cash_received ?? 0) - grandTotal : null,
              payment_confirmed: payment_method === "QRIS" ? true : null,
              items: lineItems,
            },
            metadata: note ? { note } : undefined,
          },
          tx
        );

        return transaction.id;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const createdTx = await prisma.transactions.findUnique({
      where: { id: createdTxId },
      include: {
        users: { select: { id: true, name: true, username: true, role: true } },
        transaction_items: {
          include: {
            products: { select: { id: true, sku: true, name: true, unit: true } },
          },
        },
      },
    });

    return NextResponse.json({ data: createdTx }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal memproses transaksi.";
    if (message.startsWith("STOCK_ERR:")) {
      return NextResponse.json(
        { error: message.replace("STOCK_ERR:", "") },
        { status: 409 }
      );
    }
    if (message.startsWith("PAYMENT_ERR:")) {
      return NextResponse.json(
        { error: message.replace("PAYMENT_ERR:", "") },
        { status: 400 }
      );
    }
    if (
      err instanceof Error &&
      "code" in err &&
      err.code === "P2002"
    ) {
      if (requestIdempotencyKey) {
        const replay = await prisma.transactions.findUnique({
          where: { idempotency_key: requestIdempotencyKey },
          include: {
            users: { select: { id: true, name: true, username: true, role: true } },
            transaction_items: {
              include: {
                products: { select: { id: true, sku: true, name: true, unit: true } },
              },
            },
          },
        });
        if (replay && (user.role === "owner" || replay.cashier_id === user.id)) {
          return NextResponse.json({ data: replay, idempotentReplay: true });
        }
      }
    }
    console.error("[POST /api/transactions]", err);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menyimpan transaksi POS." },
      { status: 500 }
    );
  }
}

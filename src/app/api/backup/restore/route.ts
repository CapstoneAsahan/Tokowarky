import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const backupTablesSchema = z.object({
  categories: z.array(z.record(z.string(), z.unknown())).default([]),
  suppliers: z.array(z.record(z.string(), z.unknown())).default([]),
  settings: z.array(z.record(z.string(), z.unknown())).default([]),
  products: z.array(z.record(z.string(), z.unknown())).default([]),
  product_suppliers: z.array(z.record(z.string(), z.unknown())).default([]),
  transactions: z.array(z.record(z.string(), z.unknown())).default([]),
  transaction_items: z.array(z.record(z.string(), z.unknown())).default([]),
  stock_movements: z.array(z.record(z.string(), z.unknown())).default([]),
  forecasts: z.array(z.record(z.string(), z.unknown())).default([]),
  users: z.array(z.record(z.string(), z.unknown())).optional().default([]),
  audit_logs: z.array(z.record(z.string(), z.unknown())).optional().default([]),
});

const restoreRequestSchema = z.object({
  dryRun: z.boolean().default(true),
  backup: z.object({
    exported_at: z.string().optional(),
    tables: backupTablesSchema,
  }),
});

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = restoreRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Format file backup JSON tidak valid.",
        },
        { status: 400 }
      );
    }

    const { dryRun, backup } = parsed.data;
    const t = backup.tables;

    // Referential integrity checks on the backup payload
    const categoryIds = new Set(t.categories.map((c) => String(c.id ?? "")));
    const supplierIds = new Set(t.suppliers.map((s) => String(s.id ?? "")));
    const productIds = new Set(t.products.map((p) => String(p.id ?? "")));
    const txIds = new Set(t.transactions.map((tx) => String(tx.id ?? "")));

    const integrityIssues: string[] = [];

    for (const p of t.products) {
      if (!p.id || !p.sku || !p.name) {
        integrityIssues.push("Ada baris products tanpa id/sku/name.");
        break;
      }
      if (p.category_id && !categoryIds.has(String(p.category_id))) {
        integrityIssues.push(
          `Produk ${String(p.sku)} merujuk category_id yang tidak ada di backup.`
        );
        break;
      }
    }

    for (const ps of t.product_suppliers) {
      if (
        !productIds.has(String(ps.product_id ?? "")) ||
        !supplierIds.has(String(ps.supplier_id ?? ""))
      ) {
        integrityIssues.push(
          "Ada relasi product_suppliers yang tidak cocok dengan daftar produk/supplier."
        );
        break;
      }
    }

    for (const ti of t.transaction_items) {
      if (
        !txIds.has(String(ti.transaction_id ?? "")) ||
        !productIds.has(String(ti.product_id ?? ""))
      ) {
        integrityIssues.push(
          "Ada transaction_items yang merujuk transaksi/produk di luar backup."
        );
        break;
      }
    }

    const counts = {
      categories: t.categories.length,
      suppliers: t.suppliers.length,
      settings: t.settings.length,
      products: t.products.length,
      product_suppliers: t.product_suppliers.length,
      transactions: t.transactions.length,
      transaction_items: t.transaction_items.length,
      stock_movements: t.stock_movements.length,
      forecasts: t.forecasts.length,
      users: t.users.length,
      audit_logs: t.audit_logs.length,
    };

    if (integrityIssues.length > 0) {
      return NextResponse.json(
        {
          error: "Validasi integritas backup gagal.",
          data: { valid: false, dryRun, counts, integrityIssues },
        },
        { status: 422 }
      );
    }

    if (dryRun) {
      await recordAuditLog({
        userId: user.id,
        action: "VERIFY_RESTORE_DRY_RUN",
        entity: "system",
        metadata: { exported_at: backup.exported_at ?? null, counts },
      });

      return NextResponse.json({
        data: {
          valid: true,
          dryRun: true,
          exported_at: backup.exported_at ?? null,
          counts,
          integrityIssues: [],
        },
        message:
          "Uji pemulihan (dry-run) berhasil: seluruh struktur dan relasi data valid.",
      });
    }

    // Non-destructive upsert recovery inside an interactive transaction
    await prisma.$transaction(
      async (tx) => {
        for (const c of t.categories) {
          await tx.categories.upsert({
            where: { id: String(c.id) },
            update: {
              name: String(c.name),
              slug: String(c.slug),
              icon: String(c.icon ?? "tag"),
              color: String(c.color ?? "#0F766E"),
              is_active: Boolean(c.is_active ?? true),
            },
            create: {
              id: String(c.id),
              name: String(c.name),
              slug: String(c.slug),
              icon: String(c.icon ?? "tag"),
              color: String(c.color ?? "#0F766E"),
              is_active: Boolean(c.is_active ?? true),
            },
          });
        }

        for (const s of t.suppliers) {
          await tx.suppliers.upsert({
            where: { id: String(s.id) },
            update: {
              name: String(s.name),
              contact: s.contact ? String(s.contact) : null,
              lead_time_days: Math.max(1, Number(s.lead_time_days ?? 1)),
              delivery_days: s.delivery_days ? String(s.delivery_days) : null,
              notes: s.notes ? String(s.notes) : null,
              is_active: Boolean(s.is_active ?? true),
            },
            create: {
              id: String(s.id),
              name: String(s.name),
              contact: s.contact ? String(s.contact) : null,
              lead_time_days: Math.max(1, Number(s.lead_time_days ?? 1)),
              delivery_days: s.delivery_days ? String(s.delivery_days) : null,
              notes: s.notes ? String(s.notes) : null,
              is_active: Boolean(s.is_active ?? true),
            },
          });
        }

        for (const st of t.settings) {
          await tx.settings.upsert({
            where: { key: String(st.key) },
            update: { value: String(st.value), updated_at: new Date() },
            create: { key: String(st.key), value: String(st.value) },
          });
        }

        for (const p of t.products) {
          await tx.products.upsert({
            where: { id: String(p.id) },
            update: {
              sku: String(p.sku),
              name: String(p.name),
              category_id: String(p.category_id),
              unit: String(p.unit ?? "pcs"),
              variant: p.variant ? String(p.variant) : null,
              cost_price: Number(p.cost_price ?? 0),
              sell_price: Number(p.sell_price ?? 0),
              current_stock: Math.max(0, Number(p.current_stock ?? 0)),
              min_stock: Math.max(0, Number(p.min_stock ?? 5)),
              icon: String(p.icon ?? "package"),
              color: String(p.color ?? "#0F766E"),
              is_archived: Boolean(p.is_archived ?? false),
            },
            create: {
              id: String(p.id),
              sku: String(p.sku),
              name: String(p.name),
              category_id: String(p.category_id),
              unit: String(p.unit ?? "pcs"),
              variant: p.variant ? String(p.variant) : null,
              cost_price: Number(p.cost_price ?? 0),
              sell_price: Number(p.sell_price ?? 0),
              current_stock: Math.max(0, Number(p.current_stock ?? 0)),
              min_stock: Math.max(0, Number(p.min_stock ?? 5)),
              icon: String(p.icon ?? "package"),
              color: String(p.color ?? "#0F766E"),
              is_archived: Boolean(p.is_archived ?? false),
            },
          });
        }

        for (const ps of t.product_suppliers) {
          await tx.product_suppliers.upsert({
            where: {
              product_id_supplier_id: {
                product_id: String(ps.product_id),
                supplier_id: String(ps.supplier_id),
              },
            },
            update: { is_primary: Boolean(ps.is_primary ?? true) },
            create: {
              product_id: String(ps.product_id),
              supplier_id: String(ps.supplier_id),
              is_primary: Boolean(ps.is_primary ?? true),
            },
          });
        }

        // Preserve existing transactions/items/movements without breaking FK
        const existingUsers = await tx.users.findMany({ select: { id: true } });
        const validUserIds = new Set(existingUsers.map((u) => u.id));

        for (const tr of t.transactions) {
          const cashierId =
            tr.cashier_id && validUserIds.has(String(tr.cashier_id))
              ? String(tr.cashier_id)
              : null;
          await tx.transactions.upsert({
            where: { id: String(tr.id) },
            update: {
              status: String(tr.status ?? "completed"),
              is_reconciled: Boolean(tr.is_reconciled ?? false),
              void_reason: tr.void_reason ? String(tr.void_reason) : null,
            },
            create: {
              id: String(tr.id),
              code: String(tr.code),
              type: String(tr.type ?? "sale"),
              source: String(tr.source ?? "walk-in"),
              payment_method: String(tr.payment_method ?? "CASH"),
              cash_received:
                tr.cash_received !== null && tr.cash_received !== undefined
                  ? Number(tr.cash_received)
                  : null,
              change_amount:
                tr.change_amount !== null && tr.change_amount !== undefined
                  ? Number(tr.change_amount)
                  : null,
              payment_confirmed:
                tr.payment_confirmed !== null &&
                tr.payment_confirmed !== undefined
                  ? Boolean(tr.payment_confirmed)
                  : null,
              idempotency_key: tr.idempotency_key
                ? String(tr.idempotency_key)
                : null,
              status: String(tr.status ?? "completed"),
              is_reconciled: Boolean(tr.is_reconciled ?? false),
              cashier_id: cashierId,
              total: Number(tr.total ?? 0),
              void_reason: tr.void_reason ? String(tr.void_reason) : null,
              created_at: tr.created_at
                ? new Date(String(tr.created_at))
                : new Date(),
            },
          });
        }

        for (const ti of t.transaction_items) {
          await tx.transaction_items.upsert({
            where: { id: String(ti.id) },
            update: {},
            create: {
              id: String(ti.id),
              transaction_id: String(ti.transaction_id),
              product_id: String(ti.product_id),
              qty: Number(ti.qty),
              unit_price: Number(ti.unit_price),
              cost_price: Number(ti.cost_price ?? 0),
              subtotal: Number(ti.subtotal),
            },
          });
        }

        for (const sm of t.stock_movements) {
          const movementUserId =
            sm.user_id && validUserIds.has(String(sm.user_id))
              ? String(sm.user_id)
              : null;
          await tx.stock_movements.upsert({
            where: { id: String(sm.id) },
            update: {},
            create: {
              id: String(sm.id),
              product_id: String(sm.product_id),
              type: String(sm.type),
              qty_delta: Number(sm.qty_delta),
              reference_id: sm.reference_id ? String(sm.reference_id) : null,
              reason: sm.reason ? String(sm.reason) : null,
              user_id: movementUserId,
              created_at: sm.created_at
                ? new Date(String(sm.created_at))
                : new Date(),
            },
          });
        }

        await recordAuditLog(
          {
            userId: user.id,
            action: "RESTORE_DB_BACKUP",
            entity: "system",
            metadata: { exported_at: backup.exported_at ?? null, counts },
          },
          tx
        );
      },
      { timeout: 60000 }
    );

    return NextResponse.json({
      data: {
        valid: true,
        dryRun: false,
        exported_at: backup.exported_at ?? null,
        counts,
      },
      message: "Pemulihan data (upsert aman) berhasil dijalankan.",
    });
  } catch (err) {
    console.error("[POST /api/backup/restore]", err);
    return NextResponse.json(
      { error: "Gagal memproses pemulihan data backup." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const [
    users,
    categories,
    suppliers,
    settings,
    products,
    product_suppliers,
    transactions,
    transaction_items,
    stock_movements,
    forecasts,
    audit_logs,
  ] = await Promise.all([
    prisma.users.findMany({
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        is_active: true,
        created_at: true,
      },
    }),
    prisma.categories.findMany(),
    prisma.suppliers.findMany(),
    prisma.settings.findMany(),
    prisma.products.findMany(),
    prisma.product_suppliers.findMany(),
    prisma.transactions.findMany(),
    prisma.transaction_items.findMany(),
    prisma.stock_movements.findMany(),
    prisma.forecasts.findMany(),
    prisma.audit_logs.findMany({ take: 1000, orderBy: { created_at: "desc" } }),
  ]);

  await recordAuditLog({
    userId: user.id,
    action: "EXPORT_DB_BACKUP",
    entity: "system",
    metadata: {
      counts: {
        users: users.length,
        categories: categories.length,
        products: products.length,
        transactions: transactions.length,
        stock_movements: stock_movements.length,
      },
    },
  });

  const payload = {
    exported_at: new Date().toISOString(),
    exported_by: user.username,
    database: "toko_warky_supabase",
    tables: {
      users,
      categories,
      suppliers,
      settings,
      products,
      product_suppliers,
      transactions,
      transaction_items,
      stock_movements,
      forecasts,
      audit_logs,
    },
  };

  const filename = `toko-warky-backup-${new Date().toISOString().slice(0, 10)}.json`;

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}

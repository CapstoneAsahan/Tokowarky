import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const isValidCron =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  let actorUserId: string | null = null;
  if (!isValidCron) {
    const user = await getSessionUser();
    if (!user || user.role !== "owner") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    actorUserId = user.id;
  }

  const [
    productsCount,
    categoriesCount,
    suppliersCount,
    transactionsCount,
    movementsCount,
    auditCount,
  ] = await Promise.all([
    prisma.products.count(),
    prisma.categories.count(),
    prisma.suppliers.count(),
    prisma.transactions.count(),
    prisma.stock_movements.count(),
    prisma.audit_logs.count(),
  ]);

  const snapshotMeta = {
    ran_at: new Date().toISOString(),
    trigger: isValidCron ? "scheduled_cron" : "manual_owner",
    counts: {
      products: productsCount,
      categories: categoriesCount,
      suppliers: suppliersCount,
      transactions: transactionsCount,
      stock_movements: movementsCount,
      audit_logs: auditCount,
    },
  };

  await prisma.settings.upsert({
    where: { key: "last_auto_backup" },
    update: { value: JSON.stringify(snapshotMeta), updated_at: new Date() },
    create: { key: "last_auto_backup", value: JSON.stringify(snapshotMeta) },
  });

  await recordAuditLog({
    userId: actorUserId,
    action: "AUTO_DAILY_BACKUP",
    entity: "system",
    metadata: snapshotMeta,
  });

  return NextResponse.json({ ok: true, data: snapshotMeta });
}

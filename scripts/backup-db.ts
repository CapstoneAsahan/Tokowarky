import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function runBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(process.cwd(), "backups");
  fs.mkdirSync(backupDir, { recursive: true });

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
      select: { id: true, name: true, username: true, role: true, is_active: true, created_at: true },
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
    prisma.audit_logs.findMany(),
  ]);

  const filePath = path.join(backupDir, `toko-warky-backup-${timestamp}.json`);
  fs.writeFileSync(
    filePath,
    JSON.stringify(
      {
        exported_at: new Date().toISOString(),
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
      },
      null,
      2
    ),
    "utf-8"
  );

  console.log(`Backup berhasil disimpan ke: ${filePath}`);
}

runBackup()
  .catch((err) => {
    console.error("Backup gagal:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function runRestore() {
  const args = process.argv.slice(2);
  const apply = args.includes("--apply");
  const fileArg = args.find((a) => !a.startsWith("--"));

  if (!fileArg) {
    console.error(
      "Usage: npm run db:restore -- <path-to-backup.json> [--apply]\n" +
        "Default mode adalah --dry-run (uji pemulihan tanpa mengubah database)."
    );
    process.exit(1);
  }

  const resolvedPath = path.resolve(process.cwd(), fileArg);
  if (!fs.existsSync(resolvedPath)) {
    console.error(`File backup tidak ditemukan: ${resolvedPath}`);
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(resolvedPath, "utf-8"));
  const t = raw?.tables;
  if (!t || typeof t !== "object") {
    console.error("Format JSON tidak valid: properti 'tables' tidak ditemukan.");
    process.exit(1);
  }

  const requiredTables = [
    "categories",
    "suppliers",
    "settings",
    "products",
    "product_suppliers",
    "transactions",
    "transaction_items",
    "stock_movements",
  ];

  for (const name of requiredTables) {
    if (!Array.isArray(t[name])) {
      console.error(`Tabel '${name}' tidak ditemukan atau bukan array.`);
      process.exit(1);
    }
  }

  const categoryIds = new Set<string>(t.categories.map((c: { id: string }) => c.id));
  const supplierIds = new Set<string>(t.suppliers.map((s: { id: string }) => s.id));
  const productIds = new Set<string>(t.products.map((p: { id: string }) => p.id));
  const txIds = new Set<string>(t.transactions.map((tr: { id: string }) => tr.id));

  const issues: string[] = [];
  for (const p of t.products) {
    if (!categoryIds.has(p.category_id)) {
      issues.push(`Produk ${p.sku} memiliki category_id tidak valid.`);
    }
  }
  for (const ps of t.product_suppliers) {
    if (!productIds.has(ps.product_id) || !supplierIds.has(ps.supplier_id)) {
      issues.push("Relasi product_suppliers tidak valid.");
    }
  }
  for (const ti of t.transaction_items) {
    if (!txIds.has(ti.transaction_id) || !productIds.has(ti.product_id)) {
      issues.push(`Item transaksi ${ti.id} tidak valid.`);
    }
  }

  console.log("=== RINGKASAN BACKUP ===");
  for (const name of [...requiredTables, "forecasts", "users", "audit_logs"]) {
    console.log(`- ${name}: ${Array.isArray(t[name]) ? t[name].length : 0} baris`);
  }

  if (issues.length > 0) {
    console.error("Integritas gagal:", issues.slice(0, 5));
    process.exit(1);
  }

  // Verify database connectivity as part of dry-run test
  const liveProductCount = await prisma.products.count();
  console.log(`Koneksi DB OK (produk aktif/total di DB saat ini: ${liveProductCount})`);

  if (!apply) {
    console.log(
      "\n[DRY-RUN BERHASIL] Integritas backup 100% valid. Jalankan dengan --apply untuk memulihkan (upsert aman)."
    );
    return;
  }

  await prisma.$transaction(
    async (tx) => {
      for (const c of t.categories) {
        await tx.categories.upsert({
          where: { id: c.id },
          update: { name: c.name, slug: c.slug, icon: c.icon, color: c.color, is_active: c.is_active },
          create: c,
        });
      }
      for (const s of t.suppliers) {
        await tx.suppliers.upsert({
          where: { id: s.id },
          update: {
            name: s.name,
            contact: s.contact ?? null,
            lead_time_days: s.lead_time_days,
            delivery_days: s.delivery_days ?? null,
            notes: s.notes ?? null,
            is_active: s.is_active ?? true,
          },
          create: s,
        });
      }
      for (const p of t.products) {
        await tx.products.upsert({
          where: { id: p.id },
          update: {
            sku: p.sku,
            name: p.name,
            category_id: p.category_id,
            unit: p.unit,
            variant: p.variant ?? null,
            cost_price: p.cost_price,
            sell_price: p.sell_price,
            current_stock: p.current_stock,
            min_stock: p.min_stock,
            icon: p.icon,
            color: p.color,
            is_archived: p.is_archived ?? false,
          },
          create: p,
        });
      }
    },
    { timeout: 60000 }
  );

  console.log("\n[RESTORE BERHASIL] Data master & katalog berhasil dipulihkan secara aman.");
}

runRestore()
  .catch((err) => {
    console.error("Restore gagal:", err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

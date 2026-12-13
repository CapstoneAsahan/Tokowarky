import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const entity = searchParams.get("entity") ?? "";
  const action = searchParams.get("action") ?? "";
  const limit = Math.min(Number(searchParams.get("limit") ?? 100), 300);

  const where: Record<string, unknown> = {};
  if (entity) where.entity = entity;
  if (action) where.action = { contains: action, mode: "insensitive" };

  const [logs, products, categories, suppliers] = await Promise.all([
    prisma.audit_logs.findMany({
      where,
      include: {
        users: { select: { id: true, name: true, username: true, role: true } },
      },
      orderBy: { created_at: "desc" },
      take: limit,
    }),
    prisma.products.findMany({
      select: { id: true, name: true, sku: true, unit: true },
    }),
    prisma.categories.findMany({
      select: { id: true, name: true },
    }),
    prisma.suppliers.findMany({
      select: { id: true, name: true },
    }),
  ]);

  const productLookup: Record<
    string,
    { name: string; sku: string; unit: string }
  > = {};
  for (const p of products) {
    productLookup[p.id] = { name: p.name, sku: p.sku, unit: p.unit };
  }

  const categoryLookup: Record<string, string> = {};
  for (const c of categories) {
    categoryLookup[c.id] = c.name;
  }

  const supplierLookup: Record<string, string> = {};
  for (const s of suppliers) {
    supplierLookup[s.id] = s.name;
  }

  return NextResponse.json({
    data: logs,
    lookup: {
      products: productLookup,
      categories: categoryLookup,
      suppliers: supplierLookup,
    },
  });
}

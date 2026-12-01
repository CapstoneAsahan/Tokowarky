import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const productId = searchParams.get("productId") ?? "";
  const type = searchParams.get("type") ?? "";
  const limit = Math.min(Number(searchParams.get("limit") ?? 100), 300);

  const where: Record<string, unknown> = {};
  if (productId) where.product_id = productId;
  if (type) where.type = type;

  const movements = await prisma.stock_movements.findMany({
    where,
    include: {
      products: {
        select: { id: true, sku: true, name: true, unit: true, icon: true, color: true },
      },
      users: {
        select: { id: true, name: true, username: true, role: true },
      },
    },
    orderBy: { created_at: "desc" },
    take: limit,
  });

  return NextResponse.json({ data: movements });
}

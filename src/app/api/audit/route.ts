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

  const logs = await prisma.audit_logs.findMany({
    where,
    include: {
      users: { select: { id: true, name: true, username: true, role: true } },
    },
    orderBy: { created_at: "desc" },
    take: limit,
  });

  return NextResponse.json({ data: logs });
}

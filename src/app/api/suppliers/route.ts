import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const supplierSchema = z.object({
  name: z.string().trim().min(2).max(150),
  contact: z.string().trim().max(50).optional().nullable(),
  lead_time_days: z.coerce.number().int().min(1).default(1),
  delivery_days: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const suppliers = await prisma.suppliers.findMany({
    where: { is_active: true },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ data: suppliers });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message ?? "Data supplier tidak valid" },
        { status: 400 }
      );
    }

    const created = await prisma.suppliers.create({
      data: parsed.data,
    });

    await recordAuditLog({
      userId: user.id,
      action: "CREATE_SUPPLIER",
      entity: "suppliers",
      entityId: created.id,
      afterJson: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/suppliers]", err);
    return NextResponse.json({ error: "Gagal menyimpan supplier." }, { status: 500 });
  }
}

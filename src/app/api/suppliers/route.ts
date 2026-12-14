import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const supplierSchema = z.object({
  name: z.string().trim().min(2, "Nama supplier minimal 2 karakter").max(150),
  contact: z.string().trim().max(50).optional().nullable(),
  lead_time_days: z.coerce
    .number()
    .int()
    .min(1, "Lead time minimal 1 hari")
    .max(90),
  delivery_days: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  product_ids: z.array(z.string().uuid()).optional(),
});

export async function GET(request: NextRequest) {
  const { errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const includeInactive = searchParams.get("includeInactive") === "true";

  const suppliers = await prisma.suppliers.findMany({
    where: includeInactive ? undefined : { is_active: true },
    include: {
      product_suppliers: {
        include: {
          products: {
            select: {
              id: true,
              sku: true,
              name: true,
              unit: true,
              is_archived: true,
            },
          },
        },
      },
    },
    orderBy: [{ is_active: "desc" }, { name: "asc" }],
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
        { error: parsed.error.issues[0]?.message ?? "Data supplier tidak valid" },
        { status: 400 }
      );
    }

    const { product_ids, ...supplierData } = parsed.data;

    const createdId = await prisma.$transaction(
      async (tx) => {
        const sup = await tx.suppliers.create({
          data: {
            name: supplierData.name,
            contact: supplierData.contact || null,
            lead_time_days: supplierData.lead_time_days,
            delivery_days: supplierData.delivery_days || null,
            notes: supplierData.notes || null,
          },
        });

        if (product_ids && product_ids.length > 0) {
          await tx.product_suppliers.createMany({
            data: product_ids.map((pid) => ({
              product_id: pid,
              supplier_id: sup.id,
              is_primary: true,
            })),
            skipDuplicates: true,
          });
        }

        return sup.id;
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const created = await prisma.suppliers.findUnique({
      where: { id: createdId },
      include: {
        product_suppliers: {
          include: {
            products: { select: { id: true, sku: true, name: true, unit: true } },
          },
        },
      },
    });

    await recordAuditLog({
      userId: user.id,
      action: "CREATE_SUPPLIER",
      entity: "suppliers",
      entityId: created?.id ?? null,
      afterJson: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/suppliers]", err);
    return NextResponse.json(
      { error: "Gagal menyimpan supplier." },
      { status: 500 }
    );
  }
}

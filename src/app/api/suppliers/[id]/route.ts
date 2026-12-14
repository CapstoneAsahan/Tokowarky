import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const updateSupplierSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  contact: z.string().trim().max(50).optional().nullable(),
  lead_time_days: z.coerce.number().int().min(1).max(90).optional(),
  delivery_days: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  is_active: z.boolean().optional(),
  product_ids: z.array(z.string().uuid()).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;

  try {
    const before = await prisma.suppliers.findUnique({
      where: { id },
      include: { product_suppliers: true },
    });
    if (!before) {
      return NextResponse.json(
        { error: "Supplier tidak ditemukan." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = updateSupplierSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid" },
        { status: 400 }
      );
    }

    const { product_ids, ...updateFields } = parsed.data;

    await prisma.$transaction(
      async (tx) => {
        await tx.suppliers.update({
          where: { id },
          data: updateFields,
        });

        if (product_ids !== undefined) {
          await tx.product_suppliers.deleteMany({
            where: { supplier_id: id },
          });
          if (product_ids.length > 0) {
            await tx.product_suppliers.createMany({
              data: product_ids.map((pid) => ({
                product_id: pid,
                supplier_id: id,
                is_primary: true,
              })),
              skipDuplicates: true,
            });
          }
        }
      },
      { maxWait: 10000, timeout: 20000 }
    );

    const updated = await prisma.suppliers.findUnique({
      where: { id },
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
      action: "UPDATE_SUPPLIER",
      entity: "suppliers",
      entityId: id,
      beforeJson: before,
      afterJson: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("[PATCH /api/suppliers/[id]]", err);
    return NextResponse.json(
      { error: "Gagal memperbarui data supplier." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;

  try {
    const existing = await prisma.suppliers.findUnique({
      where: { id },
      include: { _count: { select: { product_suppliers: true } } },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Supplier tidak ditemukan." },
        { status: 404 }
      );
    }

    const updated = await prisma.suppliers.update({
      where: { id },
      data: { is_active: false },
    });

    await recordAuditLog({
      userId: user.id,
      action: "DEACTIVATE_SUPPLIER",
      entity: "suppliers",
      entityId: id,
      beforeJson: existing,
      afterJson: updated,
    });

    return NextResponse.json({
      data: updated,
      message: "Supplier dinonaktifkan secara aman.",
    });
  } catch (err) {
    console.error("[DELETE /api/suppliers/[id]]", err);
    return NextResponse.json(
      { error: "Gagal menonaktifkan supplier." },
      { status: 500 }
    );
  }
}

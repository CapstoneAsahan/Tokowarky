import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { slugify } from "@/lib/utils";

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  icon: z.string().trim().min(1).max(50).optional(),
  color: z.string().trim().min(3).max(20).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    const before = await prisma.categories.findUnique({ where: { id } });
    if (!before) {
      return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid" },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.name) {
      updateData.slug = slugify(parsed.data.name);
    }

    const updated = await prisma.categories.update({
      where: { id },
      data: updateData,
    });

    await recordAuditLog({
      userId: user.id,
      action: "UPDATE_CATEGORY",
      entity: "categories",
      entityId: id,
      beforeJson: before,
      afterJson: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("[PATCH /api/categories/[id]]", err);
    return NextResponse.json({ error: "Gagal mengubah kategori." }, { status: 500 });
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
    const existing = await prisma.categories.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Kategori tidak ditemukan." }, { status: 404 });
    }

    if (existing._count.products > 0) {
      const updated = await prisma.categories.update({
        where: { id },
        data: { is_active: false },
      });
      await recordAuditLog({
        userId: user.id,
        action: "DEACTIVATE_CATEGORY",
        entity: "categories",
        entityId: id,
        beforeJson: existing,
        afterJson: updated,
      });
      return NextResponse.json({
        data: updated,
        message: "Kategori masih digunakan produk, dinonaktifkan secara aman.",
      });
    }

    await prisma.categories.delete({ where: { id } });
    await recordAuditLog({
      userId: user.id,
      action: "DELETE_CATEGORY",
      entity: "categories",
      entityId: id,
      beforeJson: existing,
    });
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[DELETE /api/categories/[id]]", err);
    return NextResponse.json({ error: "Gagal menghapus kategori." }, { status: 500 });
  }
}

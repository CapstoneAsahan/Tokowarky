import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["owner", "cashier"]).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(6).max(100).optional(),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  try {
    const before = await prisma.users.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        is_active: true,
      },
    });
    if (!before) {
      return NextResponse.json(
        { error: "Pengguna tidak ditemukan." },
        { status: 404 },
      );
    }

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid" },
        { status: 400 },
      );
    }

    if (id === user.id && parsed.data.is_active === false) {
      return NextResponse.json(
        { error: "Tidak dapat menonaktifkan akun sendiri yang sedang aktif." },
        { status: 400 },
      );
    }

    const updateData: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
    if (parsed.data.is_active !== undefined)
      updateData.is_active = parsed.data.is_active;
    if (parsed.data.password) {
      updateData.password_hash = await bcrypt.hash(parsed.data.password, 10);
    }

    const updated = await prisma.users.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        is_active: true,
        created_at: true,
      },
    });

    await recordAuditLog({
      userId: user.id,
      action: "UPDATE_USER",
      entity: "users",
      entityId: id,
      beforeJson: before,
      afterJson: updated,
    });

    return NextResponse.json({ data: updated });
  } catch (err) {
    console.error("[PATCH /api/users/[id]]", err);
    return NextResponse.json(
      { error: "Gagal memperbarui pengguna." },
      { status: 500 },
    );
  }
}

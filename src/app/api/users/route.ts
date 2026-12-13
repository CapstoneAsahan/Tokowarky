import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .max(100)
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username hanya huruf, angka, titik, strip, underscore"),
  password: z.string().min(6, "Password minimal 6 karakter").max(100),
  role: z.enum(["owner", "cashier"]).default("cashier"),
});

export async function GET() {
  const { errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  const users = await prisma.users.findMany({
    select: {
      id: true,
      name: true,
      username: true,
      role: true,
      is_active: true,
      created_at: true,
    },
    orderBy: { created_at: "asc" },
  });

  return NextResponse.json({ data: users });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pengguna tidak valid" },
        { status: 400 }
      );
    }

    const exists = await prisma.users.findUnique({
      where: { username: parsed.data.username },
    });
    if (exists) {
      return NextResponse.json(
        { error: `Username "${parsed.data.username}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    const password_hash = await bcrypt.hash(parsed.data.password, 10);
    const created = await prisma.users.create({
      data: {
        name: parsed.data.name,
        username: parsed.data.username,
        password_hash,
        role: parsed.data.role,
      },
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
      action: "CREATE_USER",
      entity: "users",
      entityId: created.id,
      afterJson: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/users]", err);
    return NextResponse.json({ error: "Gagal menambahkan pengguna." }, { status: 500 });
  }
}

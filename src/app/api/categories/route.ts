import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiAuth } from "@/lib/rbac";
import { recordAuditLog } from "@/lib/audit";
import { slugify } from "@/lib/utils";

const categorySchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(100),
  icon: z.string().trim().min(1).max(50).default("tag"),
  color: z.string().trim().min(3).max(20).default("#0F766E"),
});

export async function GET() {
  const { user, errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const categories = await prisma.categories.findMany({
    where: user.role === "owner" ? undefined : { is_active: true },
    include: {
      _count: { select: { products: true } },
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({ data: categories });
}

export async function POST(request: NextRequest) {
  const { user, errorResponse } = await requireApiAuth(["owner"]);
  if (errorResponse) return errorResponse;

  try {
    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid" },
        { status: 400 }
      );
    }

    const slug = slugify(parsed.data.name);
    const exists = await prisma.categories.findFirst({
      where: {
        OR: [
          { name: { equals: parsed.data.name, mode: "insensitive" } },
          { slug },
        ],
      },
    });
    if (exists) {
      return NextResponse.json(
        { error: `Kategori "${parsed.data.name}" sudah ada.` },
        { status: 409 }
      );
    }

    const created = await prisma.categories.create({
      data: {
        name: parsed.data.name,
        slug,
        icon: parsed.data.icon,
        color: parsed.data.color,
      },
    });

    await recordAuditLog({
      userId: user.id,
      action: "CREATE_CATEGORY",
      entity: "categories",
      entityId: created.id,
      afterJson: created,
    });

    return NextResponse.json({ data: created }, { status: 201 });
  } catch (err) {
    console.error("[POST /api/categories]", err);
    return NextResponse.json(
      { error: "Gagal membuat kategori." },
      { status: 500 }
    );
  }
}

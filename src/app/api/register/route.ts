import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter")
    .max(100)
    .regex(
      /^[a-zA-Z0-9_.-]+$/,
      "Username hanya boleh berisi huruf, angka, titik, strip, dan underscore"
    ),
  password: z.string().min(6, "Password minimal 6 karakter").max(100),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid." },
      { status: 400 }
    );
  }

  try {
    const password_hash = await bcrypt.hash(parsed.data.password, 10);
    const user = await prisma.users.create({
      data: {
        name: parsed.data.name,
        username: parsed.data.username,
        password_hash,
        role: "cashier",
      },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
      },
    });

    return NextResponse.json({ data: user }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Username tersebut sudah terdaftar." },
        { status: 409 }
      );
    }

    console.error("[POST /api/register]", error);
    return NextResponse.json({ error: "Gagal membuat akun." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiAuth } from "@/lib/rbac";
import { answerWithLLM } from "@/lib/chatbot";

const bodySchema = z.object({
  message: z.string().trim().min(1, "Pesan tidak boleh kosong.").max(300),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1500),
      })
    )
    .max(6)
    .optional(),
});

export async function POST(request: Request) {
  const { errorResponse } = await requireApiAuth();
  if (errorResponse) return errorResponse;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Pesan tidak valid." },
      { status: 400 }
    );
  }

  try {
    const result = await answerWithLLM(parsed.data.message, parsed.data.history ?? []);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[POST /api/chat]", error);
    return NextResponse.json(
      { error: "Chatbot gagal memproses pertanyaan." },
      { status: 500 }
    );
  }
}

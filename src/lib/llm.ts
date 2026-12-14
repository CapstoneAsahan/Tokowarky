// Pemanggil LLM tanpa dependensi tambahan (memakai fetch).
// Provider dipilih lewat env: LLM_PROVIDER = "gemini" | "anthropic" | "groq"

export interface LLMMessage {
  role: "user" | "assistant";
  content: string;
}

export function isLLMConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY && process.env.LLM_PROVIDER);
}

export async function callLLM(system: string, messages: LLMMessage[]): Promise<string> {
  const provider = (process.env.LLM_PROVIDER ?? "").toLowerCase();
  const apiKey = process.env.LLM_API_KEY ?? "";
  const defaultModels: Record<string, string> = {
    gemini: "gemini-2.5-flash",
    anthropic: "claude-haiku-5-5",
    groq: "llama-3.3-70b-versatile",
  };
  const model = process.env.LLM_MODEL || defaultModels[provider] || "";
  const signal = AbortSignal.timeout(20_000);

  if (provider === "gemini") {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        signal,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: m.content }],
          })),
          generationConfig: { temperature: 0.2, maxOutputTokens: 600 },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
    const json = await res.json();
    const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.map((p) => p.text ?? "").join("").trim();
    if (!text) throw new Error("Gemini mengembalikan jawaban kosong.");
    return text;
  }

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      signal,
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({ model, max_tokens: 600, temperature: 0.2, system, messages }),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
    const json = await res.json();
    const blocks: { type: string; text?: string }[] = json?.content ?? [];
    const text = blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
    if (!text) throw new Error("Anthropic mengembalikan jawaban kosong.");
    return text;
  }

  if (provider === "groq") {
    // Groq memakai format yang kompatibel dengan OpenAI
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 600,
        messages: [{ role: "system", content: system }, ...messages],
      }),
    });
    if (!res.ok) throw new Error(`Groq ${res.status}: ${await res.text()}`);
    const json = await res.json();
    const text = String(json?.choices?.[0]?.message?.content ?? "").trim();
    if (!text) throw new Error("Groq mengembalikan jawaban kosong.");
    return text;
  }

  throw new Error(`LLM_PROVIDER tidak dikenal: "${provider}"`);
}

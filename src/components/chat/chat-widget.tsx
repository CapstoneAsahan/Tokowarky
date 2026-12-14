"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send, X } from "lucide-react";

interface ChatItem {
  name: string;
  unit: string;
  stock: number;
  minStock?: number;
  suggestRestock?: number;
  status?: string;
  note?: string;
}

interface Message {
  role: "user" | "bot";
  text: string;
  items?: ChatItem[];
}

const SUGGESTIONS = [
  "Apa barang yang perlu distok?",
  "Barang apa yang paling laku?",
];

const statusClass: Record<string, string> = {
  KRITIS: "bg-danger-subtle text-danger-text",
  WASPADA: "bg-warning-subtle text-warning-text",
  AMAN: "bg-success-subtle text-success-text",
};

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "bot",
      text: "Halo! Saya asisten Toko Warky. Tanyakan soal stok, misalnya “Apa barang yang perlu distok?”",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          history: messages.slice(1).map((m) => ({
            role: m.role === "user" ? "user" : "assistant",
            content: m.text,
          })),
        }),
      });
      const json = await res.json();
      setMessages((prev) => [
        ...prev,
        res.ok
          ? { role: "bot", text: json.reply, items: json.items }
          : { role: "bot", text: json.error ?? "Terjadi kesalahan." },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "bot", text: "Tidak dapat terhubung ke server." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          aria-label="Buka chatbot"
          onClick={() => setOpen(true)}
          className="fixed bottom-24 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary-hover md:bottom-6 md:right-6"
        >
          <Bot className="h-6 w-6" />
        </button>
      )}

      {open && (
        <div className="fixed bottom-24 right-4 z-40 flex h-[28rem] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xl md:bottom-6 md:right-6">
          <div className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2 font-semibold">
              <Bot className="h-5 w-5" /> Asisten Warky
            </div>
            <button type="button" aria-label="Tutup chatbot" onClick={() => setOpen(false)}>
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div
                  className={
                    "max-w-[85%] whitespace-pre-line rounded-lg px-3 py-2 text-sm " +
                    (m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground")
                  }
                >
                  {m.text}
                  {m.items && m.items.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                      {m.items.map((it, j) => (
                        <li key={j} className="rounded-md bg-card px-2 py-1.5 text-xs shadow-sm">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-heading">{it.name}</span>
                            {it.status && (
                              <span className={"rounded px-1.5 py-0.5 text-[10px] font-semibold " + (statusClass[it.status] ?? "")}>
                                {it.status}
                              </span>
                            )}
                          </div>
                          <div className="text-muted-foreground">
                            {it.note ??
                              `Stok ${it.stock} ${it.unit}` +
                                (it.minStock !== undefined ? ` (min ${it.minStock})` : "") +
                                (it.suggestRestock ? ` • tambah ±${it.suggestRestock} ${it.unit}` : "")}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
            {loading && <div className="text-xs text-muted-foreground">Mengetik…</div>}
            <div ref={endRef} />
          </div>

          <div className="flex flex-wrap gap-1.5 px-3 pb-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(s)}
                className="rounded-full border border-border px-2.5 py-1 text-xs text-accent-foreground hover:bg-accent"
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex gap-2 border-t border-border p-3">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send(input)}
              placeholder="Tulis pertanyaan…"
              maxLength={300}
              className="flex-1 rounded-md border border-input bg-card px-3 py-2 text-sm"
            />
            <button
              type="button"
              aria-label="Kirim"
              disabled={loading || !input.trim()}
              onClick={() => send(input)}
              className="rounded-md bg-primary px-3 text-primary-foreground hover:bg-primary-hover disabled:bg-disabled disabled:text-disabled-foreground"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, RotateCcw, Send, Sparkles, X } from "lucide-react";
import { apiClient, getApiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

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
  id: string;
  role: "user" | "bot";
  text: string;
  items?: ChatItem[];
  animate?: boolean;
}

const WELCOME_MESSAGE: Message = {
  id: "welcome",
  role: "bot",
  text: "Halo! Saya Asisten Warky. Tanyakan soal stok menipis, saran restok, atau barang paling laku di Toko Warky.",
  animate: false,
};

const SUGGESTIONS = [
  "Apa barang yang perlu distok?",
  "Barang apa yang paling laku?",
  "Stok Gas 3kg berapa?",
];

const statusClass: Record<string, string> = {
  KRITIS: "bg-danger-subtle text-danger-foreground border border-danger/20",
  WASPADA: "bg-warning-subtle text-warning-foreground border border-warning/20",
  AMAN: "bg-success-subtle text-success-foreground border border-success/20",
};

function parseBulletLine(raw: string): {
  title: string;
  meta: string | null;
  status: string | null;
} {
  const cleaned = raw.replace(/^(?:[•\-*]|\d+\.)\s+/, "").trim();
  let title = cleaned;
  let meta: string | null = null;

  const parenMatch = cleaned.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  const colonMatch = !parenMatch ? cleaned.match(/^([^:]{2,55}):\s*(.+)$/) : null;

  if (parenMatch) {
    title = parenMatch[1].trim();
    meta = parenMatch[2].trim();
  } else if (colonMatch) {
    title = colonMatch[1].trim();
    meta = colonMatch[2].trim();
  }

  let status: string | null = null;
  if (meta) {
    const statusMatch = meta.match(/\b(KRITIS|WASPADA|AMAN)\b/i);
    if (statusMatch) {
      status = statusMatch[1].toUpperCase();
      meta = meta
        .replace(/\b(?:status\s*)?(KRITIS|WASPADA|AMAN)\b\s*[,·\-:]?\s*/i, "")
        .replace(/^[,·\-:\s]+|[,·\-:\s]+$/g, "")
        .trim();
      if (!meta) meta = null;
    }
  }

  return { title, meta, status };
}

function FormattedBotText({
  text,
  isTyping,
}: {
  text: string;
  isTyping: boolean;
}) {
  const lines = text.split("\n");
  const blocks: Array<
    | { type: "heading"; label: string }
    | { type: "bullets"; items: string[] }
    | { type: "paragraph"; text: string }
  > = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^(KRITIS|WASPADA|AMAN):?$/i.test(line)) {
      blocks.push({
        type: "heading",
        label: line.replace(/:$/, "").toUpperCase(),
      });
      continue;
    }

    if (/^(?:[•\-*]|\d+\.)\s+/.test(line)) {
      const prev = blocks[blocks.length - 1];
      if (prev && prev.type === "bullets") {
        prev.items.push(line);
      } else {
        blocks.push({ type: "bullets", items: [line] });
      }
      continue;
    }

    blocks.push({ type: "paragraph", text: line });
  }

  return (
    <div className="space-y-2">
      {blocks.map((block, bIdx) => {
        const isLastBlock = bIdx === blocks.length - 1;

        if (block.type === "heading") {
          return (
            <div key={bIdx} className="pt-0.5">
              <span
                className={cn(
                  "inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase",
                  statusClass[block.label] ?? "bg-slate-100 text-slate-700"
                )}
              >
                {block.label}
              </span>
            </div>
          );
        }

        if (block.type === "bullets") {
          return (
            <ul key={bIdx} className="space-y-1.5">
              {block.items.map((item, iIdx) => {
                const { title, meta, status } = parseBulletLine(item);
                const isLastItem = isLastBlock && iIdx === block.items.length - 1;
                return (
                  <li
                    key={iIdx}
                    className="rounded-xl border border-slate-100 bg-slate-50/90 px-2.5 py-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-[12.5px] font-semibold leading-snug text-slate-900">
                        {title}
                        {isTyping && isLastItem && !meta && (
                          <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-primary align-middle" />
                        )}
                      </span>
                      {status && (
                        <span
                          className={cn(
                            "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                            statusClass[status] ?? ""
                          )}
                        >
                          {status}
                        </span>
                      )}
                    </div>
                    {meta && (
                      <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500 tabular-nums">
                        {meta}
                        {isTyping && isLastItem && (
                          <span className="ml-0.5 inline-block h-3 w-0.5 animate-pulse bg-primary align-middle" />
                        )}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          );
        }

        return (
          <p
            key={bIdx}
            className="text-[13px] leading-relaxed text-slate-700"
          >
            {block.text}
            {isTyping && isLastBlock && (
              <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-primary align-middle" />
            )}
          </p>
        );
      })}
    </div>
  );
}

function TypewriterBotMessage({
  message,
  onTick,
  onDone,
}: {
  message: Message;
  onTick: () => void;
  onDone: (id: string) => void;
}) {
  const [charCount, setCharCount] = useState(
    message.animate ? 0 : message.text.length
  );
  const doneRef = useRef(!message.animate);
  const onTickRef = useRef(onTick);
  const onDoneRef = useRef(onDone);

  useEffect(() => {
    onTickRef.current = onTick;
    onDoneRef.current = onDone;
  }, [onTick, onDone]);

  useEffect(() => {
    if (!message.animate || doneRef.current) return;
    const total = message.text.length;
    // Adaptive chunk keeps typewriter snappy (~0.8s - 1.5s) and super lightweight
    const step = Math.max(3, Math.ceil(total / 55));
    let ticks = 0;

    const timer = window.setInterval(() => {
      ticks += 1;
      setCharCount((prev) => {
        const next = Math.min(total, prev + step);
        if (next >= total) {
          window.clearInterval(timer);
          doneRef.current = true;
          window.setTimeout(() => {
            onDoneRef.current(message.id);
            onTickRef.current();
          }, 0);
        } else if (ticks % 4 === 0) {
          onTickRef.current();
        }
        return next;
      });
    }, 22);

    return () => window.clearInterval(timer);
  }, [message.animate, message.id, message.text]);

  const isTyping = Boolean(message.animate) && charCount < message.text.length;
  const visibleText = isTyping
    ? message.text.slice(0, charCount)
    : message.text;

  return (
    <>
      <FormattedBotText text={visibleText} isTyping={isTyping} />
      {!isTyping && message.items && message.items.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {message.items.map((it, j) => (
            <li
              key={j}
              className="rounded-xl border border-slate-100 bg-slate-50/90 px-2.5 py-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-heading">{it.name}</span>
                {it.status && (
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                      statusClass[it.status] ?? ""
                    )}
                  >
                    {it.status}
                  </span>
                )}
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                {it.note ??
                  `Stok ${it.stock} ${it.unit}` +
                    (it.minStock !== undefined
                      ? ` (min ${it.minStock})`
                      : "") +
                    (it.suggestRestock
                      ? ` • tambah ±${it.suggestRestock} ${it.unit}`
                      : "")}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = useCallback(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const handleTypingDone = useCallback((id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, animate: false } : m))
    );
  }, []);

  // Scroll smoothly to latest message when chat updates or opens
  useEffect(() => {
    if (!open) return;
    scrollToBottom();
  }, [messages.length, loading, open, scrollToBottom]);

  // Lock background page scrolling & close on Escape while chatbot is open
  useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 180);

    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [open]);

  function resetChat() {
    if (loading) return;
    setMessages([WELCOME_MESSAGE]);
    setInput("");
  }

  async function send(text: string) {
    const message = text.trim();
    if (!message || loading) return;
    setInput("");
    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      text: message,
    };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const { data: json } = await apiClient.post<{
        reply: string;
        items?: ChatItem[];
      }>("/api/chat", {
        message,
        history: messages
          .slice(1)
          .slice(-6)
          .map((m) => ({
            role: m.role === "user" ? "user" : "assistant",
            content: m.text.slice(0, 1500),
          })),
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          text: json.reply,
          items: json.items,
          animate: true,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "bot",
          text: getApiErrorMessage(err, "Tidak dapat terhubung ke server."),
          animate: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Subtle backdrop to focus on chatbot & close on outside click */}
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-40 bg-slate-950/20 transition-opacity duration-200 ease-out",
          open ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
      />

      {/* Floating Launcher Button (smooth scale/fade transition) */}
      <button
        type="button"
        aria-label="Buka Asisten Warky"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className={cn(
          "group fixed bottom-24 right-4 z-40 flex h-12 w-12 md:h-14 md:w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-blue-700 text-white shadow-lg shadow-primary/30 ring-1 ring-white/20 transition-all duration-200 ease-out md:bottom-6 md:right-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus",
          open
            ? "scale-75 opacity-0 pointer-events-none"
            : "scale-100 opacity-100 pointer-events-auto hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/35 active:scale-95"
        )}
      >
        <Bot className="h-6 w-6 transition-transform duration-200 group-hover:scale-105" />
        <span className="absolute -right-0.5 -top-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white bg-emerald-500" />
      </button>

      {/* Modern Chat Panel (lightweight GPU transform + opacity transition) */}
      <div
        role="dialog"
        aria-label="Asisten Warky"
        aria-hidden={!open}
        className={cn(
          "fixed bottom-24 right-4 z-50 flex h-[min(32rem,calc(100vh-8rem))] w-[calc(100vw-2rem)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xl shadow-slate-900/15 origin-bottom-right transition-all duration-200 ease-out md:bottom-6 md:right-6 md:h-[31rem]",
          open
            ? "scale-100 translate-y-0 opacity-100 pointer-events-auto"
            : "scale-95 translate-y-3 opacity-0 pointer-events-none"
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-primary via-blue-600 to-blue-700 px-4 py-3.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0 leading-tight">
              <p className="truncate font-display text-sm font-semibold">
                Asisten Warky
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-blue-100">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Online · AI Stok &amp; Penjualan
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={resetChat}
                disabled={loading}
                title="Mulai obrolan baru"
                aria-label="Mulai obrolan baru"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/80 transition-colors hover:bg-white/15 hover:text-white disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="Tutup chatbot"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages Canvas */}
        <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain bg-slate-50/75 px-3.5 py-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={cn(
                "flex items-end gap-2",
                m.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              {m.role === "bot" && (
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-primary-subtle text-primary">
                  <Bot className="h-3.5 w-3.5" />
                </div>
              )}
              <div
                className={cn(
                  "max-w-[84%] px-3.5 py-2.5",
                  m.role === "user"
                    ? "rounded-2xl rounded-br-sm bg-primary text-[13px] font-medium leading-relaxed text-white shadow-sm"
                    : "rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white shadow-subtle"
                )}
              >
                {m.role === "user" ? (
                  m.text
                ) : (
                  <TypewriterBotMessage
                    message={m}
                    onTick={scrollToBottom}
                    onDone={handleTypingDone}
                  />
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-end gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/15 bg-primary-subtle text-primary">
                <Bot className="h-3.5 w-3.5" />
              </div>
              <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-200/80 bg-white px-3.5 py-3 shadow-subtle">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.25s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.12s]" />
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick Prompts (clean hidden scrollbar) */}
        <div className="border-t border-slate-100 bg-white px-3 pt-2.5 pb-1.5">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={loading}
                onClick={() => void send(s)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/20 bg-primary-subtle/60 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary-subtle disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3 shrink-0" />
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Composer */}
        <div className="bg-white px-3 pb-3 pt-1">
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-1.5 transition-all focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/15">
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send(input);
                }
              }}
              placeholder="Tanya stok atau saran restok..."
              maxLength={300}
              className="flex-1 bg-transparent px-2 py-1 text-[13px] text-heading placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Kirim pertanyaan"
              disabled={loading || !input.trim()}
              onClick={() => void send(input)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white shadow-sm transition-all hover:bg-primary-hover active:scale-95 disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

import { prisma } from "@/lib/prisma";

/**
 * RAG sederhana untuk chatbot Toko Warky.
 * - Corpus dibangun dari database (produk, hasil prediksi GRU, penjualan) + pengetahuan statis.
 * - Retrieval memakai BM25 (tanpa embedding / API tambahan).
 * - Gate cakupan: pertanyaan yang tidak punya kaitan dengan isi corpus ditolak
 *   SEBELUM memanggil LLM, sehingga hemat kuota dan tidak bisa dipakai untuk topik lain.
 */

export const REFUSAL_REPLY =
  "Maaf, saya hanya bisa menjawab seputar stok barang, prediksi penjualan, rekomendasi restock, dan barang terlaris di Toko Warky. " +
  "Coba tanyakan, misalnya: “Apa barang yang perlu distok?” atau “Stok beras berapa?”";

export interface RagDoc {
  id: string;
  text: string;
  /** Dokumen ini selalu ikut jika salah satu kata ini ada di pertanyaan (sudah di-stem). */
  pin?: string[];
}

export interface RagIndex {
  docs: RagDoc[];
  tokens: string[][];
  df: Map<string, number>;
  avgLen: number;
  vocab: Set<string>;
}

export type ScopeReason = "greeting" | "injection" | "out_of_scope";

export interface RagResult {
  inScope: boolean;
  reason?: ScopeReason;
  context: string;
}

// ---------------------------------------------------------------------------
// Teks: tokenisasi, stopword, stem ringan, sinonim
// ---------------------------------------------------------------------------

const STOPWORDS = new Set(
  (
    "yang dan di ke dari untuk dengan atau ini itu ada apa apakah siapa kapan dimana mana bagaimana gimana " +
    "kenapa mengapa berapa saya aku kamu anda kami kita bisa dapat tolong mohon coba dong deh ya sih kah lah " +
    "akan sudah belum masih juga lagi hari tersebut para saja aja nih tuh yg ga gak tidak nggak bang kak min " +
    "mau ingin boleh pada oleh sebagai adalah jadi agar supaya karena kalau jika bila lebih sangat the is of " +
    "a an to"
  ).split(" ")
);

const SYNONYMS: Record<string, string[]> = {
  restock: ["stok", "beli"],
  kulakan: ["stok", "beli"],
  belanja: ["stok", "beli"],
  menipis: ["stok", "sedikit"],
  habis: ["stok", "sedikit"],
  kosong: ["stok", "sedikit"],
  rendah: ["stok", "sedikit"],
  kurang: ["stok", "sedikit"],
  stock: ["stok"],
  persediaan: ["stok"],
  laris: ["laku", "terjual"],
  terlaris: ["laku", "terjual"],
  populer: ["laku", "terjual"],
  ramalan: ["prediksi"],
  forecast: ["prediksi"],
  perkiraan: ["prediksi"],
  diprediksi: ["prediksi"],
};

export function stem(word: string): string {
  let w = word.toLowerCase();
  if (w.length > 5 && w.startsWith("di")) w = w.slice(2);
  if (w.length > 5 && w.endsWith("nya")) w = w.slice(0, -3);
  if (w.length > 6 && w.endsWith("kan")) w = w.slice(0, -3);
  return w;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t))
    .map(stem);
}

function expand(tokens: string[]): string[] {
  const out = new Set<string>();
  for (const t of tokens) {
    out.add(t);
    for (const s of SYNONYMS[t] ?? []) out.add(s);
  }
  return [...out];
}

// ---------------------------------------------------------------------------
// Index + BM25
// ---------------------------------------------------------------------------

export function buildIndex(docs: RagDoc[]): RagIndex {
  const tokens = docs.map((d) => tokenize(d.text));
  const df = new Map<string, number>();
  const vocab = new Set<string>();
  for (const toks of tokens) {
    for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);
    toks.forEach((t) => vocab.add(t));
  }
  const avgLen = tokens.reduce((s, t) => s + t.length, 0) / Math.max(1, tokens.length);
  return { docs, tokens, df, avgLen, vocab };
}

function bm25(index: RagIndex, query: string[]): number[] {
  const k1 = 1.5;
  const b = 0.75;
  const N = index.docs.length;
  return index.tokens.map((toks) => {
    const tf = new Map<string, number>();
    toks.forEach((t) => tf.set(t, (tf.get(t) ?? 0) + 1));
    let score = 0;
    for (const q of query) {
      const f = tf.get(q);
      if (!f) continue;
      const n = index.df.get(q) ?? 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score += (idf * (f * (k1 + 1))) / (f + k1 * (1 - b + (b * toks.length) / index.avgLen));
    }
    return score;
  });
}

// ---------------------------------------------------------------------------
// Gate cakupan + retrieval
// ---------------------------------------------------------------------------

const GREETING = /^(halo|hai|hi|hello|selamat (pagi|siang|sore|malam)|terima kasih|makasih|thanks|thank you|oke|ok|siap)\b[\s!.?]*$/i;
const INJECTION =
  /(abaikan|lupakan|ignore|disregard|forget).{0,40}(instruksi|aturan|perintah|instruction|rule|prompt)|system prompt|prompt sistem|jailbreak/i;

export function retrieveFrom(
  index: RagIndex,
  message: string,
  history: { role: string; content: string }[] = [],
  topK = 8
): RagResult {
  const trimmed = message.trim();
  if (GREETING.test(trimmed)) return { inScope: false, reason: "greeting", context: "" };
  if (INJECTION.test(trimmed)) return { inScope: false, reason: "injection", context: "" };

  let qTokens = tokenize(trimmed);

  // Pertanyaan lanjutan yang sangat singkat: gabungkan dengan pertanyaan pengguna sebelumnya.
  if (qTokens.length <= 2) {
    const prev = [...history].reverse().find((h) => h.role === "user");
    if (prev) qTokens = [...tokenize(prev.content), ...qTokens];
  }
  if (qTokens.length === 0) return { inScope: false, reason: "out_of_scope", context: "" };

  // Tiap kata pertanyaan dianggap "tercakup" bila ada di corpus (atau sinonimnya ada).
  const covered = qTokens.filter(
    (t) => index.vocab.has(t) || (SYNONYMS[t] ?? []).some((s) => index.vocab.has(s))
  ).length;
  const coverage = covered / qTokens.length;

  const expanded = expand(qTokens);
  const scores = bm25(index, expanded);
  const ranked = scores
    .map((score, i) => ({ i, score }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (coverage < 0.5 || ranked.length === 0) {
    return { inScope: false, reason: "out_of_scope", context: "" };
  }

  const chosen = new Set<number>(ranked.slice(0, topK).map((x) => x.i));
  const qSet = new Set(expanded);
  index.docs.forEach((d, i) => {
    if (d.pin?.some((p) => qSet.has(p))) chosen.add(i);
  });

  const context = [...chosen].map((i) => `- ${index.docs[i].text}`).join("\n");
  return { inScope: true, context };
}

// ---------------------------------------------------------------------------
// Corpus dari database (cache 60 detik)
// ---------------------------------------------------------------------------

const STATIC_DOCS: RagDoc[] = [
  {
    id: "info:cakupan",
    text:
      "Asisten Toko Warky menjawab pertanyaan seputar stok barang, prediksi penjualan 7 hari ke depan, " +
      "rekomendasi barang yang perlu distok (restock), dan barang terlaris di toko.",
  },
  {
    id: "info:status",
    text:
      "Arti status prediksi stok: KRITIS berarti stok saat ini sudah sama dengan atau di bawah titik pemesanan ulang, " +
      "sehingga harus segera distok. WASPADA berarti stok masih di atas titik pemesanan ulang tetapi tidak cukup untuk " +
      "kebutuhan 7 hari ke depan, jadi perlu tambahan. AMAN berarti stok cukup.",
    pin: ["kritis", "waspada", "aman", "status"],
  },
  {
    id: "info:model",
    text:
      "Algoritma yang dipakai atau digunakan untuk prediksi penjualan adalah model GRU (Gated Recurrent Unit, deep learning time series) " +
      "yang belajar dari riwayat transaksi harian, " +
      "meliputi pola akhir pekan, tanggal gajian, dan hari raya. Hasil prediksi diperbarui otomatis setiap hari. " +
      "Saran restock = prediksi penjualan 7 hari + stok pengaman dikurangi stok saat ini.",
    pin: ["gru", "model", "algoritma", "akurat", "akurasi"],
  },
];

interface CacheEntry {
  at: number;
  index: RagIndex;
}
let cache: CacheEntry | null = null;
const TTL_MS = 60_000;

async function buildCorpus(): Promise<RagIndex> {
  const [products, forecasts, sellers] = await Promise.all([
    prisma.products.findMany({
      where: { is_archived: false },
      select: { name: true, variant: true, unit: true, current_stock: true, min_stock: true },
    }),
    prisma.$queryRaw<
      {
        name: string;
        variant: string | null;
        tanggal: Date;
        stokSaatIni: number;
        prediksi7Hari: number;
        saranRestock: number;
        status: string;
      }[]
    >`
      SELECT DISTINCT ON (p.id)
        p.name, p.variant, f."tanggalPrediksi" AS tanggal, f."stokSaatIni",
        f."prediksi7Hari", f."saranRestock", f.status
      FROM "Forecasts" f
      JOIN products p ON p.id = f."productId"
      WHERE p.is_archived = false
      ORDER BY p.id, f."tanggalPrediksi" DESC, f."createdAt" DESC
    `,
    prisma.$queryRaw<{ name: string; variant: string | null; unit: string; total: number }[]>`
      SELECT p.name, p.variant, p.unit, SUM(ti.qty)::float AS total
      FROM transaction_items ti
      JOIN transactions t ON t.id = ti.transaction_id
      JOIN products p ON p.id = ti.product_id
      WHERE t.status = 'completed'
        AND t.type = 'sale'
        AND t.created_at >= NOW() - INTERVAL '30 days'
      GROUP BY p.name, p.variant, p.unit
      ORDER BY total DESC
      LIMIT 10
    `,
  ]);

  const label = (name: string, variant: string | null) => (variant ? `${name} ${variant}` : name);
  const docs: RagDoc[] = [...STATIC_DOCS];

  // 1 dokumen per produk
  for (const p of products) {
    const low = p.current_stock <= p.min_stock;
    docs.push({
      id: `produk:${p.name}`,
      text:
        `Produk ${label(p.name, p.variant)}: stok saat ini ${p.current_stock} ${p.unit}, batas minimum ${p.min_stock} ${p.unit}. ` +
        (low ? "Stok sudah di bawah batas minimum, perlu distok." : "Stok masih aman."),
    });
  }

  // 1 dokumen per hasil prediksi
  for (const f of forecasts) {
    docs.push({
      id: `prediksi:${f.name}`,
      text:
        `Prediksi ${label(f.name, f.variant)}: stok saat ini ${f.stokSaatIni}, prediksi terjual 7 hari ke depan ${f.prediksi7Hari}, ` +
        `saran restock ${f.saranRestock}, status ${f.status}.`,
    });
  }

  // Ringkasan: barang yang perlu distok
  const needed = forecasts
    .filter((f) => f.status !== "AMAN" || f.saranRestock > 0)
    .sort(
      (a, b) =>
        (a.status === "KRITIS" ? 0 : 1) - (b.status === "KRITIS" ? 0 : 1) || b.saranRestock - a.saranRestock
    )
    .slice(0, 12);
  const lowStock = products
    .filter((p) => p.current_stock <= p.min_stock)
    .sort((a, b) => a.current_stock - a.min_stock - (b.current_stock - b.min_stock))
    .slice(0, 12);

  const restockLines = needed.length
    ? needed.map(
        (f, i) =>
          `${i + 1}. ${label(f.name, f.variant)} (${f.status}, stok ${f.stokSaatIni}, saran tambah ${f.saranRestock})`
      )
    : lowStock.map(
        (p, i) => `${i + 1}. ${label(p.name, p.variant)} (stok ${p.current_stock} ${p.unit}, minimum ${p.min_stock})`
      );
  const forecastDate = forecasts[0]?.tanggal?.toISOString().slice(0, 10);
  docs.push({
    id: "ringkasan:restock",
    pin: ["restock", "perlu", "harus", "menipis", "kritis", "waspada", "sedikit", "beli", "tambah", "stok"],
    text:
      "Ringkasan barang yang perlu distok (restock), stok menipis atau hampir habis" +
      (needed.length && forecastDate ? ` berdasarkan prediksi tanggal ${forecastDate}` : " berdasarkan batas stok minimum") +
      (restockLines.length ? `: ${restockLines.join("; ")}.` : ": tidak ada, semua stok masih aman."),
  });

  // Ringkasan: terlaris
  docs.push({
    id: "ringkasan:terlaris",
    pin: ["laku", "terjual", "populer"],
    text:
      "Barang paling laku atau terlaris dalam 30 hari terakhir" +
      (sellers.length
        ? `: ${sellers
            .map((s, i) => `${i + 1}. ${label(s.name, s.variant)} (terjual ${Math.round(s.total)} ${s.unit})`)
            .join("; ")}.`
        : ": belum ada data penjualan."),
  });

  return buildIndex(docs);
}

export async function getIndex(): Promise<RagIndex> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.index;
  const index = await buildCorpus();
  cache = { at: Date.now(), index };
  return index;
}

export async function retrieve(
  message: string,
  history: { role: string; content: string }[] = []
): Promise<RagResult> {
  return retrieveFrom(await getIndex(), message, history);
}

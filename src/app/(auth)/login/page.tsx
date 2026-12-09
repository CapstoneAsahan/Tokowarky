"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  Store,
  Lock,
  User,
  ArrowRight,
  ShieldCheck,
  UserRoundPlus,
} from "lucide-react";
import { Button, Input, Label } from "@/components/ui/primitives";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      if (mode === "register") {
        if (password !== confirmPassword) {
          setError("Konfirmasi password tidak cocok.");
          setLoading(false);
          return;
        }

        const response = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, username: username.trim(), password }),
        });
        const result = await response.json();

        if (!response.ok) {
          setError(result.error ?? "Gagal membuat akun.");
          setLoading(false);
          return;
        }

        setMode("login");
        setName("");
        setPassword("");
        setConfirmPassword("");
        setSuccess("Akun berhasil dibuat. Silakan masuk dengan akun baru Anda.");
        setLoading(false);
        return;
      }

      const res = await signIn("credentials", {
        username: username.trim(),
        password,
        redirect: false,
      });

      if (res?.error) {
        setError("Username atau password salah, atau akun tidak aktif.");
        setLoading(false);
        return;
      }

      toast.success("Berhasil masuk ke Toko Warky");
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError(
        mode === "register"
          ? "Terjadi kesalahan saat membuat akun. Silakan coba lagi."
          : "Terjadi kesalahan saat menghubungi server autentikasi."
      );
      setLoading(false);
    }
  }

  function changeMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setError("");
    setSuccess("");
    setPassword("");
    setConfirmPassword("");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        {/* Left brand panel */}
        <div className="md:col-span-5 bg-primary p-8 text-white flex flex-col justify-between">
          <div>
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
              <Store className="h-6 w-6" />
            </div>
            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">
              Toko Warky
            </h1>
            <p className="mt-2 text-sm text-teal-100 leading-relaxed">
              Sistem manajemen inventaris stok dan kasir POS real-time untuk
              penjualan Gas LPG, Air Galon, minuman, dan kebutuhan harian.
            </p>
          </div>

          <div className="mt-10 space-y-3 border-t border-white/15 pt-6 text-xs text-teal-100">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-200 shrink-0" />
              <span>Hak akses berbasis peran (Pemilik &amp; Kasir)</span>
            </div>
            <p className="text-[11px] text-teal-100">
              ASAH 2026: Capstone Project A26-CS236
            </p>
          </div>
        </div>

        {/* Right login form */}
        <div className="md:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
          <h2 className="font-display text-2xl font-bold text-slate-900">
            {mode === "login"
              ? "Masuk ke Kasir & Inventaris"
              : "Buat Akun Toko Warky"}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {mode === "login"
              ? "Gunakan akun Pemilik atau Kasir yang terdaftar untuk melanjutkan."
              : "Isi data berikut untuk membuat akun dan mulai menggunakan Toko Warky."}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            {mode === "register" && (
              <div>
                <Label htmlFor="name">Nama lengkap</Label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Masukkan nama lengkap"
                    className="h-11 pl-10 placeholder:text-slate-500"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="username">Username</Label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Contoh: owner_warky atau kasir_warky"
                  className="h-11 pl-10 placeholder:text-slate-500"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  minLength={mode === "register" ? 3 : undefined}
                  maxLength={100}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <Input
                  id="password"
                  type="password"
                  autoComplete={
                    mode === "register" ? "new-password" : "current-password"
                  }
                  placeholder={
                    mode === "register"
                      ? "Minimal 6 karakter"
                      : "Masukkan password"
                  }
                  className="h-11 pl-10 placeholder:text-slate-500"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={mode === "register" ? 6 : undefined}
                  maxLength={100}
                  required
                />
              </div>
            </div>

            {mode === "register" && (
              <>
                <div>
                  <Label htmlFor="confirmPassword">Konfirmasi password</Label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <Input
                      id="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Ulangi password"
                      className="h-11 pl-10 placeholder:text-slate-500"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      minLength={6}
                      maxLength={100}
                      required
                    />
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  Akun baru mendapat akses Kasir. Hubungi pemilik toko jika
                  memerlukan akses Pemilik.
                </p>
              </>
            )}

            {success && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
              >
                {success}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading
                ? mode === "register"
                  ? "Membuat akun..."
                  : "Memverifikasi..."
                : mode === "register"
                  ? "Daftar Akun"
                  : "Masuk Sekarang"}
              {mode === "register" ? (
                <UserRoundPlus className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
          </form>

          <div className="mt-6 space-y-3">
            <p className="text-center text-sm text-slate-600">
              {mode === "login" ? "Belum punya akun?" : "Sudah punya akun?"}{" "}
              <button
                type="button"
                onClick={() =>
                  changeMode(mode === "login" ? "register" : "login")
                }
                className="min-h-11 px-2 font-semibold text-primary underline-offset-4 hover:underline active:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2"
              >
                {mode === "login" ? "Daftar akun" : "Masuk"}
              </button>
            </p>
            {mode === "login" && (
              <p className="text-xs text-slate-500">
                Sesi otomatis berakhir setelah 8 jam demi keamanan operasional
                toko.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

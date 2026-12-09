"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Store, Lock, User, ArrowRight, ShieldCheck } from "lucide-react";
import { Button, Input, Label } from "@/components/ui/primitives";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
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
      setError("Terjadi kesalahan saat menghubungi server autentikasi.");
      setLoading(false);
    }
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
            Masuk ke Kasir &amp; Inventaris
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Gunakan akun Pemilik atau Kasir yang terdaftar untuk melanjutkan.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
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
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  className="h-11 pl-10 placeholder:text-slate-500"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={100}
                  required
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {error}
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={loading}>
              {loading ? "Memverifikasi..." : "Masuk Sekarang"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </form>

          <p className="mt-6 text-xs text-slate-500">
            Sesi otomatis berakhir setelah 8 jam demi keamanan operasional toko.
          </p>
        </div>
      </div>
    </div>
  );
}

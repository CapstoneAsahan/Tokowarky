"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Database,
  Download,
  UserPlus,
  Users,
  Shield,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Card, Button, Badge, Input, Label } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { formatDateTimeJakarta } from "@/lib/utils";

interface UserRecord {
  id: string;
  name: string;
  username: string;
  role: "owner" | "cashier";
  is_active: boolean;
  created_at: string;
}

export default function SettingsPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSheetOpen, setUserSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    username: "",
    password: "",
    role: "cashier" as "owner" | "cashier",
  });

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/users", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setUsers(json.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error ?? "Gagal menambahkan pengguna");
        return;
      }
      toast.success(`Akun ${form.username} berhasil dibuat.`);
      setUserSheetOpen(false);
      setForm({ name: "", username: "", password: "", role: "cashier" });
      loadUsers();
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(u: UserRecord) {
    const res = await fetch(`/api/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !u.is_active }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error ?? "Gagal mengubah status akun");
      return;
    }
    toast.success(
      `Akun ${u.username} ${!u.is_active ? "diaktifkan" : "dinonaktifkan"}.`
    );
    loadUsers();
  }

  function downloadBackup() {
    const link = document.createElement("a");
    link.href = "/api/backup";
    link.click();
    toast.success("Mengunduh cadangan database JSON (11 tabel)...");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] leading-9 font-semibold text-heading">
          Pengaturan, Pengguna &amp; Backup Data
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Kelola akun Pemilik &amp; Kasir (RBAC) serta unduh cadangan database
          Toko Warky.
        </p>
      </div>

      {/* Backup Card */}
      <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-primary">
            <Database className="h-6 w-6" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Cadangan Database (JSON Snapshot)
            </h2>
            <p className="mt-1 text-xs text-slate-500 max-w-xl">
              Unduh seluruh 11 tabel PostgreSQL Supabase (produk, kategori,
              supplier, transaksi, mutasi stok, pengaturan, dan audit log) dalam
              satu file JSON. Untuk CLI backup lokal, jalankan{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
                npm run db:backup
              </code>
              .
            </p>
          </div>
        </div>
        <Button onClick={downloadBackup}>
          <Download className="h-4 w-4" />
          Unduh Backup JSON
        </Button>
      </Card>

      {/* Users RBAC Management */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Users className="h-5 w-5 text-primary" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Manajemen Pengguna (RBAC)
            </h2>
          </div>
          <Button size="sm" onClick={() => setUserSheetOpen(true)}>
            <UserPlus className="h-4 w-4" />
            Tambah Pengguna
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                <th className="px-6 py-3 font-medium">Nama &amp; Username</th>
                <th className="px-6 py-3 font-medium">Peran (Role)</th>
                <th className="px-6 py-3 font-medium">Status</th>
                <th className="px-6 py-3 font-medium">Terdaftar</th>
                <th className="px-6 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Memuat daftar pengguna...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3">
                      <p className="font-semibold text-slate-900">{u.name}</p>
                      <p className="font-mono text-xs text-slate-500">
                        @{u.username}
                      </p>
                    </td>
                    <td className="px-6 py-3">
                      <Badge variant={u.role === "owner" ? "info" : "default"}>
                        <Shield className="h-3 w-3" />
                        {u.role === "owner" ? "Pemilik (Owner)" : "Kasir"}
                      </Badge>
                    </td>
                    <td className="px-6 py-3">
                      <Badge variant={u.is_active ? "success" : "danger"}>
                        {u.is_active ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {u.is_active ? "Aktif" : "Nonaktif"}
                      </Badge>
                    </td>
                    <td className="px-6 py-3 text-xs text-slate-500">
                      {formatDateTimeJakarta(u.created_at)}
                    </td>
                    <td className="px-6 py-3 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => toggleActive(u)}
                      >
                        {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <BottomSheet
        open={userSheetOpen}
        onClose={() => setUserSheetOpen(false)}
        title="Tambah Akun Pengguna Baru"
        description="Buat akun baru untuk Pemilik (Admin) atau Kasir (Pegawai)."
      >
        <form onSubmit={createUser} className="space-y-4">
          <div>
            <Label htmlFor="userName">Nama Lengkap</Label>
            <Input
              id="userName"
              required
              placeholder="Contoh: Siti Kasir Shift Sore"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="userUsername">Username</Label>
              <Input
                id="userUsername"
                required
                placeholder="kasir_siti"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="userRole">Peran (Role)</Label>
              <select
                id="userRole"
                value={form.role}
                onChange={(e) =>
                  setForm({
                    ...form,
                    role: e.target.value as "owner" | "cashier",
                  })
                }
                className="flex h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              >
                <option value="cashier">Kasir (Pegawai)</option>
                <option value="owner">Pemilik (Admin)</option>
              </select>
            </div>
          </div>
          <div>
            <Label htmlFor="userPassword">Password (Minimal 6 karakter)</Label>
            <Input
              id="userPassword"
              type="password"
              required
              minLength={6}
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setUserSheetOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Buat Akun"}
            </Button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
}

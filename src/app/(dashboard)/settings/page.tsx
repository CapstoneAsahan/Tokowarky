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
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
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

interface RestoreResult {
  valid: boolean;
  dryRun: boolean;
  exported_at?: string | null;
  counts: Record<string, number>;
  integrityIssues?: string[];
}

export default function SettingsPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSheetOpen, setUserSheetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Restore & Dry-Run Bottom Sheet
  const [restoreSheetOpen, setRestoreSheetOpen] = useState(false);
  const [backupPayload, setBackupPayload] = useState<unknown>(null);
  const [backupFileName, setBackupFileName] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [restoreResult, setRestoreResult] = useState<RestoreResult | null>(null);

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

  function downloadCsv(entity: "products" | "transactions" | "stock_movements") {
    const link = document.createElement("a");
    link.href = `/api/backup/csv?entity=${entity}`;
    link.click();
    toast.success(`Mengunduh ekspor CSV (${entity})...`);
  }

  async function handleBackupFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreResult(null);
    setBackupFileName(file.name);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setBackupPayload(parsed);
    } catch {
      setBackupPayload(null);
      toast.error("File bukan JSON backup yang valid.");
    }
  }

  async function runRestore(dryRun: boolean) {
    if (!backupPayload) {
      toast.error("Pilih file backup JSON terlebih dahulu.");
      return;
    }
    setRestoring(true);
    try {
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dryRun, backup: backupPayload }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.data) setRestoreResult(json.data);
        toast.error(json.error ?? "Validasi / pemulihan gagal.");
        return;
      }
      setRestoreResult(json.data);
      toast.success(
        dryRun
          ? "Uji pemulihan (dry-run) berhasil! File backup valid."
          : "Pemulihan data berhasil dijalankan."
      );
      if (!dryRun) {
        window.dispatchEvent(new Event("warky:stock-updated"));
      }
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[22px] leading-7 md:text-[28px] md:leading-9 font-semibold text-heading">
          Pengaturan, Pengguna &amp; Backup Data
        </h1>
        <p className="mt-1 text-xs md:text-sm text-slate-500">
          Kelola akun Pemilik &amp; Kasir (RBAC), ekspor CSV, serta cadangan
          &amp; uji pemulihan database Toko Warky.
        </p>
      </div>

      {/* Backup, CSV Export & Restore Card */}
      <Card className="p-4 md:p-6 space-y-4 md:space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-subtle text-primary">
              <Database className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-heading">
                Cadangan Database, Ekspor CSV &amp; Pemulihan
              </h2>
              <p className="mt-1 text-xs text-muted-foreground max-w-2xl">
                Unduh snapshot lengkap 11 tabel PostgreSQL (JSON) atau ekspor
                CSV per entitas. Gunakan fitur{" "}
                <strong>Uji Pemulihan / Restore</strong> untuk memverifikasi
                integritas file backup atau memulihkan data secara aman (upsert).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setBackupPayload(null);
                setBackupFileName("");
                setRestoreResult(null);
                setRestoreSheetOpen(true);
              }}
            >
              <RotateCcw className="h-4 w-4" />
              Uji Pemulihan / Restore
            </Button>
            <Button size="sm" onClick={downloadBackup}>
              <Download className="h-4 w-4" />
              Unduh Backup JSON
            </Button>
          </div>
        </div>

        {/* CSV Export Strip */}
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <span className="mr-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <FileSpreadsheet className="h-4 w-4 text-success" />
            Ekspor CSV Cepat:
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCsv("products")}
          >
            Data Barang (CSV)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCsv("transactions")}
          >
            Transaksi (CSV)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadCsv("stock_movements")}
          >
            Mutasi Stok (CSV)
          </Button>
        </div>
      </Card>

      {/* Users RBAC Management */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 md:px-6 py-4">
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

        {/* Mobile User Cards */}
        <div className="md:hidden divide-y divide-slate-100">
          {loading ? (
            <div className="px-4 py-8 text-center text-sm text-slate-400">
              Memuat daftar pengguna...
            </div>
          ) : (
            users.map((u) => (
              <div key={u.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {u.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500">
                      @{u.username}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => toggleActive(u)}
                    className="shrink-0"
                  >
                    {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant={u.role === "owner" ? "info" : "default"}>
                    <Shield className="h-3 w-3" />
                    {u.role === "owner" ? "Pemilik (Owner)" : "Kasir"}
                  </Badge>
                  <Badge variant={u.is_active ? "success" : "danger"}>
                    {u.is_active ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {u.is_active ? "Aktif" : "Nonaktif"}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-400">
                  Terdaftar: {formatDateTimeJakarta(u.created_at)}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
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

      {/* Restore & Dry-Run Verification Bottom Sheet */}
      <BottomSheet
        open={restoreSheetOpen}
        onClose={() => setRestoreSheetOpen(false)}
        title="Uji Pemulihan & Restore Database"
        description="Unggah file JSON hasil cadangan untuk mengecek integritas relasi data (Dry-Run) atau memulihkan data secara aman (upsert tanpa menghapus data existing)."
      >
        <div className="space-y-4">
          <div>
            <Label htmlFor="backupFile">Pilih File Backup (.json)</Label>
            <Input
              id="backupFile"
              type="file"
              accept=".json,application/json"
              onChange={handleBackupFileChange}
            />
            {backupFileName && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                File terpilih: <span className="font-mono">{backupFileName}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={!backupPayload || restoring}
              onClick={() => runRestore(true)}
            >
              <ShieldCheck className="h-4 w-4" />
              {restoring ? "Memeriksa..." : "Uji Pemulihan (Dry-Run)"}
            </Button>
            <Button
              disabled={!backupPayload || restoring}
              onClick={() => runRestore(false)}
            >
              <RotateCcw className="h-4 w-4" />
              {restoring ? "Memulihkan..." : "Pulihkan Data (Upsert Aman)"}
            </Button>
          </div>

          {restoreResult && (
            <div
              className={`rounded-2xl border p-4 space-y-3 text-xs ${
                restoreResult.valid
                  ? "border-success/30 bg-success-subtle text-success-foreground"
                  : "border-danger/30 bg-danger-subtle text-danger-foreground"
              }`}
            >
              <div className="flex items-center justify-between font-semibold">
                <span>
                  {restoreResult.valid
                    ? restoreResult.dryRun
                      ? "Uji Pemulihan (Dry-Run) Lolos 100%"
                      : "Pemulihan Data Berhasil"
                    : "Validasi Integritas Gagal"}
                </span>
                {restoreResult.exported_at && (
                  <span className="font-mono text-[11px]">
                    Backup: {formatDateTimeJakarta(restoreResult.exported_at)}
                  </span>
                )}
              </div>

              {restoreResult.integrityIssues &&
                restoreResult.integrityIssues.length > 0 && (
                  <ul className="list-disc pl-4 space-y-1">
                    {restoreResult.integrityIssues.map((issue, idx) => (
                      <li key={idx}>{issue}</li>
                    ))}
                  </ul>
                )}

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 pt-1">
                {Object.entries(restoreResult.counts).map(([table, count]) => (
                  <div
                    key={table}
                    className="flex items-center justify-between rounded-lg bg-white/80 px-2.5 py-1.5 text-body"
                  >
                    <span className="font-mono text-[11px]">{table}</span>
                    <span className="font-mono font-bold tabular-nums">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Add User Bottom Sheet */}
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

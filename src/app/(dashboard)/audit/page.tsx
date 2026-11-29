"use client";

import { useEffect, useState, useCallback } from "react";
import { ShieldCheck, RefreshCw, Eye } from "lucide-react";
import { Card, Button, Badge } from "@/components/ui/primitives";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { formatDateTimeJakarta } from "@/lib/utils";

interface AuditRecord {
  id: string;
  action: string;
  entity: string;
  entity_id: string | null;
  before_json: unknown;
  after_json: unknown;
  metadata: unknown;
  created_at: string;
  users?: { name: string; username: string; role: string } | null;
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [entityFilter, setEntityFilter] = useState("");
  const [selected, setSelected] = useState<AuditRecord | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (entityFilter) params.set("entity", entityFilter);
      const res = await fetch(`/api/audit?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setLogs(json.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [entityFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Audit Trail
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Jejak otomatis setiap perubahan stok, transaksi POS, void, opname,
            dan master data.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadLogs}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Segarkan
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { value: "", label: "Semua Entitas" },
          { value: "transactions", label: "Transaksi" },
          { value: "products", label: "Produk & Opname" },
          { value: "categories", label: "Kategori" },
          { value: "users", label: "Pengguna" },
          { value: "system", label: "Sistem / Backup" },
        ].map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setEntityFilter(f.value)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold ${
              entityFilter === f.value
                ? "bg-primary text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                <th className="px-4 py-3 font-medium">Waktu</th>
                <th className="px-4 py-3 font-medium">Pelaku</th>
                <th className="px-4 py-3 font-medium">Aksi</th>
                <th className="px-4 py-3 font-medium">Entitas</th>
                <th className="px-4 py-3 text-right font-medium">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    Memuat log audit...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center">
                    <ShieldCheck className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-sm text-slate-500">
                      Belum ada aktivitas yang tercatat pada filter ini.
                    </p>
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/80 cursor-pointer"
                    onClick={() => setSelected(log)}
                  >
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTimeJakarta(log.created_at)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-slate-900">
                        {log.users?.name ?? "Sistem"}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {log.users?.username ?? "-"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.action.includes("VOID") ||
                          log.action.includes("DELETE")
                            ? "danger"
                            : log.action.includes("OPNAME")
                            ? "warning"
                            : "info"
                        }
                      >
                        {log.action}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">
                      {log.entity}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="icon" variant="ghost">
                        <Eye className="h-4 w-4" />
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
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Audit Log: ${selected.action}` : ""}
        description={
          selected
            ? `${formatDateTimeJakarta(selected.created_at)} · Oleh ${
                selected.users?.name ?? "Sistem"
              }`
            : ""
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            {selected.before_json !== null && (
              <div>
                <p className="font-semibold text-slate-700 mb-1">
                  Sebelum Perubahan (before_json)
                </p>
                <pre className="overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                  {JSON.stringify(selected.before_json, null, 2)}
                </pre>
              </div>
            )}
            {selected.after_json !== null && (
              <div>
                <p className="font-semibold text-slate-700 mb-1">
                  Sesudah Perubahan (after_json)
                </p>
                <pre className="overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-[11px] text-emerald-300">
                  {JSON.stringify(selected.after_json, null, 2)}
                </pre>
              </div>
            )}
            {selected.metadata !== null && (
              <div>
                <p className="font-semibold text-slate-700 mb-1">Metadata</p>
                <pre className="overflow-auto rounded-xl bg-slate-100 p-3 font-mono text-[11px] text-slate-800">
                  {JSON.stringify(selected.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

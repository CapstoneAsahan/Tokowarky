# DB Handoff — Proyek Toko Warky (Tim A26-CS236)

Dokumen ini berisi panduan serah terima database PostgreSQL Supabase untuk tim **Fullstack (Kevin, Rafi)** dan **AI Engineer (Ammar, Alwan)**.

---

## 1. Ringkasan Status Database

- **Platform:** Supabase PostgreSQL (Region `ap-southeast-1`, akses IPv4 via Pooler `.pooler.supabase.com`).
- **Skema:** 11 tabel sesuai PRD Bagian 4.2:
  1. `users` (2 baris)
  2. `categories` (5 baris)
  3. `products` (16 baris)
  4. `suppliers` (4 baris)
  5. `product_suppliers` (16 baris)
  6. `settings` (4 baris)
  7. `transactions` (487 baris)
  8. `transaction_items` (487 baris)
  9. `stock_movements` (487 baris)
  10. `forecasts` (0 baris — menunggu pipeline AI Engineer)
  11. `audit_logs` (0 baris)
- **Timezone:** `Asia/Jakarta` (`UTC+07:00`). Semua timestamp disimpan dalam `TIMESTAMPTZ` (`timestamp with time zone`).
- **Status RLS (Row Level Security):** Sengaja diatur **OFF (Disabled)** selama masa development. Oleh karena itu, **validasi hak akses dan role (`owner` vs `cashier`) wajib ditangani di layer middleware / API Route Next.js**, bukan di level database policy.

---

## 2. Instruksi Khusus Tim Fullstack (Kevin & Rafi)

### A. Setup Koneksi & Prisma (`db pull` & `generate`)
1. Salin `.env.example` menjadi `.env` dan isi `[PASSWORD-SUPABASE]` dengan password database yang valid.
2. Pada `prisma/schema.prisma`, pastikan konfigurasi `datasource db` menggunakan `DATABASE_URL` dan `DIRECT_URL`:
   ```prisma
   datasource db {
     provider  = "postgresql"
     url       = env("DATABASE_URL")
     directUrl = env("DIRECT_URL")
   }
   ```
3. Tarik skema dari Supabase dan generate Prisma Client menggunakan `DIRECT_URL` (port 5432):
   ```bash
   npx prisma db pull
   npx prisma generate
   ```

> **PERINGATAN KERAS:**  
> **JANGAN PERNAH** menjalankan `npx prisma migrate reset` atau `npx prisma db push --force-reset` pada database ini! Perintah tersebut akan menghapus seluruh data seed master (16 produk, 4 supplier, 5 kategori) serta 487 transaksi historis & sintetis yang sudah masuk.

### B. Akun Default di Tabel `users`
Saat ini terdapat 2 akun aktif di tabel `users`:
- `owner_warky` — role: `owner`
- `kasir_warky` — role: `cashier`

Gunakan kedua akun ini untuk pengujian autentikasi dan pembatasan akses fitur di middleware/API Next.js.

### C. Aturan Transaksi POS (Atomic Write)
Setiap kali kasir/owner membuat transaksi penjualan (`sale`) atau kulakan (`purchase`) melalui POS, backend **wajib** melakukan insert secara bersamaan dalam **satu transaksi database (`prisma.$transaction`)** ke tiga tabel berikut:
1. **`transactions`** — header transaksi (`id`, `code`, `type`, `source`, `payment_method`, `status`, `cashier_id`, `total`, `created_at`).
2. **`transaction_items`** — detail item per produk (`transaction_id`, `product_id`, `qty`, `unit_price`, `cost_price`, `subtotal`).
3. **`stock_movements`** — log mutasi stok (`product_id`, `type`, `qty_delta` bernilai negatif untuk `sale` dan positif untuk `purchase`, `reference_id` merujuk ke `transactions.id`, `reason`, `user_id`).

Selain itu, pastikan `products.current_stock` diperbarui secara atomik dalam transaksi yang sama (perhatikan constraint `CHECK (current_stock >= 0)`).

---

## 3. Instruksi Khusus Tim AI Engineer (Ammar & Alwan)

### A. Memahami Prefix Kode Transaksi (`transactions.code`)
Tabel `transactions` saat ini berisi **487 transaksi** yang dibedakan berdasarkan prefix pada kolom `code`:

| Prefix | Jenis Data | Jumlah Baris | Total Nominal | Keterangan |
| --- | --- | ---: | ---: | --- |
| `HIST-` | Data Penjualan Asli | 352 | Rp 10.338.250 | Transaksi penjualan riil dari catatan buku Toko Warky. |
| `PURCH-` | Data Kulakan Asli | 35 | Rp 5.191.000 | Catatan restock/pembelian barang dari supplier (`type = 'purchase'`). |
| `SYN-` | Data Dummy Sintetis | 100 | Rp 3.232.000 | Data sintetis tambahan untuk melengkapi periode latihan model (`SYN-P1-...`). |

*Tips:* Untuk training model demand forecasting penjualan, filter `type = 'sale'` dan `status = 'completed'`, lalu sesuaikan apakah ingin memakai `HIST-` saja atau gabungan `HIST-` + `SYN-`.

### B. Skema Output Prediksi ke Tabel `forecasts`
Hasil perhitungan model forecasting harus ditulis ke tabel `forecasts` menggunakan mekanisme **`UPSERT` berdasarkan kolom `product_id`** (karena `product_id` memiliki constraint `UNIQUE`):

```sql
INSERT INTO forecasts (
    product_id,
    generated_at,
    avg_daily_demand,
    lead_time_days,
    safety_stock,
    reorder_point,
    recommended_qty,
    recommended_date,
    data_sufficiency,
    method_version
)
VALUES (
    :product_id,
    NOW(),
    :avg_daily_demand,
    :lead_time_days,
    :safety_stock,
    :reorder_point,
    :recommended_qty,
    :recommended_date,
    :data_sufficiency,
    :method_version
)
ON CONFLICT (product_id) DO UPDATE SET
    generated_at     = EXCLUDED.generated_at,
    avg_daily_demand = EXCLUDED.avg_daily_demand,
    lead_time_days   = EXCLUDED.lead_time_days,
    safety_stock     = EXCLUDED.safety_stock,
    reorder_point    = EXCLUDED.reorder_point,
    recommended_qty  = EXCLUDED.recommended_qty,
    recommended_date = EXCLUDED.recommended_date,
    data_sufficiency = EXCLUDED.data_sufficiency,
    method_version   = EXCLUDED.method_version;
```

---

## 4. Referensi File dalam Paket Handoff Ini
- `.env.example` — Template connection string (`DATABASE_URL` port 6543 & `DIRECT_URL` port 5432).
- `README_DB_HANDOFF.md` — Dokumen panduan ini.
- `schema_11_tables.sql` — Dokumentasi DDL lengkap 11 tabel beserta constraint & index.
- `sample_queries.sql` — 4 query SQL siap pakai yang sudah terverifikasi terhadap skema aktif.

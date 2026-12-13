# Toko Warky Design System

Dokumen ini adalah rujukan implementasi foundation UI di `src/app/globals.css`,
`tailwind.config.ts`, `src/app/layout.tsx`, dan `src/components/ui/primitives.tsx`.
Token diterapkan bertahap; halaman yang belum dimigrasikan dapat masih memiliki
kelas visual lokal.

## Prinsip desain

- Antarmuka retail SaaS yang minimal, jelas, dan berorientasi tugas UMKM.
- Semantic tokens menjadi sumber warna interface; gunakan warna data produk hanya
  untuk representasi produk/kategori.
- Jaga hierarchy, keterbacaan angka, dan konsistensi perilaku kontrol.
- Desktop diutamakan tanpa menghilangkan dukungan responsive/mobile.
- Hindari perubahan business logic saat memperbarui presentasi.

## Warna

CSS custom properties menggunakan nilai HSL tanpa fungsi pembungkus sehingga
Tailwind dapat memakai opacity modifiers seperti `bg-primary/20`.

- Brand: `primary` `#2563EB`, `primary-hover` `#1D4ED8`,
  `primary-active` `#1E40AF`, `primary-subtle` `#EFF6FF`,
  `primary-foreground` `#FFFFFF`.
- Status sukses: `success` `#10B981`, `success-foreground` `#047857`,
  `success-subtle` `#ECFDF5`.
- Status peringatan: `warning` `#F59E0B`, `warning-foreground` `#92400E`,
  `warning-subtle` `#FFFBEB`.
- Status bahaya: `danger` `#DC2626`, `danger-foreground` `#B91C1C`,
  `danger-subtle` `#FEF2F2`. `destructive` dipertahankan sebagai alias
  kompatibilitas untuk komponen yang telah menggunakannya.
- Neutral: `heading` `#0F172A`, `body` `#334155`, `muted-foreground` `#64748B`,
  `border` `#E2E8F0`, `background` `#F8FAFC`, `card` `#FFFFFF`.
- Input memakai border neutral yang lebih gelap dari border dekoratif agar
  batas kontrol tetap terlihat.
- State tambahan: `focus`, `disabled`, `hover-surface`, dan `selected`.
- `secondary`, `muted`, `accent`, `foreground`, `card-foreground`, `ring`, dan
  alias lama tetap tersedia untuk kompatibilitas selama migrasi.

Gunakan contoh semantic class seperti `bg-primary hover:bg-primary-hover`,
`text-heading`, `text-muted-foreground`, `border-border`, `bg-success-subtle`,
`text-success-foreground`, dan `ring-focus`.

### Warna status dan warna data

Hijau berarti sukses/selesai, amber berarti peringatan/perlu perhatian, dan
merah berarti bahaya/gagal/destruktif. Berikan label atau ikon, bukan warna saja.
Warna kategori/produk yang dipilih/disimpan pengguna adalah business data colors:
pertahankan nilainya dan jangan menggantinya dengan token brand atau status.

## Typography

- Font UI: Inter untuk body, heading, label, form, navigasi, dan tabel.
- Monospace: JetBrains Mono untuk SKU/kode/informasi teknis bila sesuai.
- Hierarchy sasaran: page heading 28px semibold; section heading 20px semibold;
  card heading 16px semibold; body 14px regular; label 12–14px medium; helper
  text 12px regular.
- Gunakan `tabular-nums` pada nominal, kuantitas, dan angka berkolom agar digit
  sejajar.

Pengaturan font dimuat pada root layout dan dipetakan sebagai `font-sans`,
`font-display`, serta `font-mono` di Tailwind. Beberapa halaman masih memakai
ukuran lokal yang belum mengikuti skala hierarchy; migrasikan pada tahap UI
berikutnya, bukan dengan mengubah struktur halaman massal.

## Spacing, radius, dan elevasi

- Spacing berbasis skala Tailwind yang merupakan kelipatan 4px (misalnya
  `1`, `2`, `3`, `4`, `6`, `8`).
- Radius token: kontrol `8px`, card `12px`, modal mengikuti karakter
  BottomSheet existing, yakni rounded top 28px.
- Control utama setidaknya 44px tinggi pada Button/Input primitive. Aksi ikon
  utama memakai target 44×44px.
- Gunakan border tipis dan shadow subtle. Pill dipakai untuk badge/filter/
  navigasi yang memang memerlukannya, bukan sebagai default semua tombol.

## Button variants dan state

`Button` mendukung `primary`, `secondary`, `outline`, `ghost`, dan
`destructive`, serta ukuran `sm`, `md`, `lg`, dan `icon` untuk kompatibilitas.
Prop `loading` menampilkan indikator dan mengunci kontrol; `disabled` tersedia
seperti prop button native.

Komponen memiliki default, hover, active, focus-visible, disabled, dan loading.
Input menggunakan focus ring dan dukungan styling error dapat ditambahkan
melalui `aria-invalid`/class pada tahap migrasi form. `Badge` status harus
menampilkan kata/ikon status selain warna.

## Komponen saat ini

- `Button`, `Badge`, `Input`, `Label`, `Card` berada di
  `src/components/ui/primitives.tsx`.
- `BottomSheet` berada di `src/components/ui/bottom-sheet.tsx`; pola dan geometri
  modal existing dipertahankan.
- `ProductColorBadge` dan ikon data berada di
  `src/components/ui/product-icon.tsx`.
- Floating pill navbar dan radial sidebar tetap menggunakan pola existing.

## Accessibility

- Gunakan elemen native yang sesuai, label form terhubung ke kontrol, dan
  accessible name untuk aksi ikon.
- Pastikan semua kontrol dapat dijangkau keyboard dan memiliki focus-visible
  yang jelas; jangan menghapus outline tanpa pengganti.
- Jangan menyampaikan status hanya lewat warna; gunakan teks dan/atau ikon.
- Jaga kontras teks normal minimal WCAG AA 4.5:1 dan teks besar 3:1.
- Modal perlu mengelola fokus masuk/keluar, Escape, dan urutan keyboard; lakukan
  verifikasi khusus pada BottomSheet.
- Uji zoom, touch target, dan overflow pada ukuran viewport yang didukung.

## Ikon dan komponen baru

- Gunakan Lucide yang sudah tersedia; pilih ikon yang mudah dikenali, ukuran
  konsisten, dan berikan accessible label untuk tombol ikon.
- Gunakan primitive dan semantic tokens sebelum menulis styling lokal.
- Tambahkan variant baru hanya jika punya makna semantik berbeda dan dapat
  digunakan ulang; jaga props existing agar migrasi tidak memutus halaman.
- Untuk tabel, filter, loading, empty, dan error state yang berulang, buat pola
  bersama secara incremental setelah kebutuhan lintas halaman dikonfirmasi.
- Jangan menggunakan token warna brand untuk warna kategori/produk yang
  berasal dari input pengguna.

## Batas implementasi foundation

Token dan primitive adalah fondasi aktif, bukan klaim bahwa semua halaman telah
sepenuhnya dimigrasikan. Referensi hardcoded, terutama kelas slate/teal/emerald/
amber, warna produk, serta konfigurasi warna PDF laporan tetap perlu ditinjau
per konteks pada tahap berikutnya.

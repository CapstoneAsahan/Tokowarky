# Forecasting API Integration Contract

**Status: FS IMPLEMENTATION BASELINE — PENDING AE REVIEW**

Dokumen ini mencatat kontrak FS berdasarkan source yang tersedia. Ini adalah
baseline implementasi FS untuk direview AE, bukan kontrak bersama yang sudah
disetujui. Pipeline GitHub Actions tetap digunakan; dokumen ini tidak
mendefinisikan REST inference service.

## Existing architecture and behavior

Alur saat ini:

1. Owner memanggil `POST /api/forecasts/run` pada Next.js.
2. FS memvalidasi request, memeriksa produk aktif bila `productId` diberikan,
   lalu mengirim GitHub Actions `workflow_dispatch`.
3. Workflow `.github/workflows/daily-forecast.yml` menjalankan
   `ml/predict_forecast.py`. Workflow juga dapat berjalan terjadwal.
4. Python memilih model/scaler, menjalankan inference, dan menyimpan hasil ke
   tabel `"Forecasts"` di PostgreSQL.
5. FS membaca hasil melalui `GET /api/forecasts`; status run terbaru dibaca
   melalui `GET /api/forecasts/status`.

Tidak ada pemanggilan model sinkron dari request web. Model tidak dijalankan
pada page load. HTTP `202 Accepted` berarti dispatch diminta/diterima oleh
GitHub, **bukan** inference selesai atau forecast tersedia.

### `POST /api/forecasts/run`

- Auth: session FS; Owner-only melalui `requireApiAuth(["owner"])`.
- Request `application/json`: `{}` untuk run-all, atau
  `{"productId":"<UUID>"}` untuk satu produk.
- `productId` optional; bila ada harus UUID dan produk harus aktif.
- Body kosong/malformed, `null`, UUID invalid, atau unknown fields ditolak.
  Unknown fields tidak diabaikan agar typo tidak berubah menjadi run-all.
- Workflow dispatch payload berisi `{ "ref": "<configured ref>" }` untuk
  run-all, atau `{ "ref": "<configured ref>", "inputs": { "product_id":
  "<UUID>" } }` untuk satu produk.
- Sukses tetap HTTP `202` dengan bentuk:

```json
{
  "data": {
    "status": "requested",
    "productId": "5411c9e6-c938-4ac8-99e3-8b045af7b347",
    "workflowUrl": "https://github.com/example/project/actions/workflows/daily-forecast.yml"
  }
}
```

Nilai contoh sintetis. `workflowUrl` menunjuk workflow, **bukan identifier unik
untuk satu workflow run**. Status endpoint saat ini mengembalikan run terbaru,
tetapi tidak menjamin correlation terhadap dispatch tertentu.

### `GET /api/forecasts`

Memerlukan session pengguna. Mengembalikan forecast terbaru per produk aktif,
field data antara lain `productId`, `tanggalPrediksi`, `stokSaatIni`,
`prediksi7Hari`, `leadTimeHari`, `safetyStock`, `saranRestock`, `status`, dan
relasi label produk `sku`, `name`, `unit`. Response juga menyertakan
`forecastDate` dan `unavailableProducts`.

Ketiadaan record forecast **tidak otomatis berarti model tidak tersedia**:
source saat ini tidak memberi alasan terstruktur untuk setiap produk tanpa
hasil.

### `GET /api/forecasts/status`

Memerlukan session pengguna. Mengembalikan status GitHub Actions terbaru jika
konfigurasi tersedia. Jika konfigurasi tidak tersedia, GitHub gagal, atau
status tidak dapat dibaca, current behavior dapat menghasilkan
`{ "data": { "configured": true|false, "run": null } }`. Endpoint ini tidak
menghubungkan run ke request dispatch tertentu.

### Product identity and model lookup

- API dan workflow menggunakan product UUID sebagai identifier stabil.
- Untuk inference per produk, workflow mengirim `product_id`; Python mengambil
  produk berdasarkan ID dan mengambil namanya dari database.
- `buat_slug(teks)` di `ml/predict_forecast.py` melakukan lowercase, trim,
  mengganti rangkaian karakter non-ASCII-alfanumerik dengan `_`, lalu trim `_`.
- Model dicari sebagai `ml/models_warky/model_<slug>.keras`; scaler sebagai
  `ml/models_warky/scaler_<slug>.pkl`.
- Slug adalah identifier internal file model, bukan field request API.
- Produk tanpa model saat ini menghasilkan log `[PENDING]`; scaler hilang
  menghasilkan `[SKIP]`. Produk/model yang tidak dapat dipetakan juga dapat
  dilewati. Belum ada error API per produk untuk kondisi-kondisi ini.
- Rename produk dapat mengubah slug; slug collision dapat menimpa entry pada
  dictionary mapping. Belum ada penanganan collision terstruktur.
- Model missing, scaler missing, inference failure, slug collision, dan rename
  belum seluruhnya dapat diamati backend melalui kontrak status saat ini.

### Forecast output

`ml/predict_forecast.py` menghasilkan agregat demand tujuh hari, lead time,
safety stock, saran restock dan status; hasil tersimpan dalam model Prisma
`Forecasts` dengan `productId`, `tanggalPrediksi`, `stokSaatIni`,
`prediksi7Hari`, `leadTimeHari`, `safetyStock`, `saranRestock`, `status`, dan
`createdAt`. Ini adalah hasil forecast tersimpan, bukan response inference
langsung.

## Implemented changes in this FS branch

- `POST /api/forecasts/run` retains Owner authorization, product lookup,
  workflow endpoint/payload, timeout, asynchronous behavior, and success
  response shape.
- The route now returns a local `code` alongside the existing string `error`.
- Workflow dispatch errors carry a typed code and fixed public status.
- The route request schema rejects unknown fields. Previously Zod's default
  object behavior stripped unknown keys; for example, a request containing
  only an unknown key could become `{}` and unintentionally request run-all.
  The stricter behavior is a deliberate safety change. The existing `{}` body
  remains the supported run-all request.

## Implemented error response baseline

Forecast run menggunakan format backward-compatible:

```json
{
  "error": "Pesan aman untuk pengguna.",
  "code": "INVALID_REQUEST"
}
```

`error` tetap string. Implementasi lokal pada forecast run memakai code:

- `INVALID_REQUEST` — 400.
- `USER_UNAUTHENTICATED` — 401.
- `USER_FORBIDDEN` — 403.
- `PRODUCT_NOT_FOUND` — 404.
- `WORKFLOW_UNAVAILABLE` — 503 untuk konfigurasi workflow yang tidak tersedia.
- `WORKFLOW_UPSTREAM_ERROR` — 502 untuk penolakan atau kegagalan komunikasi
  upstream.
- `WORKFLOW_TIMEOUT` — 502 untuk timeout dispatch.
- `INTERNAL_SERVER_ERROR` — 500 untuk konfigurasi invalid atau kegagalan
  backend tak terduga.

Auth helper global tidak diubah. Forecast run membungkus response auth yang
ada dengan code lokal dan mempertahankan status serta pesan `error` string.
Endpoint forecasting lain dan endpoint operasional lain tidak diubah.

Upstream body tidak diteruskan. Pesan/token konfigurasi dan stack trace tidak
dimasukkan ke public response. Dispatch tidak otomatis diulang.

## Timeout and retry semantics

- Dispatch request memakai `AbortSignal.timeout(10000)` seperti sebelumnya.
- Timeout tersebut membatasi request HTTP FS→GitHub untuk dispatch; **bukan**
  batas waktu inference.
- Workflow GitHub memiliki timeout job 90 menit. Browser menerima hasil
  dispatch asynchronous dan tidak menunggu inference.
- Jika timeout terjadi, GitHub mungkin telah menerima dispatch. Karena itu
  tidak ada automatic retry.
- Timeout status endpoint (8 detik) berbeda dari dispatch dan tidak diubah.

## Examples

Run satu produk (synthetic):

```http
POST /api/forecasts/run
Content-Type: application/json
Cookie: <session FS>
```

```json
{"productId":"5411c9e6-c938-4ac8-99e3-8b045af7b347"}
```

Run-all:

```json
{}
```

Contoh error:

```http
HTTP/1.1 404 Not Found
Content-Type: application/json
```

```json
{
  "error": "Produk tidak ditemukan atau sudah diarsipkan.",
  "code": "PRODUCT_NOT_FOUND"
}
```

## Pending AE decisions

- Apakah model yang dimaksud AE adalah model forecast dan file naming yang
  digunakan pipeline ini?
- Apakah kontrak workflow batch ini memenuhi kebutuhan AE, atau AE memang
  membutuhkan service inference terpisah?
- Apakah slug derivation saat ini cocok dengan training/model artifacts AE?
- Bagaimana AE mengharapkan missing model/scaler, rename, collision, serta
  kegagalan inference dilaporkan?
- Apakah response `GET /api/forecasts` memiliki field dan semantics yang
  dibutuhkan AE?
- Apakah status/correlation per dispatch diperlukan, mengingat status endpoint
  saat ini hanya membaca run terbaru?

Perubahan pada dokumen ini tidak menyatakan bahwa AE telah menyetujui kontrak.

import os, re, glob, joblib
import numpy as np
import pandas as pd
import tensorflow as tf
from datetime import datetime
from zoneinfo import ZoneInfo
from dotenv import load_dotenv
from sqlalchemy import create_engine, text

load_dotenv()
engine = create_engine(os.environ["DATABASE_URL"].split("?")[0])
WIB = ZoneInfo("Asia/Jakarta")
hari_ini = datetime.now(WIB).date()

def buat_slug(teks: str) -> str:
    # Samakan aturan pembersihan nama file seperti saat training di Colab
    teks = teks.lower().strip()
    teks = re.sub(r'[^a-z0-9]+', '_', teks)
    return teks.strip('_')

# 1. Ambil semua produk dari database & buat peta slug -> data produk
with engine.connect() as conn:
    semua_produk = conn.execute(
        text("SELECT id, name, current_stock FROM products")
    ).fetchall()

peta_slug_produk = {
    buat_slug(row.name): {
        "id": row.id,
        "name": row.name,
        "current_stock": row.current_stock,
    }
    for row in semua_produk
}

MODEL_DIR = os.path.join(os.path.dirname(__file__), "models_warky")
hasil_upsert = []

# 2. Looping semua file model_<slug>.keras di folder models_warky
for model_path in glob.glob(os.path.join(MODEL_DIR, "model_*.keras")):
    slug = os.path.basename(model_path).replace("model_", "").replace(".keras", "")
    scaler_path = os.path.join(MODEL_DIR, f"scaler_{slug}.pkl")

    if slug not in peta_slug_produk:
        print(f"[SKIP] Produk dengan slug '{slug}' belum ada di tabel products.")
        continue

    if not os.path.exists(scaler_path):
        print(f"[SKIP] File scaler_{slug}.pkl tidak ditemukan.")
        continue

    info_prod = peta_slug_produk[slug]
    product_id = info_prod["id"]
    nama_barang = info_prod["name"]
    stok_now = int(info_prod["current_stock"])

    model = tf.keras.models.load_model(model_path)
    meta = joblib.load(scaler_path)
    train_min, denom = meta["min"], meta["denom"]

    # 3. Tarik 14 hari terakhir memakai product_id (UUID) yang sudah ketemu
    query = text("""
        WITH kalender AS (
            SELECT generate_series(
                (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date - 13,
                (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Jakarta')::date,
                '1 day'::interval
            )::date AS tgl
        ),
        penjualan_harian AS (
            SELECT 
                DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') AS tgl,
                SUM(ti.qty) AS qty_terjual
            FROM transaction_items ti
            JOIN transactions t ON ti.transaction_id = t.id
            WHERE ti.product_id = :pid
                AND t.type = 'sale'
                AND t.status = 'completed'
            GROUP BY 1
        )
        SELECT 
            k.tgl AS tanggal,
            COALESCE(ph.qty_terjual, 0) AS qty_terjual,
            CASE WHEN EXTRACT(ISODOW FROM k.tgl) IN (6, 7) THEN 1 ELSE 0 END AS is_weekend,
            CASE WHEN EXTRACT(DAY FROM k.tgl) >= 25 OR EXTRACT(DAY FROM k.tgl) <= 5 THEN 1 ELSE 0 END AS is_payday,
            0 AS is_hari_raya,
            :stok_now AS stok_akhir,
            CASE WHEN :stok_now = 0 THEN 1 ELSE 0 END AS is_stockout
        FROM kalender k
        LEFT JOIN penjualan_harian ph ON k.tgl = ph.tgl
        ORDER BY k.tgl ASC;
    """)

    df_14 = pd.read_sql(
        query, engine, params={"pid": product_id, "stok_now": stok_now}
    )
    if len(df_14) < 14:
        continue

    kolom_fitur = ['qty_terjual', 'is_weekend', 'is_payday', 'is_hari_raya', 'stok_akhir', 'is_stockout']
    raw_input = df_14[kolom_fitur].values.astype(np.float32)
    X_pred = np.expand_dims((raw_input - train_min) / denom, axis=0)

    pred_scaled = model.predict(X_pred, verbose=0)[0]
    pred_asli = np.maximum(0, (pred_scaled * denom[0]) + train_min[0])

    total_7d = int(np.ceil(np.sum(pred_asli)))
    lead_time = 2
    safety_stock = int(np.ceil(0.2 * total_7d))
    rop = int(np.ceil((np.mean(pred_asli) * lead_time) + safety_stock))
    saran = max(0, (total_7d + safety_stock) - stok_now)
    status = "KRITIS" if stok_now <= rop else ("WASPADA" if saran > 0 else "AMAN")

    hasil_upsert.append({
        "id": f"fc_{product_id}_{hari_ini}",
        "pid": product_id,
        "tgl": hari_ini,
        "stok": stok_now,
        "pred": total_7d,
        "lt": lead_time,
        "ss": safety_stock,
        "saran": saran,
        "status": status,
    })
    print(f"[OK] {nama_barang} ({slug}) -> Prediksi 7d: {total_7d}, Restock: {saran} [{status}]")

if hasil_upsert:
    upsert_forecast = text("""
        INSERT INTO "Forecasts" (
            id,
            "productId",
            "tanggalPrediksi",
            "stokSaatIni",
            "prediksi7Hari",
            "leadTimeHari",
            "safetyStock",
            "saranRestock",
            status
        )
        VALUES (
            :id,
            :pid,
            :tgl,
            :stok,
            :pred,
            :lt,
            :ss,
            :saran,
            :status
        )
        ON CONFLICT ("productId", "tanggalPrediksi") DO UPDATE SET
            "stokSaatIni" = EXCLUDED."stokSaatIni",
            "prediksi7Hari" = EXCLUDED."prediksi7Hari",
            "leadTimeHari" = EXCLUDED."leadTimeHari",
            "safetyStock" = EXCLUDED."safetyStock",
            "saranRestock" = EXCLUDED."saranRestock",
            status = EXCLUDED.status
    """)
    with engine.begin() as conn:
        result = conn.execute(upsert_forecast, hasil_upsert)
    print(f"[SAVED] {result.rowcount} forecast disimpan atau diperbarui.")
else:
    print("[INFO] Tidak ada forecast yang perlu disimpan.")
import argparse
import os
from datetime import datetime, timedelta
from urllib.parse import urlparse, urlunparse
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd
import psycopg2
from dotenv import load_dotenv
from psycopg2.extras import execute_values
from sklearn.linear_model import Ridge

WIB = ZoneInfo("Asia/Jakarta")
FEATURE_COLS = [
    "dow_0",
    "dow_1",
    "dow_2",
    "dow_3",
    "dow_4",
    "dow_5",
    "dow_6",
    "is_weekend",
    "is_payday_period",
    "rolling_mean_7d",
    "lag_7d",
]


def clean_pg_uri(raw_uri: str) -> str:
    """Remove Prisma-only query parameters such as ?pgbouncer=true for psycopg2."""
    parsed = urlparse(raw_uri)
    return urlunparse(parsed._replace(query=""))


def build_feature_row(
    target_date: pd.Timestamp, history_values: list[float]
) -> dict[str, float]:
    """Construct calendar + lag/rolling features for a single date without leakage."""
    dow = int(target_date.dayofweek)
    row: dict[str, float] = {f"dow_{i}": 1.0 if dow == i else 0.0 for i in range(7)}
    row["is_weekend"] = 1.0 if dow in (5, 6) else 0.0
    day_num = int(target_date.day)
    row["is_payday_period"] = 1.0 if (day_num >= 25 or day_num <= 5) else 0.0

    last_7 = history_values[-7:] if len(history_values) >= 7 else history_values
    row["rolling_mean_7d"] = float(np.mean(last_7)) if last_7 else 0.0
    row["lag_7d"] = float(history_values[-7]) if len(history_values) >= 7 else row["rolling_mean_7d"]
    return row


def forecast_product_7d(
    daily_df: pd.DataFrame, anchor_date: pd.Timestamp
) -> np.ndarray:
    """Tahap 1: Short-Term SKU Demand Forecasting using Ridge Regression."""
    if daily_df.empty:
        return np.zeros(7, dtype=float)

    min_date = daily_df["tgl"].min()
    if anchor_date < min_date:
        anchor_date = min_date

    full_idx = pd.date_range(min_date, anchor_date, freq="D")
    series = (
        daily_df.set_index("tgl")["qty_sold"]
        .reindex(full_idx, fill_value=0.0)
        .astype(float)
    )

    values = series.tolist()
    dates = list(series.index)

    # Fallback jika histori kurang dari 14 hari atau semua nol
    if len(values) < 14 or float(np.sum(values)) <= 0.0:
        recent_mean = float(np.mean(values[-14:])) if values else 0.0
        return np.full(7, max(0.0, recent_mean), dtype=float)

    X_rows = []
    y_rows = []
    for idx in range(7, len(values)):
        hist_slice = values[:idx]
        X_rows.append(build_feature_row(dates[idx], hist_slice))
        y_rows.append(values[idx])

    X_train = pd.DataFrame(X_rows)[FEATURE_COLS].values
    y_train = np.array(y_rows, dtype=float)

    if len(y_train) < 7 or np.allclose(y_train, y_train[0]):
        recent_mean = float(np.mean(values[-14:]))
        return np.full(7, max(0.0, recent_mean), dtype=float)

    model = Ridge(alpha=1.0, random_state=42)
    model.fit(X_train, y_train)

    # Prediksi iteratif 7 hari ke depan (t+1 .. t+7)
    rolling_hist = list(values)
    preds = []
    for step in range(1, 8):
        next_date = anchor_date + timedelta(days=step)
        feat = build_feature_row(next_date, rolling_hist)
        X_next = pd.DataFrame([feat])[FEATURE_COLS].values
        yhat = float(max(0.0, model.predict(X_next)[0]))
        preds.append(yhat)
        rolling_hist.append(yhat)

    return np.array(preds, dtype=float)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Toko Warky 2-Stage ML Demand Forecasting (Ridge Regression)"
    )
    parser.add_argument("--product-id", help="UUID produk tertentu (opsional)")
    args = parser.parse_args()

    load_dotenv()
    raw_db_url = os.environ.get("DIRECT_URL") or os.environ.get("DATABASE_URL")
    if not raw_db_url:
        raise RuntimeError("DIRECT_URL atau DATABASE_URL belum diatur di environment/.env.")

    db_url = clean_pg_uri(raw_db_url)
    hari_ini = datetime.now(WIB).date()

    with psycopg2.connect(db_url) as conn:
        with conn.cursor() as cur:
            if args.product_id:
                cur.execute(
                    """
                    SELECT id::text, sku, name, current_stock, min_stock
                    FROM products
                    WHERE is_archived = false AND id = %s
                    """,
                    (args.product_id,),
                )
            else:
                cur.execute(
                    """
                    SELECT id::text, sku, name, current_stock, min_stock
                    FROM products
                    WHERE is_archived = false
                    ORDER BY name ASC
                    """
                )
            products = cur.fetchall()

            if not products:
                print("[INFO] Tidak ada produk aktif yang ditemukan.")
                return 0

            # Ambil lead_time_days dari supplier utama (is_primary = true)
            cur.execute(
                """
                SELECT ps.product_id::text, s.lead_time_days
                FROM product_suppliers ps
                JOIN suppliers s ON s.id = ps.supplier_id
                WHERE ps.is_primary = true AND s.is_active = true
                """
            )
            lead_time_map = {pid: int(lt) for pid, lt in cur.fetchall()}

            # Ambil riwayat penjualan harian (hanya type='sale', kecualikan PURCH-)
            cur.execute(
                """
                SELECT
                    ti.product_id::text AS product_id,
                    DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') AS tgl,
                    SUM(ti.qty)::double precision AS qty_sold
                FROM transaction_items ti
                JOIN transactions t ON ti.transaction_id = t.id
                WHERE t.type = 'sale'
                  AND t.status = 'completed'
                GROUP BY 1, 2
                ORDER BY 1, 2
                """
            )
            sales_rows = cur.fetchall()

    sales_df = pd.DataFrame(sales_rows, columns=["product_id", "tgl", "qty_sold"])
    if not sales_df.empty:
        sales_df["tgl"] = pd.to_datetime(sales_df["tgl"])

    global_latest_sale = (
        sales_df["tgl"].max() if not sales_df.empty else pd.Timestamp(hari_ini)
    )
    today_ts = pd.Timestamp(hari_ini)
    # Gunakan hari_ini jika ada penjualan dalam 14 hari terakhir; jika data historis berhenti
    # lebih lama (mode dev/demo), anchor ke tanggal penjualan terakhir agar pola tetap terbaca.
    anchor_date = (
        today_ts
        if (today_ts - global_latest_sale).days <= 14
        else global_latest_sale
    )

    upsert_rows = []
    for product_id, sku, name, current_stock, min_stock in products:
        stok_now = int(current_stock)
        min_stok = int(min_stock)
        lead_time = lead_time_map.get(product_id, 2)

        prod_sales = (
            sales_df[sales_df["product_id"] == product_id][["tgl", "qty_sold"]].copy()
            if not sales_df.empty
            else pd.DataFrame(columns=["tgl", "qty_sold"])
        )

        # Tahap 1: Prediksi 7 hari ke depan
        pred_7d = forecast_product_7d(prod_sales, anchor_date)
        total_7d = int(np.ceil(np.sum(pred_7d)))
        avg_daily = float(np.mean(pred_7d))

        # Tahap 2: Simulasi deplesi stok & restock window
        safety_stock = int(np.ceil(0.2 * total_7d))
        rop = max(min_stok, int(np.ceil((avg_daily * lead_time) + safety_stock)))
        saran = max(0, (total_7d + safety_stock) - stok_now)

        # Cek kapan stok habis dalam horizon lead_time
        sim_stock = float(stok_now)
        depletes_within_lead_time = False
        for day_idx, demand in enumerate(pred_7d, start=1):
            sim_stock -= float(demand)
            if day_idx <= lead_time and sim_stock <= 0:
                depletes_within_lead_time = True
                break

        if stok_now <= rop or depletes_within_lead_time:
            status = "KRITIS"
        elif saran > 0:
            status = "WASPADA"
        else:
            status = "AMAN"

        upsert_rows.append(
            (
                f"fc_{product_id}_{hari_ini}",
                product_id,
                hari_ini,
                stok_now,
                total_7d,
                lead_time,
                safety_stock,
                saran,
                status,
            )
        )
        print(
            f"[OK] {name} ({sku}) -> Prediksi 7d: {total_7d}, "
            f"Stok: {stok_now}, Restock: {saran} [{status}]"
        )

    if upsert_rows:
        with psycopg2.connect(db_url) as conn:
            with conn.cursor() as cur:
                execute_values(
                    cur,
                    """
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
                    ) VALUES %s
                    ON CONFLICT ("productId", "tanggalPrediksi") DO UPDATE SET
                        "stokSaatIni" = EXCLUDED."stokSaatIni",
                        "prediksi7Hari" = EXCLUDED."prediksi7Hari",
                        "leadTimeHari" = EXCLUDED."leadTimeHari",
                        "safetyStock" = EXCLUDED."safetyStock",
                        "saranRestock" = EXCLUDED."saranRestock",
                        status = EXCLUDED.status
                    """,
                    upsert_rows,
                )
            conn.commit()
        print(f"[SAVED] {len(upsert_rows)} forecast berhasil disimpan/diperbarui.")
    else:
        print("[INFO] Tidak ada forecast yang perlu disimpan.")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())

import os
import warnings
from datetime import timedelta

import numpy as np
import pandas as pd
from dotenv import load_dotenv
from statsmodels.tsa.holtwinters import ExponentialSmoothing, SimpleExpSmoothing
from supabase import Client, create_client

warnings.filterwarnings("ignore")
load_dotenv()


def get_supabase_client() -> Client:
    supabase_url = os.getenv("SUPABASE_URL")
    supabase_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

    if not supabase_url or not supabase_key:
        raise ValueError(
            "Kredensial Supabase belum diatur! Pastikan SUPABASE_URL dan "
            "SUPABASE_SERVICE_ROLE_KEY sudah diisi pada environment variables atau file .env."
        )
    return create_client(supabase_url, supabase_key)


def fetch_all_rows(supabase: Client, table_name: str, batch_size: int = 1000) -> pd.DataFrame:
    """Menarik seluruh baris tabel Supabase (mengatasi batas default 1000 baris)."""
    all_data = []
    start = 0
    while True:
        response = (
            supabase.table(table_name)
            .select("*")
            .range(start, start + batch_size - 1)
            .execute()
        )
        rows = response.data
        all_data.extend(rows)
        if len(rows) < batch_size:
            break
        start += batch_size
    return pd.DataFrame(all_data)


def sanitize_and_prepare_data(
    products_df: pd.DataFrame,
    categories_df: pd.DataFrame,
    product_suppliers_df: pd.DataFrame,
    suppliers_df: pd.DataFrame,
    tx_df: pd.DataFrame,
    items_df: pd.DataFrame,
    exclude_test_skus: bool = True,
):
    now_wib = pd.Timestamp.now(tz="Asia/Jakarta").tz_localize(None)

    # 1. Validasi produk & sanitasi nilai ekstrem
    clean_prods = products_df[products_df["is_archived"] == False].copy()

    if exclude_test_skus:
        is_test_sku = clean_prods["sku"].astype(str).str.contains(r"^(?:TEST|QA-)", case=False, na=False)
        is_test_name = clean_prods["name"].astype(str).str.contains(r"\b(?:test|testing|dummy|coba)\b", case=False, na=False)
        clean_prods = clean_prods[~(is_test_sku | is_test_name)].copy()

    clean_prods["current_stock"] = pd.to_numeric(clean_prods["current_stock"], errors="coerce").fillna(0).clip(lower=0, upper=50000)
    clean_prods["min_stock"] = pd.to_numeric(clean_prods["min_stock"], errors="coerce").fillna(1).clip(lower=0, upper=1000)

    if not categories_df.empty:
        clean_prods = clean_prods.merge(
            categories_df[["id", "name"]].rename(columns={"id": "category_id", "name": "category_name"}),
            on="category_id",
            how="left",
        )
    else:
        clean_prods["category_name"] = "Umum"
    clean_prods["category_name"] = clean_prods["category_name"].fillna("Umum")

    if not product_suppliers_df.empty and not suppliers_df.empty:
        primary_ps = product_suppliers_df[product_suppliers_df["is_primary"] == True].merge(
            suppliers_df[["id", "name", "lead_time_days", "delivery_days"]].rename(
                columns={"id": "supplier_id", "name": "supplier_name"}
            ),
            on="supplier_id",
            how="left",
        )
        clean_prods = clean_prods.merge(
            primary_ps[["product_id", "supplier_name", "lead_time_days", "delivery_days"]],
            left_on="id",
            right_on="product_id",
            how="left",
        )
    else:
        clean_prods["supplier_name"] = "Supplier Umum"
        clean_prods["lead_time_days"] = 1
        clean_prods["delivery_days"] = "Setiap Hari"

    clean_prods["lead_time_days"] = pd.to_numeric(clean_prods["lead_time_days"], errors="coerce").fillna(1).clip(lower=1, upper=30).astype(int)
    clean_prods["supplier_name"] = clean_prods["supplier_name"].fillna("Supplier Umum")
    clean_prods["delivery_days"] = clean_prods["delivery_days"].fillna("Setiap Hari")

    # 2. Filter transaksi sah & buang timestamp masa depan
    valid_tx = tx_df[(tx_df["type"] == "sale") & (tx_df["status"] == "completed")].copy()
    valid_tx["ts_wib"] = (
        pd.to_datetime(valid_tx["created_at"], errors="coerce", utc=True)
        .dt.tz_convert("Asia/Jakarta")
        .dt.tz_localize(None)
    )
    valid_tx = valid_tx.dropna(subset=["ts_wib"])
    valid_tx = valid_tx[valid_tx["ts_wib"] <= now_wib].copy()
    valid_tx["tx_date"] = valid_tx["ts_wib"].dt.normalize()

    # 3. Gabungkan item & buang kuantitas tidak valid
    merged = items_df.merge(valid_tx[["id", "ts_wib", "tx_date"]], left_on="transaction_id", right_on="id", how="inner")
    merged = merged[merged["product_id"].isin(clean_prods["id"])].copy()
    merged["qty"] = pd.to_numeric(merged["qty"], errors="coerce").fillna(0)
    merged = merged[(merged["qty"] > 0) & (merged["qty"] <= 10000)].copy()

    # 4. Deteksi duplikasi klik ganda (<= 5 detik)
    merged = merged.drop_duplicates(subset=["transaction_id", "product_id", "qty"]).copy()
    merged = merged.sort_values(["product_id", "ts_wib"]).reset_index(drop=True)
    time_diff = merged.groupby(["product_id", "qty"])["ts_wib"].diff().dt.total_seconds()
    is_different_tx = merged["transaction_id"] != merged.groupby(["product_id", "qty"])["transaction_id"].shift(1)
    is_accidental_double_submit = (time_diff.notna()) & (time_diff <= 5) & is_different_tx
    merged = merged[~is_accidental_double_submit].copy()

    daily_clean = merged.groupby(["product_id", "tx_date"], as_index=False)["qty"].sum()

    # 5. Pengurangan retur / pembatalan
    return_tx = tx_df[(tx_df["type"].isin(["return", "refund"])) & (tx_df["status"] == "completed")].copy()
    if not return_tx.empty:
        return_tx["ts_wib"] = (
            pd.to_datetime(return_tx["created_at"], errors="coerce", utc=True)
            .dt.tz_convert("Asia/Jakarta")
            .dt.tz_localize(None)
        )
        return_tx["tx_date"] = return_tx["ts_wib"].dt.normalize()
        ret_items = items_df.merge(return_tx[["id", "tx_date"]], left_on="transaction_id", right_on="id", how="inner")
        ret_items["qty"] = pd.to_numeric(ret_items["qty"], errors="coerce").fillna(0)
        ret_daily = ret_items.groupby(["product_id", "tx_date"], as_index=False)["qty"].sum().rename(columns={"qty": "ret_qty"})

        daily_clean = daily_clean.merge(ret_daily, on=["product_id", "tx_date"], how="left")
        daily_clean["ret_qty"] = daily_clean["ret_qty"].fillna(0)
        daily_clean["qty"] = (daily_clean["qty"] - daily_clean["ret_qty"]).clip(lower=0)
        daily_clean = daily_clean.drop(columns=["ret_qty"])

    # 6. Peredaman outlier harian ekstrem
    if not daily_clean.empty:
        grp = daily_clean.groupby("product_id")["qty"]
        active_days = grp.transform("count")
        q25 = grp.transform(lambda x: x.quantile(0.25))
        q75 = grp.transform(lambda x: x.quantile(0.75))
        med = grp.transform("median")
        iqr = q75 - q25

        bound_stat = np.maximum(q75 + 3.0 * iqr, med * 4.0)
        bound_fallback = np.maximum(med * 5.0, 20.0)
        upper_bound = np.where(active_days >= 5, bound_stat, bound_fallback)

        is_outlier = (upper_bound > 0) & (daily_clean["qty"] > upper_bound)
        daily_clean["qty"] = np.where(is_outlier, np.ceil(upper_bound), daily_clean["qty"])

    return clean_prods, valid_tx, daily_clean


def generate_stock_forecast(
    prod_row: pd.Series,
    sales_df: pd.DataFrame,
    reference_date: pd.Timestamp,
    horizon_days: int = 14,
    safety_buffer_days: int = 7,
) -> pd.Series:
    pid = prod_row["id"]
    curr_stock = float(prod_row["current_stock"])
    min_stock = float(prod_row["min_stock"])
    lead_time = int(prod_row["lead_time_days"])

    prod_sales = sales_df[sales_df["product_id"] == pid].groupby("tx_date")["qty"].sum()

    if prod_sales.empty or prod_sales.sum() <= 0:
        model_used = "Rule-Based (Belum Ada Penjualan)"
        daily_demand_pred = 0.0
        forecast_series = np.zeros(horizon_days)
    else:
        first_sale_date = prod_sales.index.min()
        last_sale_date = prod_sales.index.max()

        effective_end_date = last_sale_date if curr_stock <= 0 else reference_date
        effective_end_date = max(first_sale_date, effective_end_date)

        idx = pd.date_range(start=first_sale_date, end=effective_end_date, freq="D")
        ts = prod_sales.reindex(idx, fill_value=0.0)
        n_days = len(ts)
        non_zero_days = int((ts > 0).sum())

        if n_days >= 14 and non_zero_days >= 4:
            try:
                hw_model = ExponentialSmoothing(
                    ts,
                    trend="add",
                    damped_trend=True,
                    seasonal="add",
                    seasonal_periods=7,
                    initialization_method="estimated",
                ).fit(optimized=True)
                forecast_series = np.maximum(0.0, hw_model.forecast(horizon_days).values)
                daily_demand_pred = float(np.mean(forecast_series))
                model_used = "Holt-Winters Damped (Seasonal 7D)"
            except Exception:
                ses_model = SimpleExpSmoothing(ts, initialization_method="estimated").fit(
                    smoothing_level=0.3, optimized=False
                )
                forecast_series = np.maximum(0.0, ses_model.forecast(horizon_days).values)
                daily_demand_pred = float(np.mean(forecast_series))
                model_used = "Simple Exponential Smoothing (SES)"
        elif n_days >= 7 and non_zero_days >= 2:
            ses_model = SimpleExpSmoothing(ts, initialization_method="estimated").fit(
                smoothing_level=0.3, optimized=False
            )
            forecast_series = np.maximum(0.0, ses_model.forecast(horizon_days).values)
            daily_demand_pred = float(np.mean(forecast_series))
            model_used = "Simple Exponential Smoothing (SES)"
        else:
            daily_demand_pred = float(ts.sum() / max(1, n_days))
            forecast_series = np.full(horizon_days, daily_demand_pred)
            model_used = "Daily Velocity (Cold-Start <7 Hari)"

    rop = (daily_demand_pred * lead_time) + min_stock

    if daily_demand_pred <= 0:
        days_until_min_stock = None
        days_until_stockout = None
        est_stockout_date = None
        if curr_stock <= min_stock:
            status = "RESTOCK_NOW"
            rec_restock_date = reference_date.date()
        else:
            status = "SAFE_SLOW_MOVING"
            rec_restock_date = None
    else:
        extended_forecast = np.pad(
            forecast_series,
            (0, max(0, 90 - len(forecast_series))),
            constant_values=daily_demand_pred,
        )
        sim_stock = curr_stock
        days_until_min_stock = None
        days_until_stockout = None

        for d in range(1, 91):
            sim_stock -= extended_forecast[d - 1]
            if days_until_min_stock is None and sim_stock <= min_stock:
                days_until_min_stock = d
            if days_until_stockout is None and sim_stock <= 0:
                days_until_stockout = d
                break

        if curr_stock <= rop:
            status = "RESTOCK_NOW"
            rec_restock_date = reference_date.date()
        elif days_until_min_stock is not None:
            status = "SCHEDULED"
            order_offset = max(0, days_until_min_stock - lead_time)
            rec_restock_date = (reference_date + timedelta(days=order_offset)).date()
        else:
            status = "SAFE"
            rec_restock_date = None

        est_stockout_date = (
            (reference_date + timedelta(days=days_until_stockout)).date()
            if days_until_stockout is not None
            else None
        )

    target_stock = (daily_demand_pred * (safety_buffer_days + lead_time)) + min_stock
    suggested_order_qty = int(np.ceil(max(0.0, target_stock - curr_stock)))

    if status == "RESTOCK_NOW" and suggested_order_qty == 0:
        suggested_order_qty = int(np.ceil(max(1.0, min_stock - curr_stock + daily_demand_pred * safety_buffer_days)))

    return pd.Series(
        {
            "product_id": pid,
            "sku": prod_row["sku"],
            "product_name": prod_row["name"],
            "category": prod_row["category_name"],
            "supplier": prod_row["supplier_name"],
            "lead_time_days": lead_time,
            "current_stock": int(curr_stock),
            "min_stock": int(min_stock),
            "model_used": model_used,
            "pred_daily_demand": round(daily_demand_pred, 2),
            "pred_7d_demand": round(daily_demand_pred * 7, 1),
            "reorder_point": round(rop, 1),
            "days_until_stockout": days_until_stockout,
            "est_stockout_date": str(est_stockout_date) if est_stockout_date else None,
            "rec_restock_date": str(rec_restock_date) if rec_restock_date else None,
            "suggested_order_qty": suggested_order_qty,
            "status": status,
            "generated_at": pd.Timestamp.now(tz="Asia/Jakarta").isoformat(),
        }
    )


def map_status_to_backend(status_code: str) -> str:
    """Menyesuaikan label status model dengan enum status di aplikasi backend."""
    mapping = {
        "RESTOCK_NOW": "KRITIS",
        "SCHEDULED": "WASPADA",
        "SAFE": "AMAN",
        "SAFE_SLOW_MOVING": "AMAN",
    }
    return mapping.get(status_code, "AMAN")


def save_forecasts_to_supabase(supabase: Client, df: pd.DataFrame, table_name: str = "Forecasts"):
    """
    Memetakan hasil prediksi ke skema kolom tabel 'Forecasts' (Prisma/Supabase)
    dan melakukan UPSERT berdasarkan primary key 'id' (fc_<productId>_<tanggalPrediksi>).
    """
    today_str = pd.Timestamp.now(tz="Asia/Jakarta").strftime("%Y-%m-%d")
    now_iso = pd.Timestamp.now(tz="Asia/Jakarta").isoformat()

    records = []
    for _, row in df.iterrows():
        pid = str(row["product_id"])
        row_id = f"fc_{pid}_{today_str}"

        records.append(
            {
                "id": row_id,
                "productId": pid,
                "tanggalPrediksi": today_str,
                "stokSaatIni": int(row["current_stock"]),
                "prediksi7Hari": int(round(float(row["pred_7d_demand"]))),
                "leadTimeHari": int(row["lead_time_days"]),
                "safetyStock": int(row["min_stock"]),
                "saranRestock": int(row["suggested_order_qty"]),
                "status": map_status_to_backend(str(row["status"])),
                "createdAt": now_iso,
            }
        )

    response = supabase.table(table_name).upsert(records, on_conflict="id").execute()
    print(f"BERHASIL: {len(response.data)} baris prediksi diperbarui ke tabel '{table_name}' untuk tanggal {today_str}.")


def run_pipeline():
    supabase = get_supabase_client()

    products = fetch_all_rows(supabase, "products")
    transactions = fetch_all_rows(supabase, "transactions")
    transaction_items = fetch_all_rows(supabase, "transaction_items")
    product_suppliers = fetch_all_rows(supabase, "product_suppliers")
    suppliers = fetch_all_rows(supabase, "suppliers")
    categories = fetch_all_rows(supabase, "categories")

    active_products, valid_tx, daily_sales = sanitize_and_prepare_data(
        products, categories, product_suppliers, suppliers, transactions, transaction_items,
        exclude_test_skus=False,
    )

    reference_date = (
        valid_tx["tx_date"].max()
        if not valid_tx.empty
        else pd.Timestamp.now(tz="Asia/Jakarta").normalize().tz_localize(None)
    )

    forecasts_df = active_products.apply(
        lambda row: generate_stock_forecast(row, daily_sales, reference_date),
        axis=1,
    )

    save_forecasts_to_supabase(supabase, forecasts_df, table_name="Forecasts")


if __name__ == "__main__":
    run_pipeline()
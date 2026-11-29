-- ==============================================================================
-- Toko Warky (Tim A26-CS236) - Sample Queries Siap Pakai
-- ==============================================================================

-- (a) Cek row count seluruh 11 tabel
SELECT 'users' AS table_name, COUNT(*) AS row_count FROM users
UNION ALL
SELECT 'categories', COUNT(*) FROM categories
UNION ALL
SELECT 'products', COUNT(*) FROM products
UNION ALL
SELECT 'suppliers', COUNT(*) FROM suppliers
UNION ALL
SELECT 'product_suppliers', COUNT(*) FROM product_suppliers
UNION ALL
SELECT 'settings', COUNT(*) FROM settings
UNION ALL
SELECT 'transactions', COUNT(*) FROM transactions
UNION ALL
SELECT 'transaction_items', COUNT(*) FROM transaction_items
UNION ALL
SELECT 'stock_movements', COUNT(*) FROM stock_movements
UNION ALL
SELECT 'forecasts', COUNT(*) FROM forecasts
UNION ALL
SELECT 'audit_logs', COUNT(*) FROM audit_logs;


-- (b) Rekap penjualan harian per SKU (join transactions, transaction_items, products)
SELECT
    DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') AS tanggal,
    p.sku,
    p.name AS product_name,
    SUM(ti.qty) AS total_qty_terjual,
    SUM(ti.subtotal) AS total_omzet
FROM transactions t
JOIN transaction_items ti ON ti.transaction_id = t.id
JOIN products p ON p.id = ti.product_id
WHERE t.type = 'sale'
  AND t.status = 'completed'
GROUP BY DATE(t.created_at AT TIME ZONE 'Asia/Jakarta'), p.sku, p.name
ORDER BY tanggal DESC, total_qty_terjual DESC;


-- (c) Filter & ringkasan transaksi berdasarkan prefix code (HIST- / PURCH- / SYN-)
SELECT
    CASE
        WHEN code LIKE 'HIST-%' THEN 'HIST-'
        WHEN code LIKE 'PURCH-%' THEN 'PURCH-'
        WHEN code LIKE 'SYN-%' THEN 'SYN-'
        ELSE 'LAINNYA'
    END AS prefix_code,
    COUNT(*) AS jumlah_transaksi,
    COALESCE(SUM(total), 0) AS total_nominal
FROM transactions
GROUP BY prefix_code
ORDER BY prefix_code;


-- (d) Cek produk aktif dengan stok menipis (current_stock <= min_stock)
SELECT
    p.sku,
    p.name,
    p.unit,
    p.current_stock,
    p.min_stock,
    (p.min_stock - p.current_stock) AS defisit_stok
FROM products p
WHERE p.is_archived = false
  AND p.current_stock <= p.min_stock
ORDER BY defisit_stok DESC, p.name ASC;

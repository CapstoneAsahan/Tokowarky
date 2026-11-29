-- ==============================================================================
-- Toko Warky (Tim A26-CS236) - Referensi DDL Lengkap 11 Tabel PostgreSQL Supabase
-- ==============================================================================
-- Catatan:
-- - File ini adalah dokumentasi skema aktual di Supabase (public schema).
-- - Status RLS: Disabled (validasi role ditangani oleh aplikasi Next.js).
-- ==============================================================================

-- 1. users
CREATE TABLE IF NOT EXISTS public.users (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          VARCHAR(100) NOT NULL,
    username      VARCHAR(100) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          VARCHAR(20) NOT NULL CHECK (role IN ('owner', 'cashier')),
    is_active     BOOLEAN NOT NULL DEFAULT true,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. categories
CREATE TABLE IF NOT EXISTS public.categories (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name      VARCHAR(100) NOT NULL UNIQUE,
    slug      VARCHAR(100) NOT NULL UNIQUE,
    icon      VARCHAR(50) NOT NULL,
    color     VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true
);

-- 3. suppliers
CREATE TABLE IF NOT EXISTS public.suppliers (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           VARCHAR(150) NOT NULL,
    contact        VARCHAR(50),
    lead_time_days INTEGER NOT NULL CHECK (lead_time_days > 0),
    delivery_days  VARCHAR(100),
    notes          TEXT,
    is_active      BOOLEAN NOT NULL DEFAULT true
);

-- 4. settings
CREATE TABLE IF NOT EXISTS public.settings (
    key        VARCHAR(100) PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. products
CREATE TABLE IF NOT EXISTS public.products (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sku           VARCHAR(50) NOT NULL UNIQUE,
    name          VARCHAR(150) NOT NULL,
    category_id   UUID NOT NULL REFERENCES public.categories(id),
    unit          VARCHAR(30) NOT NULL,
    variant       VARCHAR(50),
    cost_price    INTEGER NOT NULL DEFAULT 0,
    sell_price    INTEGER NOT NULL DEFAULT 0,
    current_stock INTEGER NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
    min_stock     INTEGER NOT NULL DEFAULT 5,
    icon          VARCHAR(50) NOT NULL,
    color         VARCHAR(20) NOT NULL,
    is_archived   BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_products_name
    ON public.products USING btree (name);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_sku_lower
    ON public.products USING btree (lower((sku)::text));

-- 6. product_suppliers
CREATE TABLE IF NOT EXISTS public.product_suppliers (
    product_id  UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE CASCADE,
    is_primary  BOOLEAN NOT NULL DEFAULT true,
    PRIMARY KEY (product_id, supplier_id)
);

-- 7. transactions
CREATE TABLE IF NOT EXISTS public.transactions (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code           VARCHAR(50) NOT NULL UNIQUE,
    type           VARCHAR(20) NOT NULL CHECK (type IN ('sale', 'purchase', 'adjustment')),
    source         VARCHAR(20) NOT NULL DEFAULT 'walk-in' CHECK (source IN ('walk-in', 'WhatsApp')),
    payment_method VARCHAR(20) NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('CASH', 'QRIS', 'UNKNOWN')),
    status         VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'void')),
    is_reconciled  BOOLEAN NOT NULL DEFAULT false,
    cashier_id     UUID REFERENCES public.users(id),
    total          INTEGER NOT NULL DEFAULT 0,
    void_reason    TEXT,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_created_at
    ON public.transactions USING btree (created_at);

-- 8. transaction_items
CREATE TABLE IF NOT EXISTS public.transaction_items (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
    product_id     UUID NOT NULL REFERENCES public.products(id),
    qty            NUMERIC(10, 2) NOT NULL CHECK (qty > 0),
    unit_price     INTEGER NOT NULL,
    cost_price     INTEGER NOT NULL DEFAULT 0,
    subtotal       INTEGER NOT NULL
);

-- 9. stock_movements
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id   UUID NOT NULL REFERENCES public.products(id),
    type         VARCHAR(20) NOT NULL CHECK (type IN ('sale', 'purchase', 'adjustment', 'void')),
    qty_delta    NUMERIC(10, 2) NOT NULL,
    reference_id UUID,
    reason       TEXT,
    user_id      UUID REFERENCES public.users(id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_product_date
    ON public.stock_movements USING btree (product_id, created_at);

-- 10. forecasts
CREATE TABLE IF NOT EXISTS public.forecasts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id       UUID NOT NULL UNIQUE REFERENCES public.products(id) ON DELETE CASCADE,
    generated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    avg_daily_demand NUMERIC(10, 2) NOT NULL,
    lead_time_days   INTEGER NOT NULL,
    safety_stock     NUMERIC(10, 2) NOT NULL,
    reorder_point    NUMERIC(10, 2) NOT NULL,
    recommended_qty  INTEGER NOT NULL,
    recommended_date DATE,
    data_sufficiency VARCHAR(30) NOT NULL,
    method_version   VARCHAR(50) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_forecasts_generated_at
    ON public.forecasts USING btree (generated_at);

-- 11. audit_logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID REFERENCES public.users(id),
    action      VARCHAR(50) NOT NULL,
    entity      VARCHAR(50) NOT NULL,
    entity_id   UUID,
    before_json JSONB,
    after_json  JSONB,
    metadata    JSONB,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

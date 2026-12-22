-- ==============================================================================
-- Point 7 Check-list Pré-Production : Résolution des Conflits de Stock
-- (POS Comptoir Hors-Ligne ↔ Mini-Market / Vitrine En Ligne)
-- Fichier : supabase/migrations/20261213000006_point7_stock_conflict_discrepancy_alerts.sql
--
-- Principes :
--   * Une vente comptoir hors-ligne n'est JAMAIS bloquée lors de la synchronisation.
--   * Si le dernier exemplaire a été vendu simultanément en ligne (stock_after < 0),
--     le stock vitrine est ramené à 0 et une alerte d'écart d'inventaire
--     (`OVERSELL_CONFLICT`) est créée automatiquement pour le gérant (idempotente).
--   * Verrouille aussi la RLS de `public.inventory_movements` par tenant.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.inventory_discrepancy_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NULL,
    sale_id TEXT NULL,
    source TEXT NOT NULL DEFAULT 'pos_offline'
        CHECK (source IN ('pos_offline', 'minimarket', 'storefront', 'live', 'manual')),
    stock_before INTEGER NOT NULL,
    quantity_sold INTEGER NOT NULL CHECK (quantity_sold > 0),
    discrepancy_qty INTEGER NOT NULL, -- Valeur négative (ex: -1)
    alert_type TEXT NOT NULL DEFAULT 'OVERSELL_CONFLICT',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
    resolution_note TEXT NULL,
    resolved_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    resolved_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_discrepancy_tenant_status
    ON public.inventory_discrepancy_alerts (tenant_id, status, created_at DESC);
-- Idempotence : un retry réseau de la même vente ne crée jamais de doublon d'alerte
CREATE UNIQUE INDEX IF NOT EXISTS uq_inv_discrepancy_sale_product
    ON public.inventory_discrepancy_alerts (sale_id, product_id)
    WHERE sale_id IS NOT NULL AND sale_id <> '';

ALTER TABLE public.inventory_discrepancy_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_discrepancy_alerts FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.inventory_discrepancy_alerts FROM anon;
GRANT SELECT, UPDATE ON public.inventory_discrepancy_alerts TO authenticated;

DROP POLICY IF EXISTS inv_discrepancy_service_role_all ON public.inventory_discrepancy_alerts;
CREATE POLICY inv_discrepancy_service_role_all
    ON public.inventory_discrepancy_alerts
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS inv_discrepancy_tenant_manage ON public.inventory_discrepancy_alerts;
DO $$
BEGIN
    IF to_regprocedure('public.nana_rls_can_access_tenant(text,text)') IS NOT NULL THEN
        CREATE POLICY inv_discrepancy_tenant_manage
            ON public.inventory_discrepancy_alerts
            FOR ALL
            TO authenticated
            USING (public.nana_rls_can_access_tenant(tenant_id, 'can_manage_products'))
            WITH CHECK (public.nana_rls_can_access_tenant(tenant_id, 'can_manage_products'));
    ELSE
        CREATE POLICY inv_discrepancy_tenant_manage
            ON public.inventory_discrepancy_alerts
            FOR ALL
            TO authenticated
            USING (tenant_id = auth.uid()::text)
            WITH CHECK (tenant_id = auth.uid()::text);
    END IF;
END $$;

-- Durcissement bonus de public.inventory_movements (fin de la lecture inter-tenants)
DO $$
DECLARE pol RECORD;
BEGIN
    IF to_regclass('public.inventory_movements') IS NOT NULL THEN
        ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
        ALTER TABLE public.inventory_movements FORCE ROW LEVEL SECURITY;
        FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'inventory_movements' LOOP
            EXECUTE format('DROP POLICY IF EXISTS %I ON public.inventory_movements', pol.policyname);
        END LOOP;
        CREATE POLICY inventory_movements_service_role_all
            ON public.inventory_movements FOR ALL TO service_role USING (true) WITH CHECK (true);
        IF to_regprocedure('public.nana_rls_can_access_tenant(text,text)') IS NOT NULL THEN
            CREATE POLICY inventory_movements_tenant_all
                ON public.inventory_movements FOR ALL TO authenticated
                USING (public.nana_rls_can_access_tenant(tenant_id::text, 'can_manage_products'))
                WITH CHECK (public.nana_rls_can_access_tenant(tenant_id::text, 'can_manage_products'));
        END IF;
    END IF;
END $$;

-- RPC atomique : réconcilie une vente POS hors-ligne sans JAMAIS la bloquer,
-- et crée automatiquement une alerte d'écart d'inventaire en cas de survente.
CREATE OR REPLACE FUNCTION public.reconcile_pos_stock_deduction(
    p_tenant_id TEXT,
    p_product_id TEXT,
    p_quantity_sold INTEGER,
    p_sale_id TEXT DEFAULT NULL,
    p_source TEXT DEFAULT 'pos_offline',
    p_product_name TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_qty INTEGER := GREATEST(1, COALESCE(p_quantity_sold, 1));
    v_stock_before INTEGER := 0;
    v_raw_after INTEGER := 0;
    v_stock_after INTEGER := 0;
    v_prod_name TEXT := p_product_name;
    v_found BOOLEAN := FALSE;
    v_alert_id UUID := NULL;
BEGIN
    -- 1. Verrouille la ligne produit si présente dans public.products
    IF to_regclass('public.products') IS NOT NULL THEN
        SELECT
            COALESCE(p.stock, 0),
            COALESCE(v_prod_name, to_jsonb(p)->>'name', to_jsonb(p)->>'title', 'Produit'),
            TRUE
        INTO v_stock_before, v_prod_name, v_found
        FROM public.products p
        WHERE p.id::text = p_product_id
        FOR UPDATE;
    END IF;

    v_raw_after := v_stock_before - v_qty;
    v_stock_after := GREATEST(0, v_raw_after);

    IF v_found THEN
        UPDATE public.products
        SET stock = v_stock_after
        WHERE id::text = p_product_id;
    END IF;

    -- 2. Si survente (conflit POS hors-ligne ↔ Mini-Market), crée l'alerte gérant sans bloquer la vente
    IF v_raw_after < 0 THEN
        INSERT INTO public.inventory_discrepancy_alerts (
            tenant_id, product_id, product_name, sale_id, source,
            stock_before, quantity_sold, discrepancy_qty, alert_type, status
        )
        VALUES (
            COALESCE(NULLIF(TRIM(p_tenant_id), ''), 'unknown'),
            p_product_id,
            COALESCE(v_prod_name, 'Produit'),
            NULLIF(TRIM(COALESCE(p_sale_id, '')), ''),
            COALESCE(NULLIF(TRIM(p_source), ''), 'pos_offline'),
            v_stock_before,
            v_qty,
            v_raw_after,
            'OVERSELL_CONFLICT',
            'open'
        )
        ON CONFLICT (sale_id, product_id) WHERE sale_id IS NOT NULL AND sale_id <> ''
        DO UPDATE SET discrepancy_qty = EXCLUDED.discrepancy_qty
        RETURNING id INTO v_alert_id;
    END IF;

    RETURN jsonb_build_object(
        'sale_accepted', TRUE,
        'conflict_detected', (v_raw_after < 0),
        'product_id', p_product_id,
        'stock_before', v_stock_before,
        'stock_after', v_stock_after,
        'discrepancy_qty', CASE WHEN v_raw_after < 0 THEN v_raw_after ELSE 0 END,
        'alert_id', v_alert_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.reconcile_pos_stock_deduction(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reconcile_pos_stock_deduction(TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT) TO service_role;

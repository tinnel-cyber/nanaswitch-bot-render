-- ==============================================================================
-- Point 1 Check-list Pré-Production : Isolation Stricte Inter-Tenants (A vs B)
-- Fichier : supabase/migrations/20261213000002_point1_strict_tenant_isolation_rls.sql
--
-- Verrouille les tables cœur (orders, products, funnels, sales,
-- merchant_subscriptions, wallet_transactions, merchant_disputes,
-- support_tickets, payment_links, webhook_deliveries) en supprimant toute
-- politique permissive USING (true) et en imposant une isolation stricte par
-- tenant_id / organization_id / vendor_id / universe_id.
--
-- Zéro régression :
--   * Le catalogue vitrine reste lisible (SELECT public sur products & funnels publiés).
--   * Le checkout acheteur reste fonctionnel (INSERT anonyme/authentifié sur orders).
--   * Le service_role (backend Northflank / Render / Edge Functions) garde l'accès complet.
--   * Les gestionnaires délégués (store_collaborators) n'ont JAMAIS accès au NaNa Wallet.
-- ==============================================================================

-- 1. Extraction tolérante de l'identifiant tenant d'une ligne
CREATE OR REPLACE FUNCTION public.nana_row_tenant_id(p_row JSONB)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT NULLIF(TRIM(COALESCE(
    p_row->>'tenant_id',
    p_row->>'organization_id',
    p_row->>'vendor_id',
    p_row->>'merchant_id',
    p_row->>'universe_id',
    p_row->>'store_id',
    p_row->'metadata'->>'tenant_id',
    p_row->'metadata'->>'organization_id',
    p_row->'metadata'->>'vendor_id',
    p_row->>'user_id',
    ''
  )), '');
$$;

-- 2. Vérification stricte de propriété tenant (+ collaborateur actif si autorisé)
CREATE OR REPLACE FUNCTION public.nana_rls_can_access_tenant(
  p_tenant_id TEXT,
  p_permission TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_uid_text TEXT := COALESCE(auth.uid()::TEXT, '');
  v_tid TEXT := NULLIF(TRIM(COALESCE(p_tenant_id, '')), '');
  v_ok BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL OR v_tid IS NULL THEN
    RETURN FALSE;
  END IF;

  -- Super admin plateforme
  IF to_regprocedure('public.nana_rls_is_super_admin()') IS NOT NULL THEN
    EXECUTE 'SELECT public.nana_rls_is_super_admin()' INTO v_ok;
    IF COALESCE(v_ok, FALSE) THEN
      RETURN TRUE;
    END IF;
  END IF;

  -- Correspondance directe user_id = tenant_id
  IF v_tid = v_uid_text THEN
    RETURN TRUE;
  END IF;

  -- Propriété directe via nana_rls_owns_tenant (tenants, merchants, organizations)
  IF to_regprocedure('public.nana_rls_owns_tenant(text)') IS NOT NULL THEN
    EXECUTE 'SELECT public.nana_rls_owns_tenant($1)' INTO v_ok USING v_tid;
    IF COALESCE(v_ok, FALSE) THEN
      RETURN TRUE;
    END IF;
  END IF;

  -- Vérification directe sur public.tenants (id ou slug)
  IF to_regclass('public.tenants') IS NOT NULL THEN
    EXECUTE $q$
      SELECT EXISTS (
        SELECT 1 FROM public.tenants t
        WHERE (t.id::text = $1 OR lower(COALESCE(t.slug, '')) = lower($1))
          AND t.owner_id = $2
      )
    $q$ INTO v_ok USING v_tid, v_uid;
    IF COALESCE(v_ok, FALSE) THEN
      RETURN TRUE;
    END IF;
  END IF;

  -- Vérification membre owner/admin sur public.tenant_members
  IF to_regclass('public.tenant_members') IS NOT NULL THEN
    EXECUTE $q$
      SELECT EXISTS (
        SELECT 1 FROM public.tenant_members m
        WHERE m.tenant_id::text = $1
          AND m.user_id = $2
          AND m.role IN ('owner', 'admin')
      )
    $q$ INTO v_ok USING v_tid, v_uid;
    IF COALESCE(v_ok, FALSE) THEN
      RETURN TRUE;
    END IF;
  END IF;

  -- Collaborateur délégué / Ambassadeur / Agence (y compris en création `pending_transfer`)
  -- Uniquement pour les permissions non-financières (NaNa Wallet toujours strictement interdit)
  IF p_permission IS NOT NULL
     AND p_permission NOT IN ('can_access_wallet', 'can_withdraw_funds', 'can_delete_store')
     AND to_regclass('public.store_collaborators') IS NOT NULL THEN
    EXECUTE $q$
      SELECT EXISTS (
        SELECT 1 FROM public.store_collaborators sc
        WHERE (
            sc.tenant_id::text = $1
            OR lower(COALESCE(sc.store_slug, '')) = lower($1)
          )
          AND sc.manager_user_id = $2
          AND sc.status IN ('active', 'pending_transfer')
          AND COALESCE((sc.permissions ->> $3) = 'true', FALSE)
      )
    $q$ INTO v_ok USING v_tid, v_uid, p_permission;
    IF COALESCE(v_ok, FALSE) THEN
      RETURN TRUE;
    END IF;
  END IF;

  RETURN FALSE;
END;
$$;

-- Mise à jour de plr_can_manage_tenant pour les Ambassadeurs / Agences (active + pending_transfer)
CREATE OR REPLACE FUNCTION public.plr_can_manage_tenant(
    p_tenant_id UUID,
    p_permission TEXT DEFAULT 'can_manage_packs'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL OR p_tenant_id IS NULL THEN
        RETURN FALSE;
    END IF;

    IF p_permission IN ('can_access_wallet', 'can_withdraw_funds', 'can_delete_store') THEN
        RETURN FALSE;
    END IF;

    IF EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = p_tenant_id AND t.owner_id = v_uid) THEN
        RETURN TRUE;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.tenant_members m
        WHERE m.tenant_id = p_tenant_id AND m.user_id = v_uid AND m.role IN ('owner', 'admin')
    ) THEN
        RETURN TRUE;
    END IF;

    IF to_regclass('public.store_collaborators') IS NOT NULL AND EXISTS (
        SELECT 1 FROM public.store_collaborators sc
        WHERE sc.tenant_id = p_tenant_id::TEXT
          AND sc.manager_user_id = v_uid
          AND sc.status IN ('active', 'pending_transfer')
          AND (
              COALESCE((sc.permissions ->> p_permission) = 'true', FALSE)
              OR (
                  p_permission = 'can_manage_packs'
                  AND sc.role IN ('agency_creator', 'store_manager')
                  AND COALESCE((sc.permissions ->> 'can_manage_products') = 'true', FALSE)
              )
          )
    ) THEN
        RETURN TRUE;
    END IF;

    IF to_regprocedure('public.plr_is_platform_admin()') IS NOT NULL THEN
        RETURN public.plr_is_platform_admin();
    END IF;
    RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.nana_row_tenant_id(JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.nana_row_tenant_id(JSONB) TO anon, authenticated, service_role;

REVOKE ALL ON FUNCTION public.nana_rls_can_access_tenant(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nana_rls_can_access_tenant(TEXT, TEXT) TO authenticated, service_role;

-- 3. Verrouillage public.orders (INSERT checkout public, lecture/modif/suppression strictement tenant)
DO $$
DECLARE pol RECORD;
BEGIN
  IF to_regclass('public.orders') IS NOT NULL THEN
    ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.orders FORCE ROW LEVEL SECURITY;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders' LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.orders', pol.policyname);
    END LOOP;

    CREATE POLICY orders_service_role_all ON public.orders FOR ALL TO service_role USING (true) WITH CHECK (true);
    CREATE POLICY orders_public_checkout_insert ON public.orders FOR INSERT TO anon, authenticated WITH CHECK (true);
    CREATE POLICY orders_tenant_select ON public.orders FOR SELECT TO authenticated
      USING (
        public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(orders)), 'can_manage_orders')
        OR (NULLIF(to_jsonb(orders)->>'user_id', '') = auth.uid()::text)
      );
    CREATE POLICY orders_tenant_update ON public.orders FOR UPDATE TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(orders)), 'can_manage_orders'))
      WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(orders)), 'can_manage_orders'));
    CREATE POLICY orders_tenant_delete ON public.orders FOR DELETE TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(orders)), 'can_manage_orders'));
  END IF;
END $$;

-- 4. Verrouillage public.products (SELECT catalogue public, écriture strictement tenant)
DO $$
DECLARE pol RECORD;
BEGIN
  IF to_regclass('public.products') IS NOT NULL THEN
    ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.products FORCE ROW LEVEL SECURITY;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.products', pol.policyname);
    END LOOP;

    CREATE POLICY products_service_role_all ON public.products FOR ALL TO service_role USING (true) WITH CHECK (true);
    CREATE POLICY products_public_catalog_select ON public.products FOR SELECT TO anon, authenticated USING (true);
    CREATE POLICY products_tenant_insert ON public.products FOR INSERT TO authenticated
      WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(products)), 'can_manage_products'));
    CREATE POLICY products_tenant_update ON public.products FOR UPDATE TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(products)), 'can_manage_products'))
      WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(products)), 'can_manage_products'));
    CREATE POLICY products_tenant_delete ON public.products FOR DELETE TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(products)), 'can_manage_products'));
  END IF;
END $$;

-- 5. Verrouillage public.funnels (SELECT publiés + propriétaire, écriture strictement tenant)
DO $$
DECLARE pol RECORD;
BEGIN
  IF to_regclass('public.funnels') IS NOT NULL THEN
    ALTER TABLE public.funnels ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.funnels FORCE ROW LEVEL SECURITY;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'funnels' LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.funnels', pol.policyname);
    END LOOP;

    CREATE POLICY funnels_service_role_all ON public.funnels FOR ALL TO service_role USING (true) WITH CHECK (true);
    CREATE POLICY funnels_public_published_select ON public.funnels FOR SELECT TO anon, authenticated
      USING (
        COALESCE((to_jsonb(funnels)->>'is_published')::boolean, false) = true
        OR public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(funnels)), 'can_edit_theme')
      );
    CREATE POLICY funnels_tenant_insert ON public.funnels FOR INSERT TO authenticated
      WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(funnels)), 'can_edit_theme'));
    CREATE POLICY funnels_tenant_update ON public.funnels FOR UPDATE TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(funnels)), 'can_edit_theme'))
      WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(funnels)), 'can_edit_theme'));
    CREATE POLICY funnels_tenant_delete ON public.funnels FOR DELETE TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(funnels)), 'can_edit_theme'));
  END IF;
END $$;

-- 6. Verrouillage public.sales (100 % isolé par tenant)
DO $$
DECLARE pol RECORD;
BEGIN
  IF to_regclass('public.sales') IS NOT NULL THEN
    ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.sales FORCE ROW LEVEL SECURITY;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'sales' LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.sales', pol.policyname);
    END LOOP;

    CREATE POLICY sales_service_role_all ON public.sales FOR ALL TO service_role USING (true) WITH CHECK (true);
    CREATE POLICY sales_tenant_all ON public.sales FOR ALL TO authenticated
      USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(sales)), 'can_manage_orders'))
      WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(sales)), 'can_manage_orders'));
  END IF;
END $$;

-- 7. Verrouillage public.wallet_transactions (PROPRIÉTAIRE UNIQUEMENT, lecture seule côté client, zéro accès délégué)
DO $$
DECLARE pol RECORD;
BEGIN
  IF to_regclass('public.wallet_transactions') IS NOT NULL THEN
    ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.wallet_transactions FORCE ROW LEVEL SECURITY;
    FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'wallet_transactions' LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.wallet_transactions', pol.policyname);
    END LOOP;

    CREATE POLICY wallet_transactions_service_role_all ON public.wallet_transactions FOR ALL TO service_role USING (true) WITH CHECK (true);
    CREATE POLICY wallet_transactions_owner_select ON public.wallet_transactions FOR SELECT TO authenticated
      USING (
        public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(wallet_transactions)), NULL)
        OR (NULLIF(to_jsonb(wallet_transactions)->>'user_id', '') = auth.uid()::text)
      );
  END IF;
END $$;

-- 8. Verrouillage des tables dashboard marchand (propriétaire uniquement)
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'merchant_subscriptions', 'merchant_disputes', 'support_tickets', 'payment_links', 'webhook_deliveries'
  ]
  LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
      FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;

      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
        tbl || '_service_role_all', tbl
      );
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(%I)), NULL)) WITH CHECK (public.nana_rls_can_access_tenant(public.nana_row_tenant_id(to_jsonb(%I)), NULL))',
        tbl || '_owner_all', tbl, tbl, tbl
      );
    END IF;
  END LOOP;
END $$;

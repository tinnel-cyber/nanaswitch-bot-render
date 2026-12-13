-- Test automatisé Point 1 : Isolation stricte inter-tenants (A vs B + délégué + anonyme)
-- Échoue immédiatement (RAISE EXCEPTION) au moindre accès non autorisé.
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000000a1','tenantA@test'),
  ('00000000-0000-0000-0000-0000000000b1','tenantB@test'),
  ('00000000-0000-0000-0000-0000000000c1','collabB@test');

INSERT INTO public.tenants (id, name, slug, owner_id) VALUES
  ('10000000-0000-0000-0000-00000000000a','Tenant A','tenant-a','00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-00000000000b','Tenant B','tenant-b','00000000-0000-0000-0000-0000000000b1');

INSERT INTO public.store_collaborators (tenant_id, manager_user_id, status, permissions) VALUES
  ('10000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000c1','active','{"can_manage_products":true,"can_manage_orders":true,"can_access_wallet":false}');

INSERT INTO public.orders (id, tenant_id, customer_name, total_amount)
  VALUES ('90000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Client Secret B',50000);
INSERT INTO public.products (id, tenant_id, name, stock)
  VALUES ('80000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Produit B',10);
INSERT INTO public.funnels (id, tenant_id, title, is_published)
  VALUES ('60000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Funnel Brouillon B',false);
INSERT INTO public.sales (id, organization_id, product_name, total_price)
  VALUES ('50000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Vente B',25000);
INSERT INTO public.wallet_transactions (id, universe_id, amount, type)
  VALUES ('wt-b-1','10000000-0000-0000-0000-00000000000b',100000,'WITHDRAWAL');
INSERT INTO public.plr_courses (id, tenant_id, title)
  VALUES ('70000000-0000-0000-0000-00000000000b','10000000-0000-0000-0000-00000000000b','Cours Privé B');

-- ─── 1. ATTAQUE TENANT A SUR TENANT B ────────────────────────────────────────
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);

DO $$ DECLARE n INT; BEGIN
  -- Lecture interdite sur orders, sales, wallet_transactions, funnels brouillons, plr_courses
  IF (SELECT count(*) FROM public.orders) <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A lit les commandes de B'; END IF;
  IF (SELECT count(*) FROM public.sales) <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A lit les ventes de B'; END IF;
  IF (SELECT count(*) FROM public.wallet_transactions) <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A lit le wallet de B'; END IF;
  IF (SELECT count(*) FROM public.funnels) <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A lit un funnel brouillon de B'; END IF;
  IF (SELECT count(*) FROM public.plr_courses) <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A lit un cours PLR de B'; END IF;

  -- Modification / suppression par manipulation d'ID direct
  UPDATE public.orders SET total_amount = 0 WHERE id = '90000000-0000-0000-0000-00000000000b';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A modifie commande B'; END IF;

  UPDATE public.products SET stock = 0 WHERE id = '80000000-0000-0000-0000-00000000000b';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A modifie produit B'; END IF;

  DELETE FROM public.products WHERE id = '80000000-0000-0000-0000-00000000000b';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A supprime produit B'; END IF;

  DELETE FROM public.sales WHERE id = '50000000-0000-0000-0000-00000000000b';
  GET DIAGNOSTICS n = ROW_COUNT; IF n <> 0 THEN RAISE EXCEPTION 'FAIL: Tenant A supprime vente B'; END IF;
END $$;

-- ─── 2. COLLABORATEUR DÉLÉGUÉ DE B : COMMANDES OK, WALLET STRICTEMENT INTERDIT
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM public.orders) <> 1 THEN RAISE EXCEPTION 'FAIL: collaborateur B ne voit pas ses commandes'; END IF;
  IF (SELECT count(*) FROM public.wallet_transactions) <> 0 THEN RAISE EXCEPTION 'FAIL: collaborateur B accède au wallet !'; END IF;
END $$;

-- ─── 3. PROPRIÉTAIRE B : ACCÈS COMPLET À SES PROPRES DONNÉES ────────────────
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
DO $$ BEGIN
  IF (SELECT count(*) FROM public.orders) <> 1 THEN RAISE EXCEPTION 'FAIL: Tenant B ne voit pas sa commande'; END IF;
  IF (SELECT count(*) FROM public.sales) <> 1 THEN RAISE EXCEPTION 'FAIL: Tenant B ne voit pas sa vente'; END IF;
  IF (SELECT count(*) FROM public.wallet_transactions) <> 1 THEN RAISE EXCEPTION 'FAIL: Tenant B ne voit pas son wallet'; END IF;
  IF (SELECT count(*) FROM public.plr_courses) <> 1 THEN RAISE EXCEPTION 'FAIL: Tenant B ne voit pas son cours PLR'; END IF;
END $$;

-- ─── 4. VISITEUR ANONYME : CATALOGUE OK, CHECKOUT INSERT OK, LECTURE ORDERS INTERDITE
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
  IF (SELECT count(*) FROM public.products) <> 1 THEN RAISE EXCEPTION 'FAIL: catalogue public cassé pour anon'; END IF;
  IF (SELECT count(*) FROM public.orders) <> 0 THEN RAISE EXCEPTION 'FAIL: anon lit les commandes !'; END IF;
  INSERT INTO public.orders (id, tenant_id, customer_name, total_amount)
    VALUES ('90000000-0000-0000-0000-000000000099','10000000-0000-0000-0000-00000000000b','Acheteur Public',5000);
END $$;

ROLLBACK;
\echo POINT 1 TENANT ISOLATION SMOKE TEST: 100% OK

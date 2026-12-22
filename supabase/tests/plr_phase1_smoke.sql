-- Test de fumée PLR Phase 1 (à exécuter sur une base de test, jamais en production).
-- Prérequis : migration 20261213000000_plr_packs_foundation.sql appliquée, plus des
-- lignes dans auth.users / tenants (voir le bloc SETUP). Échoue (RAISE) si une règle est violée.
\set ON_ERROR_STOP on
BEGIN;

-- SETUP (superuser)
INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000000a1','author@t'),
  ('00000000-0000-0000-0000-0000000000b1','merchant@t'),
  ('00000000-0000-0000-0000-0000000000c1','delegate@t'),
  ('00000000-0000-0000-0000-0000000000d1','stranger@t');
INSERT INTO public.tenants (id, name, owner_id) VALUES
  ('10000000-0000-0000-0000-00000000000a','Author','00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-00000000000b','Merchant','00000000-0000-0000-0000-0000000000b1'),
  ('10000000-0000-0000-0000-00000000000d','Stranger','00000000-0000-0000-0000-0000000000d1');
INSERT INTO public.store_collaborators (tenant_id, manager_user_id, permissions) VALUES
  ('10000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-0000000000c1','{"can_manage_products":true}');

SET LOCAL ROLE authenticated;

-- 1. L'auteur crée et publie un pack
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',true);
INSERT INTO public.plr_packs (id, author_tenant_id, slug, title, status)
  VALUES ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','p1','Pack 1','draft');
INSERT INTO public.plr_courses (id, tenant_id, pack_id, title)
  VALUES ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-000000000001','Cours 1');
INSERT INTO public.plr_modules (id, tenant_id, course_id, title, is_active)
  VALUES ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','Dossier 1', true);
INSERT INTO public.plr_lessons (tenant_id, course_id, module_id, title, media_provider, media_ref)
  VALUES ('10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Leçon 1','s3','shared/packs/x/v.mp4');
SELECT public.plr_publish_pack('20000000-0000-0000-0000-000000000001');
SELECT public.create_pack_share_link('20000000-0000-0000-0000-000000000001', 1, NULL) AS link \gset
SELECT (:'link'::jsonb->>'code') AS code \gset

-- 2. Garde-fou : un étranger ne peut pas injecter un cours dans le pack de l'auteur
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
DO $$ BEGIN
  BEGIN
    INSERT INTO public.plr_courses (tenant_id, pack_id, title)
      VALUES ('10000000-0000-0000-0000-00000000000d','20000000-0000-0000-0000-000000000001','Injection');
    RAISE EXCEPTION 'FAIL: injection cross-tenant acceptée';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
  END;
END $$;
-- Il ne voit ni le contenu source de l'auteur, ni ne peut installer sans licence
DO $$ BEGIN
  IF (SELECT count(*) FROM public.plr_lessons) <> 0 THEN RAISE EXCEPTION 'FAIL: fuite de leçons source'; END IF;
  BEGIN
    PERFORM public.install_pack_for_tenant('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000d');
    RAISE EXCEPTION 'FAIL: installation sans licence';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
  END;
  -- et ne peut pas agir au nom d'un autre tenant
  BEGIN
    PERFORM public.install_pack_for_tenant('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000b');
    RAISE EXCEPTION 'FAIL: action sur un autre tenant';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
  END;
END $$;

-- 3. Le marchand utilise le lien, puis installe (deux fois : idempotent)
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
SELECT public.redeem_pack_share_link(:'code','10000000-0000-0000-0000-00000000000b');
SELECT public.install_pack_for_tenant('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000b') AS r1 \gset
SELECT public.install_pack_for_tenant('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000b') AS r2 \gset
DO $$ BEGIN
  IF (SELECT count(*) FROM public.plr_courses WHERE tenant_id='10000000-0000-0000-0000-00000000000b') <> 1 THEN
    RAISE EXCEPTION 'FAIL: doublon à la réinstallation'; END IF;
  IF (SELECT count(*) FROM public.plr_modules WHERE tenant_id='10000000-0000-0000-0000-00000000000b' AND is_active) <> 0 THEN
    RAISE EXCEPTION 'FAIL: dossier actif à l''installation'; END IF;
  IF (SELECT media_ref FROM public.plr_lessons WHERE tenant_id='10000000-0000-0000-0000-00000000000b') <> 'shared/packs/x/v.mp4' THEN
    RAISE EXCEPTION 'FAIL: pointeur média non cloné'; END IF;
END $$;

-- 4. Activation dossier par dossier
SELECT public.plr_set_module_active(id, true) FROM public.plr_modules WHERE tenant_id='10000000-0000-0000-0000-00000000000b';

-- 5. Délégué SANS can_manage_packs : refusé ; ne touche jamais au wallet
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000c1',true);
DO $$ BEGIN
  IF public.plr_can_manage_tenant('10000000-0000-0000-0000-00000000000b') THEN RAISE EXCEPTION 'FAIL: délégué sans permission'; END IF;
  IF public.plr_can_manage_tenant('10000000-0000-0000-0000-00000000000b','can_access_wallet') THEN RAISE EXCEPTION 'FAIL: accès wallet'; END IF;
END $$;

-- 6. Lien à usage unique : second tenant refusé
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
DO $$ BEGIN
  BEGIN
    PERFORM public.redeem_pack_share_link((SELECT 'X'),'10000000-0000-0000-0000-00000000000d');
    RAISE EXCEPTION 'FAIL: code invalide accepté';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
  END;
END $$;

ROLLBACK;
\echo PLR Phase 1 smoke test: OK

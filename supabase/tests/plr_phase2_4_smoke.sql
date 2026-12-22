-- Test de fumée PLR Phases 2, 3 & 4 (Copy-on-Write S3, enrollments, cadeaux, certificats, mises à jour).
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO auth.users (id, email) VALUES
  ('00000000-0000-0000-0000-0000000000a1','author@t'),
  ('00000000-0000-0000-0000-0000000000b1','merchant@t'),
  ('00000000-0000-0000-0000-0000000000e1','student@t');
INSERT INTO public.tenants (id, name, owner_id) VALUES
  ('10000000-0000-0000-0000-00000000000a','Author','00000000-0000-0000-0000-0000000000a1'),
  ('10000000-0000-0000-0000-00000000000b','Merchant','00000000-0000-0000-0000-0000000000b1');

-- 1. Auteur crée un pack avec vidéo partagée + allow_updates = true
INSERT INTO public.plr_media_assets (id, owner_tenant_id, provider, storage_key, is_shared, status, ref_count)
  VALUES ('50000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','s3','shared/packs/p1/intro.mp4',true,'confirmed',0);
INSERT INTO public.plr_packs (id, author_tenant_id, slug, title, allow_updates, status)
  VALUES ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','p1','Pack 1',true,'published');
INSERT INTO public.plr_courses (id, tenant_id, pack_id, title)
  VALUES ('30000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','20000000-0000-0000-0000-000000000001','Cours 1');
INSERT INTO public.plr_modules (id, tenant_id, course_id, title, is_active)
  VALUES ('40000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','Dossier 1',true);
INSERT INTO public.plr_lessons (id, tenant_id, course_id, module_id, title, media_provider, media_ref, media_asset_id)
  VALUES ('60000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001','Leçon 1','s3','shared/packs/p1/intro.mp4','50000000-0000-0000-0000-000000000001');

-- 2. Licence via paiement Mobile Money (idempotente)
DO $$ DECLARE r1 JSONB; r2 JSONB; BEGIN
  r1 := public.plr_grant_license_from_payment('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000b','PAY-TX-001');
  r2 := public.plr_grant_license_from_payment('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000b','PAY-TX-001');
  IF (r1->>'already_processed')::boolean IS NOT FALSE OR (r2->>'already_processed')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: idempotence licence paiement';
  END IF;
END $$;

-- 3. Marchand installe le pack (ref_count de l'asset partagé passe de 1 à 2)
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000b1',true);
SELECT public.install_pack_for_tenant('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-00000000000b') AS inst \gset
RESET ROLE;

DO $$ BEGIN
  IF (SELECT ref_count FROM public.plr_media_assets WHERE id='50000000-0000-0000-0000-000000000001') <> 2 THEN
    RAISE EXCEPTION 'FAIL: ref_count attendu = 2 après clonage';
  END IF;
END $$;

-- 4. Copy-on-Write : le marchand remplace la vidéo par son propre fichier S3 -> l'asset partagé NE doit PAS être supprimé
INSERT INTO public.plr_media_assets (id, owner_tenant_id, provider, storage_key, is_shared, status, ref_count)
  VALUES ('50000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-00000000000b','s3','tenants/10000000-0000-0000-0000-00000000000b/lessons/l1/custom1.mp4',false,'pending',0),
         ('50000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-00000000000b','s3','tenants/10000000-0000-0000-0000-00000000000b/lessons/l1/custom2.mp4',false,'pending',0);

DO $$ DECLARE v_lesson UUID; r1 JSONB; r2 JSONB; BEGIN
  SELECT id INTO v_lesson FROM public.plr_lessons WHERE tenant_id='10000000-0000-0000-0000-00000000000b' LIMIT 1;
  -- Remplacement 1 (partagée -> custom1) : should_delete_s3 DOIT être false
  r1 := public.plr_replace_lesson_media(v_lesson, 's3', 'tenants/10000000-0000-0000-0000-00000000000b/lessons/l1/custom1.mp4', '50000000-0000-0000-0000-000000000002');
  IF (r1->>'should_delete_s3')::boolean IS NOT FALSE THEN
    RAISE EXCEPTION 'FAIL: vidéo partagée marquée à supprimer !';
  END IF;
  -- Remplacement 2 (custom1 -> custom2) : should_delete_s3 DOIT être true (ref_count=0 et hors shared/)
  r2 := public.plr_replace_lesson_media(v_lesson, 's3', 'tenants/10000000-0000-0000-0000-00000000000b/lessons/l1/custom2.mp4', '50000000-0000-0000-0000-000000000003');
  IF (r2->>'should_delete_s3')::boolean IS NOT TRUE THEN
    RAISE EXCEPTION 'FAIL: ancienne vidéo isolée non marquée à supprimer';
  END IF;
END $$;

-- 5. Activation dossier + Cours Cadeau + Progression + Certificat
DO $$ DECLARE v_course UUID; v_mod UUID; v_lesson UUID; v_gift JSONB; v_red JSONB; v_enr UUID; v_cert JSONB; BEGIN
  SELECT id INTO v_course FROM public.plr_courses WHERE tenant_id='10000000-0000-0000-0000-00000000000b' LIMIT 1;
  SELECT id INTO v_mod FROM public.plr_modules WHERE course_id=v_course LIMIT 1;
  SELECT id INTO v_lesson FROM public.plr_lessons WHERE module_id=v_mod LIMIT 1;
  UPDATE public.plr_modules SET is_active = true WHERE id = v_mod;

  v_gift := public.plr_create_gift_code(v_course, 1, NULL, 'Cadeau VIP');
  v_red := public.plr_redeem_gift_code(v_gift->>'code', 'student-1', '00000000-0000-0000-0000-0000000000e1', 'Aminata', 'a@t');
  v_enr := (v_red->>'enrollment_id')::uuid;

  -- Avant 100%, certificat refusé
  BEGIN
    PERFORM public.plr_issue_certificate(v_enr);
    RAISE EXCEPTION 'FAIL: certificat émis avant 100%%';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM LIKE 'FAIL%' THEN RAISE; END IF;
  END;

  INSERT INTO public.plr_lesson_progress (enrollment_id, lesson_id, completed) VALUES (v_enr, v_lesson, true);
  v_cert := public.plr_issue_certificate(v_enr);
  IF NOT (v_cert->>'certificate_number' LIKE 'NANA-CERT-%') THEN
    RAISE EXCEPTION 'FAIL: format numéro de certificat invalide';
  END IF;
END $$;

-- 6. Mise à jour pack sur demande (préserve les leçons personnalisées, ajoute les nouveaux dossiers en is_active=false)
UPDATE public.plr_packs SET version = 2 WHERE id = '20000000-0000-0000-0000-000000000001';
INSERT INTO public.plr_modules (id, tenant_id, course_id, title, is_active, position)
  VALUES ('40000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','Dossier Bonus v2',true,2);
INSERT INTO public.plr_lessons (tenant_id, course_id, module_id, title, media_provider)
  VALUES ('10000000-0000-0000-0000-00000000000a','30000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000002','Leçon Bonus','none');

DO $$ DECLARE v_inst UUID; r JSONB; BEGIN
  SELECT id INTO v_inst FROM public.plr_pack_installs WHERE tenant_id='10000000-0000-0000-0000-00000000000b' LIMIT 1;
  r := public.plr_apply_pack_update(v_inst, false);
  IF (r->>'added_modules')::int <> 1 OR (r->>'added_lessons')::int <> 1 THEN
    RAISE EXCEPTION 'FAIL: mise à jour pack incomplète: %', r;
  END IF;
  IF EXISTS (SELECT 1 FROM public.plr_modules WHERE tenant_id='10000000-0000-0000-0000-00000000000b' AND title='Dossier Bonus v2' AND is_active=true) THEN
    RAISE EXCEPTION 'FAIL: nouveau dossier v2 actif par défaut';
  END IF;
END $$;

ROLLBACK;
\echo PLR Phases 2-4 smoke test: OK

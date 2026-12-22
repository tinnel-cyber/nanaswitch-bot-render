-- ==============================================================================
-- Point 2 Check-list Pré-Production : Étanchéité du Stockage Fichiers & Médias
-- Fichier : supabase/migrations/20261213000003_point2_private_storage_and_kyc_rls.sql
--
-- Objectifs :
--   1. Passer en PRIVÉ (`public = false`) les buckets contenant des fichiers
--      digitaux payants ou des pièces KYC/contrats :
--        - kyc-documents     (CNIB recto/verso, selfies, RCCM, IFU, contrats)
--        - products_digital  (ebooks, ZIP, logiciels, films, musiques payants)
--        - academic_uploads  (supports de cours, PDF payants)
--        - course-videos     (vidéos de cours privées)
--   2. Imposer l'accès exclusivement par URL signée temporaire (service_role)
--      ou par le propriétaire du dossier (`{auth.uid()}/...`) / ambassadeur
--      autorisé (hors KYC) / super-admin.
--   3. Ne pas toucher aux buckets vitrines publics (`public`, `nanasore-media`).
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.nana_storage_can_access(
  p_bucket TEXT,
  p_object_name TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_prefix TEXT := split_part(COALESCE(p_object_name, ''), '/', 1);
  v_ok BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL OR v_prefix = '' THEN
    RETURN FALSE;
  END IF;

  -- Propriétaire direct de son dossier `{auth.uid()}/...`
  IF v_prefix = v_uid::text THEN
    RETURN TRUE;
  END IF;

  -- Super admin plateforme
  IF to_regprocedure('public.nana_rls_is_super_admin()') IS NOT NULL THEN
    EXECUTE 'SELECT public.nana_rls_is_super_admin()' INTO v_ok;
    IF COALESCE(v_ok, FALSE) THEN RETURN TRUE; END IF;
  END IF;

  -- Pour les fichiers digitaux payants (hors KYC), autorise le propriétaire du tenant ou ambassadeur autorisé
  IF p_bucket IN ('products_digital', 'academic_uploads', 'course-videos')
     AND to_regprocedure('public.nana_rls_can_access_tenant(text,text)') IS NOT NULL THEN
    EXECUTE 'SELECT public.nana_rls_can_access_tenant($1, $2)' INTO v_ok USING v_prefix, 'can_manage_products';
    IF COALESCE(v_ok, FALSE) THEN RETURN TRUE; END IF;
  END IF;

  RETURN FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public.nana_storage_can_access(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nana_storage_can_access(TEXT, TEXT) TO authenticated, service_role;

DO $$
DECLARE
  b TEXT;
BEGIN
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    FOREACH b IN ARRAY ARRAY['kyc-documents', 'products_digital', 'academic_uploads', 'course-videos']
    LOOP
      INSERT INTO storage.buckets (id, name, public)
      VALUES (b, b, FALSE)
      ON CONFLICT (id) DO UPDATE SET public = FALSE;
    END LOOP;
  END IF;
END $$;

DO $$
DECLARE
  pol RECORD;
BEGIN
  IF to_regclass('storage.objects') IS NOT NULL THEN
    FOR pol IN
      SELECT policyname
      FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND (
          policyname LIKE 'nana_private_%'
          OR policyname ILIKE '%kyc%'
          OR policyname ILIKE '%products_digital%'
          OR policyname ILIKE '%academic_uploads%'
          OR policyname ILIKE '%course-videos%'
        )
    LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', pol.policyname);
    END LOOP;

    -- 1. KYC Documents (propriétaire ou super-admin uniquement)
    CREATE POLICY nana_private_kyc_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'kyc-documents' AND split_part(name, '/', 1) = auth.uid()::text);

    CREATE POLICY nana_private_kyc_select ON storage.objects
      FOR SELECT TO authenticated
      USING (bucket_id = 'kyc-documents' AND public.nana_storage_can_access(bucket_id, name));

    CREATE POLICY nana_private_kyc_delete ON storage.objects
      FOR DELETE TO authenticated
      USING (bucket_id = 'kyc-documents' AND public.nana_storage_can_access(bucket_id, name));

    -- 2. Fichiers digitaux payants (aucun accès anonyme ni inter-tenant ; acheteurs via Signed URL uniquement)
    CREATE POLICY nana_private_paid_insert ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id IN ('products_digital', 'academic_uploads', 'course-videos')
        AND public.nana_storage_can_access(bucket_id, name)
      );

    CREATE POLICY nana_private_paid_select ON storage.objects
      FOR SELECT TO authenticated
      USING (
        bucket_id IN ('products_digital', 'academic_uploads', 'course-videos')
        AND public.nana_storage_can_access(bucket_id, name)
      );

    CREATE POLICY nana_private_paid_update ON storage.objects
      FOR UPDATE TO authenticated
      USING (
        bucket_id IN ('products_digital', 'academic_uploads', 'course-videos')
        AND public.nana_storage_can_access(bucket_id, name)
      )
      WITH CHECK (
        bucket_id IN ('products_digital', 'academic_uploads', 'course-videos')
        AND public.nana_storage_can_access(bucket_id, name)
      );

    CREATE POLICY nana_private_paid_delete ON storage.objects
      FOR DELETE TO authenticated
      USING (
        bucket_id IN ('products_digital', 'academic_uploads', 'course-videos')
        AND public.nana_storage_can_access(bucket_id, name)
      );
  END IF;
END $$;

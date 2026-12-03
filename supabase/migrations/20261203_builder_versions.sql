-- ============================================================================
-- APPSFORGER — VERSIONING VISUEL LÉGER (TTL + PLAFOND GLISSANT + AUTO-SUPPRESSION)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.builder_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id TEXT NOT NULL,
  version_label TEXT NOT NULL DEFAULT 'v1.0',
  summary TEXT NOT NULL DEFAULT '',
  source_type TEXT NOT NULL DEFAULT 'manual' CHECK (source_type IN ('manual', 'publish', 'ai_agent', 'rollback_backup')),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  content_hash TEXT NOT NULL,
  author_id TEXT,
  author_name TEXT NOT NULL DEFAULT 'Créateur',
  snapshot JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_builder_versions_project_created
  ON public.builder_versions (project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_builder_versions_expires
  ON public.builder_versions (expires_at);

-- Auto-suppression à chaque insertion :
-- 1) Supprime les versions expirées (TTL dépassé)
-- 2) Garde max 10 brouillons récents par projet
-- 3) Garde max 5 versions publiées récentes par projet
CREATE OR REPLACE FUNCTION public.cleanup_builder_versions_fn()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- 1. Purge TTL expiré
  DELETE FROM public.builder_versions
  WHERE project_id = NEW.project_id
    AND expires_at < NOW();

  -- 2. Plafond 10 brouillons non publiés
  DELETE FROM public.builder_versions
  WHERE id IN (
    SELECT id FROM public.builder_versions
    WHERE project_id = NEW.project_id
      AND is_published = FALSE
    ORDER BY created_at DESC
    OFFSET 10
  );

  -- 3. Plafond 5 versions publiées
  DELETE FROM public.builder_versions
  WHERE id IN (
    SELECT id FROM public.builder_versions
    WHERE project_id = NEW.project_id
      AND is_published = TRUE
    ORDER BY created_at DESC
    OFFSET 5
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cleanup_builder_versions ON public.builder_versions;
CREATE TRIGGER trg_cleanup_builder_versions
  AFTER INSERT ON public.builder_versions
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_builder_versions_fn();

-- Sécurité RLS
ALTER TABLE public.builder_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS builder_versions_read_policy ON public.builder_versions;
CREATE POLICY builder_versions_read_policy
  ON public.builder_versions
  FOR SELECT
  USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');

DROP POLICY IF EXISTS builder_versions_insert_policy ON public.builder_versions;
CREATE POLICY builder_versions_insert_policy
  ON public.builder_versions
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated' OR auth.role() = 'service_role');

DROP POLICY IF EXISTS builder_versions_delete_policy ON public.builder_versions;
CREATE POLICY builder_versions_delete_policy
  ON public.builder_versions
  FOR DELETE
  USING (auth.uid()::text = author_id OR auth.role() = 'service_role');

-- ============================================================================
-- MIGRATION ENTERPRISE LMS : SCORM 1.2/2004, xAPI (LRS) & LTI 1.3
-- À exécuter dans Supabase SQL Editor (ou via supabase db push)
-- ============================================================================

-- 1. Sessions & Progression SCORM 1.2 / 2004
CREATE TABLE IF NOT EXISTS public.lms_scorm_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id TEXT NOT NULL UNIQUE,
  tenant_id TEXT DEFAULT 'default',
  course_id TEXT NOT NULL,
  lesson_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  scorm_version TEXT NOT NULL DEFAULT '1.2' CHECK (scorm_version IN ('1.2', '2004')),
  entry_url TEXT DEFAULT '',
  cmi JSONB NOT NULL DEFAULT '{}'::jsonb,
  lesson_status TEXT NOT NULL DEFAULT 'incomplete',
  score_raw NUMERIC,
  score_max NUMERIC DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_lms_scorm_student_course_lesson UNIQUE (student_id, course_id, lesson_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_scorm_student ON public.lms_scorm_sessions (student_id);
CREATE INDEX IF NOT EXISTS idx_lms_scorm_course ON public.lms_scorm_sessions (course_id);

-- 2. Learning Record Store (LRS) xAPI v1.0.3
CREATE TABLE IF NOT EXISTS public.lms_xapi_statements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT DEFAULT 'default',
  actor JSONB NOT NULL,
  verb JSONB NOT NULL,
  object JSONB NOT NULL,
  result JSONB,
  context JSONB,
  actor_name TEXT,
  verb_id TEXT,
  activity_id TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  stored TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_xapi_stored ON public.lms_xapi_statements (stored DESC);
CREATE INDEX IF NOT EXISTS idx_lms_xapi_verb ON public.lms_xapi_statements (verb_id);
CREATE INDEX IF NOT EXISTS idx_lms_xapi_activity ON public.lms_xapi_statements (activity_id);

-- 3. Plateformes LTI 1.3 enregistrées (Moodle, Canvas, Blackboard)
CREATE TABLE IF NOT EXISTS public.lms_lti_platforms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id TEXT DEFAULT 'default',
  name TEXT NOT NULL,
  issuer TEXT NOT NULL,
  client_id TEXT NOT NULL,
  auth_login_url TEXT DEFAULT '',
  auth_token_url TEXT DEFAULT '',
  key_set_url TEXT DEFAULT '',
  deployment_id TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_lms_lti_issuer_client UNIQUE (issuer, client_id)
);

-- 4. Historique des Lancements SSO LTI 1.3
CREATE TABLE IF NOT EXISTS public.lms_lti_launches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  launch_token TEXT NOT NULL UNIQUE,
  tenant_id TEXT DEFAULT 'default',
  platform_iss TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_email TEXT DEFAULT '',
  student_name TEXT DEFAULT '',
  course_id TEXT NOT NULL,
  launched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_lti_launches_token ON public.lms_lti_launches (launch_token);

-- ============================================================================
-- SÉCURITÉ RLS (Row Level Security)
-- ============================================================================
ALTER TABLE public.lms_scorm_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_xapi_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_lti_platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_lti_launches ENABLE ROW LEVEL SECURITY;

-- Accès complet réservé au backend (service_role)
DROP POLICY IF EXISTS "service_role_all_scorm_sessions" ON public.lms_scorm_sessions;
CREATE POLICY "service_role_all_scorm_sessions" ON public.lms_scorm_sessions
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_xapi_statements" ON public.lms_xapi_statements;
CREATE POLICY "service_role_all_xapi_statements" ON public.lms_xapi_statements
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_lti_platforms" ON public.lms_lti_platforms;
CREATE POLICY "service_role_all_lti_platforms" ON public.lms_lti_platforms
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_lti_launches" ON public.lms_lti_launches;
CREATE POLICY "service_role_all_lti_launches" ON public.lms_lti_launches
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Lecture authentifiée pour l'étudiant sur ses propres sessions SCORM
DROP POLICY IF EXISTS "authenticated_read_own_scorm" ON public.lms_scorm_sessions;
CREATE POLICY "authenticated_read_own_scorm" ON public.lms_scorm_sessions
  FOR SELECT TO authenticated
  USING (student_id = auth.uid()::text);

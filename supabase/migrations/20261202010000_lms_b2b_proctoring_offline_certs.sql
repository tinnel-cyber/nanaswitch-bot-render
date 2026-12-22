-- ============================================================================
-- MIGRATION LMS ENTERPRISE PRODUCTION :
-- 1. Certificats vérifiables publiquement (/verify/:certId)
-- 2. Examens chronométrés & Anti-Triche (Proctoring)
-- 3. Portail B2B Entreprises, Licences en Volume & SSO/SAML
-- ============================================================================

-- 1. Certificats officiels émis & vérifiables
CREATE TABLE IF NOT EXISTS public.lms_issued_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cert_serial TEXT NOT NULL UNIQUE,
  course_id TEXT NOT NULL,
  course_title TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_email TEXT DEFAULT '',
  instructor_name TEXT DEFAULT 'NaNa Académie',
  score_percentage NUMERIC DEFAULT 100,
  verification_hash TEXT NOT NULL,
  revoked BOOLEAN NOT NULL DEFAULT FALSE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_certs_serial ON public.lms_issued_certificates (cert_serial);
CREATE INDEX IF NOT EXISTS idx_lms_certs_student ON public.lms_issued_certificates (student_id);

-- 2. Tentatives d'examens chronométrés & télémétrie Proctoring
CREATE TABLE IF NOT EXISTS public.lms_proctored_exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id TEXT NOT NULL UNIQUE,
  course_id TEXT NOT NULL,
  lesson_id TEXT DEFAULT 'final-exam',
  student_id TEXT NOT NULL,
  student_name TEXT DEFAULT '',
  score_raw NUMERIC NOT NULL DEFAULT 0,
  score_max NUMERIC NOT NULL DEFAULT 100,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  tab_switch_count INTEGER NOT NULL DEFAULT 0,
  fullscreen_exits INTEGER NOT NULL DEFAULT 0,
  flagged BOOLEAN NOT NULL DEFAULT FALSE,
  time_spent_sec INTEGER NOT NULL DEFAULT 0,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lms_proctor_student ON public.lms_proctored_exam_attempts (student_id);
CREATE INDEX IF NOT EXISTS idx_lms_proctor_course ON public.lms_proctored_exam_attempts (course_id);

-- 3. Organisations B2B (Licences en volume & SSO/SAML)
CREATE TABLE IF NOT EXISTS public.lms_b2b_organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  total_seats INTEGER NOT NULL DEFAULT 50,
  used_seats INTEGER NOT NULL DEFAULT 0,
  sso_provider TEXT DEFAULT 'SAML' CHECK (sso_provider IN ('SAML', 'OIDC')),
  sso_entity_id TEXT DEFAULT '',
  sso_login_url TEXT DEFAULT '',
  sso_certificate TEXT DEFAULT '',
  sso_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Attribution des sièges B2B & suivi DRH
CREATE TABLE IF NOT EXISTS public.lms_b2b_seat_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID NOT NULL REFERENCES public.lms_b2b_organizations(id) ON DELETE CASCADE,
  employee_email TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  course_id TEXT DEFAULT 'all',
  progress_pct INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'revoked')),
  last_active_at TIMESTAMPTZ DEFAULT NOW(),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_lms_b2b_org_employee UNIQUE (org_id, employee_email)
);

CREATE INDEX IF NOT EXISTS idx_lms_b2b_seats_org ON public.lms_b2b_seat_assignments (org_id);

-- ============================================================================
-- SÉCURITÉ RLS
-- ============================================================================
ALTER TABLE public.lms_issued_certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_proctored_exam_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_b2b_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_b2b_seat_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_all_certs" ON public.lms_issued_certificates;
CREATE POLICY "service_role_all_certs" ON public.lms_issued_certificates
  FOR ALL TO service_role USING (true) WITH CHECK (true);

-- Lecture publique sur les certificats pour /verify/:certId
DROP POLICY IF EXISTS "public_verify_certs" ON public.lms_issued_certificates;
CREATE POLICY "public_verify_certs" ON public.lms_issued_certificates
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "service_role_all_proctor" ON public.lms_proctored_exam_attempts;
CREATE POLICY "service_role_all_proctor" ON public.lms_proctored_exam_attempts
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_b2b_orgs" ON public.lms_b2b_organizations;
CREATE POLICY "service_role_all_b2b_orgs" ON public.lms_b2b_organizations
  FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "service_role_all_b2b_seats" ON public.lms_b2b_seat_assignments;
CREATE POLICY "service_role_all_b2b_seats" ON public.lms_b2b_seat_assignments
  FOR ALL TO service_role USING (true) WITH CHECK (true);

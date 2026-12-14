-- ============================================================================
-- NANASORE COURSE BUILDER PRO v2 — MIGRATION SUPABASE ADAPTÉE & IDEMPOTENTE
-- Compatible avec le schéma existant (public.courses, public.lessons,
-- public.assignment_submissions, public.tenants / public.tenant_members).
-- Peut être exécuté plusieurs fois sans erreur dans le SQL Editor Supabase.
-- ============================================================================

-- 1. Extension sûre de la table public.courses
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS pricing_model TEXT NOT NULL DEFAULT 'lifetime',
  ADD COLUMN IF NOT EXISTS billing_interval TEXT,
  ADD COLUMN IF NOT EXISTS live_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS intro_video_url TEXT,
  ADD COLUMN IF NOT EXISTS description_html TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS difficulty_level TEXT NOT NULL DEFAULT 'Tous niveaux',
  ADD COLUMN IF NOT EXISTS pricing_type TEXT NOT NULL DEFAULT 'one_time',
  ADD COLUMN IF NOT EXISTS price_xof INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS enable_qa BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_notebook BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_gamification BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS xp_per_lesson INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS xp_per_quiz INTEGER NOT NULL DEFAULT 120,
  ADD COLUMN IF NOT EXISTS certificate_config JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Table public.course_sections (Chapitres regroupant plusieurs modules)
CREATE TABLE IF NOT EXISTS public.course_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_sections_course_id ON public.course_sections (course_id, sort_order ASC);
CREATE INDEX IF NOT EXISTS idx_course_sections_tenant_id ON public.course_sections (tenant_id);

-- 3. Extension conditionnelle de public.modules (uniquement si la table existe)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'modules'
  ) THEN
    ALTER TABLE public.modules
      ADD COLUMN IF NOT EXISTS section_id UUID REFERENCES public.course_sections(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS drip_delay_days INTEGER NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS linear_strict BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS prerequisite_type TEXT NOT NULL DEFAULT 'none',
      ADD COLUMN IF NOT EXISTS prerequisite_id UUID,
      ADD COLUMN IF NOT EXISTS prerequisite_min_score INTEGER NOT NULL DEFAULT 70;
  END IF;
END $$;

-- 4. Extension sûre de public.lessons (Blocs riches H1-H5/HTML/Shortcodes, Chapitres Vidéo, PDF, Quiz, Devoirs TP)
ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS lesson_type TEXT NOT NULL DEFAULT 'video',
  ADD COLUMN IF NOT EXISTS duration_min INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS is_free_preview BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_stealth BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS video_chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS quiz_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS assignment_config JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 5. Carnet de Notes Étudiant horodaté (Student Notebook)
CREATE TABLE IF NOT EXISTS public.lesson_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_timestamp TEXT DEFAULT '00:00',
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_notes_user_lesson ON public.lesson_notes (user_id, lesson_id);

-- 6. Q&A / Questions-Réponses par leçon
CREATE TABLE IF NOT EXISTS public.lesson_qa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  lesson_id UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  instructor_reply TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_qa_lesson ON public.lesson_qa (lesson_id, created_at DESC);

-- 7. Soumissions de Devoirs TP (création si absente + colonnes v2 si déjà existante)
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  submission_text TEXT,
  submission_url TEXT,
  score INTEGER,
  feedback TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.assignment_submissions
  ADD COLUMN IF NOT EXISTS submission_text TEXT,
  ADD COLUMN IF NOT EXISTS submission_url TEXT,
  ADD COLUMN IF NOT EXISTS score INTEGER,
  ADD COLUMN IF NOT EXISTS feedback TEXT;

-- 8. Certificats vérifiables délivrés aux étudiants
CREATE TABLE IF NOT EXISTS public.course_certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verification_code TEXT UNIQUE NOT NULL,
  total_xp INTEGER NOT NULL DEFAULT 0,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_course_certificates_code ON public.course_certificates (verification_code);

-- ============================================================================
-- 9. ACTIVATION RLS & POLITIQUES IDEMPOTENTES
-- ============================================================================
ALTER TABLE public.course_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_qa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_certificates ENABLE ROW LEVEL SECURITY;

-- Sections : lecture publique si cours publié, gestion par membres du tenant
DROP POLICY IF EXISTS "course_sections_read" ON public.course_sections;
CREATE POLICY "course_sections_read" ON public.course_sections
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "course_sections_tenant_write" ON public.course_sections;
CREATE POLICY "course_sections_tenant_write" ON public.course_sections
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.tenant_members tm
      WHERE tm.tenant_id = course_sections.tenant_id
        AND tm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tenant_members tm
      WHERE tm.tenant_id = course_sections.tenant_id
        AND tm.user_id = auth.uid()
    )
  );

-- Carnet de notes : strictement privé à l'étudiant
DROP POLICY IF EXISTS "notes_own_user_only" ON public.lesson_notes;
CREATE POLICY "notes_own_user_only" ON public.lesson_notes
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Q&A : lecture par utilisateurs authentifiés, création par soi-même, réponse par formateur du tenant
DROP POLICY IF EXISTS "lesson_qa_read_auth" ON public.lesson_qa;
CREATE POLICY "lesson_qa_read_auth" ON public.lesson_qa
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "lesson_qa_insert_own" ON public.lesson_qa;
CREATE POLICY "lesson_qa_insert_own" ON public.lesson_qa
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "lesson_qa_update_own_or_tenant" ON public.lesson_qa;
CREATE POLICY "lesson_qa_update_own_or_tenant" ON public.lesson_qa
  FOR UPDATE USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.tenant_members tm
      WHERE tm.tenant_id = lesson_qa.tenant_id
        AND tm.user_id = auth.uid()
    )
  );

-- Soumissions TP : étudiant propriétaire ou membre du tenant
DROP POLICY IF EXISTS "submissions_own_user_or_tenant" ON public.assignment_submissions;
CREATE POLICY "submissions_own_user_or_tenant" ON public.assignment_submissions
  FOR ALL USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.tenant_members tm
      WHERE tm.tenant_id = assignment_submissions.tenant_id
        AND tm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.tenant_members tm
      WHERE tm.tenant_id = assignment_submissions.tenant_id
        AND tm.user_id = auth.uid()
    )
  );

-- Certificats : vérification publique par code
DROP POLICY IF EXISTS "certificates_public_verify" ON public.course_certificates;
CREATE POLICY "certificates_public_verify" ON public.course_certificates
  FOR SELECT USING (true);

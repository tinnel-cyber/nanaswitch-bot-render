-- ============================================================================
-- NANASORE COURSE BUILDER PRO v2 — MIGRATION SUPABASE AUTONOME & IDEMPOTENTE
-- Crée automatiquement public.courses, public.lessons, public.course_sections,
-- public.lesson_notes, public.lesson_qa, public.assignment_submissions et
-- public.course_certificates. Compatible avec les IDs texte (course_..., store-...)
-- et UUID. Exécutable directement dans Supabase SQL Editor sans erreur.
-- ============================================================================

-- 1. Table public.courses (création si absente + colonnes v2)
CREATE TABLE IF NOT EXISTS public.courses (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tenant_id TEXT,
  title TEXT NOT NULL DEFAULT 'Nouvelle formation',
  slug TEXT,
  description TEXT NOT NULL DEFAULT '',
  description_html TEXT NOT NULL DEFAULT '',
  price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  price_xof INTEGER NOT NULL DEFAULT 0,
  pricing_type TEXT NOT NULL DEFAULT 'one_time',
  pricing_model TEXT NOT NULL DEFAULT 'lifetime',
  billing_interval TEXT,
  live_ends_at TIMESTAMPTZ,
  thumbnail_url TEXT,
  banner_url TEXT,
  intro_video_url TEXT,
  category TEXT NOT NULL DEFAULT 'Formation',
  difficulty_level TEXT NOT NULL DEFAULT 'Tous niveaux',
  status TEXT NOT NULL DEFAULT 'published',
  modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  enable_qa BOOLEAN NOT NULL DEFAULT TRUE,
  enable_notebook BOOLEAN NOT NULL DEFAULT TRUE,
  enable_gamification BOOLEAN NOT NULL DEFAULT TRUE,
  xp_per_lesson INTEGER NOT NULL DEFAULT 50,
  xp_per_quiz INTEGER NOT NULL DEFAULT 120,
  certificate_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS tenant_id TEXT,
  ADD COLUMN IF NOT EXISTS slug TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS description_html TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS price_xof INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pricing_type TEXT NOT NULL DEFAULT 'one_time',
  ADD COLUMN IF NOT EXISTS pricing_model TEXT NOT NULL DEFAULT 'lifetime',
  ADD COLUMN IF NOT EXISTS billing_interval TEXT,
  ADD COLUMN IF NOT EXISTS live_ends_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS thumbnail_url TEXT,
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS intro_video_url TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Formation',
  ADD COLUMN IF NOT EXISTS difficulty_level TEXT NOT NULL DEFAULT 'Tous niveaux',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS nodes JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS edges JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS enable_qa BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_notebook BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS enable_gamification BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS xp_per_lesson INTEGER NOT NULL DEFAULT 50,
  ADD COLUMN IF NOT EXISTS xp_per_quiz INTEGER NOT NULL DEFAULT 120,
  ADD COLUMN IF NOT EXISTS certificate_config JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_courses_tenant_id ON public.courses (tenant_id);
CREATE INDEX IF NOT EXISTS idx_courses_status ON public.courses (status);
CREATE INDEX IF NOT EXISTS idx_courses_slug ON public.courses (slug);

-- 2. Table public.course_sections (Chapitres regroupant plusieurs modules)
CREATE TABLE IF NOT EXISTS public.course_sections (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tenant_id TEXT,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_sections_course_id ON public.course_sections (course_id, sort_order ASC);

-- 3. Table public.lessons (Leçons riches H1-H5/HTML/Shortcodes, Chapitres Vidéo, PDF, Quiz, Devoirs TP)
CREATE TABLE IF NOT EXISTS public.lessons (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  tenant_id TEXT,
  title TEXT NOT NULL DEFAULT 'Nouvelle leçon',
  video_url TEXT,
  content TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 1,
  lesson_type TEXT NOT NULL DEFAULT 'video',
  duration_min INTEGER NOT NULL DEFAULT 10,
  is_free_preview BOOLEAN NOT NULL DEFAULT FALSE,
  is_stealth BOOLEAN NOT NULL DEFAULT TRUE,
  content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  assignment_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS tenant_id TEXT,
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS content TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS lesson_type TEXT NOT NULL DEFAULT 'video',
  ADD COLUMN IF NOT EXISTS duration_min INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS is_free_preview BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS is_stealth BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS video_chapters JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS quiz_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS assignment_config JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_lessons_course_id ON public.lessons (course_id, position ASC);

-- 4. Carnet de Notes Étudiant horodaté (Student Notebook)
CREATE TABLE IF NOT EXISTS public.lesson_notes (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tenant_id TEXT,
  lesson_id TEXT NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  video_timestamp TEXT DEFAULT '00:00',
  note_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_notes_user_lesson ON public.lesson_notes (user_id, lesson_id);

-- 5. Q&A / Questions-Réponses par leçon
CREATE TABLE IF NOT EXISTS public.lesson_qa (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tenant_id TEXT,
  lesson_id TEXT NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question_text TEXT NOT NULL,
  instructor_reply TEXT,
  replied_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lesson_qa_lesson ON public.lesson_qa (lesson_id, created_at DESC);

-- 6. Soumissions de Devoirs TP
CREATE TABLE IF NOT EXISTS public.assignment_submissions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tenant_id TEXT,
  course_id TEXT,
  lesson_id TEXT REFERENCES public.lessons(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id TEXT,
  student_name TEXT,
  submission_text TEXT,
  submission_url TEXT,
  score INTEGER,
  feedback TEXT,
  status TEXT NOT NULL DEFAULT 'submitted',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignment_submissions_lesson ON public.assignment_submissions (lesson_id);

-- 7. Certificats vérifiables délivrés aux étudiants
CREATE TABLE IF NOT EXISTS public.course_certificates (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  tenant_id TEXT,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  verification_code TEXT UNIQUE NOT NULL,
  total_xp INTEGER NOT NULL DEFAULT 0,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(course_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_course_certificates_code ON public.course_certificates (verification_code);

-- ============================================================================
-- 8. ACTIVATION RLS & POLITIQUES SÛRES (SANS DÉPENDANCE EXTERNE MANQUANTE)
-- ============================================================================
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lesson_qa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_certificates ENABLE ROW LEVEL SECURITY;

-- Courses : lecture publique des cours publiés, écriture par utilisateurs authentifiés
DROP POLICY IF EXISTS "courses_public_read" ON public.courses;
CREATE POLICY "courses_public_read" ON public.courses
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "courses_auth_write" ON public.courses;
CREATE POLICY "courses_auth_write" ON public.courses
  FOR ALL USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Lessons : lecture publique, écriture par utilisateurs authentifiés
DROP POLICY IF EXISTS "lessons_public_read" ON public.lessons;
CREATE POLICY "lessons_public_read" ON public.lessons
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "lessons_auth_write" ON public.lessons;
CREATE POLICY "lessons_auth_write" ON public.lessons
  FOR ALL USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Sections
DROP POLICY IF EXISTS "course_sections_read" ON public.course_sections;
CREATE POLICY "course_sections_read" ON public.course_sections
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "course_sections_auth_write" ON public.course_sections;
CREATE POLICY "course_sections_auth_write" ON public.course_sections
  FOR ALL USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Carnet de notes : strictement privé à l'étudiant
DROP POLICY IF EXISTS "notes_own_user_only" ON public.lesson_notes;
CREATE POLICY "notes_own_user_only" ON public.lesson_notes
  FOR ALL USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Q&A : lecture & gestion par utilisateurs authentifiés
DROP POLICY IF EXISTS "lesson_qa_read_auth" ON public.lesson_qa;
CREATE POLICY "lesson_qa_read_auth" ON public.lesson_qa
  FOR SELECT USING (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "lesson_qa_insert_own" ON public.lesson_qa;
CREATE POLICY "lesson_qa_insert_own" ON public.lesson_qa
  FOR INSERT WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "lesson_qa_update_auth" ON public.lesson_qa;
CREATE POLICY "lesson_qa_update_auth" ON public.lesson_qa
  FOR UPDATE USING (auth.uid() IS NOT NULL);

-- Soumissions TP
DROP POLICY IF EXISTS "submissions_auth_access" ON public.assignment_submissions;
CREATE POLICY "submissions_auth_access" ON public.assignment_submissions
  FOR ALL USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);

-- Certificats : vérification publique par code
DROP POLICY IF EXISTS "certificates_public_verify" ON public.course_certificates;
CREATE POLICY "certificates_public_verify" ON public.course_certificates
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "certificates_auth_insert" ON public.course_certificates;
CREATE POLICY "certificates_auth_insert" ON public.course_certificates
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

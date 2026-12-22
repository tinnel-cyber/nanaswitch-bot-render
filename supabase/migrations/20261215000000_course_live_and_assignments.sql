-- ============================================================================
-- SCHEMA SQL SUPABASE : BLOCS LIVE & DEVOIRS (CONSTRUCTEUR DE COURS)
-- Adapté (idempotent + IDs TEXT compatibles Course Forge & UUID) pour :
--   - live-landing-builder (LiveEventLandingBlock + LiveEventEditorForm)
--   - assignment-block-builder (AssignmentStudentView + AssignmentEditorForm)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. FONCTION GENERIQUE DE MISE A JOUR DE updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 2. TABLE : course_live_blocks (Blocs d'annonce & configuration Live)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_live_blocks (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         TEXT NOT NULL DEFAULT '',
  course_id         TEXT NOT NULL,
  lesson_id         TEXT,
  instructor_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Contenu editorial & medias
  title             TEXT NOT NULL,
  subtitle          TEXT DEFAULT '',
  banner_url        TEXT NOT NULL DEFAULT '',
  teaser_video_url  TEXT,
  rich_text_html    TEXT NOT NULL DEFAULT '',

  -- Plateforme & statut
  channel           TEXT NOT NULL DEFAULT 'nana_live' CHECK (
                      channel IN (
                        'nana_live',
                        'youtube_live',
                        'jitsi',
                        'zoom',
                        'google_meet',
                        'google_classroom',
                        'coaching_1to1',
                        'multistreaming'
                      )
                    ),
  status            TEXT NOT NULL DEFAULT 'upcoming' CHECK (
                      status IN ('upcoming', 'live', 'replay')
                    ),

  -- Planification & acces
  start_date_iso    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  duration_minutes  INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes > 0),
  max_seats         INTEGER CHECK (max_seats IS NULL OR max_seats > 0),
  join_url          TEXT,
  replay_url        TEXT,
  room_password     TEXT,
  rtmp_stream_key   TEXT, -- Sensible : ne pas exposer cote client public

  -- Design, intervenant, ressources & creneaux 1-to-1
  theme             JSONB NOT NULL DEFAULT '{
                      "presetId": "royal_blue",
                      "primaryColor": "#1E3A8A",
                      "secondaryColor": "#2563EB",
                      "accentColor": "#60A5FA",
                      "backgroundColor": "#F7F8FC",
                      "cardBgColor": "#FFFFFF",
                      "gradientAngle": 135,
                      "animationStyle": "dynamic",
                      "enableTitleGradient": true,
                      "enableImageHoverZoom": true
                    }'::jsonb,
  speaker           JSONB NOT NULL DEFAULT '{}'::jsonb,
  resources         JSONB NOT NULL DEFAULT '[]'::jsonb,
  coaching_slots    JSONB NOT NULL DEFAULT '[]'::jsonb,

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_live_blocks_tenant ON public.course_live_blocks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_live_blocks_course ON public.course_live_blocks(course_id);
CREATE INDEX IF NOT EXISTS idx_live_blocks_instructor ON public.course_live_blocks(instructor_id);
CREATE INDEX IF NOT EXISTS idx_live_blocks_start_date ON public.course_live_blocks(start_date_iso);

DROP TRIGGER IF EXISTS trg_live_blocks_updated_at ON public.course_live_blocks;
CREATE TRIGGER trg_live_blocks_updated_at
  BEFORE UPDATE ON public.course_live_blocks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 3. TABLE : course_live_bookings (Reservations & creneaux Coaching 1-to-1)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_live_bookings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  live_block_id     UUID NOT NULL REFERENCES public.course_live_blocks(id) ON DELETE CASCADE,
  student_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Utilise uniquement pour le mode coaching_1to1
  slot_date_label   TEXT,
  slot_time         TEXT,

  reminder_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  booking_status    TEXT NOT NULL DEFAULT 'confirmed' CHECK (
                      booking_status IN ('confirmed', 'cancelled', 'attended')
                    ),

  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_live_booking_student UNIQUE (live_block_id, student_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_live_coaching_slot
  ON public.course_live_bookings(live_block_id, slot_date_label, slot_time)
  WHERE slot_date_label IS NOT NULL
    AND slot_time IS NOT NULL
    AND booking_status = 'confirmed';

CREATE INDEX IF NOT EXISTS idx_live_bookings_live ON public.course_live_bookings(live_block_id);
CREATE INDEX IF NOT EXISTS idx_live_bookings_student ON public.course_live_bookings(student_id);

-- Vue publique securisee (masque rtmp_stream_key et ajoute registered_count)
CREATE OR REPLACE VIEW public.course_live_blocks_public AS
SELECT
  b.id,
  b.tenant_id,
  b.course_id,
  b.lesson_id,
  b.instructor_id,
  b.title,
  b.subtitle,
  b.banner_url,
  b.teaser_video_url,
  b.rich_text_html,
  b.channel,
  b.status,
  b.start_date_iso,
  b.duration_minutes,
  b.max_seats,
  b.join_url,
  b.replay_url,
  b.theme,
  b.speaker,
  b.resources,
  b.coaching_slots,
  b.created_at,
  b.updated_at,
  COUNT(bk.id) FILTER (WHERE bk.booking_status IN ('confirmed', 'attended'))::INTEGER AS registered_count
FROM public.course_live_blocks b
LEFT JOIN public.course_live_bookings bk ON bk.live_block_id = b.id
GROUP BY b.id;

-- ============================================================================
-- 4. TABLE : course_assignments (Blocs Devoir)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_assignments (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             TEXT NOT NULL DEFAULT '',
  course_id             TEXT NOT NULL,
  lesson_id             TEXT,
  instructor_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Informations & consignes
  title                 TEXT NOT NULL,
  subtitle              TEXT DEFAULT '',
  due_date_iso          TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  max_score             NUMERIC(6,2) NOT NULL DEFAULT 20 CHECK (max_score > 0),
  submission_mode       TEXT NOT NULL DEFAULT 'text_and_file' CHECK (
                          submission_mode IN ('text_only', 'file_only', 'text_and_file', 'link_only')
                        ),
  allow_late_submission BOOLEAN NOT NULL DEFAULT TRUE,
  instructions_html     TEXT NOT NULL DEFAULT '',

  -- Medias & fichiers ressources
  explainer_video_url   TEXT,
  slides_embed_url      TEXT,
  images                JSONB NOT NULL DEFAULT '[]'::jsonb,
  resources             JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- Theme personnalise
  theme                 JSONB NOT NULL DEFAULT '{
                          "presetId": "royal_blue",
                          "primaryColor": "#1E3A8A",
                          "secondaryColor": "#2563EB",
                          "accentColor": "#60A5FA",
                          "backgroundColor": "#F7F8FC",
                          "cardBgColor": "#FFFFFF",
                          "gradientAngle": 135,
                          "animationStyle": "dynamic",
                          "enableTitleGradient": true,
                          "enableImageHoverZoom": true
                        }'::jsonb,

  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assignments_tenant ON public.course_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignments_course ON public.course_assignments(course_id);
CREATE INDEX IF NOT EXISTS idx_assignments_instructor ON public.course_assignments(instructor_id);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON public.course_assignments(due_date_iso);

DROP TRIGGER IF EXISTS trg_assignments_updated_at ON public.course_assignments;
CREATE TRIGGER trg_assignments_updated_at
  BEFORE UPDATE ON public.course_assignments
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ============================================================================
-- 5. TABLE : course_assignment_submissions (Remises & corrections eleves)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.course_assignment_submissions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id       UUID NOT NULL REFERENCES public.course_assignments(id) ON DELETE CASCADE,
  student_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Contenu remis par l'eleve
  text_response_html  TEXT DEFAULT '',
  external_link       TEXT,
  attached_files      JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{name, path, url, size, mimeType}]

  -- Statut & evaluation
  status              TEXT NOT NULL DEFAULT 'submitted' CHECK (
                        status IN ('draft', 'submitted', 'late', 'graded', 'returned')
                      ),
  is_late             BOOLEAN NOT NULL DEFAULT FALSE,
  score               NUMERIC(6,2) CHECK (score IS NULL OR score >= 0),
  instructor_feedback TEXT,
  graded_by           UUID REFERENCES auth.users(id),
  graded_at           TIMESTAMPTZ,

  submitted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT uq_assignment_submission_student UNIQUE (assignment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_submissions_assignment ON public.course_assignment_submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON public.course_assignment_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON public.course_assignment_submissions(status);

DROP TRIGGER IF EXISTS trg_submissions_updated_at ON public.course_assignment_submissions;
CREATE TRIGGER trg_submissions_updated_at
  BEFORE UPDATE ON public.course_assignment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Verification automatique de la date limite lors de la remise
CREATE OR REPLACE FUNCTION public.check_assignment_lateness()
RETURNS TRIGGER AS $$
DECLARE
  v_due_date TIMESTAMPTZ;
  v_allow_late BOOLEAN;
BEGIN
  SELECT due_date_iso, allow_late_submission
    INTO v_due_date, v_allow_late
  FROM public.course_assignments
  WHERE id = NEW.assignment_id;

  IF NEW.status IN ('submitted', 'late') AND NOW() > v_due_date THEN
    IF NOT v_allow_late THEN
      RAISE EXCEPTION 'La date limite de remise pour ce devoir est depassee.';
    END IF;
    NEW.is_late := TRUE;
    NEW.status := 'late';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_check_assignment_lateness ON public.course_assignment_submissions;
CREATE TRIGGER trg_check_assignment_lateness
  BEFORE INSERT OR UPDATE OF status, text_response_html, attached_files, external_link
  ON public.course_assignment_submissions
  FOR EACH ROW EXECUTE FUNCTION public.check_assignment_lateness();

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS) - SUPABASE (IDEMPOTENT)
-- ============================================================================
ALTER TABLE public.course_live_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_live_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_assignment_submissions ENABLE ROW LEVEL SECURITY;

-- Policies : course_live_blocks
DROP POLICY IF EXISTS "Formateurs gerent leurs blocs live" ON public.course_live_blocks;
CREATE POLICY "Formateurs gerent leurs blocs live"
  ON public.course_live_blocks
  FOR ALL
  TO authenticated
  USING (auth.uid() = instructor_id)
  WITH CHECK (auth.uid() = instructor_id);

DROP POLICY IF EXISTS "Utilisateurs connectes lisent les blocs live" ON public.course_live_blocks;
CREATE POLICY "Utilisateurs connectes lisent les blocs live"
  ON public.course_live_blocks
  FOR SELECT
  TO authenticated
  USING (TRUE);

-- Policies : course_live_bookings
DROP POLICY IF EXISTS "Eleves gerent leurs propres reservations live" ON public.course_live_bookings;
CREATE POLICY "Eleves gerent leurs propres reservations live"
  ON public.course_live_bookings
  FOR ALL
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Formateurs consultent les inscrits de leurs lives" ON public.course_live_bookings;
CREATE POLICY "Formateurs consultent les inscrits de leurs lives"
  ON public.course_live_bookings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.course_live_blocks b
      WHERE b.id = live_block_id AND b.instructor_id = auth.uid()
    )
  );

-- Policies : course_assignments
DROP POLICY IF EXISTS "Formateurs gerent leurs devoirs" ON public.course_assignments;
CREATE POLICY "Formateurs gerent leurs devoirs"
  ON public.course_assignments
  FOR ALL
  TO authenticated
  USING (auth.uid() = instructor_id)
  WITH CHECK (auth.uid() = instructor_id);

DROP POLICY IF EXISTS "Utilisateurs connectes lisent les devoirs" ON public.course_assignments;
CREATE POLICY "Utilisateurs connectes lisent les devoirs"
  ON public.course_assignments
  FOR SELECT
  TO authenticated
  USING (TRUE);

-- Policies : course_assignment_submissions
DROP POLICY IF EXISTS "Eleves gerent leurs propres remises" ON public.course_assignment_submissions;
CREATE POLICY "Eleves gerent leurs propres remises"
  ON public.course_assignment_submissions
  FOR ALL
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Formateurs consultent et corrigent les remises de leurs devoirs" ON public.course_assignment_submissions;
CREATE POLICY "Formateurs consultent et corrigent les remises de leurs devoirs"
  ON public.course_assignment_submissions
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.course_assignments a
      WHERE a.id = assignment_id AND a.instructor_id = auth.uid()
    )
  );

-- ==============================================================================
-- PLR / Packs de Formation & Marque Blanche — Phases 2, 3 & 4
-- Fichier : supabase/migrations/20261213000001_plr_media_enrollments_and_updates.sql
--
-- Contenu (100 % additif, aucune table existante modifiée) :
--   * plr_media_assets       : registre médias + comptage de références (Copy-on-Write S3)
--   * plr_enrollments        : accès étudiant (achat, abonnement expires_at, cadeau)
--   * plr_gift_codes         : codes/liens « cours cadeau »
--   * plr_lesson_progress    : progression par leçon (calcul % et certificat)
--   * plr_lesson_comments    : commentaires / Q&R par leçon
--   * plr_certificates       : certificats vérifiables (numéro unique)
--   * RPC : plr_replace_lesson_media, plr_grant_enrollment, plr_grant_license_from_payment,
--           plr_create_gift_code, plr_redeem_gift_code, plr_issue_certificate,
--           plr_apply_pack_update
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 1. Registre des médias (Copy-on-Write + comptage de références S3)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plr_media_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    provider TEXT NOT NULL DEFAULT 's3'
        CHECK (provider IN ('s3', 'r2', 'youtube', 'vimeo', 'external')),
    storage_key TEXT NOT NULL,
    mime_type TEXT NULL,
    size_bytes BIGINT NULL CHECK (size_bytes IS NULL OR size_bytes >= 0),
    is_shared BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'confirmed', 'deleted')),
    ref_count INTEGER NOT NULL DEFAULT 0 CHECK (ref_count >= 0),
    created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    confirmed_at TIMESTAMPTZ NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_plr_media_provider_key
    ON public.plr_media_assets (provider, storage_key) WHERE status <> 'deleted';
CREATE INDEX IF NOT EXISTS idx_plr_media_pending
    ON public.plr_media_assets (status, created_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_plr_media_owner
    ON public.plr_media_assets (owner_tenant_id);

-- Lien FK optionnel depuis plr_lessons.media_asset_id
ALTER TABLE public.plr_lessons
    DROP CONSTRAINT IF EXISTS fk_plr_lessons_media_asset;
ALTER TABLE public.plr_lessons
    ADD CONSTRAINT fk_plr_lessons_media_asset
    FOREIGN KEY (media_asset_id) REFERENCES public.plr_media_assets(id) ON DELETE SET NULL;

-- Comptage de références automatique sur INSERT/DELETE de plr_lessons
CREATE OR REPLACE FUNCTION public.plr_sync_media_refcount()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.media_asset_id IS NOT NULL THEN
            UPDATE public.plr_media_assets
            SET ref_count = ref_count + 1,
                status = CASE WHEN status = 'pending' THEN 'confirmed' ELSE status END,
                confirmed_at = COALESCE(confirmed_at, NOW())
            WHERE id = NEW.media_asset_id;
        END IF;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.media_asset_id IS NOT NULL THEN
            UPDATE public.plr_media_assets
            SET ref_count = GREATEST(0, ref_count - 1)
            WHERE id = OLD.media_asset_id;
        END IF;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_plr_lessons_media_refcount ON public.plr_lessons;
CREATE TRIGGER trg_plr_lessons_media_refcount
    AFTER INSERT OR DELETE ON public.plr_lessons
    FOR EACH ROW EXECUTE FUNCTION public.plr_sync_media_refcount();

-- ------------------------------------------------------------------------------
-- 2. Inscriptions étudiantes PLR (achat unique, abonnement, cadeau)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plr_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    student_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    student_id TEXT NOT NULL,
    student_name TEXT NOT NULL DEFAULT 'Étudiant',
    student_email TEXT NULL,
    student_phone TEXT NULL,
    pricing_model TEXT NOT NULL DEFAULT 'lifetime'
        CHECK (pricing_model IN ('lifetime', 'subscription', 'gift', 'free')),
    billing_interval TEXT NULL CHECK (billing_interval IN ('day', 'week', 'month', 'year')),
    expires_at TIMESTAMPTZ NULL,
    auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
    last_renewed_at TIMESTAMPTZ NULL,
    payment_ref TEXT NULL,
    gift_code_id UUID NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'revoked')),
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_plr_enrollment_course_student UNIQUE (course_id, student_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_plr_enrollment_payment_ref
    ON public.plr_enrollments (payment_ref) WHERE payment_ref IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_plr_enrollments_tenant ON public.plr_enrollments (tenant_id);
CREATE INDEX IF NOT EXISTS idx_plr_enrollments_student ON public.plr_enrollments (student_id, course_id);
CREATE INDEX IF NOT EXISTS idx_plr_enrollments_user ON public.plr_enrollments (student_user_id) WHERE student_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_plr_enrollments_expiry ON public.plr_enrollments (expires_at) WHERE expires_at IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 3. Codes « Cours Cadeaux »
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plr_gift_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE,
    recipient_note TEXT NULL,
    max_uses INTEGER NOT NULL DEFAULT 1 CHECK (max_uses >= 1),
    uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
    expires_at TIMESTAMPTZ NULL,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_plr_gift_codes_course ON public.plr_gift_codes (course_id);
CREATE INDEX IF NOT EXISTS idx_plr_gift_codes_tenant ON public.plr_gift_codes (tenant_id);

ALTER TABLE public.plr_enrollments
    DROP CONSTRAINT IF EXISTS fk_plr_enrollment_gift_code;
ALTER TABLE public.plr_enrollments
    ADD CONSTRAINT fk_plr_enrollment_gift_code
    FOREIGN KEY (gift_code_id) REFERENCES public.plr_gift_codes(id) ON DELETE SET NULL;

-- ------------------------------------------------------------------------------
-- 4. Progression, Commentaires & Certificats
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plr_lesson_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    enrollment_id UUID NOT NULL REFERENCES public.plr_enrollments(id) ON DELETE CASCADE,
    lesson_id UUID NOT NULL REFERENCES public.plr_lessons(id) ON DELETE CASCADE,
    completed BOOLEAN NOT NULL DEFAULT TRUE,
    watch_seconds INTEGER NOT NULL DEFAULT 0 CHECK (watch_seconds >= 0),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_plr_progress_enrollment_lesson UNIQUE (enrollment_id, lesson_id)
);
CREATE INDEX IF NOT EXISTS idx_plr_progress_enrollment ON public.plr_lesson_progress (enrollment_id);

CREATE TABLE IF NOT EXISTS public.plr_lesson_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    lesson_id UUID NOT NULL REFERENCES public.plr_lessons(id) ON DELETE CASCADE,
    author_id TEXT NOT NULL,
    author_name TEXT NOT NULL DEFAULT 'Étudiant',
    author_role TEXT NOT NULL DEFAULT 'student' CHECK (author_role IN ('student', 'instructor')),
    body TEXT NOT NULL CHECK (length(trim(body)) > 0 AND length(body) <= 2000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_plr_comments_lesson ON public.plr_lesson_comments (lesson_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.plr_certificates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    enrollment_id UUID NOT NULL UNIQUE REFERENCES public.plr_enrollments(id) ON DELETE CASCADE,
    certificate_number TEXT NOT NULL UNIQUE,
    student_name TEXT NOT NULL,
    course_title TEXT NOT NULL,
    store_name TEXT NULL,
    issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_plr_certificates_tenant ON public.plr_certificates (tenant_id);

-- Triggers updated_at
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['plr_media_assets', 'plr_enrollments', 'plr_lesson_progress']
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_touch ON public.%1$s', t);
        EXECUTE format(
            'CREATE TRIGGER trg_%1$s_touch BEFORE UPDATE ON public.%1$s FOR EACH ROW EXECUTE FUNCTION public.plr_touch_updated_at()',
            t
        );
    END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 5. RLS (FORCE sur toutes les tables)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'plr_media_assets', 'plr_enrollments', 'plr_gift_codes',
        'plr_lesson_progress', 'plr_lesson_comments', 'plr_certificates'
    ]
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
        EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_service_role_all', t);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true)',
            t || '_service_role_all', t
        );
    END LOOP;
END $$;

DROP POLICY IF EXISTS plr_media_assets_manage ON public.plr_media_assets;
CREATE POLICY plr_media_assets_manage ON public.plr_media_assets FOR SELECT TO authenticated
    USING (public.plr_can_manage_tenant(owner_tenant_id));

DROP POLICY IF EXISTS plr_enrollments_select ON public.plr_enrollments;
CREATE POLICY plr_enrollments_select ON public.plr_enrollments FOR SELECT TO authenticated
    USING (student_user_id = auth.uid() OR public.plr_can_manage_tenant(tenant_id));

DROP POLICY IF EXISTS plr_gift_codes_select ON public.plr_gift_codes;
CREATE POLICY plr_gift_codes_select ON public.plr_gift_codes FOR SELECT TO authenticated
    USING (public.plr_can_manage_tenant(tenant_id));

DROP POLICY IF EXISTS plr_lesson_progress_select ON public.plr_lesson_progress;
CREATE POLICY plr_lesson_progress_select ON public.plr_lesson_progress FOR SELECT TO authenticated
    USING (EXISTS (
        SELECT 1 FROM public.plr_enrollments e
        WHERE e.id = enrollment_id AND (e.student_user_id = auth.uid() OR public.plr_can_manage_tenant(e.tenant_id))
    ));

DROP POLICY IF EXISTS plr_lesson_comments_select ON public.plr_lesson_comments;
CREATE POLICY plr_lesson_comments_select ON public.plr_lesson_comments FOR SELECT TO authenticated
    USING (
        public.plr_can_manage_tenant(tenant_id)
        OR EXISTS (
            SELECT 1 FROM public.plr_enrollments e
            WHERE e.course_id = plr_lesson_comments.course_id
              AND e.student_user_id = auth.uid()
              AND e.status = 'active'
              AND (e.expires_at IS NULL OR e.expires_at > NOW())
        )
    );

DROP POLICY IF EXISTS plr_certificates_select ON public.plr_certificates;
CREATE POLICY plr_certificates_select ON public.plr_certificates FOR SELECT TO authenticated
    USING (
        public.plr_can_manage_tenant(tenant_id)
        OR EXISTS (
            SELECT 1 FROM public.plr_enrollments e
            WHERE e.id = enrollment_id AND e.student_user_id = auth.uid()
        )
    );

GRANT SELECT ON public.plr_media_assets, public.plr_enrollments, public.plr_gift_codes,
    public.plr_lesson_progress, public.plr_lesson_comments, public.plr_certificates TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. RPC Sécurisées
-- ------------------------------------------------------------------------------

-- 6.1 Copy-on-Write : remplace la vidéo d'une leçon avec comptage de références atomique.
--     Retourne `should_delete_s3 = true` UNIQUEMENT si l'ancien asset a ref_count = 0,
--     n'est pas partagé (is_shared = false) et ne vit pas sous `shared/`.
CREATE OR REPLACE FUNCTION public.plr_replace_lesson_media(
    p_lesson_id UUID,
    p_new_provider TEXT,
    p_new_ref TEXT,
    p_new_asset_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_lesson public.plr_lessons%ROWTYPE;
    v_old_asset public.plr_media_assets%ROWTYPE;
    v_should_delete BOOLEAN := FALSE;
    v_old_key TEXT := NULL;
BEGIN
    SELECT * INTO v_lesson FROM public.plr_lessons WHERE id = p_lesson_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'LESSON_NOT_FOUND'; END IF;

    -- Autorisé pour service_role (backend) ou gérant authentifié du tenant
    IF auth.uid() IS NOT NULL AND NOT public.plr_can_manage_tenant(v_lesson.tenant_id) THEN
        RAISE EXCEPTION 'FORBIDDEN';
    END IF;

    IF p_new_asset_id IS NOT NULL THEN
        UPDATE public.plr_media_assets
        SET status = 'confirmed',
            confirmed_at = COALESCE(confirmed_at, NOW()),
            ref_count = ref_count + 1
        WHERE id = p_new_asset_id
          AND owner_tenant_id = v_lesson.tenant_id;
        IF NOT FOUND THEN RAISE EXCEPTION 'MEDIA_ASSET_NOT_FOUND'; END IF;
    END IF;

    UPDATE public.plr_lessons
    SET media_provider = p_new_provider,
        media_ref = p_new_ref,
        media_asset_id = p_new_asset_id,
        is_customized = TRUE
    WHERE id = p_lesson_id;

    IF v_lesson.media_asset_id IS NOT NULL AND v_lesson.media_asset_id IS DISTINCT FROM p_new_asset_id THEN
        UPDATE public.plr_media_assets
        SET ref_count = GREATEST(0, ref_count - 1)
        WHERE id = v_lesson.media_asset_id
        RETURNING * INTO v_old_asset;

        IF FOUND
           AND v_old_asset.ref_count = 0
           AND v_old_asset.is_shared = FALSE
           AND v_old_asset.provider = 's3'
           AND v_old_asset.storage_key NOT LIKE 'shared/%' THEN
            v_should_delete := TRUE;
            v_old_key := v_old_asset.storage_key;
            UPDATE public.plr_media_assets SET status = 'deleted' WHERE id = v_old_asset.id;
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', TRUE,
        'lesson_id', p_lesson_id,
        'old_asset_id', v_lesson.media_asset_id,
        'old_storage_key', v_old_key,
        'should_delete_s3', v_should_delete
    );
END;
$$;

-- 6.2 Accorder / renouveler un accès étudiant (idempotent sur payment_ref)
CREATE OR REPLACE FUNCTION public.plr_grant_enrollment(
    p_course_id UUID,
    p_student_id TEXT,
    p_student_user_id UUID DEFAULT NULL,
    p_student_name TEXT DEFAULT 'Étudiant',
    p_student_email TEXT DEFAULT NULL,
    p_student_phone TEXT DEFAULT NULL,
    p_pricing_model TEXT DEFAULT 'lifetime',
    p_billing_interval TEXT DEFAULT NULL,
    p_payment_ref TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_course public.plr_courses%ROWTYPE;
    v_existing public.plr_enrollments%ROWTYPE;
    v_new_expiry TIMESTAMPTZ := NULL;
    v_base TIMESTAMPTZ;
    v_enrollment_id UUID;
BEGIN
    SELECT * INTO v_course FROM public.plr_courses WHERE id = p_course_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'COURSE_NOT_FOUND'; END IF;

    -- Idempotence stricte sur payment_ref
    IF p_payment_ref IS NOT NULL AND trim(p_payment_ref) <> '' THEN
        SELECT * INTO v_existing FROM public.plr_enrollments WHERE payment_ref = trim(p_payment_ref);
        IF FOUND THEN
            RETURN jsonb_build_object(
                'success', TRUE, 'already_processed', TRUE,
                'enrollment_id', v_existing.id, 'expires_at', v_existing.expires_at
            );
        END IF;
    END IF;

    SELECT * INTO v_existing FROM public.plr_enrollments
    WHERE course_id = p_course_id AND student_id = p_student_id FOR UPDATE;

    IF p_pricing_model = 'subscription' THEN
        v_base := GREATEST(NOW(), COALESCE(v_existing.expires_at, NOW()));
        v_new_expiry := CASE COALESCE(p_billing_interval, v_course.billing_interval, 'month')
            WHEN 'day' THEN v_base + INTERVAL '1 day'
            WHEN 'week' THEN v_base + INTERVAL '7 days'
            WHEN 'year' THEN v_base + INTERVAL '365 days'
            ELSE v_base + INTERVAL '30 days'
        END;
    END IF;

    IF FOUND THEN
        UPDATE public.plr_enrollments
        SET status = 'active',
            student_user_id = COALESCE(p_student_user_id, student_user_id),
            student_name = COALESCE(NULLIF(trim(p_student_name), ''), student_name),
            student_email = COALESCE(NULLIF(trim(p_student_email), ''), student_email),
            student_phone = COALESCE(NULLIF(trim(p_student_phone), ''), student_phone),
            pricing_model = p_pricing_model,
            billing_interval = COALESCE(p_billing_interval, billing_interval),
            expires_at = CASE WHEN p_pricing_model = 'lifetime' THEN NULL ELSE COALESCE(v_new_expiry, expires_at) END,
            last_renewed_at = NOW(),
            payment_ref = COALESCE(NULLIF(trim(p_payment_ref), ''), payment_ref)
        WHERE id = v_existing.id
        RETURNING id INTO v_enrollment_id;
    ELSE
        INSERT INTO public.plr_enrollments (
            tenant_id, course_id, student_user_id, student_id, student_name, student_email,
            student_phone, pricing_model, billing_interval, expires_at, payment_ref, status
        )
        VALUES (
            v_course.tenant_id, p_course_id, p_student_user_id, p_student_id,
            COALESCE(NULLIF(trim(p_student_name), ''), 'Étudiant'),
            NULLIF(trim(p_student_email), ''), NULLIF(trim(p_student_phone), ''),
            p_pricing_model, p_billing_interval, v_new_expiry, NULLIF(trim(p_payment_ref), ''), 'active'
        )
        RETURNING id INTO v_enrollment_id;
    END IF;

    RETURN jsonb_build_object(
        'success', TRUE, 'already_processed', FALSE,
        'enrollment_id', v_enrollment_id, 'expires_at', v_new_expiry
    );
END;
$$;

-- 6.3 Licence depuis paiement Mobile Money (service_role / webhook idempotent)
CREATE OR REPLACE FUNCTION public.plr_grant_license_from_payment(
    p_pack_id UUID,
    p_tenant_id UUID,
    p_payment_ref TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_existing UUID;
    v_license_id UUID;
BEGIN
    IF p_payment_ref IS NULL OR trim(p_payment_ref) = '' THEN
        RAISE EXCEPTION 'PAYMENT_REF_REQUIRED';
    END IF;

    SELECT id INTO v_existing FROM public.plr_pack_licenses WHERE payment_ref = trim(p_payment_ref);
    IF FOUND THEN
        RETURN jsonb_build_object('success', TRUE, 'already_processed', TRUE, 'license_id', v_existing);
    END IF;

    INSERT INTO public.plr_pack_licenses (pack_id, tenant_id, source, payment_ref, status)
    VALUES (p_pack_id, p_tenant_id, 'purchase', trim(p_payment_ref), 'active')
    ON CONFLICT (pack_id, tenant_id) DO UPDATE
        SET status = 'active',
            payment_ref = COALESCE(public.plr_pack_licenses.payment_ref, EXCLUDED.payment_ref)
    RETURNING id INTO v_license_id;

    RETURN jsonb_build_object('success', TRUE, 'already_processed', FALSE, 'license_id', v_license_id);
END;
$$;

-- 6.4 Créer et utiliser un code « Cours Cadeau »
CREATE OR REPLACE FUNCTION public.plr_create_gift_code(
    p_course_id UUID,
    p_max_uses INTEGER DEFAULT 1,
    p_expires_at TIMESTAMPTZ DEFAULT NULL,
    p_recipient_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_course public.plr_courses%ROWTYPE;
    v_code TEXT;
    v_id UUID;
BEGIN
    SELECT * INTO v_course FROM public.plr_courses WHERE id = p_course_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'COURSE_NOT_FOUND'; END IF;
    IF auth.uid() IS NOT NULL AND NOT public.plr_can_manage_tenant(v_course.tenant_id) THEN
        RAISE EXCEPTION 'FORBIDDEN';
    END IF;

    v_code := 'GIFT-' || upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8));

    INSERT INTO public.plr_gift_codes (
        tenant_id, course_id, code, recipient_note, max_uses, expires_at, created_by
    )
    VALUES (
        v_course.tenant_id, p_course_id, v_code, p_recipient_note,
        GREATEST(1, COALESCE(p_max_uses, 1)), p_expires_at, auth.uid()
    )
    RETURNING id INTO v_id;

    RETURN jsonb_build_object('success', TRUE, 'id', v_id, 'code', v_code);
END;
$$;

CREATE OR REPLACE FUNCTION public.plr_redeem_gift_code(
    p_code TEXT,
    p_student_id TEXT,
    p_student_user_id UUID DEFAULT NULL,
    p_student_name TEXT DEFAULT 'Étudiant',
    p_student_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_gift public.plr_gift_codes%ROWTYPE;
    v_enr_id UUID;
BEGIN
    SELECT * INTO v_gift FROM public.plr_gift_codes
    WHERE code = upper(trim(p_code)) FOR UPDATE;
    IF NOT FOUND OR v_gift.is_revoked THEN RAISE EXCEPTION 'GIFT_INVALID'; END IF;
    IF v_gift.expires_at IS NOT NULL AND v_gift.expires_at < NOW() THEN RAISE EXCEPTION 'GIFT_EXPIRED'; END IF;

    SELECT id INTO v_enr_id FROM public.plr_enrollments
    WHERE course_id = v_gift.course_id AND student_id = p_student_id AND status = 'active';
    IF FOUND THEN
        RETURN jsonb_build_object('success', TRUE, 'already_enrolled', TRUE, 'course_id', v_gift.course_id, 'enrollment_id', v_enr_id);
    END IF;

    IF v_gift.uses_count >= v_gift.max_uses THEN RAISE EXCEPTION 'GIFT_EXHAUSTED'; END IF;

    INSERT INTO public.plr_enrollments (
        tenant_id, course_id, student_user_id, student_id, student_name, student_email,
        pricing_model, gift_code_id, status
    )
    VALUES (
        v_gift.tenant_id, v_gift.course_id, p_student_user_id, p_student_id,
        COALESCE(NULLIF(trim(p_student_name), ''), 'Étudiant'),
        NULLIF(trim(p_student_email), ''), 'gift', v_gift.id, 'active'
    )
    RETURNING id INTO v_enr_id;

    UPDATE public.plr_gift_codes SET uses_count = uses_count + 1 WHERE id = v_gift.id;

    RETURN jsonb_build_object('success', TRUE, 'already_enrolled', FALSE, 'course_id', v_gift.course_id, 'enrollment_id', v_enr_id);
END;
$$;

-- 6.5 Émettre un certificat vérifiable (100 % des leçons des modules actifs terminées)
CREATE OR REPLACE FUNCTION public.plr_issue_certificate(p_enrollment_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_enr public.plr_enrollments%ROWTYPE;
    v_course public.plr_courses%ROWTYPE;
    v_existing public.plr_certificates%ROWTYPE;
    v_total INTEGER;
    v_done INTEGER;
    v_store TEXT;
    v_cert_num TEXT;
BEGIN
    SELECT * INTO v_enr FROM public.plr_enrollments WHERE id = p_enrollment_id;
    IF NOT FOUND OR v_enr.status <> 'active' THEN RAISE EXCEPTION 'ENROLLMENT_NOT_FOUND'; END IF;

    SELECT * INTO v_course FROM public.plr_courses WHERE id = v_enr.course_id;
    IF NOT FOUND OR NOT v_course.certificate_enabled THEN RAISE EXCEPTION 'CERTIFICATE_DISABLED'; END IF;

    SELECT * INTO v_existing FROM public.plr_certificates WHERE enrollment_id = p_enrollment_id;
    IF FOUND THEN
        RETURN jsonb_build_object(
            'success', TRUE, 'certificate_number', v_existing.certificate_number,
            'student_name', v_existing.student_name, 'course_title', v_existing.course_title,
            'store_name', v_existing.store_name, 'issued_at', v_existing.issued_at
        );
    END IF;

    SELECT count(*) INTO v_total
    FROM public.plr_lessons l
    JOIN public.plr_modules m ON m.id = l.module_id
    WHERE l.course_id = v_enr.course_id AND m.is_active = TRUE;

    SELECT count(*) INTO v_done
    FROM public.plr_lesson_progress p
    JOIN public.plr_lessons l ON l.id = p.lesson_id
    JOIN public.plr_modules m ON m.id = l.module_id
    WHERE p.enrollment_id = p_enrollment_id AND p.completed = TRUE AND m.is_active = TRUE;

    IF v_total = 0 OR v_done < v_total THEN
        RAISE EXCEPTION 'COURSE_NOT_COMPLETED';
    END IF;

    SELECT name INTO v_store FROM public.tenants WHERE id = v_enr.tenant_id;
    v_cert_num := 'NANA-CERT-' || to_char(NOW(), 'YYYYMMDD') || '-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));

    INSERT INTO public.plr_certificates (
        tenant_id, course_id, enrollment_id, certificate_number, student_name, course_title, store_name
    )
    VALUES (
        v_enr.tenant_id, v_enr.course_id, p_enrollment_id, v_cert_num,
        v_enr.student_name, v_course.title, v_store
    )
    RETURNING * INTO v_existing;

    RETURN jsonb_build_object(
        'success', TRUE, 'certificate_number', v_existing.certificate_number,
        'student_name', v_existing.student_name, 'course_title', v_existing.course_title,
        'store_name', v_existing.store_name, 'issued_at', v_existing.issued_at
    );
END;
$$;

-- 6.6 Mise à jour sur demande d'un pack installé (si l'auteur a activé allow_updates)
CREATE OR REPLACE FUNCTION public.plr_apply_pack_update(
    p_install_id UUID,
    p_overwrite_customized BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_install public.plr_pack_installs%ROWTYPE;
    v_pack public.plr_packs%ROWTYPE;
    v_src_course RECORD;
    v_src_module RECORD;
    v_src_lesson RECORD;
    v_dst_course UUID;
    v_dst_module UUID;
    v_added_modules INTEGER := 0;
    v_added_lessons INTEGER := 0;
    v_updated_lessons INTEGER := 0;
BEGIN
    SELECT * INTO v_install FROM public.plr_pack_installs WHERE id = p_install_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'INSTALL_NOT_FOUND'; END IF;
    IF auth.uid() IS NOT NULL AND NOT public.plr_can_manage_tenant(v_install.tenant_id) THEN
        RAISE EXCEPTION 'FORBIDDEN';
    END IF;

    SELECT * INTO v_pack FROM public.plr_packs WHERE id = v_install.pack_id;
    IF NOT FOUND OR NOT v_pack.allow_updates THEN RAISE EXCEPTION 'UPDATES_NOT_ALLOWED'; END IF;
    IF v_pack.version <= v_install.installed_version THEN
        RETURN jsonb_build_object('success', TRUE, 'up_to_date', TRUE, 'version', v_install.installed_version);
    END IF;

    FOR v_src_course IN SELECT * FROM public.plr_courses WHERE pack_id = v_pack.id ORDER BY position LOOP
        SELECT id INTO v_dst_course FROM public.plr_courses
        WHERE install_id = p_install_id AND source_course_id = v_src_course.id;

        IF NOT FOUND THEN
            INSERT INTO public.plr_courses (
                tenant_id, install_id, source_course_id, title, description, thumbnail_url, logo_url,
                branding, pricing_model, billing_interval, price, certificate_enabled, is_published, position
            ) VALUES (
                v_install.tenant_id, p_install_id, v_src_course.id, v_src_course.title, v_src_course.description,
                v_src_course.thumbnail_url, v_src_course.logo_url, v_src_course.branding,
                v_src_course.pricing_model, v_src_course.billing_interval, v_src_course.price,
                v_src_course.certificate_enabled, FALSE, v_src_course.position
            ) RETURNING id INTO v_dst_course;
        END IF;

        FOR v_src_module IN SELECT * FROM public.plr_modules WHERE course_id = v_src_course.id ORDER BY position LOOP
            SELECT id INTO v_dst_module FROM public.plr_modules
            WHERE course_id = v_dst_course AND source_module_id = v_src_module.id;

            IF NOT FOUND THEN
                INSERT INTO public.plr_modules (
                    tenant_id, course_id, source_module_id, title, description, position, is_active, drip_delay_days
                ) VALUES (
                    v_install.tenant_id, v_dst_course, v_src_module.id, v_src_module.title, v_src_module.description,
                    v_src_module.position, FALSE, v_src_module.drip_delay_days
                ) RETURNING id INTO v_dst_module;
                v_added_modules := v_added_modules + 1;
            END IF;

            FOR v_src_lesson IN SELECT * FROM public.plr_lessons WHERE module_id = v_src_module.id ORDER BY position LOOP
                IF EXISTS (SELECT 1 FROM public.plr_lessons WHERE module_id = v_dst_module AND source_lesson_id = v_src_lesson.id) THEN
                    UPDATE public.plr_lessons
                    SET title = v_src_lesson.title,
                        content_blocks = v_src_lesson.content_blocks,
                        attachments = v_src_lesson.attachments,
                        position = v_src_lesson.position
                    WHERE module_id = v_dst_module
                      AND source_lesson_id = v_src_lesson.id
                      AND (is_customized = FALSE OR p_overwrite_customized = TRUE);
                    IF FOUND THEN v_updated_lessons := v_updated_lessons + 1; END IF;
                ELSE
                    INSERT INTO public.plr_lessons (
                        tenant_id, course_id, module_id, source_lesson_id, title, content_blocks,
                        media_provider, media_ref, media_asset_id, attachments, position,
                        is_free_preview, drip_delay_days, is_customized
                    ) VALUES (
                        v_install.tenant_id, v_dst_course, v_dst_module, v_src_lesson.id, v_src_lesson.title,
                        v_src_lesson.content_blocks, v_src_lesson.media_provider, v_src_lesson.media_ref,
                        v_src_lesson.media_asset_id, v_src_lesson.attachments, v_src_lesson.position,
                        v_src_lesson.is_free_preview, v_src_lesson.drip_delay_days, FALSE
                    );
                    v_added_lessons := v_added_lessons + 1;
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;

    UPDATE public.plr_pack_installs SET installed_version = v_pack.version WHERE id = p_install_id;

    RETURN jsonb_build_object(
        'success', TRUE, 'up_to_date', FALSE, 'version', v_pack.version,
        'added_modules', v_added_modules, 'added_lessons', v_added_lessons,
        'updated_lessons', v_updated_lessons
    );
END;
$$;

-- Privilèges
REVOKE ALL ON FUNCTION public.plr_sync_media_refcount() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.plr_replace_lesson_media(UUID, TEXT, TEXT, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_grant_enrollment(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.plr_grant_license_from_payment(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.plr_create_gift_code(UUID, INTEGER, TIMESTAMPTZ, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_redeem_gift_code(TEXT, TEXT, UUID, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_issue_certificate(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_apply_pack_update(UUID, BOOLEAN) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.plr_replace_lesson_media(UUID, TEXT, TEXT, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plr_grant_enrollment(UUID, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.plr_grant_license_from_payment(UUID, UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.plr_create_gift_code(UUID, INTEGER, TIMESTAMPTZ, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plr_redeem_gift_code(TEXT, TEXT, UUID, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plr_issue_certificate(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plr_apply_pack_update(UUID, BOOLEAN) TO authenticated, service_role;

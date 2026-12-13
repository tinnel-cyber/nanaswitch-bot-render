-- ==============================================================================
-- PLR / Packs de Formation & Marque Blanche — Phase 1 (fondations, sans vidéo S3)
-- Fichier : supabase/migrations/20261213000000_plr_packs_foundation.sql
--
-- Principes :
--   * 100 % additif : aucune table existante (courses, lessons, enrollments, wallets…)
--     n'est modifiée. Modèle PLR séparé, préfixe `plr_`.
--   * tenant_id = UUID (FK public.tenants).
--   * RLS activée + FORCE sur toutes les tables ; les écritures sensibles
--     (licences, installations, liens de partage) passent par des RPC SECURITY DEFINER.
--   * Le NaNa Wallet est hors périmètre : aucune permission financière n'est
--     jamais accordée par `plr_can_manage_tenant`.
--   * Le clonage ne copie AUCUN fichier : media_provider / media_ref sont recopiés
--     (pointeur), la vidéo reste stockée une seule fois.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------------------------
-- 0. Fonctions utilitaires
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.plr_touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.plr_is_platform_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_res BOOLEAN := FALSE;
BEGIN
    IF to_regprocedure('public.nana_rls_is_super_admin()') IS NOT NULL THEN
        EXECUTE 'SELECT public.nana_rls_is_super_admin()' INTO v_res;
    END IF;
    RETURN COALESCE(v_res, FALSE);
END;
$$;

-- Droit de gérer les packs d'une boutique : propriétaire, admin du tenant,
-- ou gestionnaire délégué (store_collaborators) AYANT reçu explicitement la
-- permission `can_manage_packs`. Les permissions financières sont toujours refusées.
CREATE OR REPLACE FUNCTION public.plr_can_manage_tenant(
    p_tenant_id UUID,
    p_permission TEXT DEFAULT 'can_manage_packs'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
BEGIN
    IF v_uid IS NULL OR p_tenant_id IS NULL THEN
        RETURN FALSE;
    END IF;

    IF p_permission IN ('can_access_wallet', 'can_withdraw_funds', 'can_delete_store') THEN
        RETURN FALSE;
    END IF;

    IF EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = p_tenant_id AND t.owner_id = v_uid) THEN
        RETURN TRUE;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.tenant_members m
        WHERE m.tenant_id = p_tenant_id AND m.user_id = v_uid AND m.role IN ('owner', 'admin')
    ) THEN
        RETURN TRUE;
    END IF;

    IF EXISTS (
        SELECT 1 FROM public.store_collaborators sc
        WHERE sc.tenant_id = p_tenant_id::TEXT
          AND sc.manager_user_id = v_uid
          AND sc.status = 'active'
          AND COALESCE((sc.permissions ->> p_permission) = 'true', FALSE)
    ) THEN
        RETURN TRUE;
    END IF;

    RETURN public.plr_is_platform_admin();
END;
$$;

-- ------------------------------------------------------------------------------
-- 1. Tables
-- ------------------------------------------------------------------------------

-- 1.1 Packs (catalogue, côté auteur)
CREATE TABLE IF NOT EXISTS public.plr_packs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    author_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NULL,
    cover_url TEXT NULL,
    price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    currency TEXT NOT NULL DEFAULT 'XOF',
    distribution_mode TEXT NOT NULL DEFAULT 'both'
        CHECK (distribution_mode IN ('license', 'share_link', 'both')),
    allow_updates BOOLEAN NOT NULL DEFAULT FALSE,
    version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_plr_packs_author_slug UNIQUE (author_tenant_id, slug)
);
CREATE INDEX IF NOT EXISTS idx_plr_packs_status ON public.plr_packs (status);
CREATE INDEX IF NOT EXISTS idx_plr_packs_author ON public.plr_packs (author_tenant_id);

-- 1.2 Cours (source d'un pack : pack_id renseigné ; copie installée : install_id renseigné)
CREATE TABLE IF NOT EXISTS public.plr_courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    pack_id UUID NULL REFERENCES public.plr_packs(id) ON DELETE CASCADE,
    install_id UUID NULL,
    source_course_id UUID NULL REFERENCES public.plr_courses(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NULL,
    thumbnail_url TEXT NULL,
    logo_url TEXT NULL,
    branding JSONB NOT NULL DEFAULT '{}'::jsonb,
    pricing_model TEXT NOT NULL DEFAULT 'lifetime' CHECK (pricing_model IN ('lifetime', 'subscription', 'free')),
    billing_interval TEXT NULL CHECK (billing_interval IN ('day', 'week', 'month', 'year')),
    price NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (price >= 0),
    certificate_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    position INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_plr_courses_origin CHECK (NOT (pack_id IS NOT NULL AND install_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_plr_courses_tenant ON public.plr_courses (tenant_id);
CREATE INDEX IF NOT EXISTS idx_plr_courses_pack ON public.plr_courses (pack_id) WHERE pack_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_plr_courses_install ON public.plr_courses (install_id) WHERE install_id IS NOT NULL;

-- 1.3 Dossiers (modules)
CREATE TABLE IF NOT EXISTS public.plr_modules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    source_module_id UUID NULL REFERENCES public.plr_modules(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT NULL,
    position INTEGER NOT NULL DEFAULT 1 CHECK (position >= 1),
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    drip_delay_days INTEGER NOT NULL DEFAULT 0 CHECK (drip_delay_days >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_plr_modules_course ON public.plr_modules (course_id, position);
CREATE INDEX IF NOT EXISTS idx_plr_modules_tenant ON public.plr_modules (tenant_id);

-- 1.4 Leçons (texte/blocs JSON, pointeur média : jamais de copie de fichier)
CREATE TABLE IF NOT EXISTS public.plr_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES public.plr_modules(id) ON DELETE CASCADE,
    source_lesson_id UUID NULL REFERENCES public.plr_lessons(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    content_blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
    media_provider TEXT NOT NULL DEFAULT 'none'
        CHECK (media_provider IN ('none', 's3', 'r2', 'youtube', 'vimeo', 'external')),
    media_ref TEXT NULL,
    media_asset_id UUID NULL,           -- Phase 3 : lien vers le registre des assets (comptage de références)
    attachments JSONB NOT NULL DEFAULT '[]'::jsonb,   -- images / PDF
    position INTEGER NOT NULL DEFAULT 1 CHECK (position >= 1),
    is_free_preview BOOLEAN NOT NULL DEFAULT FALSE,
    drip_delay_days INTEGER NOT NULL DEFAULT 0 CHECK (drip_delay_days >= 0),
    is_customized BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_plr_lessons_module ON public.plr_lessons (module_id, position);
CREATE INDEX IF NOT EXISTS idx_plr_lessons_course ON public.plr_lessons (course_id);
CREATE INDEX IF NOT EXISTS idx_plr_lessons_tenant ON public.plr_lessons (tenant_id);
CREATE INDEX IF NOT EXISTS idx_plr_lessons_media_asset ON public.plr_lessons (media_asset_id) WHERE media_asset_id IS NOT NULL;

-- 1.5 Liaison pack -> cours (ordre d'affichage). Le cours source porte aussi pack_id ;
--     cette table permet à terme de réutiliser un cours dans plusieurs packs.
CREATE TABLE IF NOT EXISTS public.plr_pack_courses (
    pack_id UUID NOT NULL REFERENCES public.plr_packs(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.plr_courses(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (pack_id, course_id)
);

-- 1.6 Licences (droit d'installer un pack sur un tenant)
CREATE TABLE IF NOT EXISTS public.plr_pack_licenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pack_id UUID NOT NULL REFERENCES public.plr_packs(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    source TEXT NOT NULL CHECK (source IN ('purchase', 'share_link', 'admin_grant')),
    payment_ref TEXT NULL,
    share_link_id UUID NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
    granted_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_plr_license_pack_tenant UNIQUE (pack_id, tenant_id)
);
-- Idempotence webhook paiement : une référence de paiement ne crée qu'une licence
CREATE UNIQUE INDEX IF NOT EXISTS uq_plr_license_payment_ref
    ON public.plr_pack_licenses (payment_ref) WHERE payment_ref IS NOT NULL;

-- 1.7 Liens / codes de partage
CREATE TABLE IF NOT EXISTS public.plr_pack_share_links (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pack_id UUID NOT NULL REFERENCES public.plr_packs(id) ON DELETE CASCADE,
    code TEXT NOT NULL UNIQUE,
    created_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    max_uses INTEGER NULL CHECK (max_uses IS NULL OR max_uses >= 1),
    uses_count INTEGER NOT NULL DEFAULT 0 CHECK (uses_count >= 0),
    expires_at TIMESTAMPTZ NULL,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_plr_share_links_pack ON public.plr_pack_share_links (pack_id);

ALTER TABLE public.plr_pack_licenses
    DROP CONSTRAINT IF EXISTS fk_plr_license_share_link;
ALTER TABLE public.plr_pack_licenses
    ADD CONSTRAINT fk_plr_license_share_link
    FOREIGN KEY (share_link_id) REFERENCES public.plr_pack_share_links(id) ON DELETE SET NULL;

-- 1.8 Installations (une par pack et par tenant ; porte la version installée)
CREATE TABLE IF NOT EXISTS public.plr_pack_installs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pack_id UUID NOT NULL REFERENCES public.plr_packs(id) ON DELETE CASCADE,
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    license_id UUID NULL REFERENCES public.plr_pack_licenses(id) ON DELETE SET NULL,
    installed_version INTEGER NOT NULL,
    installed_by UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_plr_install_pack_tenant UNIQUE (pack_id, tenant_id)
);

ALTER TABLE public.plr_courses
    DROP CONSTRAINT IF EXISTS fk_plr_courses_install;
ALTER TABLE public.plr_courses
    ADD CONSTRAINT fk_plr_courses_install
    FOREIGN KEY (install_id) REFERENCES public.plr_pack_installs(id) ON DELETE CASCADE;

-- Triggers updated_at
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['plr_packs', 'plr_courses', 'plr_modules', 'plr_lessons']
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_touch ON public.%1$s', t);
        EXECUTE format(
            'CREATE TRIGGER trg_%1$s_touch BEFORE UPDATE ON public.%1$s FOR EACH ROW EXECUTE FUNCTION public.plr_touch_updated_at()',
            t
        );
    END LOOP;
END $$;

-- ------------------------------------------------------------------------------
-- 2. RLS
-- ------------------------------------------------------------------------------
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'plr_packs', 'plr_courses', 'plr_modules', 'plr_lessons', 'plr_pack_courses',
        'plr_pack_licenses', 'plr_pack_share_links', 'plr_pack_installs'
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

-- plr_packs : catalogue lisible par tout utilisateur connecté (packs publiés), gestion par l'auteur
DROP POLICY IF EXISTS plr_packs_select ON public.plr_packs;
CREATE POLICY plr_packs_select ON public.plr_packs FOR SELECT TO authenticated
    USING (status = 'published' OR public.plr_can_manage_tenant(author_tenant_id));
DROP POLICY IF EXISTS plr_packs_write ON public.plr_packs;
CREATE POLICY plr_packs_write ON public.plr_packs FOR ALL TO authenticated
    USING (public.plr_can_manage_tenant(author_tenant_id))
    WITH CHECK (public.plr_can_manage_tenant(author_tenant_id));

-- Contenu (source ou installé) : visible et modifiable uniquement par les gérants du tenant propriétaire.
-- La lecture étudiant se fera via le backend (Phase 2) après contrôle d'enrollment.
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['plr_courses', 'plr_modules', 'plr_lessons']
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_manage', t);
        EXECUTE format(
            'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.plr_can_manage_tenant(tenant_id)) WITH CHECK (public.plr_can_manage_tenant(tenant_id))',
            t || '_manage', t
        );
    END LOOP;
END $$;

DROP POLICY IF EXISTS plr_pack_courses_manage ON public.plr_pack_courses;
CREATE POLICY plr_pack_courses_manage ON public.plr_pack_courses FOR ALL TO authenticated
    USING (EXISTS (SELECT 1 FROM public.plr_packs p WHERE p.id = pack_id AND public.plr_can_manage_tenant(p.author_tenant_id)))
    WITH CHECK (EXISTS (SELECT 1 FROM public.plr_packs p WHERE p.id = pack_id AND public.plr_can_manage_tenant(p.author_tenant_id)));

-- Licences / installations : lecture seule côté client (écriture via RPC)
DROP POLICY IF EXISTS plr_pack_licenses_select ON public.plr_pack_licenses;
CREATE POLICY plr_pack_licenses_select ON public.plr_pack_licenses FOR SELECT TO authenticated
    USING (
        public.plr_can_manage_tenant(tenant_id)
        OR EXISTS (SELECT 1 FROM public.plr_packs p WHERE p.id = pack_id AND public.plr_can_manage_tenant(p.author_tenant_id))
    );

DROP POLICY IF EXISTS plr_pack_installs_select ON public.plr_pack_installs;
CREATE POLICY plr_pack_installs_select ON public.plr_pack_installs FOR SELECT TO authenticated
    USING (public.plr_can_manage_tenant(tenant_id));

DROP POLICY IF EXISTS plr_pack_share_links_select ON public.plr_pack_share_links;
CREATE POLICY plr_pack_share_links_select ON public.plr_pack_share_links FOR SELECT TO authenticated
    USING (EXISTS (SELECT 1 FROM public.plr_packs p WHERE p.id = pack_id AND public.plr_can_manage_tenant(p.author_tenant_id)));

-- Privilèges SQL (les policies filtrent ensuite)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plr_packs, public.plr_courses, public.plr_modules,
    public.plr_lessons, public.plr_pack_courses TO authenticated;
GRANT SELECT ON public.plr_pack_licenses, public.plr_pack_installs, public.plr_pack_share_links TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. RPC
-- ------------------------------------------------------------------------------

-- 3.1 Publier un pack (incrémente la version si déjà publié)
CREATE OR REPLACE FUNCTION public.plr_publish_pack(p_pack_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_pack public.plr_packs%ROWTYPE;
BEGIN
    SELECT * INTO v_pack FROM public.plr_packs WHERE id = p_pack_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'PACK_NOT_FOUND'; END IF;
    IF NOT public.plr_can_manage_tenant(v_pack.author_tenant_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.plr_courses WHERE pack_id = p_pack_id) THEN
        RAISE EXCEPTION 'PACK_EMPTY';
    END IF;

    UPDATE public.plr_packs
    SET status = 'published',
        version = CASE WHEN v_pack.status = 'published' THEN v_pack.version + 1 ELSE v_pack.version END
    WHERE id = p_pack_id
    RETURNING * INTO v_pack;

    RETURN jsonb_build_object('success', TRUE, 'pack_id', v_pack.id, 'version', v_pack.version);
END;
$$;

-- 3.2 Créer un lien/code de partage
CREATE OR REPLACE FUNCTION public.create_pack_share_link(
    p_pack_id UUID,
    p_max_uses INTEGER DEFAULT NULL,
    p_expires_at TIMESTAMPTZ DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_pack public.plr_packs%ROWTYPE;
    v_code TEXT;
    v_id UUID;
BEGIN
    SELECT * INTO v_pack FROM public.plr_packs WHERE id = p_pack_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'PACK_NOT_FOUND'; END IF;
    IF NOT public.plr_can_manage_tenant(v_pack.author_tenant_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;
    IF v_pack.distribution_mode NOT IN ('share_link', 'both') THEN RAISE EXCEPTION 'SHARE_LINK_NOT_ALLOWED'; END IF;
    IF v_pack.status <> 'published' THEN RAISE EXCEPTION 'PACK_NOT_PUBLISHED'; END IF;
    IF p_max_uses IS NOT NULL AND p_max_uses < 1 THEN RAISE EXCEPTION 'INVALID_MAX_USES'; END IF;

    v_code := upper(substr(encode(gen_random_bytes(8), 'hex'), 1, 12));

    INSERT INTO public.plr_pack_share_links (pack_id, code, created_by, max_uses, expires_at)
    VALUES (p_pack_id, v_code, auth.uid(), p_max_uses, p_expires_at)
    RETURNING id INTO v_id;

    RETURN jsonb_build_object('success', TRUE, 'id', v_id, 'code', v_code);
END;
$$;

-- 3.3 Utiliser un lien/code : crée la licence pour le tenant (atomique, idempotent par tenant)
CREATE OR REPLACE FUNCTION public.redeem_pack_share_link(p_code TEXT, p_tenant_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_link public.plr_pack_share_links%ROWTYPE;
    v_pack public.plr_packs%ROWTYPE;
    v_license_id UUID;
BEGIN
    IF auth.uid() IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
    IF NOT public.plr_can_manage_tenant(p_tenant_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

    SELECT * INTO v_link FROM public.plr_pack_share_links
    WHERE code = upper(trim(p_code)) FOR UPDATE;
    IF NOT FOUND OR v_link.is_revoked THEN RAISE EXCEPTION 'LINK_INVALID'; END IF;
    IF v_link.expires_at IS NOT NULL AND v_link.expires_at < NOW() THEN RAISE EXCEPTION 'LINK_EXPIRED'; END IF;

    SELECT * INTO v_pack FROM public.plr_packs WHERE id = v_link.pack_id;
    IF NOT FOUND OR v_pack.status <> 'published' OR v_pack.distribution_mode NOT IN ('share_link', 'both') THEN
        RAISE EXCEPTION 'LINK_INVALID';
    END IF;

    -- Licence déjà existante : réponse idempotente, sans consommer d'utilisation
    SELECT id INTO v_license_id FROM public.plr_pack_licenses
    WHERE pack_id = v_link.pack_id AND tenant_id = p_tenant_id AND status = 'active';
    IF FOUND THEN
        RETURN jsonb_build_object('success', TRUE, 'pack_id', v_link.pack_id, 'license_id', v_license_id, 'already_licensed', TRUE);
    END IF;

    IF v_link.max_uses IS NOT NULL AND v_link.uses_count >= v_link.max_uses THEN
        RAISE EXCEPTION 'LINK_EXHAUSTED';
    END IF;

    -- Une licence révoquée ne peut pas être réactivée par lien
    IF EXISTS (SELECT 1 FROM public.plr_pack_licenses WHERE pack_id = v_link.pack_id AND tenant_id = p_tenant_id) THEN
        RAISE EXCEPTION 'LICENSE_REVOKED';
    END IF;

    INSERT INTO public.plr_pack_licenses (pack_id, tenant_id, source, share_link_id, granted_by)
    VALUES (v_link.pack_id, p_tenant_id, 'share_link', v_link.id, auth.uid())
    RETURNING id INTO v_license_id;

    UPDATE public.plr_pack_share_links SET uses_count = uses_count + 1 WHERE id = v_link.id;

    RETURN jsonb_build_object('success', TRUE, 'pack_id', v_link.pack_id, 'license_id', v_license_id, 'already_licensed', FALSE);
END;
$$;

-- 3.4 Installation en 1 clic : clonage léger (texte/structure), aucun fichier copié,
--     tous les dossiers arrivent en is_active = FALSE.
CREATE OR REPLACE FUNCTION public.install_pack_for_tenant(p_pack_id UUID, p_tenant_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_pack public.plr_packs%ROWTYPE;
    v_license public.plr_pack_licenses%ROWTYPE;
    v_install_id UUID;
    v_existing UUID;
    v_src_course RECORD;
    v_src_module RECORD;
    v_new_course UUID;
    v_new_module UUID;
    v_courses INTEGER := 0;
    v_modules INTEGER := 0;
    v_lessons INTEGER := 0;
    v_n INTEGER;
BEGIN
    IF v_uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
    IF NOT public.plr_can_manage_tenant(p_tenant_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

    -- Sérialise les installations concurrentes du même pack sur le même tenant
    PERFORM pg_advisory_xact_lock(hashtextextended(p_pack_id::TEXT || ':' || p_tenant_id::TEXT, 0));

    SELECT * INTO v_pack FROM public.plr_packs WHERE id = p_pack_id;
    IF NOT FOUND OR v_pack.status <> 'published' THEN RAISE EXCEPTION 'PACK_NOT_AVAILABLE'; END IF;

    SELECT id INTO v_existing FROM public.plr_pack_installs
    WHERE pack_id = p_pack_id AND tenant_id = p_tenant_id;
    IF FOUND THEN
        RETURN jsonb_build_object('success', TRUE, 'already_installed', TRUE, 'install_id', v_existing);
    END IF;

    SELECT * INTO v_license FROM public.plr_pack_licenses
    WHERE pack_id = p_pack_id AND tenant_id = p_tenant_id AND status = 'active';
    IF NOT FOUND THEN RAISE EXCEPTION 'LICENSE_REQUIRED'; END IF;

    INSERT INTO public.plr_pack_installs (pack_id, tenant_id, license_id, installed_version, installed_by)
    VALUES (p_pack_id, p_tenant_id, v_license.id, v_pack.version, v_uid)
    RETURNING id INTO v_install_id;

    FOR v_src_course IN
        SELECT * FROM public.plr_courses WHERE pack_id = p_pack_id ORDER BY position, created_at
    LOOP
        INSERT INTO public.plr_courses (
            tenant_id, install_id, source_course_id, title, description, thumbnail_url, logo_url,
            branding, pricing_model, billing_interval, price, certificate_enabled, is_published, position
        )
        VALUES (
            p_tenant_id, v_install_id, v_src_course.id, v_src_course.title, v_src_course.description,
            v_src_course.thumbnail_url, v_src_course.logo_url, v_src_course.branding,
            v_src_course.pricing_model, v_src_course.billing_interval, v_src_course.price,
            v_src_course.certificate_enabled, FALSE, v_src_course.position
        )
        RETURNING id INTO v_new_course;
        v_courses := v_courses + 1;

        FOR v_src_module IN
            SELECT * FROM public.plr_modules WHERE course_id = v_src_course.id ORDER BY position, created_at
        LOOP
            INSERT INTO public.plr_modules (
                tenant_id, course_id, source_module_id, title, description, position, is_active, drip_delay_days
            )
            VALUES (
                p_tenant_id, v_new_course, v_src_module.id, v_src_module.title, v_src_module.description,
                v_src_module.position, FALSE, v_src_module.drip_delay_days
            )
            RETURNING id INTO v_new_module;
            v_modules := v_modules + 1;

            INSERT INTO public.plr_lessons (
                tenant_id, course_id, module_id, source_lesson_id, title, content_blocks,
                media_provider, media_ref, media_asset_id, attachments, position,
                is_free_preview, drip_delay_days, is_customized
            )
            SELECT
                p_tenant_id, v_new_course, v_new_module, l.id, l.title, l.content_blocks,
                l.media_provider, l.media_ref, l.media_asset_id, l.attachments, l.position,
                l.is_free_preview, l.drip_delay_days, FALSE
            FROM public.plr_lessons l
            WHERE l.module_id = v_src_module.id;
            GET DIAGNOSTICS v_n = ROW_COUNT;
            v_lessons := v_lessons + v_n;
        END LOOP;
    END LOOP;

    RETURN jsonb_build_object(
        'success', TRUE,
        'already_installed', FALSE,
        'install_id', v_install_id,
        'installed_version', v_pack.version,
        'courses', v_courses,
        'modules', v_modules,
        'lessons', v_lessons
    );
END;
$$;

-- 3.5 Activer / désactiver un dossier (module) d'un cours installé
CREATE OR REPLACE FUNCTION public.plr_set_module_active(p_module_id UUID, p_active BOOLEAN DEFAULT TRUE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_module public.plr_modules%ROWTYPE;
BEGIN
    SELECT * INTO v_module FROM public.plr_modules WHERE id = p_module_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'MODULE_NOT_FOUND'; END IF;
    IF NOT public.plr_can_manage_tenant(v_module.tenant_id) THEN RAISE EXCEPTION 'FORBIDDEN'; END IF;

    IF p_active AND NOT EXISTS (SELECT 1 FROM public.plr_lessons WHERE module_id = p_module_id) THEN
        RAISE EXCEPTION 'MODULE_EMPTY';
    END IF;

    UPDATE public.plr_modules SET is_active = COALESCE(p_active, TRUE) WHERE id = p_module_id;

    RETURN jsonb_build_object('success', TRUE, 'module_id', p_module_id, 'is_active', COALESCE(p_active, TRUE));
END;
$$;

-- ------------------------------------------------------------------------------
-- 4. Privilèges d'exécution
-- ------------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.plr_is_platform_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_can_manage_tenant(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_publish_pack(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_pack_share_link(UUID, INTEGER, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.redeem_pack_share_link(TEXT, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.install_pack_for_tenant(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.plr_set_module_active(UUID, BOOLEAN) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.plr_is_platform_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plr_can_manage_tenant(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.plr_publish_pack(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_pack_share_link(UUID, INTEGER, TIMESTAMPTZ) TO authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_pack_share_link(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.install_pack_for_tenant(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.plr_set_module_active(UUID, BOOLEAN) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Garde-fous d'intégrité inter-tenants (empêche d'injecter du contenu dans le
--    pack ou le cours d'un autre tenant via des écritures directes autorisées par RLS)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.plr_enforce_tenant_consistency()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tenant UUID;
    v_course UUID;
BEGIN
    IF TG_TABLE_NAME = 'plr_courses' THEN
        IF NEW.pack_id IS NOT NULL THEN
            SELECT author_tenant_id INTO v_tenant FROM public.plr_packs WHERE id = NEW.pack_id;
            IF v_tenant IS DISTINCT FROM NEW.tenant_id THEN
                RAISE EXCEPTION 'CROSS_TENANT_PACK';
            END IF;
        END IF;
        IF NEW.install_id IS NOT NULL THEN
            SELECT tenant_id INTO v_tenant FROM public.plr_pack_installs WHERE id = NEW.install_id;
            IF v_tenant IS DISTINCT FROM NEW.tenant_id THEN
                RAISE EXCEPTION 'CROSS_TENANT_INSTALL';
            END IF;
        END IF;
    ELSIF TG_TABLE_NAME = 'plr_modules' THEN
        SELECT tenant_id INTO v_tenant FROM public.plr_courses WHERE id = NEW.course_id;
        IF v_tenant IS DISTINCT FROM NEW.tenant_id THEN
            RAISE EXCEPTION 'CROSS_TENANT_COURSE';
        END IF;
    ELSIF TG_TABLE_NAME = 'plr_lessons' THEN
        SELECT tenant_id, course_id INTO v_tenant, v_course FROM public.plr_modules WHERE id = NEW.module_id;
        IF v_tenant IS DISTINCT FROM NEW.tenant_id OR v_course IS DISTINCT FROM NEW.course_id THEN
            RAISE EXCEPTION 'CROSS_TENANT_MODULE';
        END IF;
    ELSIF TG_TABLE_NAME = 'plr_pack_courses' THEN
        SELECT p.author_tenant_id INTO v_tenant FROM public.plr_packs p WHERE p.id = NEW.pack_id;
        IF NOT EXISTS (SELECT 1 FROM public.plr_courses c WHERE c.id = NEW.course_id AND c.tenant_id = v_tenant) THEN
            RAISE EXCEPTION 'CROSS_TENANT_PACK_COURSE';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['plr_courses', 'plr_modules', 'plr_lessons', 'plr_pack_courses']
    LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%1$s_consistency ON public.%1$s', t);
        EXECUTE format(
            'CREATE TRIGGER trg_%1$s_consistency BEFORE INSERT OR UPDATE ON public.%1$s FOR EACH ROW EXECUTE FUNCTION public.plr_enforce_tenant_consistency()',
            t
        );
    END LOOP;
END $$;

REVOKE ALL ON FUNCTION public.plr_enforce_tenant_consistency() FROM PUBLIC, anon, authenticated;

-- ==============================================================================
-- Migration Supabase : Studio KYC -> Univers Marchand + Alerte Super Admin
-- Fichier : 20261224000000_studio_kyc_universe_alert.sql
--
-- Objet :
--   1. Garantir le schéma public.verification_requests (alerte Super Admin KYC).
--   2. Garantir les colonnes utilisées par /api/universes sur public.merchants
--      et public.universes.
--   3. Garantir les colonnes app_registry nécessaires au thème et à la carte
--      d'univers (tenant_id, module_key, theme_key, config_json, updated_at).
--   4. Ajouter verification_requests et les tables univers à la publication
--      Supabase Realtime.
--
-- Notes :
--   - Le pré-contrôle documentaire (`precheck`) est stocké dans le JSONB
--     submitted_data->'precheck' et dans kyc_submissions.json côté serveur :
--     aucune colonne supplémentaire n'est nécessaire.
--   - Script idempotent : réexécutable sans erreur.
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. PUBLIC.VERIFICATION_REQUESTS (demandes KYC visibles Super Admin)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.verification_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    request_type TEXT NOT NULL DEFAULT 'ACCOUNT_CREATION'
        CHECK (request_type IN ('ACCOUNT_CREATION', 'KYC_VERIFICATION', 'SUBSCRIPTION_UPGRADE', 'STORE_ACTIVATION')),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'in_review')),
    pricing_model TEXT CHECK (pricing_model IN ('commission', 'subscription')),
    activity_domain TEXT,
    brief_description TEXT,
    submitted_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    documents JSONB NOT NULL DEFAULT '[]'::jsonb,
    rejection_reason TEXT,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    reviewer_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Colonnes manquantes si la table existe avec un schéma historique
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS tenant_id UUID;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS request_type TEXT NOT NULL DEFAULT 'ACCOUNT_CREATION';
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS pricing_model TEXT;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS activity_domain TEXT;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS brief_description TEXT;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS submitted_data JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS documents JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS rejection_reason TEXT;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS reviewed_by UUID;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS reviewer_notes TEXT;
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE public.verification_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Index de performance (dont recherche du dossier pending par utilisateur)
CREATE INDEX IF NOT EXISTS idx_verification_requests_tenant ON public.verification_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_user ON public.verification_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_status ON public.verification_requests(status);
CREATE INDEX IF NOT EXISTS idx_verification_requests_type ON public.verification_requests(request_type);
CREATE INDEX IF NOT EXISTS idx_verification_requests_created ON public.verification_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_verification_requests_kyc_pending
    ON public.verification_requests(user_id, request_type, status);

-- Trigger updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_verification_requests_updated_at ON public.verification_requests;
CREATE TRIGGER trg_verification_requests_updated_at
    BEFORE UPDATE ON public.verification_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at_column();

-- RLS : le propriétaire lit/soumet son dossier, le serveur (service_role) et
-- le Super Admin passent par les routes API protégées.
ALTER TABLE public.verification_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "verification_requests_select" ON public.verification_requests;
DROP POLICY IF EXISTS "verification_requests_insert" ON public.verification_requests;
DROP POLICY IF EXISTS "verification_requests_update" ON public.verification_requests;
DROP POLICY IF EXISTS "verification_requests_service_role_all" ON public.verification_requests;
DROP POLICY IF EXISTS "verification_requests_select_own" ON public.verification_requests;
DROP POLICY IF EXISTS "verification_requests_insert_own" ON public.verification_requests;
DROP POLICY IF EXISTS "verification_requests_update_own" ON public.verification_requests;

CREATE POLICY "verification_requests_service_role_all"
    ON public.verification_requests
    FOR ALL TO service_role
    USING (true) WITH CHECK (true);

CREATE POLICY "verification_requests_select_own"
    ON public.verification_requests
    FOR SELECT TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "verification_requests_insert_own"
    ON public.verification_requests
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "verification_requests_update_own"
    ON public.verification_requests
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- ==============================================================================
-- 2. PUBLIC.MERCHANTS (upsert /api/universes)
-- ==============================================================================
-- Colonnes historiques utilisées par server.ts (/api/universes) en plus du
-- schéma 20261121140000_merchants_strict_tenant_rls.sql.
DO $$
BEGIN
    IF to_regclass('public.merchants') IS NOT NULL THEN
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS user_id UUID;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS business_name TEXT;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS owner_id UUID;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS owner_email TEXT;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS name TEXT;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS sector TEXT DEFAULT 'E-commerce & Services';
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'entreprise';
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'PENDING_KYC';
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS integration_mode TEXT DEFAULT 'AGREGATED';
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS integration_config JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS balances JSONB DEFAULT '{"XOF":0,"USD":0,"XAF":0,"GNF":0,"GHS":0}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS keys JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS webhook_config JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS kyc_data JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS kyc_limits JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS api_credits_balance INTEGER DEFAULT 5000;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS api_pricing_config JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS monthly_usage JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS company_email TEXT;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS phone TEXT;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS bank_rib TEXT;
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
        ALTER TABLE public.merchants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_merchants_owner_id ON public.merchants(owner_id);
CREATE INDEX IF NOT EXISTS idx_merchants_user_id ON public.merchants(user_id);
CREATE INDEX IF NOT EXISTS idx_merchants_owner_email ON public.merchants(owner_email);

-- ==============================================================================
-- 3. PUBLIC.UNIVERSES (création d'univers depuis le Studio / KYC)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.universes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    appellation TEXT NOT NULL DEFAULT 'E-commerce & Vente en ligne',
    sector TEXT NULL,
    type TEXT NOT NULL DEFAULT 'entreprise' CHECK (type IN ('entreprise', 'particulier')),
    status TEXT NOT NULL DEFAULT 'VERIFIED'
        CHECK (status IN ('VERIFIED', 'PENDING_KYC', 'REJECTED', 'ACTIVE', 'INACTIVE')),
    balances JSONB NOT NULL DEFAULT '{"XOF": 0, "USD": 0, "XAF": 0, "GNF": 0, "GHS": 0}'::jsonb,
    keys JSONB NOT NULL DEFAULT '{}'::jsonb,
    webhook_config JSONB NOT NULL DEFAULT '{"url": null, "secret_key": "", "is_active": false}'::jsonb,
    kyc_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    integration_mode TEXT NOT NULL DEFAULT 'AGREGATED' CHECK (integration_mode IN ('AGREGATED', 'BYOK')),
    integration_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    settings JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_user_universe_slug UNIQUE (user_id, slug)
);

ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS appellation TEXT DEFAULT 'E-commerce & Vente en ligne';
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS sector TEXT;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'entreprise';
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'PENDING_KYC';
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS balances JSONB DEFAULT '{"XOF": 0, "USD": 0, "XAF": 0, "GNF": 0, "GHS": 0}'::jsonb;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS keys JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS webhook_config JSONB DEFAULT '{"url": null, "secret_key": "", "is_active": false}'::jsonb;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS kyc_data JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS integration_mode TEXT DEFAULT 'AGREGATED';
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS integration_config JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS settings JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.universes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_universes_user_id ON public.universes(user_id);
CREATE INDEX IF NOT EXISTS idx_universes_slug ON public.universes(slug);
CREATE INDEX IF NOT EXISTS idx_universes_status ON public.universes(status);
CREATE INDEX IF NOT EXISTS idx_universes_appellation ON public.universes(appellation);

ALTER TABLE public.universes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Les marchands voient leurs propres univers" ON public.universes;
CREATE POLICY "Les marchands voient leurs propres univers"
    ON public.universes FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Les marchands créent leurs propres univers" ON public.universes;
CREATE POLICY "Les marchands créent leurs propres univers"
    ON public.universes FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Les marchands modifient leurs propres univers" ON public.universes;
CREATE POLICY "Les marchands modifient leurs propres univers"
    ON public.universes FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Les marchands suppriment leurs propres univers" ON public.universes;
CREATE POLICY "Les marchands suppriment leurs propres univers"
    ON public.universes FOR DELETE
    USING (auth.uid() = user_id);

DROP TRIGGER IF EXISTS set_universes_updated_at ON public.universes;
CREATE TRIGGER set_universes_updated_at
    BEFORE UPDATE ON public.universes
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at_column();

-- ==============================================================================
-- 4. PUBLIC.APP_REGISTRY (colonnes thème + carte d'univers)
-- ==============================================================================
DO $$
BEGIN
    IF to_regclass('public.app_registry') IS NOT NULL THEN
        ALTER TABLE public.app_registry ADD COLUMN IF NOT EXISTS tenant_id TEXT;
        ALTER TABLE public.app_registry ADD COLUMN IF NOT EXISTS module_key TEXT;
        ALTER TABLE public.app_registry ADD COLUMN IF NOT EXISTS theme_key TEXT;
        ALTER TABLE public.app_registry ADD COLUMN IF NOT EXISTS config_json JSONB DEFAULT '{}'::jsonb;
        ALTER TABLE public.app_registry ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_app_registry_tenant_id ON public.app_registry(tenant_id);
CREATE INDEX IF NOT EXISTS idx_app_registry_tenant_module ON public.app_registry(tenant_id, module_key);
CREATE INDEX IF NOT EXISTS idx_app_registry_key ON public.app_registry(key);

-- La contrainte unique (tenant_id, module_key) existe déjà via
-- 20261108000003_theme_realtime_app_registry.sql ; on la recrée uniquement
-- si elle est absente et qu'aucun doublon ne l'empêche.
DO $$
BEGIN
    IF to_regclass('public.app_registry') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conname = 'app_registry_tenant_module_key_unique'
       ) THEN
        BEGIN
            ALTER TABLE public.app_registry
                ADD CONSTRAINT app_registry_tenant_module_key_unique
                UNIQUE (tenant_id, module_key);
        EXCEPTION WHEN OTHERS THEN
            RAISE NOTICE 'Contrainte app_registry_tenant_module_key_unique non ajoutée : %', SQLERRM;
        END;
    END IF;
END $$;

-- ==============================================================================
-- 5. REALTIME SUPABASE
-- ==============================================================================
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOR tbl IN SELECT unnest(ARRAY[
        'verification_requests',
        'universes',
        'merchants',
        'app_registry'
    ])
    LOOP
        IF EXISTS (
            SELECT 1 FROM information_schema.tables
            WHERE table_schema = 'public' AND table_name = tbl
        ) THEN
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM pg_publication_tables
                    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = tbl
                ) THEN
                    EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', tbl);
                END IF;
            EXCEPTION WHEN OTHERS THEN
                RAISE NOTICE 'Realtime % non ajouté : %', tbl, SQLERRM;
            END;
        END IF;
    END LOOP;
END $$;

-- Demander à PostgREST de recharger son cache de schéma
NOTIFY pgrst, 'reload schema';

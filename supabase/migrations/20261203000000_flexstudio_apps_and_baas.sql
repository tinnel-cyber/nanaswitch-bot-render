-- =======================================================================
-- MIGRATION SUPABASE : Stockage Cloud FlexStudio Pro (Apps déployées, Domaines custom & Collections BaaS)
-- =======================================================================

CREATE TABLE IF NOT EXISTS public.flexstudio_kv_store (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_flexstudio_kv_store_updated_at
    ON public.flexstudio_kv_store (updated_at DESC);

-- Sécurité RLS : lecture/écriture réservée au backend (service_role)
ALTER TABLE public.flexstudio_kv_store ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "flexstudio_kv_service_only" ON public.flexstudio_kv_store;
CREATE POLICY "flexstudio_kv_service_only"
    ON public.flexstudio_kv_store
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

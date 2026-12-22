-- ==============================================================================
-- Point 5 Check-list Pré-Production : Plafonds Mensuels KYC UEMOA Persistants
-- Fichier : supabase/migrations/20261213000005_point5_kyc_monthly_volumes.sql
--
-- Plafonds mensuels civils (YYYY-MM) persistés en base (survit aux redémarrages
-- Northflank / Render) :
--   * Particulier (INDIVIDUAL) : 1 000 000 XOF / mois
--   * Entreprise validée (ENTERPRISE) : 5 000 000 XOF / mois
--   * RPC atomique anti-course (FOR UPDATE) : check_and_record_kyc_monthly_volume
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.kyc_monthly_volumes (
    tenant_id TEXT NOT NULL,
    month_key TEXT NOT NULL, -- Format YYYY-MM
    volume_xof NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (volume_xof >= 0),
    transaction_count INTEGER NOT NULL DEFAULT 0 CHECK (transaction_count >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, month_key)
);

CREATE INDEX IF NOT EXISTS idx_kyc_monthly_volumes_month
    ON public.kyc_monthly_volumes (month_key);

ALTER TABLE public.kyc_monthly_volumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_monthly_volumes FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.kyc_monthly_volumes FROM anon;
GRANT SELECT ON public.kyc_monthly_volumes TO authenticated;

DROP POLICY IF EXISTS kyc_monthly_volumes_service_role_all ON public.kyc_monthly_volumes;
CREATE POLICY kyc_monthly_volumes_service_role_all
    ON public.kyc_monthly_volumes
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS kyc_monthly_volumes_owner_select ON public.kyc_monthly_volumes;
DO $$
BEGIN
    IF to_regprocedure('public.nana_rls_can_access_tenant(text,text)') IS NOT NULL THEN
        CREATE POLICY kyc_monthly_volumes_owner_select
            ON public.kyc_monthly_volumes
            FOR SELECT
            TO authenticated
            USING (
                tenant_id = auth.uid()::text
                OR public.nana_rls_can_access_tenant(tenant_id, NULL::text)
            );
    ELSE
        CREATE POLICY kyc_monthly_volumes_owner_select
            ON public.kyc_monthly_volumes
            FOR SELECT
            TO authenticated
            USING (tenant_id = auth.uid()::text);
    END IF;
END $$;

-- RPC atomique de contrôle et d'incrémentation du volume mensuel KYC UEMOA
-- (Exonère les produits physiques en paiement à la livraison ou sur numéro propre Burkina)
CREATE OR REPLACE FUNCTION public.check_and_record_kyc_monthly_volume(
    p_tenant_id TEXT,
    p_amount_xof NUMERIC,
    p_kyc_tier TEXT DEFAULT 'INDIVIDUAL',
    p_custom_limit_xof NUMERIC DEFAULT NULL,
    p_commit BOOLEAN DEFAULT FALSE,
    p_channel TEXT DEFAULT 'nanaswitch'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tid TEXT := NULLIF(TRIM(COALESCE(p_tenant_id, '')), '');
    v_month TEXT := to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM');
    v_amount NUMERIC(14, 2) := GREATEST(0, COALESCE(p_amount_xof, 0));
    v_tier TEXT := CASE WHEN UPPER(COALESCE(p_kyc_tier, 'INDIVIDUAL')) = 'ENTERPRISE' THEN 'ENTERPRISE' ELSE 'INDIVIDUAL' END;
    v_channel TEXT := LOWER(TRIM(COALESCE(p_channel, 'nanaswitch')));
    v_max_limit NUMERIC(14, 2);
    v_current NUMERIC(14, 2) := 0;
    v_projected NUMERIC(14, 2);
BEGIN
    IF v_tid IS NULL THEN
        RAISE EXCEPTION 'TENANT_ID_REQUIRED';
    END IF;

    -- Exonération explicite : produits physiques (paiement à la livraison / numéro propre marchand BF)
    IF v_channel IN ('physical_product', 'physical_cod', 'cash_on_delivery', 'cod', 'direct_merchant_number', 'bf_direct_sms', 'direct_p2p') THEN
        RETURN jsonb_build_object(
            'allowed', TRUE,
            'exempt', TRUE,
            'reason', 'PHYSICAL_COD_OR_DIRECT_NUMBER_EXEMPT',
            'code', 200,
            'tier', v_tier,
            'month', v_month,
            'attempted_amount_xof', v_amount
        );
    END IF;

    IF p_custom_limit_xof IS NOT NULL AND p_custom_limit_xof > 0 THEN
        v_max_limit := p_custom_limit_xof;
    ELSIF v_tier = 'ENTERPRISE' THEN
        v_max_limit := 5000000;
    ELSE
        v_max_limit := 1000000;
    END IF;

    -- Assure l'existence de la ligne et la verrouille (anti-race condition)
    INSERT INTO public.kyc_monthly_volumes (tenant_id, month_key, volume_xof, transaction_count)
    VALUES (v_tid, v_month, 0, 0)
    ON CONFLICT (tenant_id, month_key) DO NOTHING;

    SELECT volume_xof INTO v_current
    FROM public.kyc_monthly_volumes
    WHERE tenant_id = v_tid AND month_key = v_month
    FOR UPDATE;

    v_projected := v_current + v_amount;

    IF v_projected > v_max_limit THEN
        RETURN jsonb_build_object(
            'allowed', FALSE,
            'code', 403,
            'error', 'ERROR_MONTHLY_VOLUME_LIMIT_REACHED',
            'tier', v_tier,
            'month', v_month,
            'current_monthly_volume_xof', v_current,
            'attempted_amount_xof', v_amount,
            'max_monthly_volume_xof', v_max_limit,
            'remaining_volume_xof', GREATEST(0, v_max_limit - v_current),
            'excess_amount_xof', v_projected - v_max_limit,
            'upgrade_incentive', CASE
                WHEN v_tier = 'INDIVIDUAL'
                THEN 'Soumettez vos documents d''entreprise (RCCM et IFU) pour débloquer le plafond supérieur de 5 000 000 XOF/mois.'
                ELSE 'Contactez le support Super Admin pour une extension de quota d''entreprise personnalisée.'
            END
        );
    END IF;

    IF p_commit AND v_amount > 0 THEN
        UPDATE public.kyc_monthly_volumes
        SET volume_xof = v_projected,
            transaction_count = transaction_count + 1,
            updated_at = NOW()
        WHERE tenant_id = v_tid AND month_key = v_month;
        v_current := v_projected;
    END IF;

    RETURN jsonb_build_object(
        'allowed', TRUE,
        'code', 200,
        'tier', v_tier,
        'month', v_month,
        'current_monthly_volume_xof', v_current,
        'attempted_amount_xof', v_amount,
        'max_monthly_volume_xof', v_max_limit,
        'remaining_volume_xof', GREATEST(0, v_max_limit - v_projected)
    );
END;
$$;

DROP FUNCTION IF EXISTS public.check_and_record_kyc_monthly_volume(TEXT, NUMERIC, TEXT, NUMERIC, BOOLEAN);
REVOKE ALL ON FUNCTION public.check_and_record_kyc_monthly_volume(TEXT, NUMERIC, TEXT, NUMERIC, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_and_record_kyc_monthly_volume(TEXT, NUMERIC, TEXT, NUMERIC, BOOLEAN, TEXT) TO service_role;

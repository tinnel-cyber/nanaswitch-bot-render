-- ==============================================================================
-- Point 4 Check-list Pré-Production : Journalisation d'Audit Immuable (Audit Logs)
-- Fichier : supabase/migrations/20261213000004_point4_security_audit_logs.sql
--
-- Enregistre de façon immuable (append-only) toutes les actions sensibles :
--   * WALLET_WITHDRAWAL_REQUEST   (retrait NaNa Wallet)
--   * WALLET_PIN_CHANGED          (création / modification Master PIN)
--   * MOBILE_MONEY_NUMBER_CHANGE  (changement numéro Mobile Money / paramètres)
--   * STORE_OWNERSHIP_TRANSFERRED (transfert de propriété de boutique — trigger SQL)
--   * ACCESS_REVOKED              (révocation d'un collaborateur/ambassadeur — trigger SQL)
--   * ACCESS_GRANTED              (ajout d'un collaborateur/ambassadeur — trigger SQL)
--   * KYC_ADMIN_DECISION          (validation / rejet KYC)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.security_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID NULL,
    actor_email TEXT NULL,
    tenant_id TEXT NULL,
    action TEXT NOT NULL,
    severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
    ip_address TEXT NULL,
    user_agent TEXT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_tenant_created
    ON public.security_audit_logs (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_actor_created
    ON public.security_audit_logs (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_action
    ON public.security_audit_logs (action, created_at DESC);

-- Immuabilité stricte : aucun UPDATE ni DELETE autorisé sur le journal d'audit
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'AUDIT_LOG_IMMUTABLE: Les journaux d''audit ne peuvent être ni modifiés ni supprimés.';
END;
$$;

DROP TRIGGER IF EXISTS trg_security_audit_logs_immutable ON public.security_audit_logs;
CREATE TRIGGER trg_security_audit_logs_immutable
    BEFORE UPDATE OR DELETE ON public.security_audit_logs
    FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- RLS stricte : lecture seule pour le propriétaire du tenant ou super-admin (jamais les délégués)
ALTER TABLE public.security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_logs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.security_audit_logs FROM anon;
REVOKE UPDATE, DELETE ON public.security_audit_logs FROM authenticated;
GRANT SELECT ON public.security_audit_logs TO authenticated;

DROP POLICY IF EXISTS security_audit_logs_service_role_all ON public.security_audit_logs;
CREATE POLICY security_audit_logs_service_role_all
    ON public.security_audit_logs
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS security_audit_logs_owner_select ON public.security_audit_logs;
CREATE POLICY security_audit_logs_owner_select
    ON public.security_audit_logs
    FOR SELECT
    TO authenticated
    USING (
        actor_user_id = auth.uid()
        OR (
            tenant_id IS NOT NULL
            AND to_regprocedure('public.nana_rls_can_access_tenant(text,text)') IS NOT NULL
            AND public.nana_rls_can_access_tenant(tenant_id, NULL)
        )
    );

-- Helper sécurisé pour les triggers (contourne RLS lors de l'insertion d'audit)
CREATE OR REPLACE FUNCTION public.nana_write_audit_log(
    p_actor_user_id UUID,
    p_tenant_id TEXT,
    p_action TEXT,
    p_severity TEXT DEFAULT 'warning',
    p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.security_audit_logs (
        actor_user_id, tenant_id, action, severity, ip_address, metadata
    )
    VALUES (
        p_actor_user_id,
        p_tenant_id,
        p_action,
        p_severity,
        NULLIF(current_setting('request.headers', true)::jsonb->>'x-forwarded-for', ''),
        COALESCE(p_metadata, '{}'::jsonb)
    );
EXCEPTION WHEN OTHERS THEN
    -- Ne bloque jamais la transaction métier si request.headers n'est pas défini
    INSERT INTO public.security_audit_logs (actor_user_id, tenant_id, action, severity, metadata)
    VALUES (p_actor_user_id, p_tenant_id, p_action, p_severity, COALESCE(p_metadata, '{}'::jsonb));
END;
$$;

REVOKE ALL ON FUNCTION public.nana_write_audit_log(UUID, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon, authenticated;

-- Trigger automatique 1 : Révocation / ajout / changement de rôle sur public.store_collaborators
CREATE OR REPLACE FUNCTION public.trg_fn_audit_store_collaborators()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.nana_write_audit_log(
            COALESCE(auth.uid(), NEW.owner_user_id, NEW.manager_user_id),
            NEW.tenant_id::text,
            'ACCESS_GRANTED',
            'info',
            jsonb_build_object(
                'manager_user_id', NEW.manager_user_id,
                'role', NEW.role,
                'status', NEW.status,
                'store_name', NEW.store_name
            )
        );
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.status = 'revoked' AND OLD.status IS DISTINCT FROM 'revoked' THEN
            PERFORM public.nana_write_audit_log(
                COALESCE(auth.uid(), NEW.owner_user_id),
                NEW.tenant_id::text,
                'ACCESS_REVOKED',
                'critical',
                jsonb_build_object(
                    'revoked_manager_user_id', NEW.manager_user_id,
                    'previous_status', OLD.status,
                    'role', NEW.role,
                    'store_name', NEW.store_name
                )
            );
        ELSIF NEW.role IS DISTINCT FROM OLD.role OR NEW.permissions IS DISTINCT FROM OLD.permissions THEN
            PERFORM public.nana_write_audit_log(
                COALESCE(auth.uid(), NEW.owner_user_id),
                NEW.tenant_id::text,
                'ACCESS_PERMISSIONS_UPDATED',
                'warning',
                jsonb_build_object(
                    'manager_user_id', NEW.manager_user_id,
                    'old_role', OLD.role,
                    'new_role', NEW.role
                )
            );
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF to_regclass('public.store_collaborators') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_store_collaborators ON public.store_collaborators;
        CREATE TRIGGER trg_audit_store_collaborators
            AFTER INSERT OR UPDATE ON public.store_collaborators
            FOR EACH ROW EXECUTE FUNCTION public.trg_fn_audit_store_collaborators();
    END IF;
END $$;

-- Trigger automatique 2 : Transfert de propriété de boutique sur public.store_transfer_invitations
CREATE OR REPLACE FUNCTION public.trg_fn_audit_store_transfers()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.status = 'accepted' AND OLD.status IS DISTINCT FROM 'accepted' THEN
        PERFORM public.nana_write_audit_log(
            COALESCE(NEW.accepted_by_user_id, auth.uid()),
            NEW.tenant_id::text,
            CASE WHEN NEW.invite_type = 'ownership_transfer'
                 THEN 'STORE_OWNERSHIP_TRANSFERRED'
                 ELSE 'COLLABORATOR_INVITE_ACCEPTED'
            END,
            CASE WHEN NEW.invite_type = 'ownership_transfer' THEN 'critical' ELSE 'info' END,
            jsonb_build_object(
                'invited_by_user_id', NEW.invited_by_user_id,
                'accepted_by_user_id', NEW.accepted_by_user_id,
                'store_name', NEW.store_name,
                'invite_type', NEW.invite_type,
                'role', NEW.role
            )
        );
    END IF;
    RETURN NEW;
END;
$$;

DO $$
BEGIN
    IF to_regclass('public.store_transfer_invitations') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_store_transfers ON public.store_transfer_invitations;
        CREATE TRIGGER trg_audit_store_transfers
            AFTER UPDATE ON public.store_transfer_invitations
            FOR EACH ROW EXECUTE FUNCTION public.trg_fn_audit_store_transfers();
    END IF;
END $$;

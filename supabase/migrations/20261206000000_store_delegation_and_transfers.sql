-- ==============================================================================
-- Migration Supabase : Délégation de Gestion & Transfert de Propriété de Boutiques
-- Fichier : supabase/migrations/20261206000000_store_delegation_and_transfers.sql
-- Description :
--   Permet à un tiers (agence, freelance, assistant, gestionnaire) de créer et
--   gérer des boutiques ou services pour d'autres personnes SANS être vendeur ni
--   propriétaire de l'univers, ni pouvoir accéder aux fonds/retraits du propriétaire.
--   Inclut le transfert de propriété en 1 clic par lien/code d'invitation.
-- ==============================================================================

-- 1. Table public.store_collaborators
CREATE TABLE IF NOT EXISTS public.store_collaborators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id TEXT NOT NULL,
    store_name TEXT NOT NULL DEFAULT 'Boutique Client',
    store_slug TEXT NULL,
    theme_id TEXT NOT NULL DEFAULT 'theme-electro-orange',
    owner_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    manager_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'store_manager'
        CHECK (role IN ('agency_creator', 'store_manager', 'catalog_editor', 'order_operator')),
    permissions JSONB NOT NULL DEFAULT '{
        "can_edit_theme": true,
        "can_manage_products": true,
        "can_manage_orders": true,
        "can_access_wallet": false,
        "can_withdraw_funds": false,
        "can_delete_store": false
    }'::jsonb,
    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN ('active', 'revoked', 'pending_transfer')),
    client_contact TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_store_collaborator_tenant_manager UNIQUE (tenant_id, manager_user_id)
);

COMMENT ON TABLE public.store_collaborators IS
    'Relie un gestionnaire/agence à une boutique client sans lui donner la propriété ni l''accès aux fonds/retraits.';

CREATE INDEX IF NOT EXISTS idx_store_collaborators_tenant_id ON public.store_collaborators (tenant_id);
CREATE INDEX IF NOT EXISTS idx_store_collaborators_manager ON public.store_collaborators (manager_user_id, status);
CREATE INDEX IF NOT EXISTS idx_store_collaborators_owner ON public.store_collaborators (owner_user_id, status);

-- 2. Table public.store_transfer_invitations
CREATE TABLE IF NOT EXISTS public.store_transfer_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id TEXT NOT NULL,
    store_name TEXT NOT NULL DEFAULT 'Boutique',
    invited_by_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    invite_type TEXT NOT NULL DEFAULT 'ownership_transfer'
        CHECK (invite_type IN ('ownership_transfer', 'collaborator_invite')),
    recipient_email TEXT NULL,
    recipient_phone TEXT NULL,
    invite_token TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'store_manager'
        CHECK (role IN ('agency_creator', 'store_manager', 'catalog_editor', 'order_operator')),
    permissions JSONB NOT NULL DEFAULT '{
        "can_edit_theme": true,
        "can_manage_products": true,
        "can_manage_orders": true,
        "can_access_wallet": false,
        "can_withdraw_funds": false,
        "can_delete_store": false
    }'::jsonb,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'revoked', 'expired')),
    accepted_by_user_id UUID NULL REFERENCES auth.users(id) ON DELETE SET NULL,
    accepted_at TIMESTAMPTZ NULL,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_store_transfer_invitations_token ON public.store_transfer_invitations (invite_token);
CREATE INDEX IF NOT EXISTS idx_store_transfer_invitations_tenant ON public.store_transfer_invitations (tenant_id, status);

-- 3. Fonction helper sécurisée : vérifie si l'utilisateur connecté peut gérer une boutique
--    (jamais d'accès wallet/retrait pour un collaborateur non propriétaire)
CREATE OR REPLACE FUNCTION public.can_manage_store(
    p_tenant_id TEXT,
    p_permission TEXT DEFAULT 'can_manage_products'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_has_access BOOLEAN := FALSE;
BEGIN
    IF v_uid IS NULL OR p_tenant_id IS NULL OR p_tenant_id = '' THEN
        RETURN FALSE;
    END IF;

    -- Blocage absolu des permissions financières/destructrices pour les non-propriétaires
    IF p_permission IN ('can_access_wallet', 'can_withdraw_funds', 'can_delete_store') THEN
        SELECT EXISTS (
            SELECT 1 FROM public.store_collaborators sc
            WHERE sc.tenant_id = p_tenant_id
              AND sc.owner_user_id = v_uid
        ) INTO v_has_access;
        RETURN v_has_access;
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM public.store_collaborators sc
        WHERE sc.tenant_id = p_tenant_id
          AND (
              sc.owner_user_id = v_uid
              OR (
                  sc.manager_user_id = v_uid
                  AND sc.status IN ('active', 'pending_transfer')
                  AND COALESCE((sc.permissions ->> p_permission)::boolean, FALSE) = TRUE
              )
          )
    ) INTO v_has_access;

    RETURN v_has_access;
END;
$$;

-- 4. RPC sécurisée : accepter une invitation (transfert de propriété OU accès collaborateur)
CREATE OR REPLACE FUNCTION public.accept_store_invitation(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_inv RECORD;
    v_safe_perms JSONB;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentification requise pour accepter cette invitation.';
    END IF;

    SELECT * INTO v_inv
    FROM public.store_transfer_invitations
    WHERE invite_token = TRIM(p_token)
      AND status = 'pending'
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invitation introuvable, déjà utilisée ou révoquée.';
    END IF;

    IF v_inv.expires_at < NOW() THEN
        UPDATE public.store_transfer_invitations
        SET status = 'expired'
        WHERE id = v_inv.id;
        RAISE EXCEPTION 'Cette invitation a expiré.';
    END IF;

    IF v_inv.invite_type = 'ownership_transfer' THEN
        -- Le destinataire devient propriétaire officiel ; le créateur reste gestionnaire délégué révocable
        UPDATE public.store_collaborators
        SET owner_user_id = v_uid,
            status = 'active',
            updated_at = NOW()
        WHERE tenant_id = v_inv.tenant_id;

        UPDATE public.store_transfer_invitations
        SET status = 'accepted',
            accepted_by_user_id = v_uid,
            accepted_at = NOW()
        WHERE id = v_inv.id;

        RETURN jsonb_build_object(
            'success', TRUE,
            'invite_type', 'ownership_transfer',
            'tenant_id', v_inv.tenant_id,
            'store_name', v_inv.store_name,
            'role', 'owner'
        );
    ELSE
        -- Accès collaborateur : on force les permissions financières à false par sécurité
        v_safe_perms := COALESCE(v_inv.permissions, '{}'::jsonb) || jsonb_build_object(
            'can_access_wallet', FALSE,
            'can_withdraw_funds', FALSE,
            'can_delete_store', FALSE
        );

        INSERT INTO public.store_collaborators (
            tenant_id,
            store_name,
            owner_user_id,
            manager_user_id,
            role,
            permissions,
            status
        )
        VALUES (
            v_inv.tenant_id,
            v_inv.store_name,
            v_inv.invited_by_user_id,
            v_uid,
            v_inv.role,
            v_safe_perms,
            'active'
        )
        ON CONFLICT (tenant_id, manager_user_id)
        DO UPDATE SET
            role = EXCLUDED.role,
            permissions = EXCLUDED.permissions,
            status = 'active',
            updated_at = NOW();

        UPDATE public.store_transfer_invitations
        SET status = 'accepted',
            accepted_by_user_id = v_uid,
            accepted_at = NOW()
        WHERE id = v_inv.id;

        RETURN jsonb_build_object(
            'success', TRUE,
            'invite_type', 'collaborator_invite',
            'tenant_id', v_inv.tenant_id,
            'store_name', v_inv.store_name,
            'role', v_inv.role
        );
    END IF;
END;
$$;

-- 5. Activation RLS sur store_collaborators & store_transfer_invitations
ALTER TABLE public.store_collaborators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_transfer_invitations ENABLE ROW LEVEL SECURITY;

-- Politiques RLS : store_collaborators
DROP POLICY IF EXISTS "Collaborators and owners can view their rows" ON public.store_collaborators;
CREATE POLICY "Collaborators and owners can view their rows"
    ON public.store_collaborators
    FOR SELECT
    USING (auth.uid() = manager_user_id OR auth.uid() = owner_user_id);

DROP POLICY IF EXISTS "Managers can create client store rows" ON public.store_collaborators;
CREATE POLICY "Managers can create client store rows"
    ON public.store_collaborators
    FOR INSERT
    WITH CHECK (auth.uid() = manager_user_id OR auth.uid() = owner_user_id);

DROP POLICY IF EXISTS "Owners can update or revoke collaborators" ON public.store_collaborators;
CREATE POLICY "Owners can update or revoke collaborators"
    ON public.store_collaborators
    FOR UPDATE
    USING (auth.uid() = owner_user_id OR (owner_user_id IS NULL AND auth.uid() = manager_user_id))
    WITH CHECK (auth.uid() = owner_user_id OR (owner_user_id IS NULL AND auth.uid() = manager_user_id));

-- Politiques RLS : store_transfer_invitations
DROP POLICY IF EXISTS "Inviters can manage their invitations" ON public.store_transfer_invitations;
CREATE POLICY "Inviters can manage their invitations"
    ON public.store_transfer_invitations
    FOR ALL
    USING (auth.uid() = invited_by_user_id OR auth.uid() = accepted_by_user_id)
    WITH CHECK (auth.uid() = invited_by_user_id);

GRANT EXECUTE ON FUNCTION public.can_manage_store(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_store_invitation(TEXT) TO authenticated;

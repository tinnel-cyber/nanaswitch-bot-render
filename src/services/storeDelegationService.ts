import { supabase } from '../lib/supabase';
import { getThemeRoutePrefix } from '../utils/themeRoutePrefix';

export type CollaboratorRole =
  | 'agency_creator'
  | 'store_manager'
  | 'catalog_editor'
  | 'order_operator';

export interface StoreCollaboratorPermissions {
  can_edit_theme: boolean;
  can_manage_products: boolean;
  can_manage_orders: boolean;
  can_access_wallet: false;
  can_withdraw_funds: false;
  can_delete_store: false;
}

export interface StoreCollaboratorRecord {
  id: string;
  tenant_id: string;
  store_name: string;
  store_slug?: string | null;
  theme_id: string;
  owner_user_id?: string | null;
  manager_user_id: string;
  role: CollaboratorRole;
  permissions: StoreCollaboratorPermissions;
  status: 'active' | 'revoked' | 'pending_transfer';
  client_contact?: string | null;
  created_at?: string;
}

export interface StoreInvitationResult {
  inviteToken: string;
  inviteUrl: string;
  whatsappShareUrl: string;
}

const DEFAULT_SAFE_PERMISSIONS: StoreCollaboratorPermissions = {
  can_edit_theme: true,
  can_manage_products: true,
  can_manage_orders: true,
  can_access_wallet: false,
  can_withdraw_funds: false,
  can_delete_store: false,
};

function slugifyStoreName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return base || 'boutique';
}

async function resolveUniqueStoreSlug(name: string): Promise<string> {
  const cleanBase = slugifyStoreName(name);
  try {
    const { data } = await supabase
      .from('app_registry')
      .select('id')
      .eq('store_slug', cleanBase)
      .limit(1);
    if (!data || data.length === 0) {
      return cleanBase;
    }
    for (let i = 2; i <= 9; i += 1) {
      const candidate = `${cleanBase}-${i}`;
      const { data: check } = await supabase
        .from('app_registry')
        .select('id')
        .eq('store_slug', candidate)
        .limit(1);
      if (!check || check.length === 0) {
        return candidate;
      }
    }
    return `${cleanBase}-${Math.random().toString(36).substring(2, 5)}`;
  } catch {
    return cleanBase;
  }
}

function generateSecureToken(): string {
  const rand = () => Math.random().toString(36).substring(2, 10);
  return `nana_${rand()}_${Date.now().toString(36)}`;
}

/**
 * Liste les boutiques clients créées ou gérées par l'utilisateur connecté (en tant que gestionnaire/agence)
 */
export async function listManagedClientStores(userId: string): Promise<StoreCollaboratorRecord[]> {
  if (!userId) return [];
  const { data, error } = await supabase
    .from('store_collaborators')
    .select('*')
    .eq('manager_user_id', userId)
    .in('status', ['active', 'pending_transfer'])
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('[StoreDelegation] listManagedClientStores error:', error.message);
    return [];
  }
  return (data || []) as StoreCollaboratorRecord[];
}

/**
 * Liste les gestionnaires délégués ayant accès à une boutique spécifique (vue propriétaire)
 */
export async function listStoreCollaborators(tenantId: string): Promise<StoreCollaboratorRecord[]> {
  if (!tenantId) return [];
  const { data, error } = await supabase
    .from('store_collaborators')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('status', ['active', 'pending_transfer'])
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('[StoreDelegation] listStoreCollaborators error:', error.message);
    return [];
  }
  return (data || []) as StoreCollaboratorRecord[];
}

/**
 * Permet à un gestionnaire/agence de créer une boutique ou un service pour un client
 * SANS devenir vendeur ni propriétaire de l'univers.
 */
export async function createClientStoreAsManager(params: {
  managerUserId: string;
  storeName: string;
  themeId: string;
  clientContact?: string;
}): Promise<StoreCollaboratorRecord> {
  const cleanName = params.storeName.trim();
  if (!cleanName) throw new Error('Veuillez saisir le nom de la boutique ou du service client.');

  const storeSlug = await resolveUniqueStoreSlug(cleanName);
  const tenantId = `store-client-${storeSlug}`;
  const themePrefix = getThemeRoutePrefix(params.themeId || 'theme-electro-orange');
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nsore.shop';
  const publicShopUrl = `${origin}/${themePrefix}/${storeSlug}`;

  // 1. Créer la configuration vitrine dans app_registry (visible immédiatement en aperçu & NaNa Market)
  const { error: regErr } = await supabase.from('app_registry').upsert(
    {
      key: `theme_config_${tenantId}`,
      name: 'theme_config',
      tenant_id: tenantId,
      module_key: 'theme_config',
      theme_key: params.themeId,
      config_json: {
        activeThemeId: params.themeId,
        active_theme_id: params.themeId,
        themePrefix,
        publicShopUrl,
        storeSlug,
        managedByAgency: true,
        customConfig: {
          storeName: cleanName,
          whatsappNumber: params.clientContact?.trim() || '',
        },
      },
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );

  if (regErr) {
    console.warn('[StoreDelegation] app_registry upsert warning:', regErr.message);
  }

  // 2. Enregistrer le créateur comme gestionnaire délégué (owner_user_id = null tant que non transféré)
  const { data, error } = await supabase
    .from('store_collaborators')
    .insert({
      tenant_id: tenantId,
      store_name: cleanName,
      store_slug: storeSlug,
      theme_id: params.themeId,
      owner_user_id: null,
      manager_user_id: params.managerUserId,
      role: 'agency_creator',
      permissions: DEFAULT_SAFE_PERMISSIONS,
      status: 'pending_transfer',
      client_contact: params.clientContact?.trim() || null,
    })
    .select('*')
    .single();

  if (error) {
    throw new Error(
      error.message.includes('relation') || error.message.includes('does not exist')
        ? 'Exécutez d’abord la migration SQL `20261206000000_store_delegation_and_transfers.sql` dans Supabase.'
        : error.message
    );
  }

  return data as StoreCollaboratorRecord;
}

/**
 * Génère un lien d'invitation sécurisé :
 * - 'ownership_transfer' : remet officiellement la boutique à son vrai propriétaire (tout en gardant l'accès gestionnaire)
 * - 'collaborator_invite' : invite un assistant/gestionnaire à gérer la boutique sans accès aux fonds
 */
export async function createStoreInvitation(params: {
  tenantId: string;
  storeName: string;
  invitedByUserId: string;
  inviteType: 'ownership_transfer' | 'collaborator_invite';
  recipientPhone?: string;
  recipientEmail?: string;
  role?: CollaboratorRole;
  permissions?: Partial<Pick<StoreCollaboratorPermissions, 'can_edit_theme' | 'can_manage_products' | 'can_manage_orders'>>;
}): Promise<StoreInvitationResult> {
  const inviteToken = generateSecureToken();
  const safePerms: StoreCollaboratorPermissions = {
    can_edit_theme: params.permissions?.can_edit_theme ?? true,
    can_manage_products: params.permissions?.can_manage_products ?? true,
    can_manage_orders: params.permissions?.can_manage_orders ?? true,
    can_access_wallet: false,
    can_withdraw_funds: false,
    can_delete_store: false,
  };

  const { error } = await supabase.from('store_transfer_invitations').insert({
    tenant_id: params.tenantId,
    store_name: params.storeName,
    invited_by_user_id: params.invitedByUserId,
    invite_type: params.inviteType,
    recipient_email: params.recipientEmail?.trim() || null,
    recipient_phone: params.recipientPhone?.trim() || null,
    invite_token: inviteToken,
    role: params.role || 'store_manager',
    permissions: safePerms,
    status: 'pending',
  });

  if (error) {
    throw new Error(
      error.message.includes('relation') || error.message.includes('does not exist')
        ? 'Exécutez d’abord la migration SQL `20261206000000_store_delegation_and_transfers.sql` dans Supabase.'
        : error.message
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nsore.shop';
  const inviteUrl = `${origin}/?invite_store_token=${encodeURIComponent(inviteToken)}`;
  const msg =
    params.inviteType === 'ownership_transfer'
      ? `Bonjour ! Votre boutique "${params.storeName}" est prête sur Nanasore. Cliquez sur ce lien pour en devenir officiellement propriétaire (accès caisse & retraits) : ${inviteUrl}`
      : `Bonjour ! Vous êtes invité(e) à gérer la boutique "${params.storeName}" sur Nanasore (sans accès aux retraits financiers). Cliquez ici pour activer votre accès gestionnaire : ${inviteUrl}`;

  const cleanDigits = (params.recipientPhone || '').replace(/[^0-9]/g, '');
  const whatsappShareUrl = cleanDigits
    ? `https://wa.me/${cleanDigits}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;

  return { inviteToken, inviteUrl, whatsappShareUrl };
}

/**
 * Accepte une invitation (transfert de propriété ou accès gestionnaire) via RPC sécurisée Supabase
 */
export async function acceptStoreInvitation(token: string): Promise<{
  success: boolean;
  invite_type: 'ownership_transfer' | 'collaborator_invite';
  tenant_id: string;
  store_name: string;
  role: string;
}> {
  const { data, error } = await supabase.rpc('accept_store_invitation', {
    p_token: token.trim(),
  });
  if (error) {
    throw new Error(error.message || "Impossible d'accepter cette invitation.");
  }
  return data as any;
}

/**
 * Révoque immédiatement l'accès d'un gestionnaire délégué (action propriétaire)
 */
export async function revokeCollaboratorAccess(collaboratorId: string): Promise<void> {
  const { error } = await supabase
    .from('store_collaborators')
    .update({ status: 'revoked', updated_at: new Date().toISOString() })
    .eq('id', collaboratorId);

  if (error) {
    throw new Error(error.message || 'Impossible de révoquer cet accès.');
  }
}

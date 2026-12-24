import { supabase } from '../lib/supabase';
import { submitKycSubmission } from '../utils/kycService';
import type { KycSubmission, StoreUser, ThemeCustomizationConfig } from '../types';

export function generateUniverseUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function stripLargeBase64FromKyc(kycObj: any): Record<string, any> {
  if (!kycObj || typeof kycObj !== 'object') return {};
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(kycObj)) {
    if (typeof v === 'string' && v.startsWith('data:') && v.length > 512) {
      cleaned[k] = '[DOCUMENT_TRANSMIS]';
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export function createDefaultUniverseKycForm(overrides: Record<string, any> = {}): Record<string, any> {
  return {
    integration_mode: 'AGREGATED',
    type: 'particulier',
    appName: '',
    sector: 'E-commerce & Vente en ligne',
    customSector: '',
    activityDescription: '',
    website: '',
    description: '',
    byokSaspayKey: '',
    byokSebpayKey: '',
    fullName: '',
    cnibNumber: '',
    cnibRectoName: '',
    cnibRectoUrl: '',
    cnibVersoName: '',
    cnibVersoUrl: '',
    faceSelfieName: '',
    faceSelfieUrl: '',
    phone: '',
    companyName: '',
    companyEmail: '',
    managerName: '',
    managerCnibNumber: '',
    managerCnibRectoName: '',
    managerCnibRectoUrl: '',
    managerCnibVersoName: '',
    managerCnibVersoUrl: '',
    managerSelfieName: '',
    managerSelfieUrl: '',
    rccm: '',
    rccmFileName: '',
    rccmDocUrl: '',
    ifuCompany: '',
    ifuFileName: '',
    ifuDocUrl: '',
    bankRib: '',
    contractSigned: false,
    ...overrides,
  };
}

export interface SubmitUniverseKycDocumentsParams {
  storeId: string;
  storeName?: string;
  userId?: string;
  currentUser?: StoreUser | null;
  form: Record<string, any>;
  type?: 'particulier' | 'entreprise';
  activityDomain?: string;
  activityDescription?: string;
}

export interface SubmitUniverseKycDocumentsResult {
  submissionId: string;
  status: 'pending';
}

/**
 * Étape séparée de dépôt des documents KYC (CNIB/Passeport, selfie, RCCM/IFU)
 * pour un univers déjà créé. La soumission reste en attente de validation Super Admin.
 */
export async function submitUniverseKycDocuments({
  storeId,
  storeName,
  userId,
  currentUser,
  form,
  type,
  activityDomain,
  activityDescription,
}: SubmitUniverseKycDocumentsParams): Promise<SubmitUniverseKycDocumentsResult> {
  const cleanStoreId = String(storeId || '').trim();
  if (!cleanStoreId) {
    throw new Error('Univers introuvable : impossible de rattacher les documents KYC.');
  }

  let targetUid = String(userId || currentUser?.id || currentUser?.uid || '');
  try {
    const { data: sessData } = await supabase.auth.getSession();
    if (sessData?.session?.user?.id) {
      targetUid = sessData.session.user.id;
    }
  } catch {}
  if (!targetUid && typeof window !== 'undefined') {
    try {
      const savedRaw = localStorage.getItem('nana_store_auth_user');
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        targetUid = String(parsed?.id || parsed?.uid || '');
      }
    } catch {}
  }
  if (!targetUid) {
    throw new Error('Session marchande introuvable. Reconnectez-vous pour envoyer vos documents KYC.');
  }

  const isBusiness = (type || form.type) === 'entreprise';
  const docRecto = isBusiness ? form.managerCnibRectoUrl || form.cnibRectoUrl || '' : form.cnibRectoUrl || '';
  const docVerso = isBusiness ? form.managerCnibVersoUrl || form.cnibVersoUrl || '' : form.cnibVersoUrl || '';
  const selfieUrl = isBusiness ? form.managerSelfieUrl || form.faceSelfieUrl || '' : form.faceSelfieUrl || '';
  const rccmDoc = form.rccmDocUrl || '';
  const ifuDoc = form.ifuDocUrl || '';
  const docNumber = isBusiness ? form.managerCnibNumber || form.cnibNumber || '' : form.cnibNumber || '';
  const sectorChosen =
    form.sector === 'Autres' && String(form.customSector || '').trim()
      ? String(form.customSector).trim()
      : String(form.sector || activityDomain || 'E-commerce & Vente en ligne');
  const actDesc = String(form.activityDescription || activityDescription || '').trim();
  const phoneVal = String(form.phone || form.whatsappPhone || currentUser?.phone || '');
  const userEmailVal = String(currentUser?.email || form.companyEmail || form.userEmail || '');
  const displayName = String(storeName || form.appName || form.companyName || form.fullName || 'Univers Marchand').trim();
  const nowIso = new Date().toISOString();
  const submissionId = `kyc-sub-${cleanStoreId}-${Date.now()}`;

  const kycSub: KycSubmission & {
    userId: string;
    businessData?: Record<string, any>;
    individualData?: Record<string, any>;
  } = {
    id: submissionId,
    userId: targetUid,
    storeId: cleanStoreId,
    storeName: displayName,
    companyName: isBusiness ? form.companyName || displayName : undefined,
    managerFullName: isBusiness
      ? form.managerName || form.fullName || displayName
      : form.fullName || displayName,
    managerPhotoUrl: selfieUrl,
    whatsappPhone: phoneVal,
    userEmail: userEmailVal,
    documentType: 'CNIB',
    documentPhotoUrl: docRecto,
    documentVersoUrl: docVerso,
    documentNumber: docNumber,
    businessDocumentUrl: rccmDoc,
    rccmDocPhotoUrl: rccmDoc,
    ifuDocPhotoUrl: ifuDoc,
    rccmNumber: isBusiness ? form.rccm || '' : '',
    ifuNumber: isBusiness ? form.ifuCompany || '' : '',
    activityDomain: sectorChosen,
    briefDescription: actDesc,
    activityDescription: actDesc,
    monetizationModel: 'commission',
    pricingModel: 'commission',
    status: 'pending',
    type: isBusiness ? 'business' : 'individual',
    submittedAt: nowIso,
    businessData: isBusiness
      ? {
          companyName: form.companyName || displayName,
          rccmNumber: form.rccm || '',
          ifuNumber: form.ifuCompany || '',
          companyAddress: form.address || '',
          companyEmail: form.companyEmail || userEmailVal,
          activitySector: sectorChosen,
          sectorDescription: actDesc,
        }
      : undefined,
    individualData: !isBusiness
      ? {
          fullName: form.fullName || displayName,
          activitySector: sectorChosen,
          sectorDescription: actDesc,
          monthlyLimit: 1000000,
        }
      : undefined,
  };

  await submitKycSubmission(kycSub);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`nana_kyc_${cleanStoreId}`, JSON.stringify(kycSub));
      localStorage.setItem(`nana_universe_kyc_status_${cleanStoreId}`, 'PENDING_KYC');
      localStorage.setItem(`nana_studio_universe_status_${cleanStoreId}`, 'PENDING_KYC');
    } catch {}
    try {
      window.dispatchEvent(new CustomEvent('nana_universe_kyc_documents_submitted', {
        detail: { storeId: cleanStoreId, submissionId, status: 'pending' }
      }));
      window.dispatchEvent(new CustomEvent('nana_universes_updated', {
        detail: { universeId: cleanStoreId, status: 'PENDING_KYC' }
      }));
    } catch {}
  }

  return { submissionId, status: 'pending' };
}

export interface CreateUniverseFromKycParams {
  form: Record<string, any>;
  currentUser?: StoreUser | null;
  studioStoreId?: string;
  themeConfig?: ThemeCustomizationConfig | null;
  activeThemeId?: string;
  storeSlug?: string;
}

export interface CreateUniverseFromKycResult {
  universeId: string;
  universeName: string;
  status: 'PENDING_KYC';
}

/**
 * Crée l'Univers Marchand + soumet le dossier pour validation Super Admin.
 * L'univers est immédiatement rattaché au propriétaire authentifié (statut PENDING_KYC),
 * ce qui débloque l'abonnement et le Studio sans attendre la validation Super Admin.
 * Les documents KYC (CNIB, selfie, RCCM/IFU) sont téléversés séparément plus tard depuis le Wallet/Retrait.
 */
export async function createUniverseFromKycForm({
  form,
  currentUser,
  studioStoreId,
  themeConfig,
  activeThemeId,
  storeSlug,
}: CreateUniverseFromKycParams): Promise<CreateUniverseFromKycResult> {
  const newId = generateUniverseUuid();
  const isBusiness = form.type === 'entreprise';
  const isByokMode = form.integration_mode === 'BYOK';
  const appDisplayName = String(
    form.appName || (isBusiness ? form.companyName : form.fullName) || currentUser?.storeName || 'Nouvel Univers'
  ).trim();
  const sectorChosen =
    form.sector === 'Autres' && String(form.customSector || '').trim()
      ? String(form.customSector).trim()
      : String(form.sector || 'E-commerce & Vente en ligne');

  const docRecto = isBusiness
    ? form.managerCnibRectoUrl || form.cnibRectoUrl || ''
    : form.cnibRectoUrl || '';
  const docVerso = isBusiness
    ? form.managerCnibVersoUrl || form.cnibVersoUrl || ''
    : form.cnibVersoUrl || '';
  const selfieUrl = isBusiness
    ? form.managerSelfieUrl || form.faceSelfieUrl || ''
    : form.faceSelfieUrl || '';
  const rccmDoc = form.rccmDocUrl || '';
  const ifuDoc = form.ifuDocUrl || '';
  const docNumber = isBusiness
    ? form.managerCnibNumber || form.cnibNumber || ''
    : form.cnibNumber || '';
  const actDesc = String(form.activityDescription || form.description || '').trim();
  const phoneVal = String(form.phone || form.whatsappPhone || form.managerPhone || currentUser?.phone || '');
  const userEmailVal = String(currentUser?.email || form.companyEmail || '');

  let targetUid = String(currentUser?.id || currentUser?.uid || '');
  try {
    const { data: sessData } = await supabase.auth.getSession();
    if (sessData?.session?.user?.id) {
      targetUid = sessData.session.user.id;
    }
  } catch {
    // Session locale déjà résolue via currentUser
  }
  if (!targetUid && typeof window !== 'undefined') {
    try {
      const savedRaw = localStorage.getItem('nana_store_auth_user');
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        targetUid = String(parsed?.id || parsed?.uid || '');
      }
    } catch {}
  }
  if (!targetUid) {
    throw new Error('Session marchande introuvable. Reconnectez-vous pour créer votre univers.');
  }

  const nowIso = new Date().toISOString();
  const lightweightUniverseKyc = stripLargeBase64FromKyc({
    ...form,
    companyName: isBusiness ? form.companyName : undefined,
    rccm: isBusiness ? form.rccm : undefined,
    ifuCompany: isBusiness ? form.ifuCompany : undefined,
    managerName: isBusiness ? form.managerName : undefined,
    companyEmail: isBusiness ? form.companyEmail : undefined,
    fullName: form.fullName || form.managerName || appDisplayName,
    sector: sectorChosen,
    activityDomain: sectorChosen,
    activityDescription: actDesc,
    briefDescription: actDesc,
  });

  const generatedByokKeys = isByokMode
    ? {
        publicKey: `ns_live_pk_${Math.random().toString(36).substring(2, 14)}${Date.now().toString(36)}`,
        secretKey: `ns_live_sk_${Math.random().toString(36).substring(2, 14)}${Date.now().toString(36)}`,
        webhookSecret: `ns_whsec_${Math.random().toString(36).substring(2, 14)}${Date.now().toString(36)}`,
        mode: 'BYOK',
      }
    : undefined;

  const universePayload = {
    id: newId,
    name: appDisplayName,
    sector: sectorChosen,
    type: form.type === 'entreprise' ? 'entreprise' : 'particulier',
    status: 'PENDING_KYC',
    integration_mode: form.integration_mode || 'AGREGATED',
    api_credits_balance: 5000,
    keys: generatedByokKeys,
    createdAt: nowIso,
    balances: { XOF: 0, USD: 0, XAF: 0, GNF: 0, GHS: 0 },
    monthly_usage: {
      month: nowIso.slice(0, 7),
      volume_xof: 0,
      transaction_count: 0,
    },
    kyc_limits: {
      tier: form.type === 'entreprise' ? 'ENTERPRISE' : 'INDIVIDUAL',
      max_monthly_volume_xof: form.type === 'entreprise' ? 5000000 : 1000000,
      description: isByokMode
        ? 'Mode BYOK Express (0.02 XOF/req - En attente de validation Super Admin)'
        : form.type === 'entreprise'
          ? 'Compte Entreprise Enregistrée'
          : 'Compte Particulier / Indépendant',
    },
    kyc: lightweightUniverseKyc,
    slug: storeSlug || undefined,
    owner_id: targetUid,
    userId: targetUid,
    userEmail: userEmailVal,
    updated_at: nowIso,
  };

  // 1. Persistance serveur canonique : crée l'univers possédé par le JWT (merchants, universes, app_registry, universes.json)
  const apiRes = await fetch('/api/universes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(universePayload),
  });
  const apiJson = await apiRes.json().catch(() => null);
  if (!apiRes.ok || !apiJson?.success) {
    throw new Error(apiJson?.error || "Impossible d'enregistrer l'univers marchand.");
  }

  // 2. Soumission officielle du dossier KYC (déclenche aussi l'alerte Super Admin côté serveur)
  const kycSub: KycSubmission & {
    userId: string;
    businessData?: Record<string, any>;
    individualData?: Record<string, any>;
  } = {
    id: `kyc-sub-${newId}-${Date.now()}`,
    userId: targetUid,
    storeId: newId,
    storeName: appDisplayName,
    companyName: isBusiness ? form.companyName || appDisplayName : undefined,
    managerFullName: isBusiness
      ? form.managerName || form.fullName || appDisplayName
      : form.fullName || appDisplayName,
    managerPhotoUrl: selfieUrl,
    whatsappPhone: phoneVal,
    userEmail: userEmailVal,
    documentType: 'CNIB',
    documentPhotoUrl: docRecto,
    documentVersoUrl: docVerso,
    documentNumber: docNumber,
    businessDocumentUrl: rccmDoc,
    rccmDocPhotoUrl: rccmDoc,
    ifuDocPhotoUrl: ifuDoc,
    rccmNumber: isBusiness ? form.rccm || '' : '',
    ifuNumber: isBusiness ? form.ifuCompany || '' : '',
    activityDomain: sectorChosen,
    briefDescription: actDesc,
    activityDescription: actDesc,
    monetizationModel: 'commission',
    pricingModel: 'commission',
    status: 'pending',
    type: isBusiness ? 'business' : 'individual',
    submittedAt: nowIso,
    businessData: isBusiness
      ? {
          companyName: form.companyName || appDisplayName,
          rccmNumber: form.rccm || '',
          ifuNumber: form.ifuCompany || '',
          companyAddress: form.address || '',
          companyEmail: form.companyEmail || userEmailVal,
          activitySector: sectorChosen,
          sectorDescription: actDesc,
        }
      : undefined,
    individualData: !isBusiness
      ? {
          fullName: form.fullName || appDisplayName,
          activitySector: sectorChosen,
          sectorDescription: actDesc,
          monthlyLimit: 1000000,
        }
      : undefined,
  };

  try {
    await submitKycSubmission(kycSub);
  } catch (kycErr) {
    console.warn('[STUDIO KYC] Soumission KYC notice:', kycErr);
  }

  // 3. Marque l'univers comme relié à cette boutique Studio (même si l'ID local historique diffère)
  if (typeof window !== 'undefined') {
    try {
      if (studioStoreId) {
        localStorage.setItem(`nana_studio_universe_id_${studioStoreId}`, newId);
        localStorage.setItem(`nana_studio_universe_status_${studioStoreId}`, 'PENDING_KYC');
      }
      localStorage.setItem(`nana_universe_kyc_status_${newId}`, 'PENDING_KYC');

      // Migre le thème courant vers le nouvel univers pour que le Studio le retrouve après sélection
      if (themeConfig) {
        localStorage.setItem(`nana_studio_${newId}_theme_customization`, JSON.stringify(themeConfig));
      }
      if (activeThemeId) {
        localStorage.setItem(`nana_active_theme_id_${newId}`, activeThemeId);
        localStorage.setItem(`nana_boutique_theme_id_${newId}`, activeThemeId);
      }
    } catch {}

    // 4. Synchronise la configuration du thème dans app_registry pour le nouvel univers
    if (themeConfig) {
      try {
        await supabase.from('app_registry').upsert(
          {
            key: `theme_config_${newId}`,
            name: 'theme_config',
            tenant_id: newId,
            module_key: 'theme_config',
            theme_key: activeThemeId || 'default',
            config_json: {
              activeThemeId,
              active_theme_id: activeThemeId,
              storeSlug: storeSlug || '',
              customConfig: themeConfig,
              updated_at: nowIso,
            },
            updated_at: nowIso,
          },
          { onConflict: 'key' }
        );
      } catch (themeSyncErr) {
        console.warn('[STUDIO KYC] Sync thème nouvel univers notice:', themeSyncErr);
      }
    }

    try {
      window.dispatchEvent(
        new CustomEvent('nana_universes_updated', {
          detail: { universeId: newId, universeName: appDisplayName, status: 'PENDING_KYC' },
        })
      );
    } catch {}
  }

  return { universeId: newId, universeName: appDisplayName, status: 'PENDING_KYC' };
}

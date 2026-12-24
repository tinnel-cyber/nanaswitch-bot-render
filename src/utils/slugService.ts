/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Service de Résolution Multi-Domaine & Gestion Intelligente des Slugs (Supabase SQL Native)
 * Gère l'accès direct aux boutiques par slug, la persistance Cloud Supabase SQL (tables app_registry, tenants, products),
 * et la création automatique (Auto-Heal) des slugs pour les boutiques, produits et tunnels sans dépendance à Firebase.
 */

import { supabase } from '../lib/supabase';
import { getSafeStoreSlug } from './slugEngine';
import { getThemeRoutePrefix } from './themeRoutePrefix';
import { buildPublicShopUrl } from '../config/domains';

export { getSafeStoreSlug };

/**
 * Convertit un texte en slug propre, URL-safe et sans accents
 */
export function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Auto-Heal Store Slug avec Protection Anti-Collision Stricte :
 * Si le slug existe déjà dans Supabase avec un autre ownerId,
 * ne l'écrase jamais : ajoute un suffixe unique pour préserver
 * l'intégrité du premier compte.
 */
export async function autoHealStoreSlug(storeId: string, storeData: any): Promise<string> {
  const isGenericHex = (s: string) =>
    /^(?:boutique-)?[0-9a-f]{4,10}$/i.test(s.trim()) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s.trim());
  const isPlaceholderName = (s: string) =>
    !s || !s.trim() || /^boutique officielle$/i.test(s.trim()) || /^ma boutique/i.test(s.trim());

  const existingSlug = storeData?.storeSlug || storeData?.slug;
  const cleanStoreId = String(storeId || '').replace(/^store-/, '').replace(/^usr-/, '').trim();
  const hasExplicitStoreName = Boolean(storeData?.storeName && !isPlaceholderName(String(storeData.storeName)));
  const hasReadableStoreId = Boolean(cleanStoreId && cleanStoreId.length >= 3 && !isGenericHex(cleanStoreId));

  if (
    existingSlug &&
    typeof existingSlug === 'string' &&
    existingSlug.trim().length >= 2 &&
    existingSlug !== 'boutique-officielle' &&
    existingSlug !== 'undefined'
  ) {
    const cleanExisting = slugify(existingSlug.trim().replace(/^store-/, '')) || 'ma-boutique';
    // Ne pas conserver un ancien slug générique "boutique-xxxxxx" si la boutique a un vrai nom ou un storeId lisible
    if (!isGenericHex(cleanExisting) || (!hasExplicitStoreName && !hasReadableStoreId)) {
      if (typeof window !== 'undefined') {
        (window as any).storeSlug = cleanExisting;
      }
      return cleanExisting;
    }
  }

  // Toujours utiliser storeName ou storeId en priorité — JAMAIS ownerId d'une agence/admin sur une autre boutique
  const baseName =
    (hasExplicitStoreName ? String(storeData.storeName).trim() : '') ||
    (hasReadableStoreId ? cleanStoreId : '') ||
    (storeData?.displayName && !isPlaceholderName(String(storeData.displayName)) ? String(storeData.displayName).trim() : '') ||
    (storeData?.name && !isPlaceholderName(String(storeData.name)) ? String(storeData.name).trim() : '') ||
    (storeData?.email ? String(storeData.email).split('@')[0] : '') ||
    `boutique-${(cleanStoreId || 'shop').slice(0, 6)}`;

  const baseSlug = slugify(baseName) || getSafeStoreSlug(storeData, { storeId }) || 'ma-boutique';
  let resolvedSlug = baseSlug;

  try {
    // 1. Vérification anti-collision dans Supabase public.tenants
    const { data: collisionData } = await supabase
      .from('tenants')
      .select('id, slug')
      .eq('slug', baseSlug)
      .limit(1)
      .maybeSingle();

    const storeSuffix = (cleanStoreId || '2').replace(/[^a-z0-9]/gi, '').slice(-4).toLowerCase() || '2';

    if (collisionData && collisionData.id !== storeId && collisionData.id !== cleanStoreId) {
      resolvedSlug = `${baseSlug}-${storeSuffix}`;
    } else {
      // 2. Vérification anti-collision dans public.app_registry (theme_config)
      const { data: regCollisions } = await supabase
        .from('app_registry')
        .select('tenant_id')
        .eq('module_key', 'theme_config')
        .filter('config_json->>storeSlug', 'eq', baseSlug)
        .limit(5);

      const allowedIds = new Set([storeId, cleanStoreId, `store-${cleanStoreId}`].filter(Boolean));
      const hasOtherOwner = (regCollisions || []).some(
        (r: any) => r?.tenant_id && !allowedIds.has(String(r.tenant_id))
      );
      if (hasOtherOwner) {
        resolvedSlug = hasReadableStoreId ? slugify(cleanStoreId) : `${baseSlug}-${storeSuffix}`;
      }
    }
  } catch (collisionErr) {
    console.warn('[SLUG ANTI-COLLISION] Notice Supabase :', collisionErr);
  }

  return resolvedSlug;
}

/**
 * Auto-Heal Product Slug : Génère un slug à partir du nom
 */
export async function autoHealProductSlug(storeId: string, productId: string, productData: any): Promise<string> {
  const existingSlug = productData?.productSlug || productData?.slug;
  if (existingSlug && typeof existingSlug === 'string' && existingSlug.trim()) {
    return existingSlug.trim();
  }

  const baseName = productData?.name || productData?.title || productId.replace(/^prod-/, '');
  return slugify(baseName) || productId;
}

/**
 * Auto-Heal Funnel Slug : Génère un slug à partir du titre
 */
export async function autoHealFunnelSlug(funnelId: string, funnelData: any): Promise<string> {
  const existingSlug = funnelData?.funnelSlug || funnelData?.slug;
  if (existingSlug && typeof existingSlug === 'string' && existingSlug.trim()) {
    return existingSlug.trim();
  }

  const baseName = funnelData?.name || funnelData?.title || funnelId.replace(/^funnel-/, '');
  return slugify(baseName) || funnelId;
}

/**
 * Sélectionne la ligne theme_config la plus fiable parmi plusieurs alias/miroirs
 * (privilégie une config personnalisée complète puis la plus récemment mise à jour).
 */
export function pickBestThemeConfigRow<T extends Record<string, any>>(
  rows: T[] | null | undefined,
  preferredTenantIds: string[] = []
): T | null {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const score = (row: T): number => {
    const cfg = row?.config_json && typeof row.config_json === 'object' ? row.config_json : {};
    const hasCustom = cfg.customConfig && typeof cfg.customConfig === 'object' && Object.keys(cfg.customConfig).length > 0 ? 1 : 0;
    const ts = Date.parse(String(row?.updated_at || cfg.updated_at || '')) || 0;
    const prefIdx = preferredTenantIds.indexOf(String(row?.tenant_id || ''));
    const prefScore = prefIdx >= 0 ? (preferredTenantIds.length - prefIdx) * 1000 : 0;
    // Une config présente passe avant tout ; à égalité, le timestamp le plus récent gagne.
    return hasCustom * 1e15 + ts + prefScore;
  };
  return rows.reduce((best, row) => (score(row) > score(best) ? row : best), rows[0]);
}

/**
 * Résout une boutique publique depuis Supabase SQL sans dépendance Firestore.
 * Supporte :
 * 1. La table public.tenants (par slug, id ou custom_domain)
 * 2. La table public.app_registry (par tenant_id ou config_json->>storeSlug)
 */
export async function fetchPublicStoreBySlugOrId(storeSlugOrId: string): Promise<any | null> {
  if (!storeSlugOrId) return null;
  const cleanParam = decodeURIComponent(storeSlugOrId).trim();
  const cleanSlugOnly = cleanParam.replace(/^store-/, '');

  try {
    const isStoreUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanParam);
    
    // A. Recherche dans public.tenants
    let tenantQuery = supabase.from('tenants').select('*');
    if (isStoreUUID) {
      tenantQuery = tenantQuery.or(`id.eq.${cleanParam},slug.eq.${cleanSlugOnly},custom_domain.eq.${cleanParam}`);
    } else {
      tenantQuery = tenantQuery.or(`slug.eq.${cleanSlugOnly},custom_domain.eq.${cleanParam}`);
    }

    const { data: tenantData } = await tenantQuery.limit(1).maybeSingle();

    if (tenantData) {
      const tenantId = tenantData.id;
      const { data: appReg } = await supabase
        .from('app_registry')
        .select('*')
        .eq('tenant_id', tenantId)
        .eq('module_key', 'theme_config')
        .maybeSingle();

      const themeCfg = (appReg?.config_json as any) || {};
      const themeId = themeCfg.activeThemeId || themeCfg.active_theme_id || appReg?.theme_key || tenantData.settings?.themeId || 'theme-minimal-royal';
      const resolvedSlug = tenantData.slug || cleanSlugOnly;
      const prefix = getThemeRoutePrefix(themeId, themeCfg.blankIndex || 1);
      const publicShopUrl = buildPublicShopUrl(resolvedSlug, { themeId, blankIndex: themeCfg.blankIndex });

      return {
        id: tenantId,
        storeName: tenantData.name,
        name: tenantData.name,
        storeSlug: resolvedSlug,
        slug: resolvedSlug,
        tenantSlug: resolvedSlug,
        logoUrl: tenantData.logo_url,
        primaryColor: tenantData.primary_color,
        activeThemeId: themeId,
        active_theme_id: themeId,
        activeThemePrefix: prefix,
        publicShopUrl,
        themeCustomization: themeCfg.customConfig || tenantData.settings?.customConfig,
        customization: themeCfg.customConfig?.customization || tenantData.settings?.customConfig?.customization,
        ...tenantData.settings
      };
    }

    // B. Recherche dans app_registry par tenant_id (y compris boutiques déléguées client- / store-client-) ou par config_json->>storeSlug
    const bareClientSlug = cleanSlugOnly.replace(/^client-/, '');
    const searchKeys = Array.from(
      new Set([
        cleanParam,
        cleanSlugOnly,
        `store-${cleanSlugOnly}`,
        `client-${bareClientSlug}`,
        `store-client-${bareClientSlug}`
      ].filter(Boolean))
    );
    let { data: regList } = await supabase
      .from('app_registry')
      .select('*')
      .eq('module_key', 'theme_config')
      .in('tenant_id', searchKeys)
      .limit(20);

    let bestReg = pickBestThemeConfigRow(regList, searchKeys);
    if (!bestReg) {
      const { data: slugRows } = await supabase
        .from('app_registry')
        .select('*')
        .eq('module_key', 'theme_config')
        .filter('config_json->>storeSlug', 'eq', cleanSlugOnly)
        .limit(20);
      bestReg = pickBestThemeConfigRow(slugRows, searchKeys);
    }

    if (bestReg) {
      const reg = bestReg;
      const cfg = (reg.config_json as any) || {};
      const themeId = cfg.activeThemeId || cfg.active_theme_id || reg.theme_key || 'theme-minimal-royal';
      const resolvedSlug = cfg.storeSlug || cleanSlugOnly;
      const prefix = getThemeRoutePrefix(themeId, cfg.blankIndex || 1);
      const publicShopUrl = buildPublicShopUrl(resolvedSlug, { themeId, blankIndex: cfg.blankIndex });

      return {
        id: reg.tenant_id || cleanParam,
        storeName: cfg.customConfig?.storeName || resolvedSlug,
        name: cfg.customConfig?.storeName || resolvedSlug,
        storeSlug: resolvedSlug,
        slug: resolvedSlug,
        tenantSlug: resolvedSlug,
        logoUrl: cfg.customConfig?.logoUrl,
        primaryColor: cfg.colors?.primary || cfg.customConfig?.primaryAccentColor,
        activeThemeId: themeId,
        active_theme_id: themeId,
        activeThemePrefix: prefix,
        publicShopUrl,
        themeCustomization: cfg.customConfig,
        customization: cfg.customConfig?.customization
      };
    }
  } catch (supaErr) {
    console.warn('[SUPABASE STORE RESOLUTION] Notice :', supaErr);
  }

  return null;
}

/**
 * Récupère tous les produits publics associés à une boutique depuis Supabase SQL.
 */
export async function fetchPublicStoreProducts(storeId: string): Promise<any[]> {
  if (!storeId) return [];
  const cleanId = storeId.trim();
  const cleanSlug = cleanId.replace(/^store-/, '');
  const searchIds = Array.from(new Set([cleanId, cleanSlug, `store-${cleanSlug}`]));

  // 1. Chargement prioritaire depuis app_registry (module_key: products)
  try {
    const { data: regList } = await supabase
      .from('app_registry')
      .select('config_json')
      .in('tenant_id', searchIds)
      .eq('module_key', 'products');

    if (regList && regList.length > 0) {
      for (const reg of regList) {
        if (reg?.config_json?.products && Array.isArray(reg.config_json.products) && reg.config_json.products.length > 0) {
          return reg.config_json.products;
        }
      }
    }
  } catch (err) {
    console.warn('[SUPABASE] Erreur lecture catalogue app_registry :', err);
  }

  // 2. Chargement depuis public.products
  try {
    const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanId);
    let prodQuery = supabase.from('products').select('*');
    if (isUUID) {
      prodQuery = prodQuery.or(`tenant_id.eq.${cleanId},organization_id.eq.${cleanId},vendor_id.eq.${cleanId}`);
    } else {
      prodQuery = prodQuery.in('vendor_id', searchIds);
    }

    const { data: supaProducts, error: supaErr } = await prodQuery.limit(60);

    if (!supaErr && supaProducts && supaProducts.length > 0) {
      return supaProducts.map((p: any) => ({
        id: String(p.id),
        name: p.title || p.name || 'Produit',
        slug: p.slug || slugify(p.name || p.title || p.id),
        productSlug: p.slug || slugify(p.name || p.title || p.id),
        price: Number(p.price) || 0,
        originalPrice: Number(p.originalPrice || p.original_price) || 0,
        category: p.category || 'Tous les produits',
        image: p.thumbnail_url || p.image_url || p.image || '',
        stock: p.stock ?? 10,
        description: p.richDescription || p.description || '',
        storeId
      }));
    }
  } catch (err) {
    console.warn('[SUPABASE] Erreur lecture catalogue produits vitrine :', err);
  }

  return [];
}

/**
 * Récupère un produit public précis par son slug ou son ID depuis Supabase SQL
 */
export async function fetchPublicProductBySlugOrId(storeId: string, productSlugOrId: string): Promise<any | null> {
  if (!storeId || !productSlugOrId) return null;
  const cleanParam = decodeURIComponent(productSlugOrId).trim().toLowerCase();

  const prods = await fetchPublicStoreProducts(storeId);
  return prods.find((p: any) => 
    p.id === cleanParam ||
    (p.slug && p.slug.toLowerCase() === cleanParam) ||
    (p.productSlug && p.productSlug.toLowerCase() === cleanParam)
  ) || null;
}

export interface PersistTenantSlugResult {
  slug: string;
  publicShopUrl: string;
  themePrefix: string;
}

/**
 * Persiste la configuration de slug et de thème pour un tenant dans Supabase SQL
 */
export async function ensureAndPersistTenantSlug(
  storeId: string,
  storeData?: any,
  ownerId?: string,
  options?: { themeId?: string; blankIndex?: number }
): Promise<string> {
  if (!storeId && !ownerId && !storeData) return 'ma-boutique';
  const effectiveStoreId = storeId || ownerId || 'boutique';
  const rawStoreName = storeData?.storeName || storeData?.displayName || storeData?.name || '';

  // Lire la ligne theme_config existante pour ne JAMAIS écraser les personnalisations
  // (logo, hero, slides, footer...) lors d'un simple auto-heal de slug ou changement de thème.
  let existingRegistryConfig: Record<string, any> = {};
  let existingThemeKey = '';
  try {
    const { data: existingReg } = await supabase
      .from('app_registry')
      .select('config_json, theme_key')
      .eq('key', `theme_config_${effectiveStoreId}`)
      .maybeSingle();
    if (existingReg?.config_json && typeof existingReg.config_json === 'object') {
      existingRegistryConfig = existingReg.config_json as Record<string, any>;
    }
    if (existingReg?.theme_key) existingThemeKey = String(existingReg.theme_key);
  } catch {}

  const existingCustomConfig =
    existingRegistryConfig.customConfig && typeof existingRegistryConfig.customConfig === 'object'
      ? existingRegistryConfig.customConfig
      : undefined;
  const storeName =
    rawStoreName ||
    existingCustomConfig?.storeName ||
    existingRegistryConfig.storeName ||
    '';

  const resolvedSlug = await autoHealStoreSlug(effectiveStoreId, {
    ...storeData,
    storeName,
    slug: storeData?.slug || storeData?.storeSlug || existingRegistryConfig.storeSlug,
    storeSlug: storeData?.storeSlug || storeData?.slug || existingRegistryConfig.storeSlug,
    storeId: effectiveStoreId,
    ownerId: ownerId || effectiveStoreId,
  });

  let activeThemeId = options?.themeId || 
    storeData?.activeThemeId || 
    storeData?.active_theme_id || 
    storeData?.themeId ||
    existingRegistryConfig.activeThemeId ||
    existingRegistryConfig.active_theme_id ||
    existingThemeKey;

  if (!activeThemeId && typeof window !== 'undefined') {
    try {
      activeThemeId =
        localStorage.getItem(`nana_active_theme_id_${effectiveStoreId}`) ||
        localStorage.getItem(`nana_boutique_theme_id_${effectiveStoreId}`);
    } catch {}
  }

  activeThemeId = activeThemeId || 'theme-minimal-royal';

  const blankThemeIndex = options?.blankIndex || 
    storeData?.blankThemeIndex || 
    existingRegistryConfig.blankIndex ||
    (typeof window !== 'undefined' ? Number(localStorage.getItem(`nana_blank_theme_index_${effectiveStoreId}`)) : null) || 
    1;

  const activeThemePrefix = getThemeRoutePrefix(activeThemeId, blankThemeIndex);
  const publicShopUrl = buildPublicShopUrl(resolvedSlug, { 
    themeId: activeThemeId, 
    blankIndex: blankThemeIndex 
  });

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(`nana_tenant_slug_${effectiveStoreId}`, resolvedSlug);
      localStorage.setItem(`nana_active_theme_id_${effectiveStoreId}`, activeThemeId);
      localStorage.setItem(`nana_boutique_theme_id_${effectiveStoreId}`, activeThemeId);
      localStorage.setItem(`nana_active_theme_prefix_${effectiveStoreId}`, activeThemePrefix);
      localStorage.setItem(`nana_public_shop_url_${effectiveStoreId}`, publicShopUrl);
      localStorage.setItem(`nana_blank_theme_index_${effectiveStoreId}`, String(blankThemeIndex));
    } catch {}
  }

  // Persistance Supabase SQL dans public.app_registry
  try {
    const primaryTenantKey = effectiveStoreId;
    const rawCustomConfig = storeData?.themeCustomization || storeData?.customConfig;
    const safeStoreName =
      (storeName && !/^boutique officielle$/i.test(storeName.trim()) ? storeName.trim() : '') ||
      rawCustomConfig?.storeName ||
      existingCustomConfig?.storeName ||
      existingRegistryConfig.storeName ||
      undefined;
    const mergedCustomConfig = rawCustomConfig
      ? { ...rawCustomConfig, ...(safeStoreName && !rawCustomConfig.storeName ? { storeName: safeStoreName } : {}) }
      : existingCustomConfig
        ? { ...existingCustomConfig, ...(safeStoreName && !existingCustomConfig.storeName ? { storeName: safeStoreName } : {}) }
        : (safeStoreName ? { storeName: safeStoreName } : undefined);

    const nextRegistryConfig = {
      ...existingRegistryConfig,
      activeThemeId,
      active_theme_id: activeThemeId,
      themePrefix: activeThemePrefix,
      publicShopUrl,
      storeSlug: resolvedSlug,
      ...(safeStoreName ? { storeName: safeStoreName } : {}),
      ...(mergedCustomConfig ? { customConfig: mergedCustomConfig } : {}),
      updated_at: new Date().toISOString()
    };

    await supabase
      .from('app_registry')
      .upsert({
        key: `theme_config_${primaryTenantKey}`,
        name: 'theme_config',
        tenant_id: primaryTenantKey,
        module_key: 'theme_config',
        theme_key: activeThemeId,
        config_json: nextRegistryConfig,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });

    // Enregistrement miroir UNIQUEMENT si le slug épuré est un vrai slug lisible (jamais un slug générique boutique-xxxxxx)
    const cleanSlug = resolvedSlug.replace(/^store-/, '');
    const isGenericHexSlug = /^(?:boutique-)?[0-9a-f]{4,10}$/i.test(cleanSlug);
    if (cleanSlug && cleanSlug !== primaryTenantKey && !isGenericHexSlug) {
      let existingMirrorConfig: Record<string, any> = {};
      try {
        const { data: mirrorRow } = await supabase
          .from('app_registry')
          .select('config_json')
          .eq('key', `theme_config_${cleanSlug}`)
          .maybeSingle();
        if (mirrorRow?.config_json && typeof mirrorRow.config_json === 'object') {
          existingMirrorConfig = mirrorRow.config_json as Record<string, any>;
        }
      } catch {}
      const mirrorCustomConfig = mergedCustomConfig || existingMirrorConfig.customConfig;
      await supabase
        .from('app_registry')
        .upsert({
          key: `theme_config_${cleanSlug}`,
          name: 'theme_config',
          tenant_id: cleanSlug,
          module_key: 'theme_config',
          theme_key: activeThemeId,
          config_json: {
            ...existingMirrorConfig,
            activeThemeId,
            active_theme_id: activeThemeId,
            themePrefix: activeThemePrefix,
            publicShopUrl,
            storeSlug: resolvedSlug,
            ...(safeStoreName ? { storeName: safeStoreName } : {}),
            ...(mirrorCustomConfig ? { customConfig: mirrorCustomConfig } : {}),
            updated_at: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        }, { onConflict: 'key' });
    }

    const isTenantUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(primaryTenantKey);
    if (isTenantUUID) {
      await supabase
        .from('tenants')
        .upsert({
          id: primaryTenantKey,
          name: storeName || resolvedSlug,
          slug: resolvedSlug,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });
    }
  } catch (supaErr) {
    console.warn('[THEMES SUPABASE ERROR] Notice sauvegarde Supabase :', supaErr);
  }

  return resolvedSlug;
}

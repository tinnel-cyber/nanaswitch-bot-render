/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Service NaNa Market • L'Annuaire B2B2C des Boutiques
 * Permet la découverte publique des boutiques en ligne sans rechercher produit par produit.
 * Logique de monétisation : Les marchands au Plan Pro apparaissent systématiquement en haut.
 */

import { supabase } from '../lib/supabase';
import { MarketDirectoryStore, DirectoryMerchantType } from '../types';
import { getThemeRoutePrefix } from '../utils/themeRoutePrefix';
import { isSocialOrDirectVideoUrl, parseCatalogMediaUrl } from '../utils/socialVideoEmbed';

// ============================================================================
// 1. CATÉGORIES OFFICIELLES DU CENTRE COMMERCIAL DIGITAL
// ============================================================================
export const DIRECTORY_CATEGORIES = [
  'Toutes les Catégories',
  'Agriculture & Élevage',
  'Électronique & High-Tech',
  'Mode & Prêt-à-Porter',
  'Alimentation & Épicerie',
  'Formations & E-learning',
  'Webinaires & Lives',
  'Coaching & Consulting',
  'Santé, Beauté & Cosmétiques',
  'Maison, Meubles & Déco',
  'Bijouterie & Luxe',
  'Enfants & Bébés',
  'Auto & Quincaillerie'
] as const;

export type DirectoryCategory = typeof DIRECTORY_CATEGORIES[number];

// ============================================================================
// 2. SEED DATA : BOUTIQUES PILOTES DU CENTRE COMMERCIAL (FALLBACK HAUTE FIDÉLITÉ)
// ============================================================================
export const SEED_DIRECTORY_STORES: MarketDirectoryStore[] = [];

// ============================================================================
// 3. LOGIQUE DE MONÉTISATION (PLAN PRO) : VÉRIFICATION ET PRIORITISATION
// ============================================================================

/**
 * Vérifie si un marchand bénéficie d'un abonnement Pro ou Élite
 */
export function isProStore(store: MarketDirectoryStore): boolean {
  if (store.verified) return true;
  const plan = String(store.plan || store.subscriptionPlan || '').toLowerCase();
  return plan.includes('pro') || plan.includes('elite') || plan.includes('vip') || plan.includes('enterprise');
}

/**
 * Trie systématiquement les boutiques en affichant les marchands Pro en premier (haut de liste),
 * suivi des boutiques ordinaires triées par note ou volume d'activité.
 */
export function sortStoresWithProFirst(stores: MarketDirectoryStore[]): MarketDirectoryStore[] {
  return [...stores].sort((a, b) => {
    const aPro = isProStore(a);
    const bPro = isProStore(b);

    // 1. Les comptes Pro sont strictement prioritaires
    if (aPro && !bPro) return -1;
    if (!aPro && bPro) return 1;

    // 2. En sous-classement, privilégier la note puis le volume
    const ratingDiff = (b.rating || 0) - (a.rating || 0);
    if (Math.abs(ratingDiff) > 0.05) return ratingDiff;

    return (b.salesCount || 0) - (a.salesCount || 0);
  });
}

// ============================================================================
// 4. RÉCUPÉRATION DES BOUTIQUES DEPUIS SUPABASE ET DU CACHE
// ============================================================================

const CACHE_KEY = 'nana_market_directory_cache_v2';
const PRODUCTS_CACHE_KEY = 'nana_market_products_cache_v1';

/**
 * Lecture synchrone 0ms du cache local des boutiques (Stale-While-Revalidate)
 */
export function getCachedDirectoryStores(): MarketDirectoryStore[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((s: any) => !isExcludedSystemStore(s?.storeId || s?.id) && !isExcludedSystemStore(s?.slug))
      : [];
  } catch {
    return [];
  }
}

/**
 * Lecture synchrone 0ms du cache local des produits Marketplace (Stale-While-Revalidate)
 */
export function getCachedMarketplaceProducts(): MarketplaceProductOffer[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PRODUCTS_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((p: any) => !isExcludedSystemStore(p?.storeId) && !isExcludedSystemStore(p?.storeSlug))
      : [];
  } catch {
    return [];
  }
}

const EXCLUDED_SYSTEM_STORE_KEYS = new Set([
  'sandbox',
  'sandbox-admin',
  'demo-admin',
  'ma-boutique',
  '45d5574e',
  'boutique-45d557',
  '45d5574e-518a-4b10-b7c0-e2a298cce5a8',
  '4d1b5511',
  'boutique-4d1b55',
  '4d1b5511-38a7-4b7f-9d18-542384de5ba9',
]);

function isExcludedSystemStore(idOrSlug?: string | null): boolean {
  const clean = String(idOrSlug || '')
    .trim()
    .toLowerCase()
    .replace(/^store-/, '');
  return !clean || EXCLUDED_SYSTEM_STORE_KEYS.has(clean);
}

/**
 * Récupère automatiquement toutes les boutiques actives de la plateforme (style Amazon)
 * directement depuis les vrais sites vitrines (`theme_config`) et catalogues (`products`),
 * sans exiger de carte manuelle préalable.
 * Respecte les refus/masquages Super Admin (`status === 'rejected'`) et désinscriptions marchands.
 */
export async function getDirectoryStores(): Promise<MarketDirectoryStore[]> {
  const mergedStoresMap = new Map<string, MarketDirectoryStore>();
  const blockedStoreKeys = new Set<string>();
  const legacyCardOverlay = new Map<string, any>();

  // 1. Initialise avec les boutiques pilotes de référence si présentes
  SEED_DIRECTORY_STORES.forEach((s) => {
    const key = normalizeStoreKey(s.storeId || s.id);
    if (key) mergedStoresMap.set(key, s);
  });

  // 2. Lecture temps réel depuis Supabase SQL : vrais sites vitrines + catalogues produits + modération
  try {
    const [themeRes, productsRes, cardsRes, dirSettingsRes, liveRes] = await Promise.all([
      supabase
        .from('app_registry')
        .select('tenant_id, key, name, config_json, updated_at')
        .eq('module_key', 'theme_config')
        .limit(200),
      supabase
        .from('app_registry')
        .select('tenant_id, key, config_json, updated_at')
        .eq('module_key', 'products')
        .limit(200),
      supabase
        .from('app_registry')
        .select('tenant_id, key, config_json')
        .eq('module_key', 'market_cards')
        .limit(200),
      supabase
        .from('app_registry')
        .select('tenant_id, key, config_json')
        .eq('module_key', 'store_directory_settings')
        .limit(200),
      supabase
        .from('live_sessions')
        .select('tenant_id, title, is_live, status, viewer_count, updated_at')
        .or('status.eq.live,is_live.eq.true')
        .limit(100)
        .then((res) => res, () => ({ data: [] as any[], error: null })),
    ]);

    // 0. Index des sessions live réellement actives (fraîcheur <= 90 min pour bloquer toute vieille session fantôme)
    const LIVE_SESSION_MAX_AGE_MS = 90 * 60 * 1000;
    const nowMs = Date.now();
    const liveSessionsByStore = new Map<string, { title?: string; viewerCount: number }>();
    (liveRes?.data || []).forEach((row: any) => {
      if (row?.status === 'ended') return;
      const isActivelyLive = row?.status === 'live' || row?.is_live === true;
      if (!isActivelyLive) return;
      const updatedMs = row?.updated_at ? Date.parse(String(row.updated_at)) : NaN;
      if (!Number.isFinite(updatedMs) || nowMs - updatedMs > LIVE_SESSION_MAX_AGE_MS) return;
      const key = normalizeStoreKey(row?.tenant_id);
      if (!key || isExcludedSystemStore(key)) return;
      const prev = liveSessionsByStore.get(key);
      const viewers = Number(row?.viewer_count || 0);
      if (!prev || viewers >= prev.viewerCount) {
        liveSessionsByStore.set(key, {
          title: row?.title ? String(row.title) : undefined,
          viewerCount: viewers,
        });
      }
    });

    // A. Enregistrer les refus/masquages Super Admin et métadonnées legacy éventuelles
    (cardsRes.data || []).forEach((row: any) => {
      const cData = (row.config_json as any) || {};
      const rawId = cData.storeId || cData.id || row.tenant_id || row.key?.replace(/^market_card_/, '');
      const key = normalizeStoreKey(rawId);
      if (!key) return;
      const stLower = String(cData.status || '').toLowerCase();
      if (
        stLower === 'rejected' ||
        stLower === 'suspended' ||
        stLower === 'banned' ||
        stLower === 'hidden' ||
        cData.moderationHidden === true
      ) {
        blockedStoreKeys.add(key);
        return;
      }
      legacyCardOverlay.set(key, cData);
    });

    // B. Enregistrer les préférences d'annuaire marchands (opt-out explicite)
    (dirSettingsRes.data || []).forEach((row: any) => {
      const cfg = (row.config_json as any) || {};
      const rawId = row.tenant_id || row.key?.replace(/^store_dir_/, '');
      const key = normalizeStoreKey(rawId);
      if (!key) return;
      if (cfg.isListedInDirectory === false) {
        blockedStoreKeys.add(key);
      } else {
        const existingOverlay = legacyCardOverlay.get(key) || {};
        legacyCardOverlay.set(key, { ...existingOverlay, ...cfg });
      }
    });

    // C. Construire les boutiques depuis les vrais sites vitrines (`theme_config`)
    // Détection des collisions de slug (ex: ancien bug UID ayant écrit "boutique-4d1b55" sur plusieurs boutiques distinctes)
    const slugTenantsMap = new Map<string, Set<string>>();
    (themeRes.data || []).forEach((row: any) => {
      const cfg = (row.config_json as any) || {};
      const rawStoreId = String(row.tenant_id || row.key?.replace(/^theme_config_/, '') || '').trim();
      const canonicalKey = normalizeStoreKey(rawStoreId);
      const declaredSlug = String(cfg.storeSlug || '').trim().toLowerCase().replace(/^store-/, '');
      if (declaredSlug && canonicalKey) {
        if (!slugTenantsMap.has(declaredSlug)) slugTenantsMap.set(declaredSlug, new Set());
        slugTenantsMap.get(declaredSlug)!.add(canonicalKey);
      }
    });

    const isGenericHexSlug = (s: string) =>
      /^(?:boutique-)?[0-9a-f]{4,10}$/i.test(s) ||
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

    const formatReadableStoreName = (slugStr: string) =>
      slugStr
        .replace(/^(?:store|client)-/i, '')
        .replace(/[-_]+/g, ' ')
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());

    (themeRes.data || []).forEach((row: any) => {
      const cfg = (row.config_json as any) || {};
      const custom = cfg.customConfig || {};
      const rawStoreId = String(row.tenant_id || row.key?.replace(/^theme_config_/, '') || '').trim();
      const cleanStoreId = rawStoreId.replace(/^store-/, '').trim();
      const declaredSlug = String(cfg.storeSlug || '').trim().replace(/^store-/, '');
      const canonicalKey = normalizeStoreKey(rawStoreId || declaredSlug);
      if (isExcludedSystemStore(canonicalKey) || blockedStoreKeys.has(canonicalKey)) return;

      const isCollidingSlug = Boolean(
        declaredSlug && (slugTenantsMap.get(declaredSlug.toLowerCase())?.size || 0) > 1
      );
      const hasReadableStoreId = Boolean(cleanStoreId && !isGenericHexSlug(cleanStoreId));

      // Si le storeSlug déclaré est générique (boutique-4d1b55) ou en collision entre plusieurs boutiques,
      // utiliser impérativement l'identifiant propre de la boutique (ex: client-aidara-telecom)
      const rawSlug =
        !declaredSlug || ((isCollidingSlug || isGenericHexSlug(declaredSlug)) && hasReadableStoreId)
          ? cleanStoreId || declaredSlug
          : isCollidingSlug
          ? cleanStoreId || declaredSlug
          : declaredSlug;

      const overlay = legacyCardOverlay.get(canonicalKey) || {};
      const explicitName = String(custom.storeName || cfg.storeName || overlay.storeName || '').trim();
      const isPlaceholderName =
        !explicitName ||
        /^boutique officielle$/i.test(explicitName) ||
        /^ma boutique/i.test(explicitName) ||
        isGenericHexSlug(explicitName.replace(/\s+/g, '-'));
      const storeName = !isPlaceholderName
        ? explicitName
        : hasReadableStoreId
        ? formatReadableStoreName(cleanStoreId)
        : formatReadableStoreName(rawSlug);
      if (!storeName) return;

      const activeThemeId = String(cfg.activeThemeId || cfg.active_theme_id || 'theme-minimal-royal').trim();
      const lowerTheme = activeThemeId.toLowerCase();
      const themePrefix = String(
        activeThemeId ? getThemeRoutePrefix(activeThemeId) : (cfg.themePrefix || 'mr')
      ).trim();
      const isDigitalTheme = lowerTheme.includes('digital') || lowerTheme.includes('academy-cinema');
      const isLiveTheme = lowerTheme.includes('livestream');
      const isServiceTheme = lowerTheme.includes('service-portfolio') || lowerTheme.includes('service');
      const isAgriTheme = lowerTheme.includes('agri') || lowerTheme.includes('elevage');

      const inferredMerchantType: DirectoryMerchantType =
        overlay.merchantType ||
        (isDigitalTheme ? 'digital_creator' : isLiveTheme ? 'event_host' : 'physical_store');

      const defaultCategory = isAgriTheme
        ? 'Agriculture & Élevage'
        : isDigitalTheme
        ? 'Formations & E-learning'
        : isLiveTheme
        ? 'Webinaires & Lives'
        : isServiceTheme
        ? 'Coaching & Consulting'
        : 'Commerce Général';

      const category = String(
        overlay.category || custom.category || cfg.category || defaultCategory
      );
      const city = String(overlay.city || custom.city || cfg.city || 'En ligne');
      const phone = String(custom.whatsappNumber || custom.phone || overlay.phone || '');
      const rawShopUrl = String(cfg.publicShopUrl || overlay.shopUrl || '');
      let shopUrl =
        rawShopUrl && !lowerTheme.includes('blank') && /\/i\//i.test(rawShopUrl)
          ? rawShopUrl.replace(/\/i\//i, `/${themePrefix}/`)
          : rawShopUrl;
      if (isCollidingSlug || (declaredSlug && declaredSlug !== rawSlug)) {
        shopUrl = `https://nsore.shop/${themePrefix}/${encodeURIComponent(rawSlug)}`;
      }
      const updatedMs = row.updated_at ? new Date(row.updated_at).getTime() : Date.now();
      const baseTags = Array.isArray(overlay.searchTags)
        ? overlay.searchTags
        : [storeName.toLowerCase(), category.toLowerCase(), city.toLowerCase()].filter(Boolean);
      const themeTags = isAgriTheme
        ? ['agriculture', 'elevage', 'ferme', 'recolte', 'betail', 'escrow']
        : isServiceTheme
        ? ['prestation', 'service']
        : isDigitalTheme
        ? ['digital', 'formation']
        : isLiveTheme
        ? ['live', 'direct']
        : [];

      mergedStoresMap.set(canonicalKey, {
        id: rawStoreId || canonicalKey,
        storeId: rawStoreId || canonicalKey,
        storeName,
        merchantType: inferredMerchantType,
        logoUrl: String(custom.logoUrl || overlay.logoUrl || ''),
        bannerImage: String(custom.heroBannerImageUrl || overlay.bannerImage || ''),
        avatarUrl: String(custom.logoUrl || overlay.avatarUrl || ''),
        category,
        searchTags: Array.from(new Set([...baseTags, ...themeTags])),
        city,
        quarter: String(overlay.quarter || ''),
        country: String(overlay.country || custom.country || ''),
        isListedInDirectory: true,
        isPublic: true,
        status: 'published',
        plan: overlay.plan || 'standard',
        subscriptionPlan: overlay.subscriptionPlan || overlay.plan || 'standard',
        verified: overlay.verified !== false,
        whatsappPhone: phone,
        phone,
        wameetHandle: overlay.wameetHandle || '',
        wameetUrl: overlay.wameetUrl || '',
        shopUrl,
        slug: rawSlug || canonicalKey,
        rating: Number(overlay.rating) || 4.9,
        reviewsCount: Number(overlay.reviewsCount) || 0,
        salesCount: Number(overlay.salesCount) || 0,
        description: String(
          custom.heroDescription || custom.welcomeText || overlay.description || `Boutique officielle ${storeName}.`
        ),
        createdAt: overlay.createdAt || updatedMs,
        updatedAt: updatedMs,
        ...(activeThemeId ? { activeThemeId } : {}),
        ...(themePrefix ? { themePrefix } : {}),
        ...(liveSessionsByStore.has(canonicalKey)
          ? {
              isLiveNow: true,
              liveViewerCount: liveSessionsByStore.get(canonicalKey)?.viewerCount || 0,
              liveSessionTitle: liveSessionsByStore.get(canonicalKey)?.title,
            }
          : {}),
      } as MarketDirectoryStore);
    });

    // D. Auto-ajouter toute boutique ayant au moins 1 produit actif dans `products` (même sans theme_config)
    (productsRes.data || []).forEach((row: any) => {
      const list = Array.isArray(row.config_json?.products) ? row.config_json.products : [];
      const validProducts = list.filter((p: any) => p?.name && Number(p.sellingPrice ?? p.price ?? 0) > 0);
      if (validProducts.length === 0) return;

      const rawStoreId = String(row.tenant_id || row.key?.replace(/^products_/, '') || '').trim();
      const canonicalKey = normalizeStoreKey(rawStoreId);
      if (isExcludedSystemStore(canonicalKey) || blockedStoreKeys.has(canonicalKey)) return;
      if (mergedStoresMap.has(canonicalKey)) return;

      const overlay = legacyCardOverlay.get(canonicalKey) || {};
      const firstProd = validProducts[0];
      const fallbackName = String(
        overlay.storeName ||
          canonicalKey
            .replace(/[-_]+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase())
      ).trim();

      mergedStoresMap.set(canonicalKey, {
        id: rawStoreId || canonicalKey,
        storeId: rawStoreId || canonicalKey,
        storeName: fallbackName || 'Boutique Partenaire',
        merchantType: overlay.merchantType || 'physical_store',
        logoUrl: String(overlay.logoUrl || firstProd?.photoUrl || firstProd?.image || ''),
        bannerImage: String(overlay.bannerImage || firstProd?.photoUrl || firstProd?.image || ''),
        category: String(overlay.category || firstProd?.category || 'Commerce Général'),
        searchTags: Array.isArray(overlay.searchTags)
          ? overlay.searchTags
          : [fallbackName.toLowerCase(), String(firstProd?.category || '').toLowerCase()].filter(Boolean),
        city: String(overlay.city || 'En ligne'),
        quarter: String(overlay.quarter || ''),
        country: String(overlay.country || ''),
        isListedInDirectory: true,
        isPublic: true,
        status: 'published',
        plan: overlay.plan || 'standard',
        subscriptionPlan: overlay.subscriptionPlan || 'standard',
        verified: overlay.verified !== false,
        whatsappPhone: overlay.whatsappPhone || overlay.phone || '',
        phone: overlay.phone || '',
        shopUrl: overlay.shopUrl || '',
        slug: canonicalKey,
        rating: Number(overlay.rating) || 4.9,
        reviewsCount: Number(overlay.reviewsCount) || 0,
        salesCount: Number(overlay.salesCount) || 0,
        description: String(
          overlay.description || `${validProducts.length} produit${validProducts.length > 1 ? 's' : ''} disponible${validProducts.length > 1 ? 's' : ''} sur la boutique.`
        ),
        createdAt: overlay.createdAt || Date.now(),
        updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : Date.now(),
      });
    });

    // E. Conserver les anciennes cartes déjà publiées qui n'ont pas encore de theme_config/products
    legacyCardOverlay.forEach((cData, key) => {
      if (blockedStoreKeys.has(key) || isExcludedSystemStore(key) || mergedStoresMap.has(key)) return;
      if (cData.isPublic === true && cData.status === 'published' && cData.storeName) {
        const cardId = cData.storeId || cData.id || key;
        mergedStoresMap.set(key, {
          ...cData,
          id: cardId,
          storeId: cardId,
        });
      }
    });
  } catch (err) {
    console.error('[NANA-MARKET] Erreur globale récupération boutiques :', err);
    // Fallback cache local uniquement en cas d'erreur réseau
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed: MarketDirectoryStore[] = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            parsed.forEach((s) => mergedStoresMap.set(normalizeStoreKey(s.storeId || s.id), s));
          }
        }
      }
    } catch {}
  }

  const allStores = Array.from(mergedStoresMap.values()).filter(
    (s) => s.isPublic !== false && (s as any).status !== 'rejected'
  );
  const sorted = sortStoresWithProFirst(allStores);

  // Mise en cache
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(CACHE_KEY, JSON.stringify(sorted));
    }
  } catch {}

  return sorted;
}

// ============================================================================
// 4b. PUBLICATION INSTANTANÉE (1-CLICK PUBLISH) SUR '/nanamarket_cards/$cardId'
// ============================================================================

export interface PublishMarketCardPayload {
  storeName: string;
  category: string;
  description: string;
  city: string;
  country?: string;
  quarter?: string;
  phone: string;
  whatsappPhone?: string;
  wameetHandle?: string;
  shopUrl?: string;
  logoUrl?: string;
  bannerImage?: string;
  merchantType?: DirectoryMerchantType;
  searchTags?: string[];
  storeId?: string;
}

/**
 * Publie instantanément une carte d'entreprise sur '/nanamarket_cards/$cardId'
 * avec status: 'published' et isPublic: true sans aucune étape de blocage.
 */
export async function publishNanaMarketCard(
  data: PublishMarketCardPayload
): Promise<MarketDirectoryStore> {
  const cardId = data.storeId || `card_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const now = Date.now();

  const cleanName = (data.storeName || 'Entreprise Partenaire').trim();
  const cleanPhone = (data.phone || '').trim();
  const cleanWameet = (data.wameetHandle || '').trim().replace(/^@/, '');
  const cleanShop = (data.shopUrl || '').trim();

  // Extraction automatique des tags de recherche
  const autoTags = [
    cleanName.toLowerCase(),
    data.category.toLowerCase(),
    (data.city || '').toLowerCase(),
    ...(Array.isArray(data.searchTags) ? data.searchTags : [])
  ].filter(Boolean);

  const publishedCard: MarketDirectoryStore = {
    id: cardId,
    storeId: cardId,
    storeName: cleanName,
    merchantType: data.merchantType || 'physical_store',
    logoUrl: data.logoUrl || '',
    bannerImage: data.bannerImage || '',
    avatarUrl: data.logoUrl || '',
    category: data.category || 'Commerce Général',
    searchTags: Array.from(new Set(autoTags)),
    city: data.city || 'Abidjan',
    quarter: data.quarter || '',
    country: data.country || "Côte d'Ivoire",
    isListedInDirectory: false,
    isPublic: false,
    status: 'pending_approval' as any,
    plan: 'pro',
    subscriptionPlan: 'pro',
    verified: false,
    whatsappPhone: data.whatsappPhone || cleanPhone,
    phone: cleanPhone,
    wameetHandle: cleanWameet ? `@${cleanWameet}` : '',
    wameetUrl: cleanWameet ? `https://wameet.africa/@${cleanWameet}` : '',
    shopUrl: cleanShop,
    slug: cleanShop || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    rating: 5.0,
    reviewsCount: 1,
    salesCount: 0,
    description: (data.description || 'Boutique vérifiée sur NanaMarket. Découvrez nos produits et contactez-nous directement.').trim(),
    createdAt: now,
    updatedAt: now
  };

  // 1. Écriture dans Supabase app_registry (module_key: 'market_cards') en attente de validation Super Admin
  const { error: upsertErr } = await supabase.from('app_registry').upsert({
    key: `market_card_${cardId}`,
    name: cleanName || cardId,
    tenant_id: data.storeId || cardId,
    module_key: 'market_cards',
    config_json: publishedCard,
    updated_at: new Date().toISOString()
  }, { onConflict: 'key' });
  if (upsertErr) {
    console.error(`[NANA-MARKET] Erreur enregistrement Supabase market_card_${cardId} :`, upsertErr.message);
    throw new Error(upsertErr.message);
  }

  return publishedCard;
}

/**
 * Abonnement temps réel aux boutiques actives NaNa Market (vrais sites vitrines + catalogues produits)
 * via Supabase Realtime sur `app_registry`.
 */
export function subscribeToNanaMarketCards(
  onUpdate: (cards: MarketDirectoryStore[]) => void
): () => void {
  try {
    let cancelled = false;
    const watchedModules = new Set([
      'theme_config',
      'products',
      'market_cards',
      'store_directory_settings',
    ]);

    const fetchStoresLive = async () => {
      try {
        crossStoreCatalogCache = null;
        const stores = await getDirectoryStores();
        if (!cancelled) onUpdate(stores);
      } catch (err: any) {
        console.warn('[NANA-MARKET LISTENER WARNING]', err?.message);
      }
    };

    fetchStoresLive();

    const channelName = `market_stores_live_${Math.random().toString(36).substring(7)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_registry',
        },
        (payload: any) => {
          const mod = payload?.new?.module_key || payload?.old?.module_key;
          if (!mod || watchedModules.has(mod)) {
            fetchStoresLive();
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'live_sessions',
        },
        () => {
          fetchStoresLive();
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  } catch (err) {
    console.warn('[NANA-MARKET SUBSCRIPTION ERROR]', err);
    return () => {};
  }
}

// ============================================================================
// 5. MISE À JOUR DU STATUT ANNUAIRE DU MARCHAND DANS SUPABASE
// ============================================================================

export interface UpdateStoreDirectoryPayload {
  isListedInDirectory: boolean;
  merchantType?: DirectoryMerchantType;
  category: string;
  searchTags: string[];
  quarter?: string;
  city?: string;
}

/**
 * Enregistre les métadonnées d'annuaire d'une boutique dans Supabase
 * (au niveau de `app_registry` sous `module_key: 'store_directory_settings'`).
 */
export async function updateStoreDirectorySettings(
  storeId: string,
  data: UpdateStoreDirectoryPayload,
  userId?: string
): Promise<void> {
  if (!storeId) return;

  const payload = {
    isListedInDirectory: Boolean(data.isListedInDirectory),
    merchantType: data.merchantType || 'physical_store',
    category: data.category || 'Commerce Général',
    searchTags: Array.isArray(data.searchTags) ? data.searchTags.map(t => t.trim().toLowerCase()).filter(Boolean) : [],
    quarter: data.quarter || '',
    city: data.city || '',
    updatedAt: Date.now()
  };

  // 1. Sauvegarde dans app_registry pour la boutique
  try {
    await supabase.from('app_registry').upsert({
      key: `store_dir_${storeId}`,
      name: `store_dir_${storeId}`,
      module_key: 'store_directory_settings',
      config_json: payload,
      updated_at: new Date().toISOString()
    });
    console.log(`[NANA-MARKET] Annuaire synchronisé dans Supabase app_registry/store_dir_${storeId}`);
  } catch (err) {
    console.warn(`[NANA-MARKET] Échec partiel store_dir_${storeId} :`, err);
  }

  // 2. Sauvegarde pour le userId si présent
  const effectiveUserId = userId || storeId;
  if (effectiveUserId !== storeId) {
    try {
      await supabase.from('app_registry').upsert({
        key: `store_dir_${effectiveUserId}`,
        name: `store_dir_${effectiveUserId}`,
        module_key: 'store_directory_settings',
        config_json: payload,
        updated_at: new Date().toISOString()
      });
    } catch {}
  }

  // 3. Invalidation / mise à jour du cache local
  try {
    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const list: MarketDirectoryStore[] = JSON.parse(cached);
        const index = list.findIndex(s => s.id === storeId || s.storeId === storeId);
        if (index >= 0) {
          list[index] = { ...list[index], ...payload };
          localStorage.setItem(CACHE_KEY, JSON.stringify(sortStoresWithProFirst(list)));
        }
      }
    }
  } catch {}
}

// ============================================================================
// 6. UTILITAIRE DE FILTRAGE DES BOUTIQUES (RECHERCHE, ONGLETS & CATÉGORIES)
// ============================================================================

export type DirectoryMainTab = 'ALL' | 'PHYSICAL' | 'DIGITAL_EVENTS';

export function filterDirectoryStores(
  stores: MarketDirectoryStore[],
  options: {
    queryText?: string;
    selectedCategory?: string;
    selectedCity?: string;
    onlyPro?: boolean;
    activeTab?: DirectoryMainTab;
  }
): MarketDirectoryStore[] {
  const queryClean = (options.queryText || '').trim().toLowerCase();
  const categoryClean = options.selectedCategory && options.selectedCategory !== 'Toutes les Catégories'
    ? options.selectedCategory.toLowerCase()
    : null;
  const cityClean = options.selectedCity && options.selectedCity !== 'Toutes les Villes'
    ? options.selectedCity.toLowerCase()
    : null;

  const filtered = stores.filter(store => {
    // 0. Onglet Principal (Tabs) : 'PHYSICAL' vs 'DIGITAL_EVENTS' vs 'ALL'
    if (options.activeTab === 'PHYSICAL') {
      const type = store.merchantType || 'physical_store';
      if (type !== 'physical_store') return false;
    } else if (options.activeTab === 'DIGITAL_EVENTS') {
      const type = store.merchantType || 'physical_store';
      if (type !== 'digital_creator' && type !== 'event_host') return false;
    }

    // A. Filtre Pro uniquement
    if (options.onlyPro && !isProStore(store)) {
      return false;
    }

    // B. Filtre par Catégorie
    if (categoryClean && !store.category.toLowerCase().includes(categoryClean)) {
      return false;
    }

    // C. Filtre par Ville
    if (cityClean && !(store.city || '').toLowerCase().includes(cityClean)) {
      return false;
    }

    // D. Filtre textuel (Nom, Catégorie, Quartier, Description, ou Mots-clés searchTags)
    if (queryClean) {
      const matchName = store.storeName.toLowerCase().includes(queryClean);
      const matchCategory = store.category.toLowerCase().includes(queryClean);
      const matchCity = (store.city || '').toLowerCase().includes(queryClean);
      const matchQuarter = (store.quarter || '').toLowerCase().includes(queryClean);
      const matchDesc = (store.description || '').toLowerCase().includes(queryClean);
      const matchTags = (store.searchTags || []).some(tag => tag.toLowerCase().includes(queryClean));

      if (!matchName && !matchCategory && !matchCity && !matchQuarter && !matchDesc && !matchTags) {
        return false;
      }
    }

    return true;
  });

  return sortStoresWithProFirst(filtered);
}

/**
 * Récupère toutes les cartes NaNa Market (en attente, validées, refusées) pour le Dashboard Super Admin
 */
export function subscribeAllMarketCardsForAdmin(
  onUpdate: (cards: Array<MarketDirectoryStore & { status?: string; rejectionReason?: string }>) => void
): () => void {
  let isCancelled = false;

  const fetchAll = async () => {
    try {
      const { data: rows, error } = await supabase
        .from('app_registry')
        .select('*')
        .eq('module_key', 'market_cards');
      if (error || isCancelled) return;
      const list = (rows || []).map((row) => {
        const cData = (row.config_json as any) || {};
        const cardId = cData.id || row.key.replace(/^market_card_/, '');
        return {
          ...cData,
          id: cardId,
          storeId: cData.storeId || cardId,
          storeName: cData.storeName || row.name || 'Entreprise',
          status: cData.status || (cData.isPublic ? 'published' : 'pending_approval'),
          createdAt: cData.createdAt || Date.now(),
        };
      });
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      onUpdate(list);
    } catch {}
  };

  fetchAll();

  const channel = supabase
    .channel(`admin_market_cards_${Math.random().toString(36).slice(2, 7)}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'app_registry', filter: 'module_key=eq.market_cards' },
      () => fetchAll()
    )
    .subscribe();

  return () => {
    isCancelled = true;
    supabase.removeChannel(channel);
  };
}

/**
 * Validation Super Admin : rend la carte visible publiquement sur NaNa Market
 */
export async function approveMarketCard(cardId: string): Promise<void> {
  const key = cardId.startsWith('market_card_') ? cardId : `market_card_${cardId}`;
  const cleanId = key.replace(/^market_card_/, '');
  const { data: row } = await supabase
    .from('app_registry')
    .select('*')
    .eq('key', key)
    .maybeSingle();

  const existing = (row?.config_json as any) || {};
  const approvedCard = {
    ...existing,
    id: cleanId,
    isListedInDirectory: true,
    isPublic: true,
    verified: true,
    status: 'published',
    approvedAt: Date.now(),
    updatedAt: Date.now(),
  };

  const { error } = await supabase
    .from('app_registry')
    .upsert({
      key,
      name: approvedCard.storeName || cleanId,
      tenant_id: approvedCard.storeId || cleanId,
      module_key: 'market_cards',
      config_json: approvedCard,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'key' });

  if (error) throw new Error(error.message);

  // Sync miroir stores
  try {
    await supabase.from('app_registry').upsert({
      key: `store_${cleanId}`,
      name: approvedCard.storeName || cleanId,
      module_key: 'stores',
      config_json: approvedCard,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'key' });
  } catch {}
}

/**
 * Refus / Masquage Super Admin d'une carte NaNa Market
 */
export async function rejectMarketCard(cardId: string, reason?: string): Promise<void> {
  const key = cardId.startsWith('market_card_') ? cardId : `market_card_${cardId}`;
  const cleanId = key.replace(/^market_card_/, '');
  const { data: row } = await supabase
    .from('app_registry')
    .select('*')
    .eq('key', key)
    .maybeSingle();

  const existing = (row?.config_json as any) || {};
  const rejectedCard = {
    ...existing,
    id: cleanId,
    isListedInDirectory: false,
    isPublic: false,
    verified: false,
    status: 'rejected',
    rejectionReason: reason || 'Non conforme aux critères NaNa Market',
    updatedAt: Date.now(),
  };

  const { error } = await supabase
    .from('app_registry')
    .upsert({
      key,
      name: rejectedCard.storeName || cleanId,
      tenant_id: rejectedCard.storeId || cleanId,
      module_key: 'market_cards',
      config_json: rejectedCard,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'key' });

  if (error) throw new Error(error.message);
}

/**
 * Récupère le statut de la carte NaNa Market soumise par un marchand
 */
export async function getStoreMarketCard(storeId: string): Promise<(MarketDirectoryStore & { status?: string; rejectionReason?: string }) | null> {
  try {
    const { data: rows } = await supabase
      .from('app_registry')
      .select('*')
      .eq('module_key', 'market_cards')
      .eq('tenant_id', storeId)
      .limit(1);
    if (rows && rows.length > 0 && rows[0].config_json) {
      return rows[0].config_json as any;
    }
  } catch {}
  return null;
}

export interface MarketplaceProductOffer {
  id: string;
  productSlug?: string;
  name: string;
  description?: string;
  price: number;
  originalPrice?: number;
  imageUrl: string;
  videoUrl?: string;
  category?: string;
  storeId: string;
  storeName: string;
  shopUrl: string;
  slug: string;
  activeThemeId?: string;
  themePrefix?: string;
  city?: string;
  isPro?: boolean;
  verified?: boolean;
  whatsappPhone?: string;
  isLiveNow?: boolean;
  hasLiveDemo?: boolean;
  liveViewerCount?: number;
  liveSessionTitle?: string;
}

function normalizeStoreKey(value?: string | null): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^store-/, '');
}

/**
 * Construit l'URL de destination directe vers la fiche produit sur le site vitrine du marchand.
 * Préserve le préfixe de thème (/sp/, /dp/, /eo/, /ep/, /et/, /ms/, /lp/, /se/...) pour un rendu 0ms.
 */
export function buildMarketplaceProductUrl(offer: MarketplaceProductOffer): string {
  const productParam = encodeURIComponent(offer.productSlug || offer.id);
  const rawShop = (offer.shopUrl || '').trim();

  if (rawShop && /^https?:\/\//i.test(rawShop)) {
    try {
      const url = new URL(rawShop);
      url.searchParams.set('product', offer.productSlug || offer.id);
      return url.toString();
    } catch {
      const sep = rawShop.includes('?') ? '&' : '?';
      return `${rawShop}${sep}product=${productParam}`;
    }
  }

  const targetSlug = encodeURIComponent(
    (offer.slug || offer.storeId || '').replace(/^store-/, '')
  );
  const prefix = (offer.themePrefix || '').trim().toLowerCase();
  if (prefix) {
    return `/${encodeURIComponent(prefix)}/${targetSlug}?product=${productParam}`;
  }
  return `/shop/${targetSlug}?product=${productParam}`;
}

/**
 * Interclasse les produits de plusieurs boutiques (round-robin) afin d'éviter
 * qu'une seule boutique monopolise tout le flux de découverte.
 */
function interleaveOffersByStore(
  offers: MarketplaceProductOffer[],
  preferredCategory?: string
): MarketplaceProductOffer[] {
  const prefCat = (preferredCategory || '').trim().toLowerCase();

  // Regrouper par boutique
  const byStore = new Map<string, MarketplaceProductOffer[]>();
  offers.forEach((offer) => {
    const key = normalizeStoreKey(offer.storeId || offer.slug);
    const bucket = byStore.get(key) || [];
    bucket.push(offer);
    byStore.set(key, bucket);
  });

  // Dans chaque boutique, mettre en avant la catégorie similaire puis les promotions
  byStore.forEach((bucket) => {
    bucket.sort((a, b) => {
      if (prefCat) {
        const aMatch = (a.category || '').toLowerCase().includes(prefCat) ? 1 : 0;
        const bMatch = (b.category || '').toLowerCase().includes(prefCat) ? 1 : 0;
        if (aMatch !== bMatch) return bMatch - aMatch;
      }
      const aDiscount = a.originalPrice && a.originalPrice > a.price ? 1 : 0;
      const bDiscount = b.originalPrice && b.originalPrice > b.price ? 1 : 0;
      return bDiscount - aDiscount;
    });
  });

  // Trier les boutiques : Pro / catégorie correspondante en premier
  const storeBuckets = Array.from(byStore.values()).sort((a, b) => {
    const aPro = a[0]?.isPro ? 1 : 0;
    const bPro = b[0]?.isPro ? 1 : 0;
    if (aPro !== bPro) return bPro - aPro;
    if (prefCat) {
      const aCat = a.some((p) => (p.category || '').toLowerCase().includes(prefCat)) ? 1 : 0;
      const bCat = b.some((p) => (p.category || '').toLowerCase().includes(prefCat)) ? 1 : 0;
      if (aCat !== bCat) return bCat - aCat;
    }
    return b.length - a.length;
  });

  // Round-robin inter-boutiques
  const result: MarketplaceProductOffer[] = [];
  let maxLen = 0;
  storeBuckets.forEach((b) => {
    if (b.length > maxLen) maxLen = b.length;
  });

  for (let i = 0; i < maxLen; i++) {
    for (const bucket of storeBuckets) {
      if (i < bucket.length) {
        result.push(bucket[i]);
      }
    }
  }

  return result;
}

/**
 * Récupère tous les vrais produits publiés appartenant aux boutiques validées sur NaNa Market.
 * - Sans plafond artificiel de 50 boutiques / 60 produits (requêtes par lots de 50).
 * - Fait correspondre toutes les variantes d'identifiant (storeId, id, slug, avec/sans préfixe store-).
 * - Complète avec la table SQL `products` si une boutique n'a pas encore de miroir dans `app_registry`.
 */
export async function fetchApprovedMarketplaceProducts(
  approvedStores: MarketDirectoryStore[],
  options?: { maxResults?: number; preferredCategory?: string }
): Promise<MarketplaceProductOffer[]> {
  if (!approvedStores || approvedStores.length === 0) return [];

  const candidateToStore = new Map<string, MarketDirectoryStore>();
  const candidateIdsSet = new Set<string>();

  approvedStores.forEach((s) => {
    const rawIds = [s.storeId, s.id, s.slug].filter(Boolean) as string[];
    rawIds.forEach((raw) => {
      const trimmed = raw.trim();
      if (!trimmed || /^https?:\/\//i.test(trimmed)) return;
      const clean = trimmed.replace(/^store-/, '');
      [trimmed, clean, `store-${clean}`].forEach((variant) => {
        if (variant) {
          candidateIdsSet.add(variant);
          if (!candidateToStore.has(variant)) {
            candidateToStore.set(variant, s);
          }
        }
      });
    });
  });

  const candidateIds = Array.from(candidateIdsSet);
  if (candidateIds.length === 0) return [];

  const dedupMap = new Map<string, MarketplaceProductOffer>();
  const storesWithProducts = new Set<string>();

  const pushOffer = (store: MarketDirectoryStore, p: any, fallbackPrefix: string) => {
    const price = Number(p?.sellingPrice ?? p?.price ?? 0);
    if (!p?.name || price <= 0) return;
    if (
      p?.isActive === false ||
      p?.is_active === false ||
      p?.moderationHidden === true ||
      p?.moderation_hidden === true
    ) return;

    const canonicalStoreId = store.storeId || store.id;
    const prodId = String(p.id || `${fallbackPrefix}_${p.name}`);
    const dedupKey = `${normalizeStoreKey(canonicalStoreId)}::${prodId.toLowerCase()}`;
    if (dedupMap.has(dedupKey)) return;

    storesWithProducts.add(normalizeStoreKey(canonicalStoreId));

    const cleanSlug =
      store.slug && !/^https?:\/\//i.test(store.slug)
        ? store.slug
        : canonicalStoreId.replace(/^store-/, '');

    const extractProductVideoUrl = (prodObj: any): string | undefined => {
      const directCandidates = [
        prodObj?.videoUrl,
        prodObj?.video_url,
        prodObj?.demoVideoUrl,
        ...(Array.isArray(prodObj?.routineVideoUrls) ? prodObj.routineVideoUrls : [])
      ];
      for (const c of directCandidates) {
        if (typeof c === 'string' && c.trim() && isSocialOrDirectVideoUrl(c.trim())) {
          return c.trim();
        }
      }
      if (Array.isArray(prodObj?.mediaSlides)) {
        for (const slide of prodObj.mediaSlides) {
          const u = typeof slide === 'string' ? slide : (slide?.url || slide?.src || '');
          if (typeof u === 'string' && u.trim() && (slide?.type === 'video' || isSocialOrDirectVideoUrl(u.trim()))) {
            return u.trim();
          }
        }
      }
      const htmlSource = String(prodObj?.richDescription || prodObj?.description || '');
      if (htmlSource) {
        const mediaTagMatch = htmlSource.match(/<(?:iframe|video)[^>]+src=["']([^"']+)["']/i);
        if (mediaTagMatch?.[1] && isSocialOrDirectVideoUrl(mediaTagMatch[1])) {
          return mediaTagMatch[1].trim();
        }
      }
      return undefined;
    };

    const resolvedVideoUrl = extractProductVideoUrl(p);
    const parsedVideoThumb = resolvedVideoUrl ? parseCatalogMediaUrl(resolvedVideoUrl, 'video').thumbnailUrl : undefined;

    dedupMap.set(dedupKey, {
      id: prodId,
      productSlug: p.slug || p.productSlug || undefined,
      name: String(p.name),
      description: String(p.shortDescription || p.description || '').slice(0, 140) || undefined,
      price,
      originalPrice: p.originalPrice ? Number(p.originalPrice) : undefined,
      imageUrl: String(
        p.photoUrl || p.image || p.imageUrl || p.image_url || parsedVideoThumb || store.logoUrl || store.bannerImage || ''
      ),
      videoUrl: resolvedVideoUrl,
      category: String(p.category || store.category || ''),
      storeId: canonicalStoreId,
      storeName: store.storeName,
      shopUrl: store.shopUrl || '',
      slug: cleanSlug,
      activeThemeId: (store as any).activeThemeId || undefined,
      themePrefix: (store as any).themePrefix || undefined,
      city: store.city || '',
      isPro: isProStore(store),
      verified: store.verified !== false,
      whatsappPhone: store.whatsappPhone || store.phone,
      isLiveNow: Boolean((store as any).isLiveNow),
      hasLiveDemo: Boolean(p.hasLiveDemo ?? p.has_live_demo ?? p.metadata?.hasLiveDemo ?? false),
      liveViewerCount: Number((store as any).liveViewerCount || 0) || undefined,
      liveSessionTitle: (store as any).liveSessionTitle || undefined,
    });
  };

  try {
    // 1. Requêtes par lots de 50 sur app_registry (module_key = 'products')
    const CHUNK_SIZE = 50;
    for (let i = 0; i < candidateIds.length; i += CHUNK_SIZE) {
      const chunk = candidateIds.slice(i, i + CHUNK_SIZE);
      const { data: rows, error } = await supabase
        .from('app_registry')
        .select('tenant_id, config_json')
        .eq('module_key', 'products')
        .in('tenant_id', chunk);

      if (error || !rows) continue;

      rows.forEach((row: any) => {
        const store = candidateToStore.get(row.tenant_id);
        if (!store) return;
        const list = Array.isArray(row.config_json?.products) ? row.config_json.products : [];
        list.forEach((p: any) => pushOffer(store, p, row.tenant_id));
      });
    }

    // 2. Fallback SQL `products` pour les boutiques validées sans produits trouvés dans app_registry
    const missingCandidates: string[] = [];
    approvedStores.forEach((s) => {
      const canonical = normalizeStoreKey(s.storeId || s.id);
      if (!storesWithProducts.has(canonical)) {
        const rawIds = [s.storeId, s.id, s.slug].filter(Boolean) as string[];
        rawIds.forEach((raw) => {
          const t = raw.trim();
          if (t && !/^https?:\/\//i.test(t)) {
            missingCandidates.push(t);
          }
        });
      }
    });

    if (missingCandidates.length > 0) {
      const uniqueMissing = Array.from(new Set(missingCandidates));
      for (let i = 0; i < uniqueMissing.length; i += CHUNK_SIZE) {
        const chunk = uniqueMissing.slice(i, i + CHUNK_SIZE);
        const { data: sqlRows } = await supabase
          .from('products')
          .select('id, name, price, description, category, image_url, vendor_id, slug, is_active')
          .in('vendor_id', chunk)
          .limit(200);

        if (Array.isArray(sqlRows)) {
          sqlRows.forEach((row: any) => {
            const store = candidateToStore.get(row.vendor_id);
            if (!store) return;
            pushOffer(store, row, row.vendor_id);
          });
        }
      }
    }

    const interleaved = interleaveOffersByStore(
      Array.from(dedupMap.values()),
      options?.preferredCategory
    );

    // Mise en cache Stale-While-Revalidate (jusqu'à 200 offres pour affichage 0ms)
    if (!options?.preferredCategory && typeof window !== 'undefined') {
      try {
        localStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(interleaved.slice(0, 200)));
      } catch {}
    }

    if (options?.maxResults && options.maxResults > 0) {
      return interleaved.slice(0, options.maxResults);
    }
    return interleaved;
  } catch {
    return [];
  }
}

const prefetchedStoreKeys = new Set<string>();

/**
 * Précharge silencieusement la configuration d'une boutique au survol / toucher d'une carte
 * afin que le clic ouvre la vitrine à 0ms (warmup du sessionStorage fast-cache).
 */
export function prefetchStorefrontForOffer(offer: Pick<MarketplaceProductOffer, 'slug' | 'storeId'>): void {
  if (typeof window === 'undefined') return;
  const slug = (offer.slug || offer.storeId || '').trim().replace(/^store-/, '');
  if (!slug) return;
  const key = slug.toLowerCase();
  if (prefetchedStoreKeys.has(key)) return;
  prefetchedStoreKeys.add(key);

  import('../utils/slugService')
    .then(({ fetchPublicStoreBySlugOrId }) => fetchPublicStoreBySlugOrId(slug))
    .then((storeDoc) => {
      if (!storeDoc) return;
      try {
        const cacheKey = `nana_fast_cache_${slug}`;
        const existingRaw = sessionStorage.getItem(cacheKey);
        const existing = existingRaw ? JSON.parse(existingRaw) : {};
        sessionStorage.setItem(
          cacheKey,
          JSON.stringify({
            ...existing,
            storeConfig: {
              ...(existing.storeConfig || {}),
              ...storeDoc,
            },
          })
        );
      } catch {}
    })
    .catch(() => {
      prefetchedStoreKeys.delete(key);
    });
}

/**
 * Abonnement temps réel aux produits des boutiques validées (Supabase Realtime sur app_registry).
 * Dès qu'un marchand ajoute ou modifie un produit, la Marketplace se met à jour automatiquement.
 */
export function subscribeToMarketplaceProducts(
  approvedStores: MarketDirectoryStore[],
  onUpdate: (offers: MarketplaceProductOffer[]) => void
): () => void {
  if (!approvedStores || approvedStores.length === 0) {
    onUpdate([]);
    return () => {};
  }

  let cancelled = false;
  const refresh = async () => {
    const list = await fetchApprovedMarketplaceProducts(approvedStores);
    if (!cancelled) onUpdate(list);
  };

  refresh();

  const channelName = `market_products_live_${Math.random().toString(36).slice(2, 8)}`;
  const channel = supabase
    .channel(channelName)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'app_registry',
        filter: 'module_key=eq.products',
      },
      () => {
        refresh();
      }
    )
    .subscribe();

  return () => {
    cancelled = true;
    supabase.removeChannel(channel);
  };
}

export interface CrossStoreDiscoveryResult {
  items: MarketplaceProductOffer[];
  total: number;
  hasMore: boolean;
}

// Cache mémoire court (60s) des produits inter-boutiques pour des transitions 0ms entre vitrines
let crossStoreCatalogCache: { timestamp: number; offers: MarketplaceProductOffer[] } | null = null;

/**
 * Flux de découverte inter-boutiques (style Amazon) affiché en bas de chaque site vitrine.
 * Exclut automatiquement la boutique courante et renvoie des pages progressives de produits
 * d'autres boutiques validées, permettant une navigation infinie de site en site.
 */
export async function fetchCrossStoreDiscoveryProducts(params: {
  excludeStoreId?: string | null;
  excludeSlug?: string | null;
  preferredCategory?: string | null;
  offset?: number;
  limit?: number;
  forceRefresh?: boolean;
}): Promise<CrossStoreDiscoveryResult> {
  const offset = Math.max(0, params.offset || 0);
  const limit = Math.max(1, params.limit || 12);

  try {
    let allOffers: MarketplaceProductOffer[] = [];
    const now = Date.now();

    if (
      !params.forceRefresh &&
      crossStoreCatalogCache &&
      now - crossStoreCatalogCache.timestamp < 60_000
    ) {
      allOffers = crossStoreCatalogCache.offers;
    } else {
      const stores = await getDirectoryStores();
      allOffers = await fetchApprovedMarketplaceProducts(stores);
      crossStoreCatalogCache = { timestamp: now, offers: allOffers };
    }

    const excludedKeys = new Set<string>();
    if (params.excludeStoreId) excludedKeys.add(normalizeStoreKey(params.excludeStoreId));
    if (params.excludeSlug) excludedKeys.add(normalizeStoreKey(params.excludeSlug));

    const otherStoreOffers = allOffers.filter((offer) => {
      const offerStoreKey = normalizeStoreKey(offer.storeId);
      const offerSlugKey = normalizeStoreKey(offer.slug);
      return !excludedKeys.has(offerStoreKey) && !excludedKeys.has(offerSlugKey);
    });

    const ranked = interleaveOffersByStore(
      otherStoreOffers,
      params.preferredCategory || undefined
    );

    const pageItems = ranked.slice(offset, offset + limit);
    return {
      items: pageItems,
      total: ranked.length,
      hasMore: offset + pageItems.length < ranked.length,
    };
  } catch {
    return { items: [], total: 0, hasMore: false };
  }
}



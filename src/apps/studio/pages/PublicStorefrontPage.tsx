import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ThemeWrapper } from '../../../themes/ThemeWrapper';
import { triggerOpenFunnel } from '../../../themes/themeUtils';
import { StoreConfig, StoreProductItem } from '../../../components/storeBuilder/types';
import { ProductDetailModal } from '../../../components/storeBuilder/ProductDetailModal';
import { UltimateCheckout, CheckoutProductSummary } from '../../../components/payment/UltimateCheckout';
import { ShoppingBag, CreditCard, Share2, Phone, X, Info } from 'lucide-react';
import { formatCFA, playTapBeep } from '../../../utils/audio';
import { supabase } from '@/lib/supabase';
import { ensureMandatoryProductSlug } from '../../../utils/slugEngine';
import { StoreLegalAndTrackingModals } from '../../../components/storeBuilder/StoreLegalAndTrackingModals';
import { OrderConfirmationVaultModal } from '../../../components/storeBuilder/OrderConfirmationVaultModal';
import { initPixels } from '../../../utils/pixelTrackingEngine';
import { resolveThemeFromPrefix, THEME_PREFIX_REGEX } from '../../../utils/themeRoutePrefix';
import { fetchPublicStoreBySlugOrId } from '../../../utils/slugService';
import { FALLBACK_STUDIO_PRODUCTS } from '../../../components/storeBuilder/themeStudioConstants';
import { CrossStoreDiscoveryFeed } from '../../../components/directory/CrossStoreDiscoveryFeed';
import { SocialShareModal, SocialSharePayload } from '../../../components/common/SocialShareModal';
import { StoreInfoModal } from '../../../components/common/StoreInfoModal';
import { StorefrontNeutralLoader } from '../../../components/common/StorefrontNeutralLoader';
import { BuyerLiveCallButton } from '../../../components/live/BuyerLiveCallButton';
import {
  MarketplaceProductOffer,
  buildMarketplaceProductUrl,
} from '../../../services/marketDirectoryService';

/**
 * Empêche un ancien thème Architect OS ('theme-blank-custom') non configuré
 * (sans aucune section personnalisée enregistrée) d'afficher le modèle générique
 * "Mega-Hub" dans la Marketplace ou sur la vue produit large (PDP).
 */
const resolveSafePublicTheme = (
  rawTheme: string | undefined,
  themeCustomization: any,
  explicitPreviewTheme?: string
): string | undefined => {
  if (explicitPreviewTheme) return explicitPreviewTheme;
  if (!rawTheme) return undefined;
  const clean = String(rawTheme).trim().toLowerCase();
  if (clean === 'theme-blank-custom' || clean === 'blank-custom' || clean === 'blank' || clean === 'architect') {
    const hasCustomSections =
      (Array.isArray(themeCustomization?.customSections) && themeCustomization.customSections.length > 0) ||
      (Array.isArray(themeCustomization?.pageTemplates?.home) && themeCustomization.pageTemplates.home.length > 0);
    if (!hasCustomSections) {
      return 'theme-minimal-royal';
    }
  }
  return rawTheme;
};

interface PublicStorefrontPageProps {
  storeId?: string | null;
  initialProductId?: string | null;
  whiteLabelConfig?: any;
  onBack?: () => void;
  onNavigateToStoreProduct?: (storeId: string, productId?: string | null) => void;
  onOpenMarketplace?: () => void;
}

// Helpers Cache Rapide 0ms (Stale-While-Revalidate)
const readFastStoreCache = (storeSlug: string): { storeConfig?: Partial<StoreConfig>; products?: StoreProductItem[] } | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(`nana_fast_cache_${storeSlug}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeFastStoreCache = (storeSlug: string, patch: { storeConfig?: Partial<StoreConfig>; products?: StoreProductItem[] }) => {
  if (typeof window === 'undefined') return;
  try {
    const cacheKey = `nana_fast_cache_${storeSlug}`;
    const raw = sessionStorage.getItem(cacheKey);
    const existing = raw ? JSON.parse(raw) : {};
    const merged = { ...existing, ...patch };
    sessionStorage.setItem(cacheKey, JSON.stringify(merged));
  } catch {
    // Quota ou mode navigation privée silencieusement géré
  }
};

export const PublicStorefrontPage: React.FC<PublicStorefrontPageProps> = ({
  storeId: propStoreId,
  initialProductId,
  whiteLabelConfig,
  onBack,
  onNavigateToStoreProduct,
  onOpenMarketplace
}) => {
  // 1. Extraction et résolution des paramètres d'URL et thèmes (useMemo déclarés AVANT les états et effets)
  const resolvedStoreSlug = useMemo(() => {
    if (propStoreId && propStoreId.trim()) {
      return propStoreId.trim().replace(/^store-/, '');
    }
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;

      // Détection avec préfixe de thème officiel : /se/:store, /dp/:store, /i/:store, /v/:store...
      const themeMatch = pathname.match(/^\/([a-z0-9]+)\/([^/?#]+)/i);
      if (themeMatch && THEME_PREFIX_REGEX.test(themeMatch[1].toLowerCase())) {
        return decodeURIComponent(themeMatch[2]).replace(/^store-/, '');
      }

      const match = pathname.match(/^\/(?:s|shop|boutique|store|vitrine)\/([^/?#]+)/i);
      if (match) return decodeURIComponent(match[1]).replace(/^store-/, '');
      const segments = pathname.split('/').filter(Boolean);
      if (segments.length === 1) return decodeURIComponent(segments[0]).replace(/^store-/, '');
      const params = new URLSearchParams(window.location.search);
      const qStore = params.get('store') || params.get('shop') || params.get('boutique') || params.get('storeId');
      if (qStore) return qStore.replace(/^store-/, '');
    }
    return 'ma-boutique';
  }, [propStoreId]);

  const targetStoreId = useMemo(() => {
    if (propStoreId && propStoreId.startsWith('store-')) return propStoreId;
    return `store-${resolvedStoreSlug}`;
  }, [propStoreId, resolvedStoreSlug]);

  // Détection du thème depuis le préfixe de route d'URL (/se/:store, /dp/:store, /v/:store...)
  const urlThemeFromPath = useMemo(() => {
    if (typeof window === 'undefined') return undefined;
    const pathname = window.location.pathname;
    const match = pathname.match(/^\/([a-z0-9]+)\/([^/?#]+)/i);
    if (match) {
      const prefix = match[1].toLowerCase();
      if (THEME_PREFIX_REGEX.test(prefix)) {
        const resolved = resolveThemeFromPrefix(prefix);
        if (resolved) return resolved.themeId;
      }
    }
    return undefined;
  }, []);

  const urlPreviewTheme = useMemo(() => {
    if (typeof window === 'undefined') return undefined;
    try {
      const p = new URLSearchParams(window.location.search);
      return p.get('previewTheme') || p.get('preview_theme') || p.get('theme') || undefined;
    } catch {
      return undefined;
    }
  }, []);

  const activeInitialTheme = useMemo(() => {
    return urlPreviewTheme || urlThemeFromPath || undefined;
  }, [urlPreviewTheme, urlThemeFromPath]);

  // 1.1 Détection du mode Sandbox Admin (ex: /et/sandbox, /se/sandbox, ou ?sandbox=true)
  const isSandboxMode = useMemo(() => {
    if (resolvedStoreSlug === 'sandbox' || resolvedStoreSlug === 'sandbox-admin' || resolvedStoreSlug === 'demo-admin') return true;
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return p.get('sandbox') === 'true' || p.get('isAdminPreview') === 'true' || p.get('adminPreview') === 'true' || p.get('draft') === 'true';
    }
    return false;
  }, [resolvedStoreSlug]);

  // Récupération instantanée du brouillon Sandbox UNIQUEMENT (isolation stricte : ne jamais lire les brouillons d'autres boutiques)
  const sandboxDraftConfig = useMemo(() => {
    if (!isSandboxMode || typeof window === 'undefined') return null;
    try {
      const candidates = [
        localStorage.getItem('nanasore_studio_draft_sandbox'),
        localStorage.getItem('nanasore_auto_draft_sandbox')
      ];
      for (const raw of candidates) {
        if (raw) {
          const parsed = JSON.parse(raw);
          const conf = parsed.config || parsed;
          if (conf && typeof conf === 'object') return conf;
        }
      }
    } catch {}
    return null;
  }, [isSandboxMode]);

  // 2. Déclaration ordonnée de tous les états React (useState)
  // Association stricte { slug, storeId } pour empêcher l'ID d'une boutique précédente de contaminer la suivante
  const [resolvedTenantForSlug, setResolvedTenantForSlug] = useState<{ slug: string; storeId: string } | null>(null);
  const actualStoreId =
    resolvedTenantForSlug && resolvedTenantForSlug.slug === resolvedStoreSlug
      ? resolvedTenantForSlug.storeId
      : targetStoreId;

  const [storeConfig, setStoreConfig] = useState<StoreConfig>(() => {
    const initialTheme = activeInitialTheme || undefined;
    const base: StoreConfig = {
      storeName: isSandboxMode ? (sandboxDraftConfig?.storeName || 'Sandbox Tech & Commerce') : 'Boutique Officielle',
      whatsappPhone: isSandboxMode ? (sandboxDraftConfig?.whatsappNumber || '') : '',
      welcomeText: isSandboxMode ? (sandboxDraftConfig?.heroSubtitle || 'Mode Sandbox Super-Admin') : 'Bienvenue sur notre boutique en ligne',
      logoUrl: isSandboxMode ? (sandboxDraftConfig?.logoUrl || '') : '',
      bannerImage: isSandboxMode ? (sandboxDraftConfig?.heroBannerImageUrl || '') : '',
      currency: 'CFA',
      slug: resolvedStoreSlug,
      active_theme_id: initialTheme,
      activeThemeId: initialTheme,
      theme: 'dark',
      themeCustomization: isSandboxMode ? (sandboxDraftConfig || undefined) : undefined
    };
    if (isSandboxMode) return base;
    const cached = readFastStoreCache(resolvedStoreSlug);
    if (cached?.storeConfig) {
      const nonBlankInitial = activeInitialTheme && activeInitialTheme !== 'theme-blank-custom' ? activeInitialTheme : undefined;
      return {
        ...base,
        ...cached.storeConfig,
        active_theme_id: urlPreviewTheme || nonBlankInitial || cached.storeConfig.active_theme_id || cached.storeConfig.activeThemeId || activeInitialTheme || base.active_theme_id,
        activeThemeId: urlPreviewTheme || nonBlankInitial || cached.storeConfig.activeThemeId || cached.storeConfig.active_theme_id || activeInitialTheme || base.activeThemeId,
        themeCustomization: (cached.storeConfig as any).themeCustomization || base.themeCustomization
      };
    }
    return base;
  });

  const [products, setProducts] = useState<StoreProductItem[]>(() => {
    if (isSandboxMode && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('nanasore_studio_products_sandbox');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
      return FALLBACK_STUDIO_PRODUCTS;
    }
    const cached = readFastStoreCache(resolvedStoreSlug);
    if (cached?.products && Array.isArray(cached.products) && cached.products.length > 0) {
      return cached.products;
    }
    return [];
  });

  const [cart, setCart] = useState<{ product: StoreProductItem; quantity: number }[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<StoreProductItem | null>(null);
  const [showCheckoutDrawer, setShowCheckoutDrawer] = useState(false);
  const [checkoutDirectItem, setCheckoutDirectItem] = useState<{ product: StoreProductItem; quantity: number } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Tous les produits');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isCallMenuOpen, setIsCallMenuOpen] = useState<boolean>(false);
  const [isStoreInfoOpen, setIsStoreInfoOpen] = useState<boolean>(false);

  const currentSharePayload = useMemo<SocialSharePayload>(() => {
    const baseHref =
      typeof window !== 'undefined'
        ? window.location.href
        : `https://nsore.shop/shop/${encodeURIComponent(resolvedStoreSlug)}`;

    if (selectedProduct) {
      let productUrl = baseHref;
      try {
        const u = new URL(baseHref);
        const pSlug = selectedProduct.slug || selectedProduct.productSlug || selectedProduct.id;
        u.searchParams.set('product', pSlug);
        productUrl = u.toString();
      } catch {}

      return {
        url: productUrl,
        title: selectedProduct.name,
        description: selectedProduct.shortDescription || selectedProduct.description || storeConfig.welcomeText,
        imageUrl: selectedProduct.photoUrl || (selectedProduct as any).image || storeConfig.bannerImage || storeConfig.logoUrl,
        price: Number(selectedProduct.sellingPrice ?? selectedProduct.price ?? 0),
        storeName: storeConfig.storeName,
        isProduct: true,
      };
    }

    let storeUrl = baseHref;
    try {
      const u = new URL(baseHref);
      u.searchParams.delete('product');
      u.searchParams.delete('produit');
      u.searchParams.delete('p');
      storeUrl = u.toString();
    } catch {}

    return {
      url: storeUrl,
      title: storeConfig.storeName || 'Boutique Officielle',
      description: storeConfig.welcomeText || `Découvrez la boutique ${storeConfig.storeName} sur Mouhoun.`,
      imageUrl: storeConfig.bannerImage || storeConfig.logoUrl,
      storeName: storeConfig.storeName,
      isProduct: false,
    };
  }, [selectedProduct, storeConfig, resolvedStoreSlug]);

  // 3. Déclaration ordonnée des effets (useEffect)
  useEffect(() => {
    if (typeof window !== 'undefined' && resolvedStoreSlug) {
      (window as any).storeSlug = resolvedStoreSlug;
    }
  }, [resolvedStoreSlug]);

  // Point 17 : Isolation stricte du thème visuel lors de la transition Boutique A -> Boutique B (zéro contamination de thème/couleurs/produits)
  useEffect(() => {
    if (isSandboxMode) return;
    const cached = readFastStoreCache(resolvedStoreSlug);
    const freshBase: StoreConfig = {
      storeName: 'Boutique Officielle',
      whatsappPhone: '',
      welcomeText: 'Bienvenue sur notre boutique en ligne',
      logoUrl: '',
      bannerImage: '',
      currency: 'CFA',
      slug: resolvedStoreSlug,
      active_theme_id: activeInitialTheme,
      activeThemeId: activeInitialTheme,
      theme: 'dark',
      themeCustomization: undefined,
    };
    if (cached?.storeConfig) {
      const nonBlankInitial = activeInitialTheme && activeInitialTheme !== 'theme-blank-custom' ? activeInitialTheme : undefined;
      setStoreConfig({
        ...freshBase,
        ...cached.storeConfig,
        slug: resolvedStoreSlug,
        active_theme_id: urlPreviewTheme || nonBlankInitial || cached.storeConfig.active_theme_id || cached.storeConfig.activeThemeId || activeInitialTheme,
        activeThemeId: urlPreviewTheme || nonBlankInitial || cached.storeConfig.activeThemeId || cached.storeConfig.active_theme_id || activeInitialTheme,
      });
    } else {
      setStoreConfig(freshBase);
    }
    setProducts(cached?.products && Array.isArray(cached.products) ? cached.products : []);
    setSelectedCategory('Tous les produits');
    setSearchQuery('');
    setSelectedProduct(null);
  }, [resolvedStoreSlug, isSandboxMode]);

  useEffect(() => {
    if (isSandboxMode) return; // Mode Sandbox : pas de requête tenant distante
    let isMounted = true;
    fetchPublicStoreBySlugOrId(resolvedStoreSlug).then((found) => {
      if (isMounted && found && found.id) {
        setResolvedTenantForSlug({ slug: resolvedStoreSlug, storeId: found.id });
        setStoreConfig((prev) => ({
          ...prev,
          ...found,
          storeName: found.storeName || prev.storeName,
          slug: found.storeSlug || found.slug || resolvedStoreSlug,
          activeThemeId: urlPreviewTheme || found.activeThemeId || found.active_theme_id || activeInitialTheme || prev.activeThemeId,
          active_theme_id: urlPreviewTheme || found.activeThemeId || found.active_theme_id || activeInitialTheme || prev.active_theme_id
        }));
      }
    }).catch(console.warn);
    return () => { isMounted = false; };
  }, [resolvedStoreSlug, activeInitialTheme, urlPreviewTheme, isSandboxMode]);

  // Initialisation des Pixels Publicitaires (Meta, TikTok, Google)
  useEffect(() => {
    initPixels({
      metaPixelId: (storeConfig as any).themeCustomization?.metaPixelId || storeConfig.fbPixelId,
      tiktokPixelId: (storeConfig as any).themeCustomization?.tiktokPixelId || storeConfig.tiktokPixelId,
      googleTagId: (storeConfig as any).themeCustomization?.googleTagId
    });
  }, [storeConfig.fbPixelId, storeConfig.tiktokPixelId, (storeConfig as any).themeCustomization]);

  // Chargement des données de la boutique et de son catalogue depuis Supabase (SQL & Realtime) avec synchronisation du cache
  useEffect(() => {
    if (isSandboxMode) return; // Mode Sandbox : les données proviennent du brouillon admin local
    const storeIdToUse = actualStoreId || targetStoreId;
    if (!storeIdToUse) return;
    const bareClientSlug = resolvedStoreSlug.replace(/^client-/, '');
    const storeLookupIds = Array.from(new Set([
      storeIdToUse,
      storeIdToUse.replace(/^store-/, ''),
      resolvedStoreSlug,
      `store-${resolvedStoreSlug}`,
      `client-${bareClientSlug}`,
      `store-client-${bareClientSlug}`,
      targetStoreId,
      actualStoreId
    ].filter(Boolean) as string[]));

    // 1. Chargement prioritaire depuis Supabase SQL (tables app_registry & tenants)
    let isCancelled = false;
    supabase
      .from('app_registry')
      .select('*')
      .in('tenant_id', storeLookupIds)
      .eq('module_key', 'theme_config')
      .limit(1)
      .then(({ data: appRegRows }) => {
        const appRegData = appRegRows && appRegRows.length > 0 ? appRegRows[0] : null;
        if (!isCancelled && appRegData?.config_json) {
          const cfg = appRegData.config_json as any;
          setStoreConfig(prev => {
            const c = cfg.customConfig || {};
            const cloudTheme = cfg.activeThemeId || cfg.active_theme_id || (appRegData as any).theme_key;
            const resolvedTheme = urlPreviewTheme || cloudTheme || activeInitialTheme || prev.active_theme_id;
            const nextConfig = {
              ...prev,
              storeName: c.storeName || prev.storeName,
              slug: cfg.storeSlug || prev.slug,
              whatsappPhone: c.whatsappNumber || prev.whatsappPhone,
              wPhone: c.whatsappNumber || prev.wPhone,
              logoUrl: c.logoUrl || prev.logoUrl,
              bannerImage: c.heroBannerImageUrl || prev.bannerImage,
              primaryColor: c.primaryAccentColor || prev.primaryColor,
              codOnly: typeof c.codOnly === 'boolean' ? c.codOnly : (prev as any).codOnly,
              orangeMerchantCode: c.orangeMerchantCode || c.siteSettings?.orangeMerchantCode || (prev as any).orangeMerchantCode,
              wavePaymentLink: c.wavePaymentLink || c.siteSettings?.wavePaymentLink || (prev as any).wavePaymentLink,
              merchantCountry: c.merchantCountry || c.siteSettings?.merchantCountry || (prev as any).merchantCountry,
              active_theme_id: resolvedTheme,
              activeThemeId: resolvedTheme,
              themeCustomization: cfg.customConfig || (prev as any).themeCustomization
            };
            writeFastStoreCache(resolvedStoreSlug, { storeConfig: nextConfig });
            return nextConfig;
          });
        }
      }, () => {});

    // Écouteur Supabase Realtime sur app_registry (Synchronisation instantanée du thème)
    const themeChannelName = `public_theme_${storeIdToUse}_${Math.random().toString(36).substring(7)}`;
    const themeChannel = supabase
      .channel(themeChannelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'app_registry',
          filter: `tenant_id=eq.${storeIdToUse}`,
        },
        (payload) => {
          if (payload.new && (payload.new as any).module_key === 'theme_config') {
            const cfg = (payload.new as any).config_json;
            const newTheme = cfg?.activeThemeId || cfg?.active_theme_id;
            if (newTheme || cfg?.customConfig) {
              setStoreConfig(prev => {
                const c = cfg?.customConfig || {};
                const nextConfig = {
                  ...prev,
                  storeName: c.storeName || prev.storeName,
                  whatsappPhone: c.whatsappNumber || prev.whatsappPhone,
                  wPhone: c.whatsappNumber || prev.wPhone,
                  logoUrl: c.logoUrl || prev.logoUrl,
                  bannerImage: c.heroBannerImageUrl || prev.bannerImage,
                  primaryColor: c.primaryAccentColor || prev.primaryColor,
                  codOnly: typeof c.codOnly === 'boolean' ? c.codOnly : (prev as any).codOnly,
                  active_theme_id: urlPreviewTheme || newTheme || prev.active_theme_id,
                  activeThemeId: urlPreviewTheme || newTheme || prev.activeThemeId,
                  themeCustomization: cfg?.customConfig || (prev as any).themeCustomization
                };
                writeFastStoreCache(resolvedStoreSlug, { storeConfig: nextConfig });
                return nextConfig;
              });
            }
          }
          if (payload.new && (payload.new as any).module_key === 'products') {
            const cfg = (payload.new as any).config_json;
            if (cfg?.products && Array.isArray(cfg.products)) {
              mergeProductsFromData(cfg.products);
              if (productMap.size > 0) {
                const loaded = Array.from(productMap.values());
                setProducts(loaded);
                writeFastStoreCache(resolvedStoreSlug, { products: loaded });
              }
            }
          }
        }
      )
      .subscribe();

    // Chargement unifié des produits de la boutique (stores/$storeId/products, tenants/$tenantId/products, inventory, et cache local)
    const productMap = new Map<string, StoreProductItem>();

    const mergeProductsFromData = (dataList: any[]) => {
      dataList.forEach((item) => {
        const id = item.id;
        if (!id) return;
        const prodSlug = ensureMandatoryProductSlug({
          id,
          name: item.name,
          slug: item.slug || item.productSlug
        });
        const productItem: StoreProductItem = {
          id,
          name: item.name || 'Produit',
          slug: prodSlug,
          productSlug: prodSlug,
          price: item.salePrice || item.sellingPrice || item.price || 0,
          originalPrice: item.originalPrice || 0,
          category: item.category || 'Tous les produits',
          image: item.photoUrl || item.imageUrl || item.image || '',
          stock: item.currentStock !== undefined ? item.currentStock : (item.stock !== undefined ? item.stock : 10),
          description: item.richDescription || item.description || '',
          richDescription: item.richDescription || item.description || '',
          shortDescription: item.shortDescription || '',
          badge: item.badge,
          linkedFunnelId: item.linkedFunnelId,
          hasModularFunnel: item.hasModularFunnel !== false,
          useUltimateFunnel: item.hasModularFunnel === false && Boolean(item.useUltimateFunnel),
          modular_funnel: item.modular_funnel,
          ultimate_funnel: item.ultimate_funnel,
          funnelDisplayMode: item.funnelDisplayMode,
          colorSwatches: item.colorSwatches,
          sizeOptions: item.sizeOptions,
          keyFeatures: item.keyFeatures,
          routineVideoUrls: item.routineVideoUrls,
          bundleProductIds: item.bundleProductIds,
          bundleDiscountPercent: item.bundleDiscountPercent,
          liveLotBadge: item.liveLotBadge,
          mediaSlides: item.mediaSlides,
          images: item.images,
          gallery: item.gallery,
          secondaryImage: item.secondaryImage,
          catalogThumbShape: item.catalogThumbShape,
          hasLiveDemo: Boolean(item.hasLiveDemo ?? item.has_live_demo ?? item.metadata?.hasLiveDemo ?? false),
        };
        productMap.set(id, productItem);
      });
    };

    // 1. Requête prioritaire Supabase app_registry (produits synchronisés cloud — strictement isolés par tenant)
    supabase
      .from('app_registry')
      .select('config_json')
      .in('tenant_id', storeLookupIds)
      .eq('module_key', 'products')
      .then(({ data: regDataList }) => {
        if (isCancelled) return;
        if (Array.isArray(regDataList) && regDataList.length > 0) {
          regDataList.forEach(regData => {
            if (regData?.config_json?.products && Array.isArray(regData.config_json.products)) {
              mergeProductsFromData(regData.config_json.products);
            }
          });
          if (productMap.size > 0) {
            const loaded = Array.from(productMap.values());
            setProducts(loaded);
            writeFastStoreCache(resolvedStoreSlug, { products: loaded });
          }
        }
      }, () => {});

    // 2. Requête Supabase SQL table public.products (Sécurisée contre erreur 22P02 UUID)
    const validUuids = storeLookupIds.filter(id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id));
    let prodQuery = supabase.from('products').select('*');
    if (validUuids.length > 0) {
      prodQuery = prodQuery.or(`tenant_id.in.(${validUuids.join(',')}),vendor_id.in.(${storeLookupIds.map(id => `"${id}"`).join(',')})`);
    } else {
      prodQuery = prodQuery.in('vendor_id', storeLookupIds);
    }
    prodQuery
      .limit(60)
      .then(({ data: supaProds }) => {
        if (isCancelled) return;
        if (supaProds && supaProds.length > 0) {
          mergeProductsFromData(supaProds);
          if (productMap.size > 0) {
            const loaded = Array.from(productMap.values());
            setProducts(loaded);
            writeFastStoreCache(resolvedStoreSlug, { products: loaded });
          }
        }
      }, () => {});

    return () => {
      isCancelled = true;
      supabase.removeChannel(themeChannel);
    };
  }, [actualStoreId, targetStoreId, resolvedStoreSlug, urlPreviewTheme, isSandboxMode]);

  const effectiveAllProducts = useMemo(() => {
    return products.length > 0 ? products : FALLBACK_STUDIO_PRODUCTS;
  }, [products]);

  // Réinitialisation stricte lors d'une transition vers une autre boutique (zéro mélange de produits ou de thèmes entre boutiques)
  useEffect(() => {
    if (isSandboxMode) return;
    setSelectedProduct(null);
    setSelectedCategory('Tous les produits');
    setSearchQuery('');
    const cached = readFastStoreCache(resolvedStoreSlug);
    setProducts(cached?.products && Array.isArray(cached.products) ? cached.products : []);
    setStoreConfig({
      storeName: cached?.storeConfig?.storeName || 'Boutique Officielle',
      whatsappPhone: cached?.storeConfig?.whatsappPhone || '',
      welcomeText: cached?.storeConfig?.welcomeText || 'Bienvenue sur notre boutique en ligne',
      logoUrl: cached?.storeConfig?.logoUrl || '',
      bannerImage: cached?.storeConfig?.bannerImage || '',
      currency: cached?.storeConfig?.currency || 'CFA',
      slug: resolvedStoreSlug,
      active_theme_id: urlPreviewTheme || cached?.storeConfig?.active_theme_id || cached?.storeConfig?.activeThemeId || activeInitialTheme,
      activeThemeId: urlPreviewTheme || cached?.storeConfig?.activeThemeId || cached?.storeConfig?.active_theme_id || activeInitialTheme,
      theme: 'dark',
      themeCustomization: (cached?.storeConfig as any)?.themeCustomization
    });
  }, [resolvedStoreSlug, isSandboxMode, urlPreviewTheme, activeInitialTheme]);

  // Résolution 0ms immédiate du produit cible (via prop ou Deep-Link URL ?product= / ?produit= / #product-)
  useEffect(() => {
    if (effectiveAllProducts.length === 0) return;
    let foundTarget: StoreProductItem | undefined = undefined;
    if (initialProductId) {
      const targetLower = initialProductId.toLowerCase();
      foundTarget = effectiveAllProducts.find(
        (p) =>
          p.id === initialProductId ||
          (p.slug && p.slug.toLowerCase() === targetLower) ||
          (p.productSlug && p.productSlug.toLowerCase() === targetLower)
      );
    }
    if (!foundTarget && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const slugParam = params.get('product') || params.get('produit') || params.get('p');
      const hashParam = window.location.hash ? window.location.hash.replace(/^#product-/, '') : null;
      const target = slugParam || hashParam;
      if (target) {
        foundTarget = effectiveAllProducts.find(p => 
          (p.slug && p.slug.toLowerCase() === target.toLowerCase()) ||
          (p.productSlug && p.productSlug.toLowerCase() === target.toLowerCase()) ||
          p.id === target
        );
      }
    }
    if (foundTarget) {
      setSelectedProduct(prev => prev?.id === foundTarget?.id ? prev : foundTarget);
    }
  }, [effectiveAllProducts, initialProductId]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Tous les produits']);
    effectiveAllProducts.forEach(p => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [effectiveAllProducts]);

  const filteredProducts = useMemo(() => {
    return effectiveAllProducts.filter(p => {
      const matchCat = selectedCategory === 'Tous les produits' || p.category === selectedCategory;
      const matchSearch = !searchQuery || p.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [effectiveAllProducts, selectedCategory, searchQuery]);

  // Synchronisation popstate (Bouton retour physique/mobile pour la modale produit)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = (e: PopStateEvent) => {
      if (selectedProduct && !e.state?.modalOpen) {
        setSelectedProduct(null);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [selectedProduct]);

  // Sélection de produit avec mise à jour URL propre
  const handleSelectProduct = useCallback((prod: StoreProductItem | null) => {
    setSelectedProduct(prod);
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (prod) {
          const slug = prod.slug || prod.productSlug || prod.id;
          url.searchParams.set('product', slug);
          window.history.pushState({ modalOpen: true, productSlug: slug }, '', url.toString());
        } else {
          url.searchParams.delete('product');
          url.searchParams.delete('produit');
          url.searchParams.delete('p');
          window.history.pushState({}, '', url.toString());
        }
      } catch (err) {
        console.warn('Erreur mise à jour URL produit :', err);
      }
    }
  }, []);

  const handleAddToCart = useCallback((product: StoreProductItem, quantity: number = 1) => {
    playTapBeep();
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + (quantity || 1) }
            : item
        );
      }
      return [...prev, { product, quantity: quantity || 1 }];
    });
  }, []);

  const handleBuyNow = useCallback((product: StoreProductItem, quantity: number = 1) => {
    playTapBeep();
    // Quand un client clique sur Acheter : Caisse Checkout principale Sebpay obligatoire
    setCheckoutDirectItem({ product, quantity: quantity || 1 });
    setShowCheckoutDrawer(true);
  }, []);

  // Écouteur global pour ouverture immédiate de la caisse avec pré-remplissage depuis un tunnel de vente
  useEffect(() => {
    const handleGlobalOpenCheckout = (e: any) => {
      const detail = e.detail;
      if (detail?.product) {
        handleBuyNow(detail.product, detail.quantity || 1);
      }
    };
    window.addEventListener('nana:open_checkout', handleGlobalOpenCheckout);
    return () => window.removeEventListener('nana:open_checkout', handleGlobalOpenCheckout);
  }, [handleBuyNow]);

  const handleOpenCart = useCallback(() => {
    playTapBeep();
    if (cart.length > 0) {
      setCheckoutDirectItem(null);
      setShowCheckoutDrawer(true);
    } else if (effectiveAllProducts.length > 0) {
      setSelectedProduct(effectiveAllProducts[0]);
    }
  }, [cart, effectiveAllProducts]);

  useEffect(() => {
    const handleCartEv = () => handleOpenCart();
    window.addEventListener('nana:open_cart', handleCartEv);
    return () => window.removeEventListener('nana:open_cart', handleCartEv);
  }, [handleOpenCart]);

  const handleOpenTunnel = useCallback((product: StoreProductItem) => {
    playTapBeep();
    const funnelTarget = product.linkedFunnelId || product.slug || product.id;
    triggerOpenFunnel(funnelTarget, product.name, product);
  }, []);

  const cartCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  }, [cart]);

  // Préparation des données pour la Caisse Checkout Principale Sebpay
  const checkoutPayload = useMemo<CheckoutProductSummary | undefined>(() => {
    if (checkoutDirectItem) {
      const p = checkoutDirectItem.product;
      const q = checkoutDirectItem.quantity || 1;
      const total = (p.price || 0) * q;
      return {
        id: p.id,
        name: p.name,
        price: total,
        originalPrice: p.originalPrice ? p.originalPrice * q : Math.round(total * 1.25),
        imageUrl: p.image || '',
        description: p.shortDescription || p.description || '',
        quantity: q,
        codOnly: Boolean((p as any).codOnly),
        items: [{ id: p.id, name: p.name, price: p.price, quantity: q, imageUrl: p.image }]
      } as any;
    }
    if (cart.length > 0) {
      const total = cart.reduce((sum, i) => sum + (i.product.price * i.quantity), 0);
      return {
        id: 'cart-total',
        name: `Commande ${storeConfig.storeName || 'Boutique'}`,
        price: total,
        originalPrice: Math.round(total * 1.25),
        description: `${cart.length} article(s) dans le panier`,
        imageUrl: cart[0]?.product?.image || '',
        quantity: cart.reduce((sum, i) => sum + i.quantity, 0),
        codOnly: cart.every((i) => Boolean((i.product as any).codOnly)),
        items: cart.map(i => ({ id: i.product.id, name: i.product.name, price: i.product.price, quantity: i.quantity, imageUrl: i.product.image }))
      } as any;
    }
    return undefined;
  }, [checkoutDirectItem, cart, storeConfig.storeName]);

  const checkoutAmount = useMemo(() => {
    if (checkoutDirectItem) {
      return (checkoutDirectItem.product.price || 0) * (checkoutDirectItem.quantity || 1);
    }
    return cartTotal;
  }, [checkoutDirectItem, cartTotal]);

  const getProductWhatsAppUrl = useCallback((product: StoreProductItem) => {
    const phone = (storeConfig.whatsappPhone || '').replace(/[^0-9+]/g, '');
    const text = encodeURIComponent(`Bonjour, je souhaite commander : ${product.name} (${formatCFA(product.price)}) sur votre boutique.`);
    return `https://wa.me/${phone}?text=${text}`;
  }, [storeConfig.whatsappPhone]);

  // Empêche le flash de la page d'accueil boutique pendant la résolution d'un produit cliqué depuis la Marketplace (?product=...)
  const requestedProductSlug = useMemo(() => {
    if (initialProductId && initialProductId.trim()) return initialProductId.trim();
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      return p.get('product') || p.get('produit') || p.get('p') || null;
    }
    return null;
  }, [initialProductId, resolvedStoreSlug]);

  const [initialProductWaitExpired, setInitialProductWaitExpired] = useState<boolean>(false);

  useEffect(() => {
    if (!requestedProductSlug || selectedProduct) {
      setInitialProductWaitExpired(false);
      return;
    }
    setInitialProductWaitExpired(false);
    const timer = window.setTimeout(() => {
      setInitialProductWaitExpired(true);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [requestedProductSlug, selectedProduct, resolvedStoreSlug]);

  const isWaitingForInitialProduct = Boolean(
    !isSandboxMode && requestedProductSlug && !selectedProduct && !initialProductWaitExpired
  );

  const effectiveThemeCustomization = isSandboxMode && sandboxDraftConfig
    ? sandboxDraftConfig
    : (storeConfig as any).themeCustomization;

  const safeForcedThemeId = resolveSafePublicTheme(
    urlPreviewTheme || storeConfig.active_theme_id || storeConfig.activeThemeId || activeInitialTheme,
    effectiveThemeCustomization,
    urlPreviewTheme
  );

  if (isWaitingForInitialProduct) {
    return <StorefrontNeutralLoader label="Chargement de la fiche produit..." />;
  }

  return (
    <div
      data-nr-storefront="true"
      data-nr-preserve="true"
      className="min-h-screen w-full bg-white text-slate-900 font-sans select-none flex flex-col relative overflow-x-hidden"
    >
      {/* 0. Ruban d'Avertissement Sandbox Super-Admin */}
      {isSandboxMode && (
        <aside
          aria-label="Mode Sandbox Admin"
          className="sticky top-0 z-[9999] w-full bg-slate-950/95 backdrop-blur-md border-b border-amber-500/50 px-4 py-2.5 flex items-center justify-between text-white shadow-xl"
        >
          <div className="flex items-center gap-2.5 text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping shrink-0" />
            <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
              <span className="text-amber-300 font-black flex items-center gap-1.5">
                🧪 MODE SANDBOX SUPER-ADMIN :
              </span>
              <span className="text-slate-300 text-xs">
                Aperçu temps réel du brouillon ({resolvedStoreSlug}) sans blocage de tenant marchand
              </span>
            </div>
          </div>
          <a
            href="/dashboard/vitrine/nsore"
            className="text-[11px] font-black uppercase px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 transition cursor-pointer shadow-sm shrink-0"
            title="Revenir au Studio pour continuer à éditer ou publier"
          >
            🛠️ Revenir au Studio
          </a>
        </aside>
      )}

      {/* 1. Rendu Authoritaire du Thème Client Résolu (Isolation 100% sans aucun composant Dashboard) */}
      <ThemeWrapper
        storeConfig={storeConfig}
        forcedThemeId={safeForcedThemeId}
        customConfig={effectiveThemeCustomization}
        storeTheme="light"
        whiteLabelConfig={whiteLabelConfig}
        allProducts={effectiveAllProducts}
        filteredProducts={filteredProducts}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onClearSearch={() => setSearchQuery('')}
        selectedProduct={selectedProduct}
        onSelectProduct={handleSelectProduct}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
        onOpenTunnel={handleOpenTunnel}
        getProductWhatsAppUrl={getProductWhatsAppUrl}
        cartCount={cartCount}
        onOpenCart={handleOpenCart}
        isPublicView={!isSandboxMode}
        isAdminPreview={isSandboxMode}
        isStoreAdmin={isSandboxMode}
        isProductEditor={isSandboxMode}
        canDelete={isSandboxMode}
        displayBanners={[
          {
            image: (isSandboxMode && sandboxDraftConfig?.heroBannerImageUrl) || storeConfig.bannerImage || "",
            badge: (isSandboxMode && sandboxDraftConfig?.heroSubtitle) || "OFFRE SPÉCIALE",
            title: (isSandboxMode && sandboxDraftConfig?.heroTitle) || storeConfig.storeName,
            subtitle: (isSandboxMode && sandboxDraftConfig?.heroDescription) || storeConfig.welcomeText
          }
        ]}
        bannerIndex={0}
        bannerScrollRef={{ current: null }}
        onScrollBanner={() => {}}
      />

      {/* 1-bis. Boucle de Découverte Inter-Boutiques Mouhoun (effet Amazon à l'infini) */}
      {!isSandboxMode && (
        <CrossStoreDiscoveryFeed
          currentStoreId={actualStoreId || targetStoreId}
          currentStoreSlug={resolvedStoreSlug}
          preferredCategory={
            selectedProduct?.category ||
            (selectedCategory !== 'Tous les produits' ? selectedCategory : undefined)
          }
          onSelectOffer={(offer: MarketplaceProductOffer) => {
            const nextStore = offer.slug || offer.storeId;
            const nextProduct = offer.productSlug || offer.id;
            if (onNavigateToStoreProduct) {
              onNavigateToStoreProduct(nextStore, nextProduct);
              if (typeof window !== 'undefined') {
                window.scrollTo({ top: 0, behavior: 'auto' });
              }
              return;
            }
            if (typeof window !== 'undefined') {
              window.location.href = buildMarketplaceProductUrl(offer);
            }
          }}
          onOpenMarketplace={onOpenMarketplace}
        />
      )}

      {/* 1-ter. Boutons Flottants : Icône Appel (Appel simple + Voir en direct si activé) & Partager */}
      {!isSandboxMode && (() => {
        const rawPhone = String(
          storeConfig.whatsappPhone || (storeConfig as any).phone || (storeConfig as any).supportPhone || ''
        ).trim();
        const cleanTel = rawPhone.replace(/[^0-9+]/g, '');
        const cleanWa = rawPhone.replace(/[^0-9]/g, '');
        const activeThemeLower = String(
          storeConfig.activeThemeId || storeConfig.active_theme_id || ''
        ).toLowerCase();
        const isLiveExcludedTheme =
          activeThemeLower.includes('digital') ||
          activeThemeLower.includes('academy') ||
          activeThemeLower.includes('cinema');
        const isStoreLiveViewEnabled = !isLiveExcludedTheme && Boolean(
          (storeConfig as any)?.hasLiveDemo ||
            (storeConfig as any)?.enableLiveView ||
            (storeConfig as any)?.liveCallEnabled ||
            selectedProduct?.hasLiveDemo ||
            products.some((p: any) => Boolean(p?.hasLiveDemo))
        );
        const featuredProd = selectedProduct || products[0];

        return (
          <div
            className={`fixed right-4 z-50 flex flex-col items-end gap-2 ${
              cartCount > 0 ? 'bottom-24' : 'bottom-5'
            }`}
          >
            {/* Menu contextuel d'appel : 1 bouton (Appel simple) ou 2 boutons (+ Voir en direct si activé par le vendeur) */}
            {isCallMenuOpen && (
              <div className="w-60 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200 shadow-2xl p-3 space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100">
                  <span className="text-[11px] font-black text-slate-800 uppercase tracking-wider">
                    Contacter la boutique
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsCallMenuOpen(false)}
                    className="p-1 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                    aria-label="Fermer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* 1. Bouton Appel Simple */}
                {cleanTel ? (
                  <a
                    href={`tel:${cleanTel}`}
                    onClick={() => {
                      playTapBeep();
                      setIsCallMenuOpen(false);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>Appel simple</span>
                  </a>
                ) : (
                  <div className="text-[11px] text-slate-500 text-center py-1">
                    Numéro d&apos;appel non renseigné
                  </div>
                )}

                {/* 2. Bouton Voir en Direct (affiché UNIQUEMENT si le vendeur l'a activé sur la boutique) */}
                {isStoreLiveViewEnabled && (
                  <BuyerLiveCallButton
                    productId={featuredProd?.id || 'store-live'}
                    productName={featuredProd?.name || storeConfig.storeName}
                    productPrice={featuredProd?.price || 0}
                    productImage={featuredProd?.image || storeConfig.logoUrl}
                    storeName={storeConfig.storeName}
                    whatsappPhone={cleanWa || rawPhone}
                    sellerId={actualStoreId || targetStoreId}
                    buttonText="🔴 Voir en direct"
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm transition"
                  />
                )}
              </div>
            )}

            <div className="flex items-center gap-2">
              {/* Petit bouton Infos Boutique (nom, date création, WhatsApp, pays, ville, carte GPS) */}
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setIsCallMenuOpen(false);
                  setIsStoreInfoOpen(true);
                }}
                aria-label="Informations sur la boutique"
                title="Infos & localisation de la boutique"
                className="flex items-center justify-center w-10 h-10 rounded-full bg-white hover:bg-blue-50 text-[#0056D2] shadow-xl border border-blue-200 transition active:scale-95 cursor-pointer"
              >
                <Info className="w-4 h-4" />
              </button>

              {/* Icône Appel flottante sur chaque boutique (icône uniquement) */}
              {(cleanTel || isStoreLiveViewEnabled) && (
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setIsCallMenuOpen((prev) => !prev);
                  }}
                  aria-label="Appeler la boutique"
                  title={isStoreLiveViewEnabled ? 'Appel simple ou Voir en direct' : 'Appeler la boutique'}
                  className="relative flex items-center justify-center w-10 h-10 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl border border-emerald-400/50 transition active:scale-95 cursor-pointer"
                >
                  {isStoreLiveViewEnabled && (
                    <span className="absolute -top-0.5 -right-0.5 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-85" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500 border border-white" />
                    </span>
                  )}
                  <Phone className="w-4 h-4" />
                </button>
              )}

              {/* Bouton Partager */}
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setIsCallMenuOpen(false);
                  setIsShareModalOpen(true);
                }}
                aria-label={selectedProduct ? `Partager ${selectedProduct.name}` : `Partager ${storeConfig.storeName}`}
                title={selectedProduct ? 'Partager ce produit sur Facebook, WhatsApp, Telegram...' : 'Partager cette boutique'}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-slate-900/95 hover:bg-blue-600 text-white text-xs font-black shadow-xl border border-white/15 backdrop-blur-md transition active:scale-95 cursor-pointer"
              >
                <Share2 className="w-4 h-4 text-blue-300" />
                <span>{selectedProduct ? 'Partager le produit' : 'Partager'}</span>
              </button>
            </div>
          </div>
        );
      })()}

      <SocialShareModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        payload={currentSharePayload}
      />

      <StoreInfoModal
        isOpen={isStoreInfoOpen}
        onClose={() => setIsStoreInfoOpen(false)}
        storeId={actualStoreId || targetStoreId}
        storeSlug={resolvedStoreSlug}
        storeConfig={storeConfig}
        customConfig={isSandboxMode && sandboxDraftConfig ? sandboxDraftConfig : (storeConfig as any).themeCustomization}
      />

      {/* 2. Barre Flottante Panier pour le Client */}
      {cartCount > 0 && (
        <aside 
          aria-label="Panier et Commande" 
          className="fixed bottom-4 inset-x-4 max-w-lg mx-auto z-50 bg-emerald-600 text-white p-3.5 rounded-2xl shadow-2xl flex items-center justify-between animate-in slide-in-from-bottom-3 duration-200 border border-emerald-400"
        >
          <div>
            <div className="text-xs font-bold text-emerald-100 flex items-center gap-1.5">
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>{cartCount} article{cartCount > 1 ? 's' : ''} au panier</span>
            </div>
            <div className="text-base font-black text-white">
              {formatCFA(cartTotal)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCart([])}
              className="text-emerald-200 hover:text-white p-2 text-xs font-bold cursor-pointer"
            >
              Vider
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setCheckoutDirectItem(null);
                setShowCheckoutDrawer(true);
              }}
              className="bg-slate-950 hover:bg-slate-900 active:scale-95 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1.5 shadow-md cursor-pointer transition"
            >
              <CreditCard className="w-4 h-4 text-emerald-400" />
              <span>Commander</span>
            </button>
          </div>
        </aside>
      )}

      {/* 3. Fiche Produit Modale — UNIQUEMENT pour les thèmes sans grande vue produit (PDP) native */}
      {selectedProduct && (() => {
        const rawTheme = String(
          urlPreviewTheme || activeInitialTheme || storeConfig.active_theme_id || storeConfig.activeThemeId || ''
        ).toLowerCase();
        const hasNativeLargePDP =
          rawTheme === '' ||
          rawTheme.includes('blank') ||
          rawTheme.includes('architect') ||
          rawTheme.includes('electro-orange') ||
          rawTheme.includes('orange') ||
          rawTheme.includes('beauty-emerald') ||
          rawTheme.includes('beauty') ||
          rawTheme.includes('mega-store') ||
          rawTheme.includes('megastore') ||
          rawTheme.includes('digital-pro') ||
          rawTheme.includes('digital') ||
          rawTheme.includes('electro-tech') ||
          rawTheme.includes('livestream-pro') ||
          rawTheme.includes('livestream') ||
          rawTheme.includes('service-portfolio') ||
          rawTheme.includes('service');
        if (hasNativeLargePDP || true) return null;
        return null;
      })()}

      {/* 4. Caisse Checkout Principale Sebpay Pop-in */}
      {showCheckoutDrawer && (
        <UltimateCheckout
          isModal={true}
          isOpen={showCheckoutDrawer}
          product={checkoutPayload}
          amount={checkoutAmount}
          currency="FCFA"
          orderDescription={checkoutPayload ? `Commande : ${checkoutPayload.name}` : `Commande ${storeConfig.storeName}`}
          storeName={storeConfig.storeName}
          wPhone={storeConfig.whatsappPhone}
          whatsappPhone={storeConfig.whatsappPhone}
          onClose={() => {
            setShowCheckoutDrawer(false);
            setCheckoutDirectItem(null);
          }}
          onCancel={() => {
            setShowCheckoutDrawer(false);
            setCheckoutDirectItem(null);
          }}
          onBackToStore={() => {
            setShowCheckoutDrawer(false);
            setCheckoutDirectItem(null);
          }}
          onSuccess={() => {
            setShowCheckoutDrawer(false);
            setCheckoutDirectItem(null);
            setCart([]);
          }}
          items={checkoutDirectItem ? [checkoutDirectItem] : cart}
          storeConfig={storeConfig}
          merchantId={targetStoreId}
          onClearCart={() => setCart([])}
        />
      )}

      {/* 5. Modales Légales & Suivi de Commande Client */}
      <StoreLegalAndTrackingModals
        storeName={storeConfig.storeName}
        whatsappNumber={storeConfig.whatsappPhone}
        footerAddress={(storeConfig as any).footerAddress}
        storeSlug={resolvedStoreSlug}
        merchantId={targetStoreId}
        customConfig={(storeConfig as any).themeCustomization || storeConfig}
      />

      {/* 6. Coffre de Confirmation VIP & Facture Instantanée (0ms Post-Achat) */}
      <OrderConfirmationVaultModal
        storeName={storeConfig.storeName}
        whatsappNumber={storeConfig.whatsappPhone}
        storeSlug={resolvedStoreSlug}
      />
    </div>
  );
};

export default PublicStorefrontPage;

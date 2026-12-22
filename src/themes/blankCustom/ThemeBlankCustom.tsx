import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { 
  Sparkles, 
  ShoppingBag, 
  Plus, 
  Search, 
  MessageCircle, 
  Phone, 
  ShieldCheck, 
  ArrowUp, 
  ArrowDown, 
  Copy, 
  Settings, 
  Trash2, 
  Flame, 
  Clock, 
  Check, 
  Play, 
  Mic, 
  SlidersHorizontal, 
  HelpCircle,
  Award,
  ChevronRight,
  Zap,
  Volume2,
  Layers
} from 'lucide-react';
import { StoreThemeProps } from '../../types/theme';
import { CustomSectionInstance, CustomSectionType, StoreProductItem, StoreTemplateKey, StoreCurrencyCode } from '../../types';
import { STORE_CURRENCIES, setActiveStoreCurrency, useStoreCurrency } from '../../utils/currencyEngine';
import { 
  resolveCustomThemeMood, 
  getMoodCssVariables, 
  getMoodStyle, 
  getButtonRadiusClass 
} from './moodStyles';
import { 
  ARCHITECT_MODULES, 
  ModuleDefinition, 
  ARCHITECT_RECOMMENDED_SECTIONS, 
  RECOMMENDED_DEFAULT_SECTIONS,
  DEFAULT_PRODUCT_TEMPLATE_SECTIONS,
  DEFAULT_COLLECTION_TEMPLATE_SECTIONS,
  DEFAULT_CART_TEMPLATE_SECTIONS
} from './architectModules';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { AdminSectionEditTrigger } from '../../components/storeBuilder/AdminSectionEditTrigger';
import { triggerOpenFunnel, useParams } from '../themeUtils';
import { getSafeStoreSlug } from '../../utils/slugEngine';
import { playTapBeep, playValidationBeep } from '../../utils/audio';
import {
  BentoHeroModule,
  SpotifyShelfModule,
  SmartMasonryGridModule,
  FlashDealVaultModule,
  VideoStoryCarouselModule,
  ParallaxBrandStoryModule,
  InteractiveTrustBarModule,
  SmartFaqConciergeModule,
  GlowingCosmeticsGrid,
  DigitalSquareGrid,
  OmniLiveStudioModule,
  ModularProductSection,
  CartTemplateSection,
  SectionChildBlocksWrapper
} from './fundamentalModules';
import {
  VoiceNotePitchModule,
  LiveHaggleOfferModule,
  InteractiveBundleLabModule,
  ProductFinderQuizModule,
  BeforeAfterSliderModule,
  SocialWallWameetModule,
  VipMysteryScratchModule
} from './exclusiveModules';
import { ARCHITECT_BLUEPRINTS, ArchitectBlueprint } from './blueprints';
import { StoreExtensionsRuntime } from './StoreExtensionsRuntime';
import { ShopifyWideProductView } from '../../components/storeBuilder/ShopifyWideProductView';
import { GlowingWideProductView } from '../../components/storeBuilder/GlowingWideProductView';
import { DigitalWideProductView } from '../../components/storeBuilder/DigitalWideProductView';
import { AdaptiveHeaderEngine } from '../../components/storeBuilder/headers/AdaptiveHeaderEngine';
import { AdaptiveFooterEngine } from '../../components/storeBuilder/footers/AdaptiveFooterEngine';
import { SmartSlideOutCartDrawer, openSmartCart, addToSmartCart } from '../../components/storeBuilder/SmartSlideOutCartDrawer';
import { MobileAppBottomTabBar } from '../../components/storeBuilder/MobileAppBottomTabBar';
import { StoreLegalAndTrackingModals } from '../../components/storeBuilder/StoreLegalAndTrackingModals';
import { OrderConfirmationVaultModal } from '../../components/storeBuilder/OrderConfirmationVaultModal';
import { initPixels } from '../../utils/pixelTrackingEngine';
import { SectionErrorBoundary } from './SectionErrorBoundary';

export { ARCHITECT_RECOMMENDED_SECTIONS, RECOMMENDED_DEFAULT_SECTIONS };

export const ThemeBlankCustom: React.FC<StoreThemeProps> = (props) => {
  // S'assurer que isAdminPreview est défini (par défaut false si non fourni)
  const isAdminPreview = Boolean(
    props.isAdminPreview ??
    (typeof window !== 'undefined' && ((window as any).isAdminPreview || (window as any).__isAdminPreview)) ??
    false
  );

  const {
    storeConfig,
    customConfig,
    allProducts = [],
    categories = [],
    selectedCategory = 'Tous les produits',
    onSelectCategory,
    isPublicView = false,
    isSimulatedMobile = false,
    onBuyNow,
    onOpenTunnel,
    onPreviewFunnel,
    selectedProduct,
    onSelectProduct,
    onEditProduct,
    onSelectCustomizerSection,
    onUpdateCustomSections
  } = props;

  // Résolution sécurisée et infaillible du storeSlug tout en haut du composant
  const params = useParams<{ storeSlug?: string; slug?: string }>();
  const storeSlug = useMemo(() => {
    const resolved =
      params.storeSlug ||
      params.slug ||
      (props as any).storeSlug ||
      storeConfig?.slug ||
      (storeConfig as any)?.storeSlug ||
      getSafeStoreSlug(customConfig, storeConfig) ||
      'ma-boutique';
    if (typeof window !== 'undefined') {
      (window as any).storeSlug = resolved;
    }
    return resolved;
  }, [params.storeSlug, params.slug, (props as any).storeSlug, storeConfig, customConfig]);

  // Résolution du Mood actif et des tokens
  const currentMood = useMemo(() => resolveCustomThemeMood(customConfig?.customMood), [customConfig?.customMood]);
  const moodStyle = useMemo(() => getMoodStyle(currentMood), [currentMood]);
  const cssVariables = useMemo(() => getMoodCssVariables(currentMood), [currentMood]);
  const buttonRadiusClass = useMemo(() => getButtonRadiusClass(currentMood.buttonRadius), [currentMood.buttonRadius]);

  // État local d'ouverture de la Vue Produit Grande Largeur ("Derrière la Porte" du Module grid)
  const [activeDoorProduct, setActiveDoorProduct] = useState<StoreProductItem | null>(() => selectedProduct || null);
  const [activeDoorViewType, setActiveDoorViewType] = useState<'shopify_standard' | 'glowing_cosmetics' | 'digital_square'>('shopify_standard');
  const [activeTemplate, setActiveTemplate] = useState<StoreTemplateKey>('home');
  const [activeProductTemplateId, setActiveProductTemplateId] = useState<string | null>(null);

  // Synchronisation automatique avec selectedProduct transmis par deep-link (Marketplace / URL ?product=...)
  useEffect(() => {
    if (selectedProduct) {
      setActiveDoorProduct((prev) => (prev?.id === selectedProduct.id ? prev : selectedProduct));
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (selectedProduct === null) {
      setActiveDoorProduct(null);
    }
  }, [selectedProduct]);
  const [activeCustomPageSlug, setActiveCustomPageSlug] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const qPage = params.get('page');
    if (qPage) return qPage;
    const match = window.location.pathname.match(/\/pages\/([^/?#]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  });

  // Écoute du sélecteur de template depuis CustomThemeBuilderSidebar (Accueil / Produit / Collection / Panier / Pages Libres)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleTemplateSwitch = (e: Event) => {
      const evt = e as CustomEvent<{
        template: StoreTemplateKey | 'pages';
        productTemplateId?: string | null;
        pageSlug?: string | null;
      }>;
      const tpl = evt.detail?.template;
      if (!tpl) return;
      if (tpl === 'pages') {
        setActiveCustomPageSlug(evt.detail?.pageSlug || null);
        setActiveProductTemplateId(null);
        setActiveDoorProduct(null);
        setActiveTemplate('home');
        return;
      }
      setActiveCustomPageSlug(null);
      setActiveTemplate(tpl);
      setActiveProductTemplateId(evt.detail?.productTemplateId || null);
      if (tpl === 'product') {
        setActiveDoorProduct((prev) => prev || allProducts[0] || {
          id: 'preview_pdp_1',
          name: 'Produit Aperçu (Fiche Modulaire)',
          price: 15000,
          originalPrice: 22000,
          category: 'Aperçu Studio',
          stock: 8,
          description: 'Aperçu en direct de votre Page Produit Modulaire. Personnalisez et réordonnez les sous-blocs dans la barre latérale.'
        });
      } else {
        setActiveDoorProduct(null);
      }
    };
    window.addEventListener('nana_studio_switch_template', handleTemplateSwitch);
    return () => window.removeEventListener('nana_studio_switch_template', handleTemplateSwitch);
  }, [allProducts]);

  // Moteur de Pixels Publicitaires (Meta, TikTok, Google)
  useEffect(() => {
    initPixels({
      metaPixelId: customConfig?.metaPixelId || storeConfig?.fbPixelId,
      tiktokPixelId: customConfig?.tiktokPixelId || storeConfig?.tiktokPixelId,
      googleTagId: customConfig?.googleTagId
    });
  }, [
    customConfig?.metaPixelId,
    customConfig?.tiktokPixelId,
    customConfig?.googleTagId,
    storeConfig?.fbPixelId,
    storeConfig?.tiktokPixelId
  ]);

  const effectiveTemplateKey: StoreTemplateKey = activeDoorProduct ? 'product' : activeTemplate;

  const activeCustomPage = useMemo(() => {
    if (!activeCustomPageSlug) return null;
    const found = customConfig?.customPages?.find((p) => p.slug === activeCustomPageSlug);
    if (!found) return null;
    if (isPublicView && !found.published) return null;
    return found;
  }, [activeCustomPageSlug, customConfig?.customPages, isPublicView]);

  const activeCurrency = useStoreCurrency(customConfig?.multiCurrency?.defaultCurrency || 'FCFA');

  // SEO dynamique par page libre (title, meta description, OpenGraph)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const storeDisplayName = customConfig?.storeName || storeConfig?.storeName || 'Ma Boutique';
    const defaultTitle =
      customConfig?.siteSettings?.seoTitle ||
      `${storeDisplayName} — Boutique Officielle`;
    const nextTitle = activeCustomPage
      ? (activeCustomPage.seoTitle?.trim() || `${activeCustomPage.title} — ${storeDisplayName}`)
      : defaultTitle;
    document.title = nextTitle;

    const upsertMeta = (attr: 'name' | 'property', key: string, value?: string) => {
      if (!value) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    const desc = activeCustomPage?.seoDescription?.trim() || customConfig?.siteSettings?.seoDescription;
    upsertMeta('name', 'description', desc);
    upsertMeta('property', 'og:title', nextTitle);
    upsertMeta('property', 'og:description', desc);
    if (activeCustomPage?.ogImage?.trim()) {
      upsertMeta('property', 'og:image', activeCustomPage.ogImage.trim());
    }
  }, [activeCustomPage, customConfig?.siteSettings?.seoTitle, customConfig?.siteSettings?.seoDescription, customConfig?.storeName, storeConfig?.storeName]);

  const matchedProductTemplate = useMemo(() => {
    const list = customConfig?.customProductTemplates || [];
    if (activeProductTemplateId) {
      return list.find((t) => t.id === activeProductTemplateId) || null;
    }
    if (activeDoorProduct) {
      return list.find((t) => t.assignedProductIds?.includes(activeDoorProduct.id)) || null;
    }
    return null;
  }, [customConfig?.customProductTemplates, activeProductTemplateId, activeDoorProduct]);

  const rawSections: CustomSectionInstance[] = useMemo(() => {
    if (activeCustomPage) {
      return activeCustomPage.sections || [];
    }
    const templates = customConfig?.pageTemplates;
    if (effectiveTemplateKey === 'product') {
      if (matchedProductTemplate && matchedProductTemplate.sections.length > 0) {
        return matchedProductTemplate.sections;
      }
      return (templates?.product && templates.product.length > 0)
        ? templates.product
        : DEFAULT_PRODUCT_TEMPLATE_SECTIONS;
    }
    if (effectiveTemplateKey === 'collection') {
      return (templates?.collection && templates.collection.length > 0)
        ? templates.collection
        : DEFAULT_COLLECTION_TEMPLATE_SECTIONS;
    }
    if (effectiveTemplateKey === 'cart') {
      return (templates?.cart && templates.cart.length > 0)
        ? templates.cart
        : DEFAULT_CART_TEMPLATE_SECTIONS;
    }
    const homeList = templates?.home && templates.home.length > 0
      ? templates.home
      : ((customConfig?.customSections as any[]) || []);
    return homeList;
  }, [
    activeCustomPage,
    matchedProductTemplate,
    customConfig?.pageTemplates,
    customConfig?.customSections,
    effectiveTemplateKey
  ]);

  const hasSections = rawSections.length > 0;

  // Côté public : si vide, injecte le layout recommandé pour que la boutique soit toujours opérationnelle
  const effectiveSections: CustomSectionInstance[] = useMemo(() => {
    if (hasSections) {
      return isPublicView ? rawSections.filter(s => s.visible !== false) : rawSections;
    }
    if (isPublicView) {
      return ARCHITECT_RECOMMENDED_SECTIONS;
    }
    return [];
  }, [hasSections, rawSections, isPublicView]);

  // Détection du contexte cosmétique / santé / beauté (Module Glowing ou Mood emerald/hermes)
  const isCosmeticsContext = useMemo(() => {
    if (currentMood?.presetId === 'emerald-botanic' || currentMood?.presetId === 'hermes-sand') {
      return true;
    }
    if (effectiveSections.some(s => s.type === 'glowing_cosmetics_grid')) {
      return true;
    }
    return false;
  }, [currentMood?.presetId, effectiveSections]);

  // Détection du contexte numérique / formation / webinaire (Module digital_square_grid)
  const isDigitalContext = useMemo(() => {
    if (effectiveSections.some(s => s.type === 'digital_square_grid')) {
      return true;
    }
    return false;
  }, [effectiveSections]);

  const effectiveStoreName = customConfig?.storeName || storeConfig?.storeName || "Ma Boutique";
  const effectiveWhatsapp = customConfig?.whatsappNumber || storeConfig?.whatsappPhone || "";
  const announcementEnabled = customConfig?.announcementBarEnabled !== false;
  const announcementText = customConfig?.announcementBarText || "⚡ PROMO FLASH : LIVRAISON OFFERTE DÈS 10 000 F CFA AUJOURD'HUI ! • PAIEMENT MOBILE MONEY & CASH";

  // 1. Détection initiale et routage profond URL (?product=slug ou #product-slug)
  useEffect(() => {
    if (typeof window === 'undefined' || allProducts.length === 0) return;

    try {
      const params = new URLSearchParams(window.location.search);
      const queryTarget = params.get('product') || params.get('produit') || params.get('p');
      const hashTarget = window.location.hash ? window.location.hash.replace(/^#product-/, '') : null;
      const targetSlugOrId = queryTarget || hashTarget;

      if (targetSlugOrId) {
        const found = allProducts.find(
          p => (p.slug && p.slug.toLowerCase() === targetSlugOrId.toLowerCase()) ||
               (p.productSlug && p.productSlug.toLowerCase() === targetSlugOrId.toLowerCase()) ||
               p.id === targetSlugOrId
        );

        if (found) {
          const resolvedType = (found.category?.toLowerCase().includes('formation') || found.category?.toLowerCase().includes('digital') || isDigitalContext)
            ? 'digital_square'
            : (isCosmeticsContext || found.category?.toLowerCase().includes('beaut') || found.category?.toLowerCase().includes('sant'))
            ? 'glowing_cosmetics'
            : 'shopify_standard';

          setActiveDoorProduct(found);
          setActiveDoorViewType(resolvedType);
        }
      }

      // Support Direct-Linking Tunnel Publicitaire (?funnel=ID)
      const queryFunnel = params.get('funnel') || params.get('tunnel');
      if (queryFunnel) {
        triggerOpenFunnel(queryFunnel, 'Offre Exclusive');
      }
    } catch (err) {
      console.warn('Erreur résolution URL produit direct :', err);
    }
  }, [allProducts, isDigitalContext, isCosmeticsContext]);

  // 2. Synchronisation popstate (Bouton Retour du téléphone)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handlePopState = (event: PopStateEvent) => {
      const params = new URLSearchParams(window.location.search);
      const queryTarget = params.get('product') || params.get('produit') || params.get('p');

      if (!queryTarget && !event.state?.productView) {
        // L'utilisateur a appuyé sur "Retour" sur son téléphone : referme la grande vue
        setActiveDoorProduct(null);
      } else if (queryTarget && allProducts.length > 0) {
        const found = allProducts.find(
          p => (p.slug && p.slug.toLowerCase() === queryTarget.toLowerCase()) ||
               (p.productSlug && p.productSlug.toLowerCase() === queryTarget.toLowerCase()) ||
               p.id === queryTarget
        );
        if (found) {
          const resolvedType = (found.category?.toLowerCase().includes('formation') || isDigitalContext)
            ? 'digital_square'
            : (isCosmeticsContext)
            ? 'glowing_cosmetics'
            : 'shopify_standard';
          setActiveDoorProduct(found);
          setActiveDoorViewType(resolvedType);
        }
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [allProducts, isDigitalContext, isCosmeticsContext]);

  // Actions de manipulation directe sur la toile Studio
  const handleMove = (index: number, direction: 'up' | 'down') => {
    playTapBeep();
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= rawSections.length) return;
    const next = [...rawSections];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onUpdateCustomSections?.(next);
  };

  const handleDuplicate = (index: number) => {
    playValidationBeep();
    const target = rawSections[index];
    const clone: CustomSectionInstance = {
      ...target,
      id: `sec_${target.type}_${Date.now()}`,
      title: `${target.title} (Copie)`,
      settings: { ...(target.settings || {}) }
    };
    const next = [...rawSections];
    next.splice(index + 1, 0, clone);
    onUpdateCustomSections?.(next);
  };

  const handleDelete = (index: number) => {
    playTapBeep();
    const next = rawSections.filter((_, i) => i !== index);
    onUpdateCustomSections?.(next);
  };

  const handleInsertAt = (insertIndex: number) => {
    playValidationBeep();
    const newInstance: CustomSectionInstance = {
      id: `sec_bento_hero_${Date.now()}`,
      type: 'bento_hero',
      title: 'Nouvelle Section Nanasore',
      subtitle: 'MODULABLE EN DIRECT',
      visible: true,
      spacingTop: 'md',
      spacingBottom: 'md',
      backgroundStyle: 'default',
      settings: {}
    };
    const next = [...rawSections];
    next.splice(insertIndex, 0, newInstance);
    onUpdateCustomSections?.(next);
  };

  const handleCloseDoor = useCallback(() => {
    playTapBeep();
    setActiveDoorProduct(null);
    onSelectProduct?.(null);
    if (typeof window !== 'undefined') {
      const currentUrl = new URL(window.location.href);
      if (currentUrl.searchParams.has('product') || currentUrl.searchParams.has('produit') || currentUrl.searchParams.has('p')) {
        currentUrl.searchParams.delete('product');
        currentUrl.searchParams.delete('produit');
        currentUrl.searchParams.delete('p');
        window.history.replaceState({}, '', currentUrl.toString());
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [onSelectProduct]);

  const handleProductTrigger = (product: any, viewType?: 'shopify_standard' | 'glowing_cosmetics' | 'digital_square') => {
    playTapBeep();
    // Ouverture de la Vue Produit Grande Largeur (Shopify "You&Me", "Glowing" Cosmétiques ou "Digital" 1080x1080)
    const resolvedType = viewType || (isDigitalContext ? 'digital_square' : isCosmeticsContext ? 'glowing_cosmetics' : 'shopify_standard');
    setActiveDoorProduct(product);
    setActiveDoorViewType(resolvedType);

    // Deep-linking URL pushState pour le bouton retour du téléphone
    if (typeof window !== 'undefined') {
      const prodSlug = product.slug || product.productSlug || product.id;
      const currentUrl = new URL(window.location.href);
      currentUrl.searchParams.set('product', prodSlug);
      window.history.pushState({ productView: prodSlug }, '', currentUrl.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (isAdminPreview && onSelectProduct) {
      onSelectProduct(product);
    }
  };

  const onProductClick = (product: any, viewType?: 'shopify' | 'shopify_standard' | 'glowing_cosmetics' | 'digital_square') => {
    const mapped = viewType === 'shopify' ? 'shopify_standard' : viewType;
    handleProductTrigger(product, mapped);
  };

  return (
    <div 
      style={{
        ...cssVariables,
        backgroundColor: currentMood.bgColor,
        backgroundImage: moodStyle.pageGradient,
        color: currentMood.textColor
      }}
      data-theme-mode={moodStyle.isLightBg ? 'light' : 'dark'}
      className={`nana-architect-theme min-h-screen ${moodStyle.bg} ${moodStyle.textPrimary} font-sans selection:bg-blue-600 selection:text-white transition-colors duration-200 relative pb-36 md:pb-12`}
    >
      <style>{`
        .nana-architect-theme[data-theme-mode="light"] .text-white:not([class*="bg-"]) {
          color: var(--theme-text, #0F172A);
        }
        .nana-architect-theme[data-theme-mode="dark"] .text-slate-900:not([class*="bg-white"]) {
          color: var(--theme-text, #F8FAFC);
        }
      `}</style>
      {/* MARKETPLACE D'EXTENSIONS VITRINE ACTIVÉES (masqué sur toile vierge studio) */}
      {(hasSections || isPublicView) && (
        <StoreExtensionsRuntime
          config={customConfig}
          moodStyle={moodStyle}
          whatsappPhone={effectiveWhatsapp}
          products={allProducts}
          isPublicView={isPublicView}
        />
      )}

      {/* SYSTÈME DES 9 EN-TÊTES PREMIUM NANASORE (<AdaptiveHeaderEngine />) — masqué si toile vierge ou header_block dédié */}
      {!activeDoorProduct && (hasSections || isPublicView) && !effectiveSections.some(s => s.type === 'header_block') && (
        <div className="relative group/header-section">
          <AdminSectionEditTrigger
            label="✏️ En-tête & Barre de Navigation"
            targetAccordion={1}
            onSelectSection={(acc) => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('nana_architect_open_popup', { detail: { popup: 'header', tab: 'options' } }));
              }
              onSelectCustomizerSection?.(acc);
            }}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
          />
          <AdaptiveHeaderEngine
            config={customConfig || {}}
            products={allProducts}
            categories={categories}
            storeSlug={storeSlug}
            onOpenFunnel={onOpenTunnel ? ((p: StoreProductItem) => onOpenTunnel(p)) : ((p: StoreProductItem) => onProductClick(p))}
            onSelectProduct={(p) => onProductClick(p, 'shopify')}
            onResetToHome={() => {
              playTapBeep();
              setActiveDoorProduct(null);
              setActiveCustomPageSlug(null);
              setActiveProductTemplateId(null);
              setActiveTemplate('home');
            }}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
          />
        </div>
      )}

      {/* Bandeau Page Libre (/pages/:slug) */}
      {activeCustomPage && (
        <div className="w-full px-4 sm:px-6 py-2.5 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-black uppercase tracking-wider opacity-60">Page</span>
            <span className="text-sm font-bold truncate">{activeCustomPage.title}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setActiveCustomPageSlug(null);
              if (typeof window !== 'undefined' && window.location.search.includes('page=')) {
                const url = new URL(window.location.href);
                url.searchParams.delete('page');
                window.history.replaceState({}, '', url.toString());
              }
            }}
            className="text-xs font-bold px-3 py-1.5 rounded-lg border border-[var(--theme-border)] hover:opacity-80 cursor-pointer shrink-0"
          >
            ← Retour à l&apos;accueil
          </button>
        </div>
      )}

      {/* 3. Zone Centrale Interactive (Multi-Templates Accueil / Produit / Collection / Panier / Pages) */}
      <main className="w-full">
        {activeDoorProduct &&
        activeTemplate !== 'product' &&
        !matchedProductTemplate &&
        !(customConfig?.pageTemplates?.product && customConfig.pageTemplates.product.length > 0) ? (
          activeDoorViewType === 'digital_square' ? (
            /* VUE ARRIÈRE GRANDE LARGEUR PRODUITS NUMÉRIQUES & FORMATIONS 1080x1080 */
            <DigitalWideProductView
              product={activeDoorProduct}
              allProducts={allProducts}
              categories={categories}
              storeName={effectiveStoreName}
              whatsappPhone={effectiveWhatsapp}
              onBack={handleCloseDoor}
              onSelectProduct={(p) => {
                setActiveDoorProduct(p);
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (onSelectProduct) onSelectProduct(p);
              }}
              onAddToCart={(p, qty) => {
                playValidationBeep();
                addToSmartCart(p, qty || 1);
                props.onAddToCart?.(p, qty || 1);
              }}
              onBuyNow={(p, qty) => {
                if (onBuyNow) {
                  onBuyNow(p, qty || 1);
                } else if (props.onBuyNow) {
                  props.onBuyNow(p, qty || 1);
                }
              }}
              onOpenTunnel={(p) => {
                if (onOpenTunnel) {
                  onOpenTunnel(p);
                } else if (onPreviewFunnel) {
                  onPreviewFunnel(p);
                } else {
                  triggerOpenFunnel(p.linkedFunnelId || p.id, p.name, p);
                }
              }}
              isPublicView={isPublicView}
              isAdminPreview={isAdminPreview}
            />
          ) : activeDoorViewType === 'glowing_cosmetics' ? (
            /* VUE ARRIÈRE GRANDE LARGEUR STYLE SHOPIFY "GLOWING" (Santé, Cosmétique & Beauté) */
            <GlowingWideProductView
              product={activeDoorProduct}
              allProducts={allProducts}
              categories={categories}
              storeName={effectiveStoreName}
              whatsappPhone={effectiveWhatsapp}
              onBack={handleCloseDoor}
              onSelectProduct={(p) => {
                setActiveDoorProduct(p);
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (onSelectProduct) onSelectProduct(p);
              }}
              onAddToCart={(p, qty) => {
                playValidationBeep();
                addToSmartCart(p, qty || 1);
                props.onAddToCart?.(p, qty || 1);
              }}
              onBuyNow={(p, qty) => {
                if (onBuyNow) {
                  onBuyNow(p, qty || 1);
                } else if (props.onBuyNow) {
                  props.onBuyNow(p, qty || 1);
                }
              }}
              onOpenTunnel={(p) => {
                if (onOpenTunnel) {
                  onOpenTunnel(p);
                } else if (onPreviewFunnel) {
                  onPreviewFunnel(p);
                } else {
                  triggerOpenFunnel(p.linkedFunnelId || p.id, p.name, p);
                }
              }}
              isPublicView={isPublicView}
              isAdminPreview={isAdminPreview}
            />
          ) : (
            /* VUE PRODUIT GRANDE LARGEUR STYLE SHOPIFY "YOU&ME SHOP" ("Derrière la Porte" du Module grid standard) */
            <ShopifyWideProductView
              product={activeDoorProduct}
              allProducts={allProducts}
              categories={categories}
              storeName={effectiveStoreName}
              whatsappPhone={effectiveWhatsapp}
              onBack={handleCloseDoor}
              onSelectProduct={(p) => {
                setActiveDoorProduct(p);
                if (typeof window !== 'undefined') {
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
                if (onSelectProduct) onSelectProduct(p);
              }}
              onAddToCart={(p, qty) => {
                playValidationBeep();
                addToSmartCart(p, qty || 1);
                props.onAddToCart?.(p, qty || 1);
              }}
              onBuyNow={(p, qty) => {
                if (onBuyNow) {
                  onBuyNow(p, qty || 1);
                } else if (props.onBuyNow) {
                  props.onBuyNow(p, qty || 1);
                }
              }}
              onOpenTunnel={(p) => {
                if (onOpenTunnel) {
                  onOpenTunnel(p);
                } else if (onPreviewFunnel) {
                  onPreviewFunnel(p);
                } else {
                  triggerOpenFunnel(p.linkedFunnelId || p.id, p.name, p);
                }
              }}
              isPublicView={isPublicView}
              isAdminPreview={isAdminPreview}
            />
          )
        ) : (
          <>
            {/* ÉTAT "TOILE VIERGE" GRANDIOSE (Studio & customSections vide) */}
        {!hasSections && isAdminPreview && (
          <div className="max-w-4xl mx-auto my-16 px-6">
            <div className="border-2 border-dashed border-blue-400/80 rounded-3xl p-8 sm:p-14 text-center bg-blue-50/30 dark:bg-blue-950/20 backdrop-blur-md shadow-2xl space-y-6">
              <div className="w-20 h-20 rounded-3xl bg-blue-600/10 border border-blue-500/30 text-blue-600 flex items-center justify-center text-3xl mx-auto shadow-inner">
                🏗️
              </div>

              <div className="space-y-2 max-w-xl mx-auto">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/10 text-blue-600 text-xs font-black uppercase tracking-wider">
                  <span>NANASORE ARCHITECT OS • VERSION 5A</span>
                </div>
                <h2 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                  Votre Toile Vierge A à Z est prête !
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Composez votre boutique en Glisser-Déposer (Drag & Drop) parmi nos 15 modules ultra-rapides,
                  ou déployez notre structure haute conversion en un clic.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5 max-w-md mx-auto">
                <button
                  type="button"
                  onClick={() => handleInsertAt(0)}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-50 text-blue-700 font-black text-xs border border-blue-300 shadow-md flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
                >
                  <Plus className="w-4 h-4 text-blue-600 stroke-[3]" />
                  <span>➕ Ajouter mon 1er bloc</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playValidationBeep();
                    onUpdateCustomSections?.(ARCHITECT_RECOMMENDED_SECTIONS);
                  }}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 cursor-pointer transition active:scale-95"
                >
                  <Zap className="w-4 h-4 text-amber-300" />
                  <span>⚡ Déployer le Layout Recommandé</span>
                </button>
              </div>

              {/* 4 Blueprints Haute Conversion Pré-Assemblés en 1 Clic */}
              <div className="pt-8 border-t border-blue-200/60 dark:border-blue-900/40 text-left">
                <div className="flex items-center gap-2 mb-4 justify-center sm:justify-start">
                  <Layers className="w-4 h-4 text-blue-500" />
                  <h3 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wider">
                    Ou choisissez un Blueprint Pré-Assemblé en 1 clic :
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {ARCHITECT_BLUEPRINTS.map((bp) => (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => {
                        playValidationBeep();
                        if (props.onDeployBlueprint) {
                          props.onDeployBlueprint(bp);
                        } else {
                          onUpdateCustomSections?.(bp.sections);
                        }
                      }}
                      className="p-4 rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 shadow-sm hover:shadow-xl transition-all text-left flex items-start gap-3.5 group cursor-pointer active:scale-98"
                    >
                      <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-2xl shrink-0 group-hover:scale-110 transition-transform">
                        {bp.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-700/50">
                            {bp.badge}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-400 font-mono">
                            {bp.sections.length} blocs
                          </span>
                        </div>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                          {bp.name}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {bp.subtitle}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-center gap-6 text-[11px] font-bold text-slate-400">
                <span>✓ 8 Modules Fondamentaux E-Commerce</span>
                <span>✓ 7 Exclusivités Mondiales Nanasore</span>
                <span>✓ Drag & Drop HTML5 Fluide (0ms)</span>
              </div>
            </div>
          </div>
        )}

        {/* BOUCLE DE RENDU DES 15 MODULES AVEC OUTILS DE SURVOL STUDIO */}
        {effectiveSections.map((sec, idx) => {
          const meta = ARCHITECT_MODULES.find(m => m.type === sec.type);
          const isFirst = idx === 0;
          const isLast = idx === effectiveSections.length - 1;
          const secVisClass =
            sec.visibility === 'mobile'
              ? 'block lg:hidden'
              : sec.visibility === 'desktop'
              ? 'hidden lg:block'
              : 'block';

          const st = sec.styleSettings;
          const clampNum = (val: number | undefined, min: number, max: number) =>
            typeof val === 'number' && Number.isFinite(val) ? Math.min(max, Math.max(min, val)) : undefined;
          const padTop = clampNum(st?.paddingTopPx, 0, 80);
          const padBot = clampNum(st?.paddingBottomPx, 0, 80);
          const radiusPx = clampNum(st?.borderRadiusPx, 0, 32);
          const maxWidthClass =
            st?.maxWidth === 'compact'
              ? 'max-w-3xl mx-auto px-3 sm:px-4'
              : st?.maxWidth === 'standard'
              ? 'max-w-7xl mx-auto px-3 sm:px-4'
              : st?.maxWidth === 'wide'
              ? 'max-w-[1440px] mx-auto px-3 sm:px-4'
              : 'w-full';
          const shadowClass =
            st?.shadow === 'soft'
              ? 'shadow-md'
              : st?.shadow === 'strong'
              ? 'shadow-2xl'
              : '';
          const alignClass =
            st?.textAlign === 'left'
              ? 'text-left'
              : st?.textAlign === 'center'
              ? 'text-center'
              : st?.textAlign === 'right'
              ? 'text-right'
              : '';

          return (
            <div 
              key={sec.id}
              id={`section-${sec.id}`}
              className={`relative group/section overflow-x-hidden ${secVisClass} ${alignClass}`}
              style={{
                ...(padTop !== undefined ? { paddingTop: `${padTop}px` } : {}),
                ...(padBot !== undefined ? { paddingBottom: `${padBot}px` } : {}),
              }}
            >
              {/* Séparateur d'insertion "➕ Insérer un module ici" entre sections (Studio uniquement) */}
              {isAdminPreview && (
                <div className="h-6 -my-3 relative z-30 opacity-95 md:opacity-0 md:group-hover/section:opacity-100 transition-opacity flex items-center justify-center pointer-events-auto">
                  <button
                    type="button"
                    onClick={() => handleInsertAt(idx)}
                    className="px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] shadow-lg flex items-center gap-1 cursor-pointer transform -translate-y-1/2 active:scale-95"
                  >
                    <Plus className="w-3 h-3 stroke-[3]" />
                    <span>Insérer un module ici</span>
                  </button>
                </div>
              )}

              {/* Cadre de survol bleu interactif Studio + Contrôle Largeur/Arrondi/Ombre Encadré */}
              <div
                className={`relative transition-all duration-150 ${maxWidthClass} ${shadowClass} ${
                  radiusPx && radiusPx > 0 ? 'overflow-hidden' : ''
                } ${
                  isAdminPreview ? 'ring-1 ring-blue-500/30 md:ring-0 md:group-hover/section:ring-2 md:group-hover/section:ring-blue-500 md:group-hover/section:shadow-xl' : ''
                }`}
                style={{
                  ...(radiusPx !== undefined && radiusPx > 0 ? { borderRadius: `${radiusPx}px` } : {}),
                }}
              >
                {/* Barre d'outils flottante supérieure (Toujours visible sur mobile/tactile, au survol sur desktop) */}
                {isAdminPreview && (
                  <div className="md:absolute md:top-3 md:right-3 relative z-30 opacity-100 md:opacity-0 md:group-hover/section:opacity-100 transition-opacity flex flex-wrap items-center justify-between md:justify-end gap-1 bg-slate-950/95 backdrop-blur-md border-b md:border border-slate-700 md:rounded-xl px-2 py-1.5 md:p-1 shadow-xl text-white select-none">
                    <span className="text-[10px] font-black text-blue-400 px-2 py-0.5 rounded bg-blue-950/60 border border-blue-800/40 font-mono truncate max-w-[160px]">
                      #{idx + 1} {meta?.icon || '📦'} {meta?.title || sec.type}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isFirst}
                        onClick={() => handleMove(idx, 'up')}
                        title="Monter ce module"
                        className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                          isFirst ? 'text-slate-600 opacity-40 cursor-not-allowed' : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={isLast}
                        onClick={() => handleMove(idx, 'down')}
                        title="Descendre ce module"
                        className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                          isLast ? 'text-slate-600 opacity-40 cursor-not-allowed' : 'text-slate-300 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDuplicate(idx)}
                        title="Dupliquer ce module"
                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (props.onConfigureCustomSection) {
                            props.onConfigureCustomSection(sec.id);
                          } else {
                            onSelectCustomizerSection?.(idx);
                          }
                        }}
                        title="Personnaliser ce bloc"
                        className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] flex items-center gap-1 transition cursor-pointer shadow-md active:scale-95"
                      >
                        <Settings className="w-3 h-3" />
                        <span>Modifier</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(idx)}
                        title="Supprimer ce module"
                        className="p-1.5 rounded-lg text-rose-400 hover:text-rose-200 hover:bg-rose-950/60 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {/* RENDU MODULAIRE DES 15 SECTIONS ARCHITECT OS */}
                <SectionErrorBoundary sectionType={sec.type} sectionId={sec.id} sectionTitle={sec.title}>
                  <RenderArchitectSection
                    section={sec}
                    moodStyle={moodStyle}
                    buttonRadiusClass={buttonRadiusClass}
                    products={allProducts}
                    activeProduct={activeDoorProduct}
                    categories={categories}
                    storeSlug={storeSlug}
                    storeName={effectiveStoreName}
                    whatsappPhone={effectiveWhatsapp}
                    onBack={handleCloseDoor}
                    onAddToCart={(p: any, qty: number = 1) => {
                      playValidationBeep();
                      addToSmartCart(p, qty);
                      props.onAddToCart?.(p, qty);
                    }}
                    onBuyNow={onBuyNow || props.onBuyNow}
                    onOpenTunnel={onOpenTunnel || ((p) => triggerOpenFunnel(p.linkedFunnelId || p.id, p.name, p))}
                    onProductClick={handleProductTrigger}
                    onEditProduct={onEditProduct}
                    onPreviewFunnel={onPreviewFunnel}
                    onSelectProduct={handleProductTrigger}
                    isPublicView={isPublicView}
                    isAdminPreview={isAdminPreview}
                  />
                </SectionErrorBoundary>
              </div>
            </div>
          );
        })}
          </>
        )}
      </main>

      {/* 4. Moteur de Pied de Page Adaptatif (Footer Engine — masqué si toile vierge ou footer_block dédié) */}
      {(hasSections || isPublicView) && !effectiveSections.some(s => s.type === 'footer_block') && (
        <div className="relative group/footer-section">
          <AdminSectionEditTrigger
            label="✏️ Pied de page & Contact"
            targetAccordion={5}
            onSelectSection={(acc) => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('nana_architect_open_popup', { detail: { popup: 'footer', tab: 'options' } }));
              }
              onSelectCustomizerSection?.(acc);
            }}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
          />
          <AdaptiveFooterEngine
            config={customConfig || {}}
            products={allProducts}
            storeSlug={storeSlug}
            categories={categories}
            onOpenFunnel={onOpenTunnel ? ((p: StoreProductItem) => onOpenTunnel(p)) : ((p: StoreProductItem) => onProductClick(p))}
            onSelectCategory={(cat) => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('nana_filter_category', { detail: { category: cat } }));
              }
            }}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
          />
        </div>
      )}

      {/* 5. TIROIR PANIER GLOBAL MULTI-PRODUITS NANASORE (Checkout Express + WhatsApp + Upsell) */}
      <SmartSlideOutCartDrawer
        storeName={effectiveStoreName}
        storeSlug={storeSlug}
        whatsappNumber={effectiveWhatsapp}
        products={allProducts}
        onOpenFunnel={onOpenTunnel || handleProductTrigger}
      />

      {/* Sélecteur Multi-Devises Vitrine */}
      {customConfig?.multiCurrency?.enabled && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-40">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-lg text-xs font-bold text-slate-800 dark:text-slate-100">
            <span>{STORE_CURRENCIES[activeCurrency]?.flag || '💱'}</span>
            <select
              aria-label="Choisir la devise"
              value={activeCurrency}
              onChange={(e) => {
                playTapBeep();
                setActiveStoreCurrency(e.target.value as StoreCurrencyCode);
              }}
              className="bg-transparent outline-none cursor-pointer font-extrabold text-[11.5px]"
            >
              {(customConfig.multiCurrency.availableCurrencies && customConfig.multiCurrency.availableCurrencies.length > 0
                ? customConfig.multiCurrency.availableCurrencies
                : (['FCFA', 'EUR', 'USD', 'GHS', 'NGN'] as StoreCurrencyCode[])
              ).map((code) => (
                <option key={code} value={code} className="text-slate-900 bg-white">
                  {STORE_CURRENCIES[code]?.flag} {code} ({STORE_CURRENCIES[code]?.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* 6. BARRE DE NAVIGATION MOBILE BASSE STYLE APP IOS / ANDROID (5 Onglets au Pouce) */}
      {!activeDoorProduct && customConfig?.showMobileBottomBar !== false && (
        <MobileAppBottomTabBar
          storeName={effectiveStoreName}
          whatsappNumber={effectiveWhatsapp}
          categories={categories}
          allProducts={allProducts}
          selectedCategory={selectedCategory}
          onSelectCategory={onSelectCategory}
          onResetToHome={handleCloseDoor}
          onOpenCart={props.onOpenCart || openSmartCart}
          isSimulatedMobile={isSimulatedMobile}
        />
      )}

      {/* 7. MODALES LÉGALES, GARANTIES & SUIVI DE COMMANDE CLIENT AUTO-GÉNÉRÉES */}
      <StoreLegalAndTrackingModals
        storeName={effectiveStoreName}
        footerAddress={customConfig?.footerAddress}
        whatsappNumber={effectiveWhatsapp}
        storeSlug={storeSlug}
        customConfig={customConfig}
      />

      {/* 8. COFFRE DE CONFIRMATION VIP & FACTURE INSTANTANÉE (0ms Post-Achat) */}
      <OrderConfirmationVaultModal
        storeName={effectiveStoreName}
        footerAddress={customConfig?.footerAddress}
        whatsappNumber={effectiveWhatsapp}
        storeSlug={storeSlug}
      />
    </div>
  );
};

// =========================================================================
// MOTEUR DE RENDU MODULAIRE DES 15 SECTIONS NANASORE ARCHITECT OS
// (8 Fondamentaux + 7 Exclusivités Mondiales + Rétrocompatibilité)
// =========================================================================
interface RenderArchitectSectionProps {
  section: CustomSectionInstance;
  moodStyle: any;
  buttonRadiusClass: string;
  products: any[];
  activeProduct?: StoreProductItem | null;
  categories: string[];
  storeSlug?: string;
  storeName?: string;
  whatsappPhone?: string;
  onBack?: () => void;
  onAddToCart?: (p: any, qty?: number) => void;
  onBuyNow?: (p: any, qty?: number) => void;
  onOpenTunnel?: (p: any) => void;
  onProductClick: (p: any, viewType?: 'shopify_standard' | 'glowing_cosmetics' | 'digital_square') => void;
  onEditProduct?: (p: any, opt?: any) => void;
  onPreviewFunnel?: (p: any) => void;
  onSelectProduct?: (p: any) => void;
  isPublicView?: boolean;
  isAdminPreview?: boolean;
}

const RenderArchitectSection: React.FC<RenderArchitectSectionProps> = ({
  section,
  moodStyle,
  buttonRadiusClass,
  products = [],
  activeProduct = null,
  categories = [],
  storeSlug = 'boutique',
  storeName = 'Ma Boutique',
  whatsappPhone = '',
  onBack,
  onAddToCart,
  onBuyNow,
  onOpenTunnel,
  onProductClick,
  onEditProduct,
  onPreviewFunnel,
  onSelectProduct,
  isPublicView = false,
  isAdminPreview = false
}) => {
  const cfg = section.settings || section.config || {};
  const targetProduct = activeProduct || products.find(p => p.id === cfg.productId) || products[0];

  const renderInnerSection = () => {
    switch (section.type) {
    // 0. Page Produit Modulaire (PDP à sous-blocs réorganisables)
    case 'pdp_main_showcase':
      return (
        <ModularProductSection
          section={section}
          product={
            targetProduct || {
              id: 'preview_pdp_1',
              name: 'Produit Aperçu (Fiche Modulaire)',
              price: 15000,
              originalPrice: 22000,
              category: 'Boutique',
              stock: 8,
              description: 'Sélectionnez ou créez un produit pour visualiser sa fiche complète.'
            }
          }
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          storeId={storeSlug}
          storeName={storeName}
          whatsappPhone={whatsappPhone}
          onBack={onBack}
          onAddToCart={onAddToCart}
          onBuyNow={onBuyNow}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 0B. Panier Modulaire (sous-blocs réorganisables)
    case 'cart_main_showcase':
      return (
        <CartTemplateSection
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          onCheckout={(items) => {
            if (items && items.length > 0 && onBuyNow) {
              const total = items.reduce((s, i) => s + (Number(i.price) || 0) * (Number(i.quantity) || 1), 0);
              onBuyNow({ ...items[0], price: total, name: items.length > 1 ? `Panier (${items.length} articles)` : items[0].name }, 1);
            }
          }}
          isAdminPreview={isAdminPreview}
        />
      );

    // 1. Bento Hero
    case 'bento_hero':
    case 'hero_split_banner':
      return (
        <BentoHeroModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 2. Spotify Shelf
    case 'spotify_shelf':
    case 'spotify_product_shelf':
      return (
        <SpotifyShelfModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          categories={categories}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 3. Smart Masonry Grid
    case 'smart_masonry_grid':
    case 'product_grid_custom':
      return (
        <SmartMasonryGridModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          categories={categories}
          storeSlug={storeSlug}
          onBuyNow={onBuyNow}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 3B. Grille Cosmétique & Santé "Glowing" (Shopify Glowing Style)
    case 'glowing_cosmetics_grid':
      return (
        <GlowingCosmeticsGrid
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          categories={categories}
          storeSlug={storeSlug}
          onOpenTunnel={(p) => onProductClick(p, 'glowing_cosmetics')}
          onPreviewFunnel={(p) => onProductClick(p, 'glowing_cosmetics')}
          onSelectProduct={(p) => onProductClick(p, 'glowing_cosmetics')}
          onProductClick={(p) => onProductClick(p, 'glowing_cosmetics')}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 3C. Grille Produits Numériques, Formations & Webinaires (1080x1080 + Vue Vidéo)
    case 'digital_square_grid':
      return (
        <DigitalSquareGrid
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          categories={categories}
          storeSlug={storeSlug}
          onOpenTunnel={(p) => onProductClick(p, 'digital_square')}
          onPreviewFunnel={(p) => onProductClick(p, 'digital_square')}
          onSelectProduct={(p) => onProductClick(p, 'digital_square')}
          onProductClick={(p) => onProductClick(p, 'digital_square')}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 3D. Studio Live, Webinaire & Coaching 1-to-1 (Nanasore Omni Live)
    case 'omni_live_studio':
      return (
        <OmniLiveStudioModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel || onProductClick}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 4. Flash Deal Vault
    case 'flash_deal_vault':
    case 'spotlight_deal_countdown':
      return (
        <FlashDealVaultModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 5. Video Story Carousel
    case 'video_story_carousel':
    case 'video_story_reel':
      return (
        <VideoStoryCarouselModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 6. Parallax Brand Story
    case 'parallax_brand_story':
    case 'rich_story_banner':
      return (
        <ParallaxBrandStoryModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          storeName={storeName}
          isAdminPreview={isAdminPreview}
        />
      );

    // 7. Interactive Trust Bar
    case 'interactive_trust_bar':
    case 'trust_badges_strip':
      return (
        <InteractiveTrustBarModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          isAdminPreview={isAdminPreview}
        />
      );

    // 8. Smart FAQ Concierge
    case 'smart_faq_concierge':
    case 'faq_accordion_section':
      return (
        <SmartFaqConciergeModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          whatsappPhone={whatsappPhone}
          storeName={storeName}
          isAdminPreview={isAdminPreview}
        />
      );

    // 9. Voice Note Pitch (Nanasore Original)
    case 'voice_note_pitch':
      return (
        <VoiceNotePitchModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          storeName={storeName}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 10. Interactive Bundle Lab (Nanasore Original)
    case 'interactive_bundle_lab':
      return (
        <InteractiveBundleLabModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 11. Live Haggle Offer (Nanasore Original)
    case 'live_haggle_offer':
      return (
        <LiveHaggleOfferModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 12. Product Finder Quiz (Nanasore Original)
    case 'product_finder_quiz':
      return (
        <ProductFinderQuizModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 13. Before After Slider (Nanasore Original)
    case 'before_after_slider':
      return (
        <BeforeAfterSliderModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 14. Social Wall Wameet (Nanasore Original)
    case 'social_wall_wameet':
    case 'social_wall_w':
      return (
        <SocialWallWameetModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    // 15. VIP Mystery Scratch (Nanasore Original)
    case 'vip_mystery_scratch':
      return (
        <VipMysteryScratchModule
          section={section}
          moodStyle={moodStyle}
          buttonRadiusClass={buttonRadiusClass}
          products={products}
          storeSlug={storeSlug}
          onOpenTunnel={onOpenTunnel || onProductClick}
          onPreviewFunnel={onPreviewFunnel}
          onSelectProduct={onSelectProduct || onProductClick}
          onEditProduct={onEditProduct}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    case 'header_block':
      return (
        <AdaptiveHeaderEngine
          config={{ ...(customConfig || {}), headerStyle: section.settings?.headerStyle || customConfig?.headerStyle || 'mega_hub_marketplace' }}
          products={allProducts}
          categories={categories}
          storeSlug={storeSlug}
          onOpenFunnel={onOpenTunnel || onProductClick}
          onSelectProduct={(p) => onProductClick(p)}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    case 'footer_block':
      return (
        <AdaptiveFooterEngine
          config={{ ...(customConfig || {}), footerStyle: section.settings?.footerStyle || customConfig?.footerStyle || 'bento_map_trust_footer' }}
          products={allProducts}
          storeSlug={storeSlug}
          categories={categories}
          onOpenFunnel={onOpenTunnel || onProductClick}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      );

    default:
      return null;
    }
  };

  const innerContent = renderInnerSection();
  if (!innerContent) return null;

  const hasDedicatedBlocks =
    section.type === 'pdp_main_showcase' ||
    section.type === 'cart_main_showcase' ||
    section.type === 'bento_hero' ||
    section.type === 'hero_split_banner';

  if (hasDedicatedBlocks) {
    return innerContent;
  }

  return (
    <SectionChildBlocksWrapper
      section={section}
      mood={moodStyle}
      onCtaClick={() => {
        if (targetProduct && onProductClick) {
          onProductClick(targetProduct);
        } else if (typeof document !== 'undefined') {
          document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' });
        }
      }}
    >
      {innerContent}
    </SectionChildBlocksWrapper>
  );
};

export default ThemeBlankCustom;

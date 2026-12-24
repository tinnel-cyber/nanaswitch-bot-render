import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { NanasorePasserelleIcon } from '../common/NanasoreLogo';
import { MouhounLogo } from '../common/MouhounLogo';
import {
  Search,
  Store,
  MapPin,
  ExternalLink,
  ShieldCheck,
  Star,
  CheckCircle2,
  Tag,
  Phone,
  ArrowRight,
  Filter,
  Layers,
  ChevronRight,
  ChevronLeft,
  TrendingUp,
  ShoppingBag,
  SlidersHorizontal,
  Compass,
  Crown,
  Zap,
  Globe,
  RefreshCw,
  X,
  Mic,
  GraduationCap,
  Radio,
  Video,
  BookOpen,
  Laptop,
  ChevronDown,
  Play,
  Pause,
  Flame,
  Award,
  Eye,
  Gift,
  Package,
  Calendar,
  Sparkle,
  Sliders,
  Copy,
  Check,
  Link2,
  PlusCircle,
  Download,
  ArrowUp,
  Share2,
  Menu
} from 'lucide-react';
import { SocialShareModal, SocialSharePayload } from '../common/SocialShareModal';
import { MarketplaceLiveReelsStrip } from './MarketplaceLiveReelsStrip';
import { BuyerLiveCallButton } from '../live/BuyerLiveCallButton';
import { ConciergeStoreRequestModal } from '../common/ConciergeStoreRequestModal';
import {
  ClientGeoLocation,
  SUPPORTED_MARKET_COUNTRIES,
  getCachedClientGeo,
  detectGeoFromTimezone,
  detectClientGeoLocation,
  requestGpsClientLocation,
  inferItemCountryCode,
  computeProximityScore,
} from '../../utils/clientGeoLocation';
import { MarketDirectoryStore } from '../../types';
import { getThemeRoutePrefix } from '../../utils/themeRoutePrefix';
import {
  DIRECTORY_CATEGORIES,
  getDirectoryStores,
  getCachedDirectoryStores,
  getCachedMarketplaceProducts,
  filterDirectoryStores,
  isProStore,
  DirectoryMainTab,
  subscribeToNanaMarketCards,
  subscribeToMarketplaceProducts,
  buildMarketplaceProductUrl,
  prefetchStorefrontForOffer,
  MarketplaceProductOffer
} from '../../services/marketDirectoryService';
import { MarketplaceAutoPlayVideo } from './MarketplaceAutoPlayVideo';
import { ZoomableProductImage } from '../common/ZoomableProductImage';
import { MarketplaceProductRowCarousel } from './MarketplaceProductRowCarousel';
import { supabase } from '../../lib/supabase';
import {
  ExpressProductDiagnostic,
  createSupabaseDiagnosticService,
  DiagnosticConfig,
} from '../../modules/express-product-diagnostic';
import {
  ProNegotiationCookie,
  createSupabaseNegotiationService,
} from '../../modules/pro-negotiation-cookie';

export interface ShareStoreLike {
  id?: string;
  storeId?: string;
  storeName?: string;
  shopUrl?: string;
  publicShopUrl?: string;
  slug?: string;
  logoUrl?: string;
  avatarUrl?: string;
  bannerImage?: string;
  description?: string;
  category?: string;
  city?: string;
  themePrefix?: string;
  activeThemeId?: string;
}

/**
 * Résout l'URL publique du site de la boutique (pour partager le site lui-même,
 * pas seulement un produit) à partir de son URL publiée ou de son slug + thème.
 */
export function resolveMarketplaceStoreSiteUrl(store: ShareStoreLike): string {
  const raw = String(store.shopUrl || store.publicShopUrl || '').trim();
  if (raw) {
    if (/^https?:\/\//i.test(raw)) return raw;
    return `https://${raw.replace(/^\/+/, '')}`;
  }
  const slug = String(store.slug || store.storeId || store.id || '').replace(/^store-/, '').trim();
  const prefix = String(
    store.themePrefix || (store.activeThemeId ? getThemeRoutePrefix(store.activeThemeId) : '')
  ).trim();
  if (!slug) return 'https://nsore.shop';
  return prefix
    ? `https://nsore.shop/${encodeURIComponent(prefix)}/${encodeURIComponent(slug)}`
    : `https://nsore.shop/${encodeURIComponent(slug)}`;
}

export interface MarketDirectoryProps {
  onNavigateHome?: () => void;
  onOpenStore?: (storeId: string, productId?: string | null) => void;
  onOpenMerchantSignup?: () => void;
}

// ============================================================================
// 1. DÉFINITION DES CATÉGORIES EN BULLES CIRCULAIRES (STYLE EBAY)
// ============================================================================
interface CircleCategory {
  id: string;
  name: string;
  categoryFilter: string;
  image: string;
  badge?: string;
  badgeBg?: string;
}

const CIRCLE_CATEGORIES: CircleCategory[] = [
  {
    id: 'beaute',
    name: 'Beauté',
    categoryFilter: 'Santé, Beauté & Cosmétiques',
    image: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=200&auto=format&fit=crop&q=80',
    badge: 'Bio'
  },
  {
    id: 'cameras',
    name: 'Caméras',
    categoryFilter: 'Électronique & High-Tech',
    image: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'high-tech',
    name: 'High-Tech',
    categoryFilter: 'Électronique & High-Tech',
    image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=200&auto=format&fit=crop&q=80',
    badge: 'Top'
  },
  {
    id: 'ecouteurs',
    name: 'Écouteurs',
    categoryFilter: 'Électronique & High-Tech',
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'mode',
    name: 'Mode',
    categoryFilter: 'Mode & Prêt-à-Porter',
    image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'maison',
    name: 'Maison & Déco',
    categoryFilter: 'Maison, Meubles & Déco',
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'agri-elevage',
    name: 'Agri & Élevage',
    categoryFilter: 'Agriculture & Élevage',
    image: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%20200%20200%22%3E%3Crect%20width%3D%22200%22%20height%3D%22200%22%20fill%3D%22%230B2E22%22%2F%3E%3Cpath%20d%3D%22M100%20155V80m0%200c0-26-22-38-48-38%200%2028%2012%2048%2048%2048zm0%200c0-24%2022-36%2048-36%200%2026-12%2046-48%2046z%22%20fill%3D%22none%22%20stroke%3D%22%23E3A84B%22%20stroke-width%3D%2210%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E',
    badge: 'Escrow'
  },
  {
    id: 'epicerie',
    name: 'Alimentation',
    categoryFilter: 'Alimentation & Épicerie',
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'formations',
    name: 'Formations',
    categoryFilter: 'Formations & E-learning',
    image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=200&auto=format&fit=crop&q=80',
    badge: 'Diplôme'
  },
  {
    id: 'webinaires',
    name: 'Webinaires',
    categoryFilter: 'Webinaires & Lives',
    image: 'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'coaching',
    name: 'Coaching',
    categoryFilter: 'Coaching & Consulting',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'deals',
    name: 'Daily Deals',
    categoryFilter: 'Toutes les Catégories',
    image: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'bijoux',
    name: 'Bijoux & Or',
    categoryFilter: 'Bijouterie & Luxe',
    image: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=200&auto=format&fit=crop&q=80'
  },
  {
    id: 'auto',
    name: 'Auto & Outils',
    categoryFilter: 'Auto & Quincaillerie',
    image: 'https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=200&auto=format&fit=crop&q=80'
  }
];

interface PromoSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaText: string;
  targetCategory?: string;
  targetTab?: DirectoryMainTab;
  bgGradient: string;
  couponTag?: string;
  accentColor: string;
}

const HERO_PROMO_SLIDES: PromoSlide[] = [];

const SELL_NUDGE_MESSAGES = [
  {
    emoji: 'PRO',
    text: 'Ouvre ta boutique en 1 clic et ajoute tes produits, services ou offres digitales !',
    cta: 'Ouvrir ma boutique',
  },
  {
    emoji: '🚀',
    text: 'Tu vends sur WhatsApp ? Crée ta vitrine pro en 30 secondes et apparais ici !',
    cta: 'Créer mon univers',
  },
  {
    emoji: '🛠️',
    text: 'Prestataire de service ou créateur ? Publie ton portfolio & encaisse par Mobile Money !',
    cta: 'Lancer mon espace',
  },
  {
    emoji: '🛍️',
    text: 'Rejoins les marchands sur Mouhoun : ton 1er article en ligne en moins d\'1 minute !',
    cta: 'Vendre maintenant',
  },
  {
    emoji: '💎',
    text: 'Produits physiques, prestations ou ebooks : attire des clients chaque jour sans effort.',
    cta: 'Démarrer gratuitement',
  },
];

export const MarketDirectory: React.FC<MarketDirectoryProps> = ({
  onNavigateHome,
  onOpenStore,
  onOpenMerchantSignup
}) => {
  // --------------------------------------------------------------------------
  // 1. ÉTATS DES DONNÉES & CHARGEMENT
  // --------------------------------------------------------------------------
  const [stores, setStores] = useState<MarketDirectoryStore[]>(() => getCachedDirectoryStores());
  const [isLoading, setIsLoading] = useState<boolean>(() => getCachedDirectoryStores().length === 0);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [marketViewMode, setMarketViewMode] = useState<'STORES' | 'PRODUCTS'>('PRODUCTS');
  const [marketProducts, setMarketProducts] = useState<MarketplaceProductOffer[]>(() => getCachedMarketplaceProducts());
  const [isProductsLoading, setIsProductsLoading] = useState<boolean>(() => getCachedMarketplaceProducts().length === 0);
  const [visibleProductCount, setVisibleProductCount] = useState<number>(18);
  const [isLoadingMoreStores, setIsLoadingMoreStores] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<'TRENDING' | 'PROMO' | 'PRICE_ASC' | 'PRICE_DESC'>('TRENDING');
  const [offerTypeFilter, setOfferTypeFilter] = useState<'ALL' | 'PHYSICAL' | 'SERVICE' | 'DIGITAL' | 'LIVE'>('ALL');
  const [quickViewProduct, setQuickViewProduct] = useState<MarketplaceProductOffer | null>(null);
  const [copiedQuickLink, setCopiedQuickLink] = useState<boolean>(false);
  const [quickViewDiagnosticConfig, setQuickViewDiagnosticConfig] = useState<DiagnosticConfig | null>(null);
  const [isDiagnosticConfigChecked, setIsDiagnosticConfigChecked] = useState<boolean>(false);
  const diagnosticService = useMemo(() => createSupabaseDiagnosticService(supabase), []);
  const negotiationService = useMemo(() => createSupabaseNegotiationService(supabase), []);

  useEffect(() => {
    let active = true;
    if (!quickViewProduct?.id) {
      setQuickViewDiagnosticConfig(null);
      setIsDiagnosticConfigChecked(false);
      return;
    }
    setQuickViewDiagnosticConfig(null);
    setIsDiagnosticConfigChecked(false);
    (async () => {
      try {
        const { data } = await supabase
          .from('product_diagnostic_configs')
          .select('*')
          .eq('product_id', quickViewProduct.id)
          .eq('enabled', true)
          .maybeSingle();
        if (!active) return;
        if (data) {
          setQuickViewDiagnosticConfig({
            productId: data.product_id,
            enabled: Boolean(data.enabled),
            category: data.category || 'cosmetics',
            title: data.title || 'Vérifiez si ce produit est fait pour vous',
            subtitle: data.subtitle || '',
            badgeLabel: data.badge_label || 'Diagnostic Express',
            estimatedSeconds: Number(data.estimated_seconds) || 45,
            questions: Array.isArray(data.questions) ? data.questions : [],
            idealMinScore: Number(data.ideal_min_score) || 70,
            cautionMinScore: Number(data.caution_min_score) || 40,
            idealHeadline: data.ideal_headline || '',
            idealSummary: data.ideal_summary || '',
            cautionHeadline: data.caution_headline || '',
            cautionSummary: data.caution_summary || '',
            notRecommendedHeadline: data.not_recommended_headline || '',
            notRecommendedSummary: data.not_recommended_summary || '',
            alternativeProductId: data.alternative_product_id || undefined,
            alternativeProductName: data.alternative_product_name || undefined,
            alternativeProductImageUrl: data.alternative_product_image_url || undefined,
            alternativeProductPrice: data.alternative_product_price ? Number(data.alternative_product_price) : undefined,
          });
        }
      } catch {
        // Table non encore migrée ou produit sans diagnostic actif
      } finally {
        if (active) setIsDiagnosticConfigChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [quickViewProduct?.id]);
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);
  const [showSellNudge, setShowSellNudge] = useState<boolean>(false);
  const [sellNudgeIndex, setSellNudgeIndex] = useState<number>(0);
  const [marketLang, setMarketLang] = useState<'fr' | 'en'>(() => {
    if (typeof window === 'undefined') return 'fr';
    return localStorage.getItem('nana_market_lang') === 'en' ? 'en' : 'fr';
  });
  const isEn = marketLang === 'en';
  const toggleMarketLang = useCallback(() => {
    setMarketLang((prev) => {
      const next: 'fr' | 'en' = prev === 'fr' ? 'en' : 'fr';
      try {
        localStorage.setItem('nana_market_lang', next);
        if (typeof document !== 'undefined') document.documentElement.lang = next;
      } catch {}
      return next;
    });
  }, []);
  const lastNudgeDismissedAtRef = useRef<number>(0);
  const lastNudgeScrollStepRef = useRef<number>(0);
  const userSwitchedViewRef = useRef<boolean>(false);
  const productsSentinelRef = useRef<HTMLDivElement | null>(null);

  const handleTriggerMerchantSignup = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        window.history.pushState({ intent: 'vendor', plan: 'free' }, '', '/register?intent=vendor&plan=free');
      } catch {}
    }
    if (onOpenMerchantSignup) {
      onOpenMerchantSignup();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/register?intent=vendor&plan=free';
    }
  }, [onOpenMerchantSignup]);

  const [sharePayload, setSharePayload] = useState<SocialSharePayload | null>(null);

  const openMarketplaceShare = useCallback(() => {
    setSharePayload({
      url: 'https://nsore.shop',
      title: 'Mouhoun — Boutiques, Produits & Prestations',
      description: 'Découvrez les meilleures boutiques, produits, services et offres digitales avec paiement Mobile Money.',
      imageUrl: 'https://nsore.shop/market-icon-512.png',
      storeName: 'Mouhoun',
      isProduct: false,
    });
  }, []);

  const openProductShare = useCallback((prod: MarketplaceProductOffer) => {
    const rawTarget = buildMarketplaceProductUrl(prod);
    const fullUrl = /^https?:\/\//i.test(rawTarget) ? rawTarget : `https://nsore.shop${rawTarget}`;
    setSharePayload({
      url: fullUrl,
      title: prod.name,
      description: prod.description,
      imageUrl: prod.imageUrl,
      price: prod.price,
      storeName: prod.storeName,
      isProduct: true,
    });
  }, []);

  const openStoreShare = useCallback((store: ShareStoreLike) => {
    const storeName = String(store.storeName || 'Boutique').trim() || 'Boutique';
    setSharePayload({
      url: resolveMarketplaceStoreSiteUrl(store),
      title: storeName,
      description: store.description || `Découvrez la boutique ${storeName} sur Mouhoun.`,
      imageUrl: store.logoUrl || store.avatarUrl || store.bannerImage || '',
      storeName,
      isProduct: false,
    });
  }, []);

  // PWA Nanamarket (/manifest-market.json?v=market_v1)
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState<any>(null);
  const [isPwaInstalled, setIsPwaInstalled] = useState<boolean>(false);
  const [showPwaInstallHint, setShowPwaInstallHint] = useState<boolean>(false);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const manifestLink = document.querySelector('link[rel="manifest"]') as HTMLLinkElement | null;
    const prevManifest = manifestLink?.getAttribute('href') || '/manifest.json?v=nanasore_v8';
    let createdLink: HTMLLinkElement | null = null;
    if (manifestLink) {
      manifestLink.setAttribute('href', '/manifest-market.json?v=market_v2');
    } else {
      createdLink = document.createElement('link');
      createdLink.rel = 'manifest';
      createdLink.href = '/manifest-market.json?v=market_v2';
      document.head.appendChild(createdLink);
    }

    const appleIcon = document.querySelector('link[rel="apple-touch-icon"]') as HTMLLinkElement | null;
    const prevAppleIcon = appleIcon?.getAttribute('href') || '';
    if (appleIcon) appleIcon.setAttribute('href', '/market-icon-192.png?v=market_v2');

    const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]') as HTMLMetaElement | null;
    const prevAppleTitle = appleTitle?.getAttribute('content') || '';
    if (appleTitle) appleTitle.setAttribute('content', 'Mouhoun');

    const themeMeta = document.querySelector('meta[name="theme-color"]') as HTMLMetaElement | null;
    const prevTheme = themeMeta?.getAttribute('content') || '';
    if (themeMeta) themeMeta.setAttribute('content', '#2563EB');

    const standalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true;
    if (standalone) setIsPwaInstalled(true);

    const globalPrompt = (window as any).__nanaDeferredInstallPrompt;
    const globalPromptManifest = (window as any).__nanaDeferredInstallPromptManifest as string | undefined;
    if (globalPrompt && (!globalPromptManifest || globalPromptManifest.includes('manifest-market'))) {
      setDeferredInstallPrompt(globalPrompt);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__nanaDeferredInstallPrompt = e;
      (window as any).__nanaDeferredInstallPromptManifest = '/manifest-market.json?v=market_v2';
      setDeferredInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setIsPwaInstalled(true);
      setDeferredInstallPrompt(null);
      (window as any).__nanaDeferredInstallPrompt = null;
      (window as any).__nanaDeferredInstallPromptManifest = null;
      setShowPwaInstallHint(false);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    try {
      (navigator.storage as any)?.persist?.().catch(() => {});
    } catch {}

    return () => {
      if (manifestLink) manifestLink.setAttribute('href', prevManifest);
      else if (createdLink?.parentNode) createdLink.parentNode.removeChild(createdLink);
      if (appleIcon && prevAppleIcon) appleIcon.setAttribute('href', prevAppleIcon);
      if (appleTitle && prevAppleTitle) appleTitle.setAttribute('content', prevAppleTitle);
      if (themeMeta && prevTheme) themeMeta.setAttribute('content', prevTheme);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const handleInstallMarketPwa = async () => {
    const promptEvt = deferredInstallPrompt || (window as any).__nanaDeferredInstallPrompt;
    if (promptEvt) {
      try {
        await promptEvt.prompt();
        const choice = await promptEvt.userChoice.catch(() => null);
        if (choice?.outcome === 'accepted') setIsPwaInstalled(true);
      } catch {
        setShowPwaInstallHint(true);
      }
      setDeferredInstallPrompt(null);
      (window as any).__nanaDeferredInstallPrompt = null;
    } else {
      setShowPwaInstallHint(true);
    }
  };

  // --------------------------------------------------------------------------
  // 2. ÉTATS DES FILTRES & RECHERCHE
  // --------------------------------------------------------------------------
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<DirectoryMainTab>('ALL');
  const [isConciergeModalOpen, setIsConciergeModalOpen] = useState(false);
  const [isAppMenuOpen, setIsAppMenuOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Toutes les Catégories');
  const [selectedCountry, setSelectedCountry] = useState<string>('Tous les pays');
  const [selectedCity, setSelectedCity] = useState<string>('Toutes les Villes');
  const [onlyPro, setOnlyPro] = useState<boolean>(false);
  const [clientGeo, setClientGeo] = useState<ClientGeoLocation | null>(
    () => getCachedClientGeo() || detectGeoFromTimezone()
  );
  const [isLocatingGps, setIsLocatingGps] = useState<boolean>(false);

  // Détection automatique et silencieuse de la position du client (Pays / Ville / Proximité)
  useEffect(() => {
    let active = true;
    detectClientGeoLocation().then((geo) => {
      if (active && geo) {
        setClientGeo(geo);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleRefineGpsLocation = async () => {
    setIsLocatingGps(true);
    try {
      const gpsGeo = await requestGpsClientLocation(clientGeo);
      if (gpsGeo) {
        setClientGeo(gpsGeo);
      }
    } finally {
      setIsLocatingGps(false);
    }
  };

  // Debounce 180ms sur la recherche pour conserver 60 FPS sur mobile
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 180);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Mémoire de scroll au retour + bouton "Retour en haut"
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedY = sessionStorage.getItem('nana_market_scroll_y');
      if (savedY) {
        const y = parseInt(savedY, 10);
        if (!Number.isNaN(y) && y > 0) {
          requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'auto' }));
        }
        sessionStorage.removeItem('nana_market_scroll_y');
      }
    } catch {}

    const onScroll = () => {
      const y = window.scrollY;
      setShowScrollTop(y > 600);
    };

    // 1. Apparition initiale calme après 12 secondes (laisse l'utilisateur voir les produits d'abord)
    const introTimer = setTimeout(() => {
      if (Date.now() - lastNudgeDismissedAtRef.current > 45_000) {
        setShowSellNudge(true);
      }
    }, 12_000);

    // 2. Réapparition espacée toutes les 45 secondes avec un nouveau message
    const cycleTimer = setInterval(() => {
      if (Date.now() - lastNudgeDismissedAtRef.current > 45_000) {
        setSellNudgeIndex((prev) => (prev + 1) % SELL_NUDGE_MESSAGES.length);
        setShowSellNudge(true);
      }
    }, 45_000);

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      clearTimeout(introTimer);
      clearInterval(cycleTimer);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Disparition douce après 10 secondes pour laisser le temps de lire et cliquer facilement
  const [isNudgeHovered, setIsNudgeHovered] = useState<boolean>(false);
  useEffect(() => {
    if (!showSellNudge || isNudgeHovered) return;
    const hideTimer = setTimeout(() => {
      setShowSellNudge(false);
    }, 10_000);
    return () => clearTimeout(hideTimer);
  }, [showSellNudge, sellNudgeIndex, isNudgeHovered]);

  // Réapparition brève lors d'un changement de catégorie ou d'univers
  const didMountNavRef = useRef<boolean>(false);
  useEffect(() => {
    if (!didMountNavRef.current) {
      didMountNavRef.current = true;
      return;
    }
    if (Date.now() - lastNudgeDismissedAtRef.current > 18_000) {
      setSellNudgeIndex((prev) => (prev + 1) % SELL_NUDGE_MESSAGES.length);
      setShowSellNudge(true);
    }
  }, [selectedCategory, offerTypeFilter, marketViewMode]);

  useEffect(() => {
    if (!stores || stores.length === 0) {
      if (!isLoading) {
        setMarketProducts([]);
        setIsProductsLoading(false);
      }
      return;
    }
    const unsubscribe = subscribeToMarketplaceProducts(stores, (list) => {
      setMarketProducts(list);
      setIsProductsLoading(false);
      // Si aucune offre produit n'existe encore mais des boutiques sont disponibles, basculer automatiquement sur Boutiques
      if (!userSwitchedViewRef.current) {
        if (list.length === 0 && stores.length > 0) {
          setMarketViewMode('STORES');
        } else if (list.length > 0) {
          setMarketViewMode('PRODUCTS');
        }
      }
    });
    return () => {
      unsubscribe();
    };
  }, [stores, isLoading]);

  const promoOffers = useMemo(() => {
    return marketProducts
      .filter((p) => p.originalPrice && p.originalPrice > p.price)
      .sort((a, b) => {
        const pctA = a.originalPrice ? (a.originalPrice - a.price) / a.originalPrice : 0;
        const pctB = b.originalPrice ? (b.originalPrice - b.price) / b.originalPrice : 0;
        return pctB - pctA;
      })
      .slice(0, 12);
  }, [marketProducts]);

  const filteredProducts = useMemo(() => {
    const q = debouncedSearchQuery.trim().toLowerCase();
    const cityClean = selectedCity !== 'Toutes les Villes' ? selectedCity.toLowerCase() : '';
    const filtered = marketProducts.filter((p) => {
      if (onlyPro && !p.isPro) return false;
      const lowerTheme = String(p.activeThemeId || '').toLowerCase();
      const isService = lowerTheme.includes('service-portfolio') || lowerTheme.includes('service');
      const isDigital = lowerTheme.includes('digital') || lowerTheme.includes('academy-cinema');
      const isLive = lowerTheme.includes('livestream') || Boolean(p.isLiveNow) || Boolean(p.hasLiveDemo);

      if (offerTypeFilter === 'SERVICE' && !isService) return false;
      if (offerTypeFilter === 'DIGITAL' && !isDigital) return false;
      if (offerTypeFilter === 'LIVE' && !isLive) return false;
      if (offerTypeFilter === 'PHYSICAL' && (isService || isDigital || isLive)) return false;

      if (sortBy === 'PROMO' && !(p.originalPrice && p.originalPrice > p.price)) return false;

      if (selectedCategory !== 'Toutes les Catégories' && !(p.category || '').toLowerCase().includes(selectedCategory.toLowerCase())) {
        return false;
      }
      if (selectedCountry !== 'Tous les pays') {
        const itemCode = inferItemCountryCode(p);
        if (itemCode !== selectedCountry) return false;
      }
      if (cityClean && !(p.city || '').toLowerCase().includes(cityClean)) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.storeName.toLowerCase().includes(q) &&
        !(p.category || '').toLowerCase().includes(q) &&
        !(p.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sortBy === 'PRICE_ASC') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'PRICE_DESC') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'PROMO') {
      return [...filtered].sort((a, b) => {
        const pctA = a.originalPrice ? (a.originalPrice - a.price) / a.originalPrice : 0;
        const pctB = b.originalPrice ? (b.originalPrice - b.price) / b.originalPrice : 0;
        if (pctB !== pctA) return pctB - pctA;
        return computeProximityScore(b, clientGeo).score - computeProximityScore(a, clientGeo).score;
      });
    }
    // Tri par défaut : proximité automatique (même ville -> même pays -> distance GPS)
    if (clientGeo) {
      return [...filtered].sort(
        (a, b) => computeProximityScore(b, clientGeo).score - computeProximityScore(a, clientGeo).score
      );
    }
    return filtered;
  }, [marketProducts, debouncedSearchQuery, selectedCategory, selectedCountry, selectedCity, onlyPro, sortBy, offerTypeFilter, clientGeo]);

  // Réinitialiser la pagination produits lors d'un changement de filtre (1 section de 3 couches = 18 produits)
  useEffect(() => {
    setVisibleProductCount(18);
    setIsLoadingMoreStores(false);
  }, [debouncedSearchQuery, selectedCategory, selectedCountry, selectedCity, onlyPro, sortBy, offerTypeFilter]);

  // Rechargement par section au niveau du bandeau "Voir d'autres boutiques" (sensation d'arrivée de nouveaux produits sans ralentir le site)
  useEffect(() => {
    if (marketViewMode !== 'PRODUCTS') return;
    if (filteredProducts.length === 0) return;
    if (visibleProductCount >= 216) return;
    const node = productsSentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !timer) {
          setIsLoadingMoreStores(true);
          timer = setTimeout(() => {
            setVisibleProductCount((prev) => Math.min(prev + 18, 216));
            setIsLoadingMoreStores(false);
            timer = null;
          }, 320);
        }
      },
      { rootMargin: '120px 0px' }
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [marketViewMode, visibleProductCount, filteredProducts.length]);

  const visibleProducts = useMemo(() => {
    const total = filteredProducts.length;
    if (total === 0) return [];
    if (visibleProductCount <= total) {
      return filteredProducts.slice(0, visibleProductCount);
    }
    // Boucle infinie fluide : quand l'utilisateur arrive en bas, réinjecte automatiquement les produits avec rotation d'ordre
    const looped: MarketplaceProductOffer[] = [...filteredProducts];
    let cycle = 1;
    while (looped.length < visibleProductCount) {
      const shift = (cycle * 3) % total;
      const rotated = [...filteredProducts.slice(shift), ...filteredProducts.slice(0, shift)];
      for (let i = 0; i < rotated.length && looped.length < visibleProductCount; i++) {
        looped.push(rotated[i]);
      }
      cycle += 1;
    }
    return looped;
  }, [filteredProducts, visibleProductCount]);

  // Dépliants Mega-Menu
  const [isProductsMenuOpen, setIsProductsMenuOpen] = useState<boolean>(false);
  const [isDigitalMenuOpen, setIsDigitalMenuOpen] = useState<boolean>(false);

  // Hero Slider
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [isSliderHovered, setIsSliderHovered] = useState<boolean>(false);

  // Référence pour le scroll horizontal des bulles
  const circleScrollRef = useRef<HTMLDivElement>(null);

  // --------------------------------------------------------------------------
  // RECHERCHE VOCALE PANAFRICAINE (WEB SPEECH API NATIVE ZÉRO FRAIS)
  // --------------------------------------------------------------------------
  const isSpeechRecognitionSupported = useMemo(() => {
    return typeof window !== 'undefined' && Boolean((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }, []);

  const [isListening, setIsListening] = useState<boolean>(false);
  const [voiceFeedbackPlaceholder, setVoiceFeedbackPlaceholder] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);
  const feedbackTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleVoiceError = useCallback((customMsg?: string) => {
    setVoiceFeedbackPlaceholder(customMsg || "Désolé, je n'ai pas compris. Réessayez avec le nom du produit.");
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = setTimeout(() => {
      setVoiceFeedbackPlaceholder(null);
    }, 4500);
  }, []);

  const startVoiceSearch = useCallback(() => {
    if (!isSpeechRecognitionSupported) return;

    // Si déjà en écoute, arrêt propre
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
      return;
    }

    try {
      const SpeechRecognitionClass = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognitionClass) return;

      const recognition = new SpeechRecognitionClass();
      recognitionRef.current = recognition;

      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      // Adaptation aux accents d'Afrique de l'Ouest
      recognition.lang = (typeof navigator !== 'undefined' && navigator.language) ? navigator.language : 'fr-FR';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceFeedbackPlaceholder(null);
      };

      recognition.onresult = (event: any) => {
        const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setSearchQuery(transcript);
          setIsListening(false);
        } else {
          handleVoiceError();
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('[VOICE SEARCH] Web Speech error:', event?.error);
        setIsListening(false);
        if (event?.error === 'no-speech' || event?.error === 'audio-capture' || event?.error === 'not-allowed') {
          handleVoiceError();
        }
      };

      recognition.onnomatch = () => {
        setIsListening(false);
        handleVoiceError();
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (err) {
      console.warn('[VOICE SEARCH] Impossible de lancer le micro:', err);
      setIsListening(false);
      handleVoiceError();
    }
  }, [isSpeechRecognitionSupported, isListening, handleVoiceError]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    };
  }, []);

  // --------------------------------------------------------------------------
  // 3. CHARGEMENT INITIAL DES BOUTIQUES DEPUIS FIRESTORE
  // --------------------------------------------------------------------------
  const loadStores = useCallback(async (isRefresh = false) => {
    if (isRefresh) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const data = await getDirectoryStores();
      setStores(data);
    } catch (err) {
      console.error('[NANA-MARKET] Erreur chargement :', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Chargement unique unifié + écoute temps réel (vrais sites vitrines + produits)
    const unsubscribeSnapshot = subscribeToNanaMarketCards((realtimeStores) => {
      setStores(realtimeStores);
      setIsLoading(false);
    });

    const handleCustomCardsUpdated = (e: any) => {
      const card = e?.detail?.card;
      if (card && card.id) {
        setStores(prev => [card, ...prev.filter(s => s.id !== card.id)]);
      } else {
        loadStores(true);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('nanamarket_cards_updated', handleCustomCardsUpdated);
    }

    return () => {
      if (typeof unsubscribeSnapshot === 'function') unsubscribeSnapshot();
      if (typeof window !== 'undefined') {
        window.removeEventListener('nanamarket_cards_updated', handleCustomCardsUpdated);
      }
    };
  }, [loadStores]);

  // Carrousel Promo Slider Auto-Play (5.5s)
  useEffect(() => {
    if (isSliderHovered) return;
    const interval = setInterval(() => {
      setCurrentSlideIndex(prev => (HERO_PROMO_SLIDES.length > 0 ? (prev + 1) % HERO_PROMO_SLIDES.length : 0));
    }, 5500);
    return () => clearInterval(interval);
  }, [isSliderHovered]);

  // Liste dynamique des villes (filtrée par pays si un pays est choisi)
  const availableCities = useMemo(() => {
    const citySet = new Set<string>();
    stores.forEach(s => {
      if (selectedCountry !== 'Tous les pays') {
        const storeCode = inferItemCountryCode(s);
        if (storeCode !== selectedCountry) return;
      }
      if (s.city && s.city.trim() && !s.city.includes('En Ligne') && !s.city.includes('Streaming')) {
        citySet.add(s.city.trim());
      }
    });
    return ['Toutes les Villes', ...Array.from(citySet).sort()];
  }, [stores, selectedCountry]);

  // --------------------------------------------------------------------------
  // 4. APPLICATION DU FILTRAGE & DU TRI
  // --------------------------------------------------------------------------
  const filteredStores = useMemo(() => {
    const base = filterDirectoryStores(stores, {
      queryText: debouncedSearchQuery,
      selectedCategory,
      selectedCity,
      onlyPro,
      activeTab
    });
    const countryFiltered =
      selectedCountry !== 'Tous les pays'
        ? base.filter((s) => inferItemCountryCode(s) === selectedCountry)
        : base;
    if (clientGeo) {
      return [...countryFiltered].sort(
        (a, b) => computeProximityScore(b, clientGeo).score - computeProximityScore(a, clientGeo).score
      );
    }
    return countryFiltered;
  }, [stores, debouncedSearchQuery, selectedCategory, selectedCountry, selectedCity, onlyPro, activeTab, clientGeo]);

  const proCount = useMemo(() => stores.filter(isProStore).length, [stores]);

  // --------------------------------------------------------------------------
  // 5. NAVIGATION & ACTIONS
  // --------------------------------------------------------------------------
  const saveScrollPosition = () => {
    if (typeof window === 'undefined') return;
    try {
      sessionStorage.setItem('nana_market_scroll_y', String(window.scrollY || 0));
    } catch {}
  };

  const handleVisitStore = (store: MarketDirectoryStore) => {
    saveScrollPosition();
    if (store.shopUrl && typeof window !== 'undefined') {
      const targetUrl = store.shopUrl.startsWith('http') ? store.shopUrl : `https://${store.shopUrl}`;
      window.open(targetUrl, '_blank');
      return;
    }
    if (store.customDomain && typeof window !== 'undefined') {
      window.open(`https://${store.customDomain}`, '_blank');
      return;
    }
    if (onOpenStore) {
      onOpenStore(store.slug || store.storeId || store.id);
      return;
    }
    if (typeof window !== 'undefined') {
      const targetPath = store.slug ? `/shop/${store.slug}` : `/shop/${store.storeId || store.id}`;
      window.location.href = targetPath;
    }
  };

  const handleVisitProduct = (prod: MarketplaceProductOffer) => {
    saveScrollPosition();
    setQuickViewProduct(null);
    const targetStore = prod.slug || prod.storeId;
    const targetProduct = prod.productSlug || prod.id;
    if (onOpenStore) {
      onOpenStore(targetStore, targetProduct);
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.href = buildMarketplaceProductUrl(prod);
    }
  };

  const handleContactWhatsApp = (e: React.MouseEvent, store: MarketDirectoryStore) => {
    e.stopPropagation();
    const phone = (store.whatsappPhone || store.phone || '').replace(/[^0-9]/g, '');
    if (!phone) return;
    const isDigital = store.merchantType === 'digital_creator';
    const isEvent = store.merchantType === 'event_host';
    const contextTerm = isEvent ? 'votre webinaire / live' : isDigital ? 'vos formations' : 'vos produits';
    const msg = encodeURIComponent(`Bonjour *${store.storeName}*, je vous ai découvert sur la marketplace *Mouhoun* et souhaite des informations sur ${contextTerm} !`);
    window.open(`https://wa.me/${phone}?text=${msg}`, '_blank');
  };

  // Scroll horizontal des bulles
  const scrollCircles = (direction: 'left' | 'right') => {
    if (!circleScrollRef.current) return;
    const offset = direction === 'left' ? -260 : 260;
    circleScrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  // Clic sur une bulle circulaire
  const handleSelectCircleCategory = (catFilter: string) => {
    if (selectedCategory === catFilter) {
      setSelectedCategory('Toutes les Catégories');
    } else {
      setSelectedCategory(catFilter);
    }
    // Si c'est un format digital
    if (catFilter === 'Webinaires & Lives' || catFilter === 'Formations & E-learning' || catFilter === 'Coaching & Consulting') {
      setActiveTab('DIGITAL_EVENTS');
    } else if (catFilter !== 'Toutes les Catégories') {
      setActiveTab('PHYSICAL');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-800 flex flex-col font-sans selection:bg-blue-600 selection:text-white overflow-x-hidden">
      <style>{`
        @keyframes nanaMarqueeRtl {
          0% { transform: translate3d(0, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        .nana-marquee-rtl {
          display: flex;
          width: max-content;
          animation: nanaMarqueeRtl 28s linear infinite;
          will-change: transform;
        }
        .nana-marquee-rtl:hover,
        .nana-marquee-rtl:active {
          animation-play-state: paused;
        }
      `}</style>
      {/* ==================================================================== */}
      {/* EN-TÊTE ÉPURÉ DE LA MARKETPLACE (MOBILE-FIRST, ZÉRO BOUTON CACHÉ)   */}
      {/* ==================================================================== */}
      <header className="sticky top-0 z-50 bg-white border-b border-slate-200/90 shadow-xs">
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between gap-1.5 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            {/* Bouton Menu 3 traits (☰) façon application mobile */}
            <button
              type="button"
              onClick={() => setIsAppMenuOpen(true)}
              className="p-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-[#0056D2] transition cursor-pointer shrink-0"
              aria-label="Ouvrir le menu"
              title="Menu, Catégories & Filtres"
            >
              <Menu className="w-5 h-5" />
            </button>

            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="hidden sm:inline-flex p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer shrink-0"
                title="Retour à l'accueil"
              >
                <Compass className="w-5 h-5" />
              </button>
            )}

            {/* Logo Officiel Mouhoun — Signature calligraphique artistique en Bleu Royal sans fond noir */}
            <div className="flex items-center gap-2 cursor-pointer min-w-0" onClick={() => onNavigateHome ? onNavigateHome() : null}>
              <MouhounLogo size="md" />
              <span className="hidden md:inline-block px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                Plateforme Unifiée
              </span>
            </div>
          </div>

          {/* Actions rapides droite (compactes sur mobile pour tout afficher sans débordement) */}
          <div className="flex items-center gap-1 sm:gap-2 text-xs shrink-0">
            <span className="hidden lg:inline-flex items-center gap-1 text-gray-500 font-medium mr-1">
              <Zap className="w-3.5 h-3.5 text-blue-600" />
              <span>Wave &amp; Orange Money acceptés</span>
            </span>

            {!isPwaInstalled && (
              <button
                type="button"
                onClick={handleInstallMarketPwa}
                className="flex items-center gap-1 px-2 sm:px-3 py-1.5 rounded-lg sm:rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-extrabold text-[10px] sm:text-xs transition cursor-pointer shrink-0"
                title="Installer Mouhoun sur votre écran d'accueil"
              >
                <Download className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-600 shrink-0" />
                <span className="hidden xs:inline">{isEn ? 'Install' : 'Installer'}</span>
              </button>
            )}

            {/* Toggle Changeur de Langue FR / EN */}
            <button
              type="button"
              onClick={toggleMarketLang}
              className="inline-flex items-center p-0.5 rounded-full bg-slate-100 border border-slate-200 hover:border-blue-300 transition cursor-pointer shrink-0"
              title={isEn ? 'Passer en Français' : 'Switch to English'}
              aria-label={isEn ? 'Passer en Français' : 'Switch to English'}
            >
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black transition-all ${
                  !isEn ? 'bg-blue-600 text-white shadow-2xs' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                FR
              </span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black transition-all ${
                  isEn ? 'bg-blue-600 text-white shadow-2xs' : 'text-gray-500 hover:text-gray-800'
                }`}
              >
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={openMarketplaceShare}
              className="p-1.5 sm:p-2 rounded-lg text-gray-600 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer shrink-0"
              title={isEn ? 'Share Mouhoun' : 'Partager Mouhoun'}
              aria-label={isEn ? 'Share Mouhoun' : 'Partager Mouhoun'}
            >
              <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>

            <button
              type="button"
              onClick={() => loadStores(true)}
              disabled={isRefreshing}
              className="hidden sm:inline-flex p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition cursor-pointer shrink-0"
              title={isEn ? 'Refresh marketplace' : 'Rafraîchir la marketplace'}
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
            </button>

            {/* Bouton "Vendre" Bleu Royal propre et toujours visible sur mobile */}
            <button
              type="button"
              onClick={handleTriggerMerchantSignup}
              className="flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white font-black text-[10.5px] sm:text-xs shadow-sm shadow-blue-600/25 cursor-pointer shrink-0 transition active:scale-95"
              title={isEn ? 'Open your store in 1 click on Mouhoun' : 'Créer votre boutique en 30s sur Mouhoun'}
            >
              <Store className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
              <span className="sm:hidden">{isEn ? 'Sell' : 'Vendre'}</span>
              <span className="hidden sm:inline">{isEn ? 'Create Store' : 'Créer ma boutique'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* TIROIR MENU APPLICATION (☰) : Catégories, Pays/Ville/GPS, Boutiques, Ambassadeur, Expert */}
      {isAppMenuOpen && (
        <div
          className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-xs flex"
          onClick={() => setIsAppMenuOpen(false)}
        >
          <div
            className="w-[85vw] max-w-xs bg-white h-full shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between bg-[#F4F6F9]">
              <div className="flex items-center">
                <MouhounLogo size="sm" />
              </div>
              <button
                type="button"
                onClick={() => setIsAppMenuOpen(false)}
                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 cursor-pointer"
                aria-label="Fermer le menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">Affichage</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      userSwitchedViewRef.current = true;
                      setMarketViewMode('PRODUCTS');
                      setIsAppMenuOpen(false);
                    }}
                    className={`py-2 px-3 rounded-xl font-bold border transition cursor-pointer ${
                      marketViewMode === 'PRODUCTS'
                        ? 'bg-[#0056D2] text-white border-[#0056D2]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Produits ({filteredProducts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      userSwitchedViewRef.current = true;
                      setMarketViewMode('STORES');
                      setIsAppMenuOpen(false);
                    }}
                    className={`py-2 px-3 rounded-xl font-bold border transition cursor-pointer ${
                      marketViewMode === 'STORES'
                        ? 'bg-[#0056D2] text-white border-[#0056D2]'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    Boutiques ({filteredStores.length})
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">Localisation &amp; Proximité</div>
                <button
                  type="button"
                  onClick={handleRefineGpsLocation}
                  disabled={isLocatingGps}
                  className="w-full py-2 px-3 rounded-xl bg-blue-50 text-[#0056D2] border border-blue-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Compass className={`w-3.5 h-3.5 ${isLocatingGps ? 'animate-spin' : ''}`} />
                  <span>
                    {isLocatingGps
                      ? 'Localisation GPS...'
                      : clientGeo
                        ? `Ma position : ${clientGeo.city || clientGeo.countryName}`
                        : 'Activer la proximité GPS'}
                  </span>
                </button>
                <select
                  value={selectedCountry}
                  onChange={(e) => {
                    setSelectedCountry(e.target.value);
                    setSelectedCity('Toutes les Villes');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  <option value="Tous les pays">Tous les pays</option>
                  {SUPPORTED_MARKET_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>{c.name}</option>
                  ))}
                </select>
                <select
                  value={selectedCity}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  {availableCities.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">Catégories</div>
                <div className="flex flex-wrap gap-1.5">
                  {DIRECTORY_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setIsAppMenuOpen(false);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[#0056D2] text-white border-[#0056D2]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setOnlyPro(!onlyPro);
                    setIsAppMenuOpen(false);
                  }}
                  className={`w-full py-2.5 px-3 rounded-xl font-bold border flex items-center justify-between cursor-pointer ${
                    onlyPro ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-slate-50 border-slate-200 text-slate-700'
                  }`}
                >
                  <span>Boutiques Sponsorisées Pro</span>
                  <span>({proCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAppMenuOpen(false);
                    setIsConciergeModalOpen(true);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-left cursor-pointer"
                >
                  Faire créer ma boutique par un expert
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAppMenuOpen(false);
                    if (typeof window !== 'undefined') {
                      window.history.pushState({}, '', '/ambassadeur');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-left cursor-pointer"
                >
                  Devenir Ambassadeur (20%)
                </button>
                {!isPwaInstalled && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAppMenuOpen(false);
                      handleInstallMarketPwa();
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-blue-50 border border-blue-200 text-[#0056D2] font-bold text-left cursor-pointer"
                  >
                    Installer l&apos;application Mouhoun
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showPwaInstallHint && (
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 text-xs text-blue-900">
            <span>
              📲 Pour installer <strong>Mouhoun</strong> : ouvrez le menu de votre navigateur (<strong>Partager</strong> sur Safari iOS ou <strong>⋮</strong> sur Chrome/Edge) puis choisissez <strong>« Ajouter à l'écran d'accueil »</strong>.
            </span>
            <button
              type="button"
              onClick={() => setShowPwaInstallHint(false)}
              className="text-blue-600 hover:text-blue-900 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Catégories circulaires déplacées dans le menu ☰ pour remonter les produits immédiatement en haut */}
      <section className="hidden bg-white border-b border-gray-100 relative group/carousel">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative">
          {/* Bouton défilement gauche */}
          <button
            type="button"
            onClick={() => scrollCircles('left')}
            className="absolute left-1 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 border border-gray-300 shadow-md text-gray-700 hover:text-blue-600 flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition-all cursor-pointer"
            aria-label="Catégories précédentes"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          {/* Conteneur défilant des cercles */}
          <div
            ref={circleScrollRef}
            className="flex items-center gap-4 sm:gap-6 overflow-x-auto scrollbar-none py-3.5 px-2 select-none"
          >
            {CIRCLE_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.categoryFilter;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCircleCategory(cat.categoryFilter)}
                  className="flex flex-col items-center gap-1.5 group shrink-0 cursor-pointer focus:outline-none"
                >
                  <div className="relative">
                    {/* Bulle circulaire parfaite avec photo réelle */}
                    <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden p-0.5 transition-all duration-200 group-hover:scale-105 shadow-xs ${
                      isSelected
                        ? 'ring-3 ring-blue-600 ring-offset-2 border-blue-600'
                        : 'border border-gray-200 hover:border-blue-400 bg-white'
                    }`}>
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="w-full h-full object-cover rounded-full"
                        loading="lazy"
                      />
                    </div>

                    {/* Badge optionnel (Live, -25%, Bio...) */}
                    {cat.badge && (
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase tracking-tight bg-rose-600 text-white shadow-xs">
                        {cat.badge}
                      </span>
                    )}
                  </div>

                  {/* Nom de la catégorie sous la bulle */}
                  <span className={`text-[11px] sm:text-xs font-medium text-center truncate max-w-[76px] transition-colors ${
                    isSelected ? 'text-blue-600 font-bold' : 'text-gray-700 group-hover:text-blue-600'
                  }`}>
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Bouton défilement droite */}
          <button
            type="button"
            onClick={() => scrollCircles('right')}
            className="absolute right-1 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 border border-gray-300 shadow-md text-gray-700 hover:text-blue-600 flex items-center justify-center opacity-0 group-hover/carousel:opacity-100 transition-all cursor-pointer"
            aria-label="Catégories suivantes"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 2. LA "MASTER SEARCH BAR" (BARRE DE RECHERCHE CENTRALE STYLE EBAY)   */}
      {/* ==================================================================== */}
      <section className="bg-white pt-2 pb-1.5 px-3 sm:px-6 border-b border-gray-100">
        <div className="max-w-6xl mx-auto">
          <div className={`w-full rounded-full bg-white border-2 transition-all duration-200 flex items-center shadow-xs p-1 sm:p-1.5 ${
            isListening
              ? 'border-rose-500 ring-4 ring-rose-100'
              : voiceFeedbackPlaceholder
              ? 'border-amber-500 ring-4 ring-amber-100'
              : 'border-gray-300 hover:border-gray-400 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500'
          }`}>
            {/* Icône de recherche */}
            <div className="pl-3 sm:pl-4 text-gray-400 shrink-0">
              <Search className={`w-5 h-5 transition-colors ${isListening ? 'text-rose-500' : 'text-gray-400'}`} />
            </div>

            {/* Champ de saisie XXL */}
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (voiceFeedbackPlaceholder) setVoiceFeedbackPlaceholder(null);
              }}
              placeholder={
                voiceFeedbackPlaceholder
                  ? voiceFeedbackPlaceholder
                  : isListening
                  ? "Écoute en cours..."
                  : "Rechercher des produits, boutiques, formations, webinaires (ex: iPhone, Robe, Live, E-book)..."
              }
              className={`flex-1 min-w-0 bg-transparent px-3 py-2 text-sm sm:text-base text-gray-900 focus:outline-none transition-colors ${
                voiceFeedbackPlaceholder
                  ? 'placeholder:text-amber-600 font-medium'
                  : isListening
                  ? 'placeholder:text-rose-600 font-semibold animate-pulse'
                  : 'placeholder:text-gray-400'
              }`}
            />

            {/* Bouton d'effacement X */}
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setVoiceFeedbackPlaceholder(null);
                }}
                className="p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors mr-1 cursor-pointer shrink-0"
                title="Effacer"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {/* Micro Panafricain */}
            {isSpeechRecognitionSupported && (
              <button
                type="button"
                onClick={startVoiceSearch}
                className={`p-2 rounded-full transition-all mr-1 sm:mr-2 flex items-center justify-center cursor-pointer shrink-0 ${
                  isListening
                    ? 'bg-rose-100 text-rose-600 ring-2 ring-rose-400 shadow-sm animate-pulse'
                    : 'text-gray-500 hover:text-blue-600 hover:bg-gray-100'
                }`}
                title={isListening ? "Écoute en cours... Cliquez pour arrêter" : "Recherche vocale (Panafricaine - Parlez naturellement)"}
                aria-label="Recherche vocale"
              >
                <Mic className={`w-4 h-4 ${isListening ? 'animate-bounce text-rose-600' : ''}`} />
              </button>
            )}

            {/* Séparateur vertical */}
            <div className="h-6 w-[1px] bg-gray-200 hidden md:block mx-1" />

            {/* Sélecteur de catégorie/ville intégré style eBay */}
            <div className="hidden md:flex items-center pr-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-transparent text-xs text-gray-600 font-medium px-2 py-1.5 focus:outline-none cursor-pointer max-w-[170px] truncate"
              >
                {DIRECTORY_CATEGORIES.map(c => (
                  <option key={c} value={c} className="text-gray-900">{c}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Barre App 1-ligne : Tous, Produits, Prestations de service, Digital, Live, Boutiques */}
          <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
            {([
              { id: 'ALL', label: isEn ? 'All' : 'Tous' },
              { id: 'PHYSICAL', label: isEn ? 'Products' : 'Produits' },
              { id: 'SERVICE', label: isEn ? 'Services' : 'Prestations de service' },
              { id: 'DIGITAL', label: isEn ? 'Digital & Courses' : 'Digital & Formations' },
              { id: 'LIVE', label: isEn ? 'Live & Events' : 'Live & Événements' }
            ] as const).map((pill) => {
              const isSelected = marketViewMode === 'PRODUCTS' && offerTypeFilter === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => {
                    userSwitchedViewRef.current = true;
                    setMarketViewMode('PRODUCTS');
                    setOfferTypeFilter(pill.id);
                    setActiveTab(
                      pill.id === 'DIGITAL' || pill.id === 'LIVE'
                        ? 'DIGITAL_EVENTS'
                        : pill.id === 'PHYSICAL'
                          ? 'PHYSICAL'
                          : 'ALL'
                    );
                  }}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                      : 'bg-gray-100 text-gray-700 border-transparent hover:bg-gray-200'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                userSwitchedViewRef.current = true;
                setMarketViewMode('STORES');
              }}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer border ${
                marketViewMode === 'STORES'
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                  : 'bg-gray-100 text-gray-700 border-transparent hover:bg-gray-200'
              }`}
            >
              {isEn ? 'Stores' : 'Boutiques'}
            </button>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. LE MEGA-MENU HORIZONTAL (Masqué — déplacé dans le menu ☰)         */}
      {/* ==================================================================== */}
      <section className="hidden bg-white border-b border-gray-200/80 relative z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between gap-3 text-xs py-2 select-none">
            {/* Extrémité GAUCHE : Dépliant "Explorer les Produits" */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsProductsMenuOpen(!isProductsMenuOpen);
                  setIsDigitalMenuOpen(false);
                }}
                className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  isProductsMenuOpen
                    ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                    : 'text-gray-800 hover:text-blue-600 hover:bg-gray-50'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
                <span>Explorer les Produits</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isProductsMenuOpen ? 'rotate-180 text-blue-600' : 'text-gray-400'}`} />
              </button>

              {/* Dépliant Méga-Menu Produits Physiques */}
              <AnimatePresence>
                {isProductsMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full mt-2 w-[340px] sm:w-[540px] bg-white border border-gray-200 rounded-2xl shadow-2xl p-5 z-50 grid grid-cols-1 sm:grid-cols-2 gap-5"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black text-gray-900 pb-2 border-b border-gray-100">
                        <ShoppingBag className="w-4 h-4 text-blue-600" />
                        <span>Rayons Phares & Boutiques</span>
                      </div>
                      <ul className="mt-2.5 space-y-2 text-xs text-gray-600">
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Électronique & High-Tech');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>📱 Smartphones, PC & Gaming</span>
                            <span className="text-[10px] text-gray-400 font-mono">Tech</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Mode & Prêt-à-Porter');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>👗 Mode Africaine, Dan Fani & Robes</span>
                            <span className="text-[10px] text-gray-400 font-mono">Mode</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Santé, Beauté & Cosmétiques');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🌿 Cosmétiques Bio & Beurre de Karité</span>
                            <span className="text-[10px] text-gray-400 font-mono">Soin</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Alimentation & Épicerie');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🍲 Épicerie Fine & Produits du Terroir</span>
                            <span className="text-[10px] text-gray-400 font-mono">Frais</span>
                          </button>
                        </li>
                      </ul>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-xs font-black text-gray-900 pb-2 border-b border-gray-100">
                        <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[10px] font-extrabold uppercase">Sélection</span>
                        <span>Maison, Luxe & Bricolage</span>
                      </div>
                      <ul className="mt-2.5 space-y-2 text-xs text-gray-600">
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Maison, Meubles & Déco');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🛋️ Meubles en Bois Noble & Déco</span>
                            <span className="text-[10px] text-gray-400 font-mono">Maison</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Bijouterie & Luxe');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>💍 Bijoux Or 18k, Argent & Parures</span>
                            <span className="text-[10px] text-gray-400 font-mono">Luxe</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Auto & Quincaillerie');
                              setActiveTab('PHYSICAL');
                              setIsProductsMenuOpen(false);
                            }}
                            className="hover:text-blue-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🔧 Pièces Auto, Outillage & Quincaillerie</span>
                            <span className="text-[10px] text-gray-400 font-mono">Pro</span>
                          </button>
                        </li>
                      </ul>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('PHYSICAL');
                            setSelectedCategory('Toutes les Catégories');
                            setIsProductsMenuOpen(false);
                          }}
                          className="text-blue-600 font-bold hover:underline flex items-center gap-1"
                        >
                          <span>Voir toutes les boutiques physiques</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Au CENTRE : Liens rapides texte brut (style eBay) */}
            <div className="hidden md:flex items-center gap-4 overflow-x-auto scrollbar-none text-gray-600">
              <button
                type="button"
                onClick={() => {
                  setOnlyPro(false);
                  setActiveTab('ALL');
                  setSelectedCategory('Toutes les Catégories');
                }}
                className={`hover:text-blue-600 transition-colors whitespace-nowrap ${
                  selectedCategory === 'Toutes les Catégories' && !onlyPro && activeTab === 'ALL'
                    ? 'text-blue-600 font-bold'
                    : ''
                }`}
              >
                Tous les Articles
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Électronique & High-Tech');
                  setActiveTab('PHYSICAL');
                }}
                className="hover:text-blue-600 transition-colors whitespace-nowrap"
              >
                High-Tech
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Mode & Prêt-à-Porter');
                  setActiveTab('PHYSICAL');
                }}
                className="hover:text-blue-600 transition-colors whitespace-nowrap"
              >
                Mode & Luxe
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Santé, Beauté & Cosmétiques');
                  setActiveTab('PHYSICAL');
                }}
                className="hover:text-blue-600 transition-colors whitespace-nowrap"
              >
                Santé & Beauté
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Alimentation & Épicerie');
                  setActiveTab('PHYSICAL');
                }}
                className="hover:text-blue-600 transition-colors whitespace-nowrap"
              >
                Épicerie
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('Maison, Meubles & Déco');
                  setActiveTab('PHYSICAL');
                }}
                className="hover:text-blue-600 transition-colors whitespace-nowrap"
              >
                Maison
              </button>
              <button
                type="button"
                onClick={() => setOnlyPro(!onlyPro)}
                className={`flex items-center gap-1 font-bold transition-colors whitespace-nowrap ${
                  onlyPro ? 'text-amber-600' : 'text-gray-700 hover:text-amber-600'
                }`}
              >
                <span>Membres Pro Vérifiés</span>
              </button>
            </div>

            {/* Extrémité DROITE : Dépliant "Formations & Événements" */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsDigitalMenuOpen(!isDigitalMenuOpen);
                  setIsProductsMenuOpen(false);
                }}
                className={`flex items-center gap-1.5 font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  isDigitalMenuOpen
                    ? 'bg-purple-50 text-purple-700 ring-1 ring-purple-200'
                    : 'text-gray-800 hover:text-purple-600 hover:bg-gray-50'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 text-purple-600" />
                <span>Formations & Événements</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${isDigitalMenuOpen ? 'rotate-180 text-purple-600' : 'text-gray-400'}`} />
              </button>

              {/* Dépliant Méga-Menu Univers Digital */}
              <AnimatePresence>
                {isDigitalMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-2 w-[340px] sm:w-[500px] bg-white border border-gray-200 rounded-2xl shadow-2xl p-5 z-50 grid grid-cols-1 sm:grid-cols-2 gap-5"
                  >
                    <div>
                      <div className="flex items-center gap-2 text-xs font-black text-gray-900 pb-2 border-b border-gray-100">
                        <Radio className="w-4 h-4 text-rose-600" />
                        <span>Lives & Événements en Direct</span>
                      </div>
                      <ul className="mt-2.5 space-y-2 text-xs text-gray-600">
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Webinaires & Lives');
                              setActiveTab('DIGITAL_EVENTS');
                              setIsDigitalMenuOpen(false);
                            }}
                            className="hover:text-purple-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🔴 Webinaires & Sommets en Direct</span>
                            <span className="text-[10px] text-rose-600 font-semibold">Live HD</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('billetterie');
                              setActiveTab('DIGITAL_EVENTS');
                              setIsDigitalMenuOpen(false);
                            }}
                            className="hover:text-purple-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🎟️ Billetterie & Réservations de Places</span>
                            <span className="text-[10px] text-gray-400 font-mono">Accès</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Coaching & Consulting');
                              setActiveTab('DIGITAL_EVENTS');
                              setIsDigitalMenuOpen(false);
                            }}
                            className="hover:text-purple-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🤝 Sessions de Coaching 1-sur-1</span>
                            <span className="text-[10px] text-gray-400 font-mono">Visio</span>
                          </button>
                        </li>
                      </ul>
                    </div>

                    <div>
                      <div className="flex items-center gap-2 text-xs font-black text-gray-900 pb-2 border-b border-gray-100">
                        <GraduationCap className="w-4 h-4 text-purple-600" />
                        <span>E-Learning & Ressources</span>
                      </div>
                      <ul className="mt-2.5 space-y-2 text-xs text-gray-600">
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCategory('Formations & E-learning');
                              setActiveTab('DIGITAL_EVENTS');
                              setIsDigitalMenuOpen(false);
                            }}
                            className="hover:text-purple-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>🎓 Formations E-commerce & Fintech</span>
                            <span className="text-[10px] text-emerald-600 font-semibold">Certifié</span>
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchQuery('ebook');
                              setActiveTab('DIGITAL_EVENTS');
                              setIsDigitalMenuOpen(false);
                            }}
                            className="hover:text-purple-600 flex items-center justify-between w-full text-left py-0.5"
                          >
                            <span>📘 E-books & Guides PDF Téléchargeables</span>
                            <span className="text-[10px] text-gray-400 font-mono">PDF</span>
                          </button>
                        </li>
                      </ul>

                      <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('DIGITAL_EVENTS');
                            setSelectedCategory('Toutes les Catégories');
                            setIsDigitalMenuOpen(false);
                          }}
                          className="text-purple-600 font-bold hover:underline flex items-center gap-1"
                        >
                          <span>Explorer l'univers digital</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 5. LA GRILLE DE PRODUITS EN DIRECT (AU PREMIER RENDEZ-VOUS)          */}
      {/* ==================================================================== */}
      <main className="max-w-6xl mx-auto px-2.5 sm:px-6 pt-2 pb-6 flex-1 w-full">
        <ConciergeStoreRequestModal
          isOpen={isConciergeModalOpen}
          onClose={() => setIsConciergeModalOpen(false)}
        />

        {/* Barre d'état des résultats & filtres rapides (Desktop uniquement — tout est dans le menu ☰ sur mobile) */}
        <div className="hidden lg:flex flex-row items-center justify-between gap-3 pb-4 border-b border-gray-200">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-base sm:text-lg font-black text-gray-900 tracking-tight">
              {selectedCategory === 'Toutes les Catégories' ? 'Vitrines & Univers Recommandés' : selectedCategory}
            </h3>
            <span className="text-xs text-gray-500 font-medium">
              ({marketViewMode === 'STORES' ? filteredStores.length : filteredProducts.length} résultat{(marketViewMode === 'STORES' ? filteredStores.length : filteredProducts.length) > 1 ? 's' : ''})
            </span>

            {/* Sélecteur Produits réels vs Boutiques */}
            <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl border border-gray-200 ml-1">
              <button
                type="button"
                onClick={() => {
                  userSwitchedViewRef.current = true;
                  setMarketViewMode('PRODUCTS');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  marketViewMode === 'PRODUCTS'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Produits & Offres ({filteredProducts.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  userSwitchedViewRef.current = true;
                  setMarketViewMode('STORES');
                }}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  marketViewMode === 'STORES'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Boutiques ({filteredStores.length})
              </button>
            </div>
          </div>

          {/* Filtres secondaires : Position détectée, Pays, Ville & Pro */}
          <div className="flex items-center gap-2 flex-wrap text-xs">
            {/* Badge Position détectée + Raffinement GPS 1-clic */}
            <button
              type="button"
              onClick={handleRefineGpsLocation}
              disabled={isLocatingGps}
              title={
                clientGeo
                  ? `Tri automatique par proximité : ${clientGeo.city ? `${clientGeo.city}, ` : ''}${clientGeo.countryName} (${clientGeo.source === 'gps' ? 'GPS précis' : 'Auto'}). Cliquez pour affiner par GPS.`
                  : 'Activer la localisation GPS pour afficher les produits les plus proches'
              }
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold border transition cursor-pointer ${
                clientGeo?.source === 'gps'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100'
              }`}
            >
              <Compass className={`w-3.5 h-3.5 ${isLocatingGps ? 'animate-spin' : ''}`} />
              <span className="max-w-[140px] truncate">
                {isLocatingGps
                  ? 'Localisation...'
                  : clientGeo
                    ? `${clientGeo.city || clientGeo.countryName}`
                    : 'Autour de moi'}
              </span>
            </button>

            {/* Filtre Pays */}
            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700">
              <Globe className="w-3.5 h-3.5 text-blue-600" />
              <select
                value={selectedCountry}
                onChange={(e) => {
                  setSelectedCountry(e.target.value);
                  setSelectedCity('Toutes les Villes');
                }}
                aria-label="Filtrer par pays"
                className="bg-transparent text-xs text-gray-700 font-medium focus:outline-none cursor-pointer"
              >
                <option value="Tous les pays">Tous les pays</option>
                {SUPPORTED_MARKET_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtre Ville */}
            <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-gray-700">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                aria-label="Filtrer par ville"
                className="bg-transparent text-xs text-gray-700 font-medium focus:outline-none cursor-pointer"
              >
                {availableCities.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Toggle Pro Uniquement */}
            <button
              type="button"
              onClick={() => setOnlyPro(!onlyPro)}
              className={`px-3 py-1.5 rounded-lg border font-bold transition flex items-center gap-1 cursor-pointer ${
                onlyPro
                  ? 'bg-amber-50 border-amber-300 text-amber-800 ring-2 ring-amber-100'
                  : 'bg-white border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <span className="text-[10px] font-black uppercase text-amber-600">PRO</span>
              <span>Sponsorisés ({proCount})</span>
            </button>
          </div>
        </div>

        {/* BARRE EXPRESS DE TRI & FILTRES PAR UNIVERS (Masquée — déplacée directement sous la barre de recherche) */}
        {marketViewMode === 'PRODUCTS' && (
          <div className="hidden pt-4 space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {[
                  { id: 'ALL', label: isEn ? '🔥 All' : '🔥 Tout voir' },
                  { id: 'PHYSICAL', label: isEn ? '🛍️ Products' : '🛍️ Produits' },
                  { id: 'SERVICE', label: isEn ? '🛠️ Services' : '🛠️ Prestations' },
                  { id: 'DIGITAL', label: '💻 Digital' },
                  { id: 'LIVE', label: '🔴 Live' },
                ].map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setOfferTypeFilter(pill.id as any)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                      offerTypeFilter === pill.id
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300 hover:text-blue-700'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
                {promoOffers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSortBy(sortBy === 'PROMO' ? 'TRENDING' : 'PROMO')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                      sortBy === 'PROMO'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                        : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                    }`}
                  >
                    ⚡ {isEn ? 'Deals' : 'Promos'} ({promoOffers.length})
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs text-gray-700 shrink-0">
                <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-transparent text-xs font-bold text-gray-700 focus:outline-none cursor-pointer"
                  aria-label={isEn ? 'Sort offers' : 'Trier les offres'}
                >
                  <option value="TRENDING">{isEn ? 'Sort: Trending' : 'Tri : Tendances'}</option>
                  <option value="PROMO">{isEn ? 'Sort: Best deals' : 'Tri : Meilleures promos'}</option>
                  <option value="PRICE_ASC">{isEn ? 'Price: Low to High' : 'Prix : Croissant'}</option>
                  <option value="PRICE_DESC">{isEn ? 'Price: High to Low' : 'Prix : Décroissant'}</option>
                </select>
              </div>
            </div>

            {/* CARROUSEL INFINI HAUT (DÉFILANT DE DROITE À GAUCHE • ×3 SUR MOBILE) */}
            {(() => {
              const marqueeSource = promoOffers.length >= 2 ? promoOffers : marketProducts.slice(0, 12);
              if (marqueeSource.length === 0 || debouncedSearchQuery || sortBy !== 'TRENDING' || offerTypeFilter !== 'ALL' || selectedCategory !== 'Toutes les Catégories') {
                return null;
              }
              const loopedItems = [...marqueeSource, ...marqueeSource];
              return (
                <div className="rounded-2xl bg-gradient-to-r from-rose-50 via-orange-50/60 to-amber-50/70 border border-rose-200/70 p-2.5 sm:p-4 space-y-2.5 overflow-hidden">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-xl bg-rose-600 text-white shadow-xs shrink-0">
                        <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </span>
                      <div>
                        <h4 className="text-xs sm:text-sm font-black text-slate-900">
                          {promoOffers.length >= 2 ? 'Ventes Flash & Promos en cours' : 'Sélection en Direct • Mouhoun'}
                        </h4>
                        <p className="text-[10px] sm:text-[11px] text-slate-500">
                          Défilement continu • touchez une offre pour ouvrir sa boutique
                        </p>
                      </div>
                    </div>
                    {promoOffers.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => setSortBy('PROMO')}
                        className="text-[11px] sm:text-xs font-bold text-rose-700 hover:text-rose-800 flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <span>Tout voir</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="overflow-hidden -mx-1 px-1">
                    <div className="nana-marquee-rtl gap-2 sm:gap-3">
                      {loopedItems.map((promo, loopIdx) => {
                        const pct = promo.originalPrice && promo.originalPrice > promo.price
                          ? Math.round(((promo.originalPrice - promo.price) / promo.originalPrice) * 100)
                          : 0;
                        return (
                          <div
                            key={`top_marquee_${loopIdx}_${promo.storeId}_${promo.id}`}
                            onClick={() => handleVisitProduct(promo)}
                            onMouseEnter={() => prefetchStorefrontForOffer(promo)}
                            onTouchStart={() => prefetchStorefrontForOffer(promo)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleVisitProduct(promo);
                              }
                            }}
                            className="w-[30vw] min-w-[104px] max-w-[140px] sm:w-44 sm:max-w-none shrink-0 bg-white rounded-xl border border-rose-200/80 hover:border-rose-400 overflow-hidden shadow-2xs hover:shadow-md transition cursor-pointer group"
                          >
                            <div className="aspect-[4/3] bg-gray-100 relative overflow-hidden">
                              {promo.imageUrl ? (
                                <img
                                  src={promo.imageUrl}
                                  alt={promo.name}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-300">
                                  <Package className="w-5 h-5" />
                                </div>
                              )}
                              {pct > 0 && (
                                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] sm:text-[10px] font-black shadow-xs">
                                  -{pct}%
                                </span>
                              )}
                            </div>
                            <div className="p-1.5 sm:p-2.5 space-y-0.5">
                              <div className="text-[9px] sm:text-[10px] font-semibold text-gray-500 truncate">{promo.storeName}</div>
                              <div className="text-[10.5px] sm:text-xs font-bold text-gray-900 line-clamp-1 group-hover:text-rose-700">
                                {promo.name}
                              </div>
                              <div className="flex items-baseline gap-1 flex-wrap">
                                <span className="text-[10.5px] sm:text-xs font-black text-rose-600">
                                  {promo.price.toLocaleString('fr-FR')} F
                                </span>
                                {promo.originalPrice && promo.originalPrice > promo.price && (
                                  <span className="text-[9px] sm:text-[10px] text-gray-400 line-through">
                                    {promo.originalPrice.toLocaleString('fr-FR')} F
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* CONTENU DE LA GRILLE */}
        {(() => {
          const lowerCat = String(selectedCategory || '').toLowerCase();
          const isWidePosterMode =
            offerTypeFilter === 'DIGITAL' ||
            offerTypeFilter === 'SERVICE' ||
            activeTab === 'DIGITAL' ||
            lowerCat.includes('formation') ||
            lowerCat.includes('digital') ||
            lowerCat.includes('coaching') ||
            lowerCat.includes('service') ||
            lowerCat.includes('logiciel') ||
            lowerCat.includes('e-book') ||
            lowerCat.includes('prestation');
          const mobileColsClass = 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 sm:gap-4 items-stretch';

          if (marketViewMode === 'PRODUCTS') {
            return isProductsLoading && visibleProducts.length === 0 ? (
            <div className={`grid ${mobileColsClass} pt-5`}>
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={`skel_${idx}`}
                  className="h-full flex flex-col bg-white rounded-2xl border border-gray-200 overflow-hidden animate-pulse"
                >
                  <div className={isWidePosterMode ? 'aspect-[16/10] bg-gray-200' : 'aspect-square bg-gray-200'} />
                  <div className="p-2.5 sm:p-3 flex-1 flex flex-col gap-2">
                    <div className="h-3 bg-gray-200 rounded w-4/5" />
                    <div className="h-3 bg-gray-200 rounded w-3/5" />
                    <div className="mt-auto pt-2 space-y-2">
                      <div className="h-3.5 bg-gray-200 rounded w-1/2" />
                      <div className="h-8 bg-gray-100 rounded-xl w-full" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="py-16 text-center max-w-md mx-auto space-y-3">
              <Package className="w-10 h-10 text-gray-400 mx-auto" />
              <h3 className="text-base font-black text-gray-900">Aucun produit trouvé</h3>
              <p className="text-xs text-gray-500">
                Les produits des boutiques actives sur Mouhoun apparaissent ici automatiquement en temps réel.
              </p>
              {(offerTypeFilter !== 'ALL' || sortBy !== 'TRENDING' || searchQuery || selectedCategory !== 'Toutes les Catégories' || selectedCountry !== 'Tous les pays' || selectedCity !== 'Toutes les Villes') && (
                <button
                  type="button"
                  onClick={() => {
                    setOfferTypeFilter('ALL');
                    setSortBy('TRENDING');
                    setSearchQuery('');
                    setSelectedCategory('Toutes les Catégories');
                    setSelectedCountry('Tous les pays');
                    setSelectedCity('Toutes les Villes');
                    setOnlyPro(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="space-y-6 sm:space-y-7 pt-2 sm:pt-3">
                {(() => {
                  const SECTION_THEMES = [
                    { title: 'Vente Flash', subtitle: 'Offres limitées du moment', badge: 'FLASH', accent: 'bg-rose-50 text-rose-600 border-rose-200' },
                    { title: 'En Vedette', subtitle: 'Les meilleures offres des boutiques', badge: 'VEDETTE', accent: 'bg-blue-50 text-[#0056D2] border-blue-200' },
                    { title: 'En Vrac & Grossistes', subtitle: 'Prix avantageux en quantité', badge: 'VRAC', accent: 'bg-amber-50 text-amber-700 border-amber-200' },
                    { title: 'Voir les Nouveautés', subtitle: 'Derniers arrivages publiés', badge: 'NOUVEAU', accent: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                    { title: 'Sélection Tendance', subtitle: 'Les articles les plus consultés', badge: 'TOP', accent: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
                    { title: 'Bonnes Affaires', subtitle: 'Découvertes à prix doux', badge: 'PROMO', accent: 'bg-slate-100 text-slate-700 border-slate-300' },
                  ];
                  const ROW_SIZE = 6;
                  const ROWS_PER_SECTION = 3;
                  const allRows: MarketplaceProductOffer[][] = [];
                  for (let i = 0; i < visibleProducts.length; i += ROW_SIZE) {
                    allRows.push(visibleProducts.slice(i, i + ROW_SIZE));
                  }
                  const sections: MarketplaceProductOffer[][][] = [];
                  for (let s = 0; s < allRows.length; s += ROWS_PER_SECTION) {
                    sections.push(allRows.slice(s, s + ROWS_PER_SECTION));
                  }

                  return sections.map((sectionRows, secIdx) => {
                    const meta = SECTION_THEMES[secIdx % SECTION_THEMES.length];
                    return (
                      <section key={`market-sec-${secIdx}`} className="space-y-2.5 sm:space-y-3">
                        {/* En-tête de section (3 couches par section : ligne 1 défilante, lignes 2 & 3 manuelles) */}
                        <div className="flex items-center justify-between gap-2 px-0.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`px-2 py-0.5 rounded-full border text-[9.5px] font-black uppercase tracking-wider shrink-0 ${meta.accent}`}>
                              {meta.badge}
                            </span>
                            <h3 className="text-xs sm:text-sm font-black text-slate-900 tracking-tight truncate">
                              {meta.title}
                            </h3>
                          </div>
                          <span className="text-[10px] sm:text-xs font-medium text-slate-500 truncate">
                            {meta.subtitle}
                          </span>
                        </div>

                        <div className="space-y-2.5 sm:space-y-3">
                          {sectionRows.map((rowItems, rowInSecIdx) => (
                            <MarketplaceProductRowCarousel
                              key={`market-row-${secIdx}-${rowInSecIdx}`}
                              products={rowItems}
                              rowIndex={secIdx * ROWS_PER_SECTION + rowInSecIdx}
                              autoScroll={rowInSecIdx === 0}
                              onVisitProduct={handleVisitProduct}
                              onQuickView={(prod) => setQuickViewProduct(prod)}
                            />
                          ))}
                        </div>
                      </section>
                    );
                  });
                })()}
              </div>

              {/* Bandeau "Voir d'autres boutiques" — déclenche le rechargement automatique de la section suivante */}
              {filteredProducts.length > 0 && visibleProductCount < 216 && (
                <div
                  ref={productsSentinelRef}
                  aria-label="Voir d'autres boutiques et charger les produits suivants"
                  className="mt-6 py-4 px-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-block w-4 h-4 rounded-full border-2 border-[#0056D2]/20 border-t-[#0056D2] shrink-0 ${
                        isLoadingMoreStores ? 'animate-spin' : ''
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 truncate">
                        {isLoadingMoreStores
                          ? "Arrivée de produits d'autres boutiques..."
                          : "Voir d'autres boutiques"}
                      </p>
                      <p className="text-[10.5px] text-slate-500 truncate">
                        Défilez pour découvrir de nouvelles offres marchandes
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMarketViewMode('STORES');
                      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="shrink-0 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#0056D2] text-[11px] font-extrabold transition cursor-pointer"
                  >
                    Boutiques →
                  </button>
                </div>
              )}

              {/* Cartes discrètes en bas de grille : Expert & Ambassadeur (après les produits) */}
              <div className="pt-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsConciergeModalOpen(true)}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white hover:bg-blue-50/50 border border-slate-200 shadow-sm text-left transition cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 h-8 rounded-xl bg-[#0056D2] text-white flex items-center justify-center shrink-0 text-[10px] font-black uppercase tracking-wide">
                      Pro
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        Faire créer ma boutique par un expert
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        Clé en main avec un vrai thème pro façon Shopify
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#0056D2] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.history.pushState({}, '', '/ambassadeur');
                      window.dispatchEvent(new PopStateEvent('popstate'));
                    }
                  }}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white hover:bg-blue-50/50 border border-slate-200 shadow-sm text-left transition cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-blue-100 text-[#0056D2] flex items-center justify-center shrink-0">
                      <Award className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 truncate">
                        Devenir Ambassadeur (20% / mois)
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        Créez des boutiques pour les commerçants &amp; gagnez
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#0056D2] shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>
              </div>
            </>
          );
          }
          if (isLoading) {
            return (
          <div className="py-20 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center mx-auto animate-pulse shadow-sm">
              <Store className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-gray-700">
              Chargement des boutiques et univers Mouhoun...
            </p>
          </div>
            );
          }
          if (filteredStores.length === 0) {
            return (
          <div className="py-16 text-center max-w-md mx-auto space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-gray-50 text-gray-400 border border-gray-200 flex items-center justify-center mx-auto shadow-sm">
              <Search className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-black text-gray-900">Aucune boutique ne correspond à votre recherche</h3>
              <p className="text-xs text-gray-500 mt-1">
                Essayez un autre mot-clé ou sélectionnez une autre catégorie.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('Toutes les Catégories');
                  setSelectedCity('Toutes les Villes');
                  setOnlyPro(false);
                  setActiveTab('ALL');
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition cursor-pointer"
              >
                Réinitialiser les critères
              </button>
            </div>
          </div>
            );
          }
          return (
          <div
            className={`grid ${
              isWidePosterMode
                ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4 md:gap-5'
                : 'grid-cols-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-4 md:gap-5'
            } pt-4 sm:pt-6`}
          >
            {filteredStores.map((store) => {
              const isPro = isProStore(store);
              const type = store.merchantType || 'physical_store';
              const isDigital = type === 'digital_creator';
              const isEvent = type === 'event_host';

              // Badges visuels dynamiques
              const tagList = (store.searchTags || []).map(t => t.toLowerCase());
              const visualBadges: { label: string; bg: string; text: string }[] = [];

              if (isEvent || tagList.some(t => t.includes('live') || t.includes('direct') || t.includes('streaming'))) {
                visualBadges.push({ label: '🔴 Live', bg: 'bg-rose-50', text: 'text-rose-700' });
              }
              if (isDigital || tagList.some(t => t.includes('video') || t.includes('cours') || t.includes('formation'))) {
                visualBadges.push({ label: '🎥 Vidéo', bg: 'bg-purple-50', text: 'text-purple-700' });
              }
              if (tagList.some(t => t.includes('ebook') || t.includes('livre') || t.includes('pdf') || t.includes('guide'))) {
                visualBadges.push({ label: '📘 E-book', bg: 'bg-blue-50', text: 'text-blue-700' });
              }
              if (tagList.some(t => t.includes('certificat') || t.includes('diplome') || t.includes('certif'))) {
                visualBadges.push({ label: '🎓 Certifié', bg: 'bg-emerald-50', text: 'text-emerald-700' });
              }

              // Bouton d'action adapté au profil
              let ctaText = 'Visiter';
              let CtaIcon = ShoppingBag;
              if (isDigital) {
                ctaText = 'Formations';
                CtaIcon = GraduationCap;
              } else if (isEvent) {
                ctaText = 'Réserver';
                CtaIcon = Radio;
              }

              // Localisation adaptée
              let locationText = store.city || 'UEMOA';
              if (store.quarter) locationText += ` • ${store.quarter}`;
              let LocationIcon = MapPin;

              if (isDigital) {
                locationText = store.quarter ? `En ligne • ${store.quarter}` : 'En ligne';
                LocationIcon = Globe;
              } else if (isEvent) {
                locationText = store.quarter ? `Direct Live • ${store.quarter}` : 'Live Stream';
                LocationIcon = Radio;
              }

              return (
                <motion.article
                  key={store.id || store.storeId}
                  layout
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className={`relative rounded-xl sm:rounded-2xl bg-white border transition-all duration-200 overflow-hidden shadow-2xs hover:shadow-md flex flex-col group hover:-translate-y-0.5 ${
                    isPro
                      ? 'border-amber-300 ring-1 ring-amber-200/60'
                      : 'border-gray-200/90 hover:border-blue-200'
                  }`}
                >
                  {/* Bannière de la carte */}
                  <div className="relative h-20 sm:h-28 md:h-32 w-full bg-gray-100 overflow-hidden shrink-0">
                    {store.bannerImage ? (
                      <img
                        src={store.bannerImage}
                        alt={store.storeName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-gray-100 via-blue-50 to-indigo-50" />
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-black/20" />

                    {/* Badge Pro Sponsorisé en haut à droite */}
                    <div className="absolute top-1.5 sm:top-2.5 right-1.5 sm:right-2.5 z-10 flex items-center gap-1">
                      {isPro ? (
                        <span className="px-2 sm:px-2.5 py-0.5 rounded-full text-[8.5px] sm:text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-slate-950 shadow-xs flex items-center">
                          <span>Pro</span>
                        </span>
                      ) : (
                        <span className="px-1.5 sm:px-2 py-0.5 rounded-full text-[7.5px] sm:text-[9.5px] font-bold bg-white/95 text-gray-700 shadow-2xs backdrop-blur-md">
                          Vérifié
                        </span>
                      )}
                    </div>

                    {/* Localisation Pill ou Badge EN DIRECT en haut à gauche */}
                    <div className="absolute top-1.5 sm:top-2.5 left-1.5 sm:left-2.5 z-10 flex items-center gap-1">
                      {(store as any).isLiveNow ? (
                        <span className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-wide bg-rose-600 text-white shadow-md shadow-rose-600/40">
                          <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                          </span>
                          <span>EN DIRECT</span>
                          {(store as any).liveViewerCount > 0 && (
                            <span className="hidden sm:inline opacity-90">• {(store as any).liveViewerCount}</span>
                          )}
                        </span>
                      ) : (
                        <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full text-[8px] sm:text-[10px] font-bold bg-white/95 text-gray-800 shadow-2xs backdrop-blur-md flex items-center gap-1">
                          <LocationIcon className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-blue-600 shrink-0" />
                          <span className="truncate max-w-[70px] sm:max-w-[120px]">{locationText}</span>
                        </span>
                      )}
                    </div>

                    {/* Badges spéciaux (Live, Vidéo, E-book) en bas de bannière */}
                    {visualBadges.length > 0 && (
                      <div className="absolute bottom-1 sm:bottom-2 right-1.5 sm:right-2.5 z-10 flex items-center gap-1">
                        {visualBadges.slice(0, 1).map((b, i) => (
                          <span
                            key={i}
                            className={`px-1.5 sm:px-2 py-0.2 rounded-full text-[7.5px] sm:text-[9px] font-bold ${b.bg} ${b.text} border border-gray-200/60 shadow-2xs`}
                          >
                            {b.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Corps de la Carte (Compact & Ultra lisible pour mobile 2-3 par ligne) */}
                  <div className="p-2 sm:p-3.5 flex-1 flex flex-col justify-between space-y-2 sm:space-y-3 bg-white">
                    <div className="space-y-1.5 sm:space-y-2">
                      {/* Logo + En-tête */}
                      <div className="flex items-start gap-2 sm:gap-2.5 -mt-5 sm:-mt-7 relative z-20">
                        <div className="w-9 h-9 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-lg sm:rounded-xl bg-white border-2 border-gray-100 shadow-sm overflow-hidden shrink-0 flex items-center justify-center">
                          {store.logoUrl || store.avatarUrl ? (
                            <img
                              src={store.logoUrl || store.avatarUrl}
                              alt={store.storeName}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : isDigital ? (
                            <div className="w-full h-full bg-purple-50 flex items-center justify-center">
                              <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600" />
                            </div>
                          ) : isEvent ? (
                            <div className="w-full h-full bg-rose-50 flex items-center justify-center">
                              <Radio className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600" />
                            </div>
                          ) : (
                            <div className="w-full h-full bg-blue-50 flex items-center justify-center">
                              <Store className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600" />
                            </div>
                          )}
                        </div>

                        <div className="pt-1 min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <h4 className="text-xs sm:text-sm font-bold text-gray-900 group-hover:text-blue-600 transition-colors truncate tracking-tight">
                              {store.storeName}
                            </h4>
                            {isPro && (
                              <CheckCircle2 className="w-3 h-3 text-blue-600 shrink-0" title="Officiel" />
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 text-[9px] sm:text-[11px] text-gray-500 mt-0.5">
                            <span className="font-semibold text-blue-600 truncate">
                              {store.category}
                            </span>
                            {store.rating && (
                              <span className="hidden xs:flex items-center gap-0.5 text-amber-500 font-bold shrink-0">
                                <Star className="w-2.5 h-2.5 fill-amber-400" />
                                <span>{store.rating}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Description courte */}
                      {store.description && (
                        <p className="text-[10px] sm:text-xs text-gray-600 line-clamp-1 sm:line-clamp-2 leading-tight sm:leading-relaxed">
                          {store.description}
                        </p>
                      )}

                      {/* Mots-clés de recherche (searchTags - visibles sur écran moyen+) */}
                      {store.searchTags && store.searchTags.length > 0 && (
                        <div className="hidden sm:flex items-center gap-1 flex-wrap pt-0.5">
                          {store.searchTags.slice(0, 2).map((tag, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.2 rounded bg-gray-50 border border-gray-200/80 text-[9px] text-gray-600"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Boutons d'Action */}
                    <div className="pt-2 sm:pt-2.5 border-t border-gray-100 flex items-center gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleVisitStore(store)}
                        className="flex-1 py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl font-bold text-[10px] sm:text-xs bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition-colors flex items-center justify-center gap-1 sm:gap-1.5 cursor-pointer truncate"
                      >
                        <CtaIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                        <span className="truncate">{ctaText}</span>
                        <ArrowRight className="w-3 h-3 shrink-0 hidden xs:inline" />
                      </button>

                      {/* Partager le site de la boutique */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openStoreShare(store as any);
                        }}
                        className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0056D2] transition cursor-pointer shadow-2xs shrink-0"
                        title="Partager la boutique"
                        aria-label={`Partager la boutique ${store.storeName}`}
                      >
                        <Share2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </button>

                      {/* Lien WhatsApp */}
                      {store.whatsappPhone && (
                        <button
                          type="button"
                          onClick={(e) => handleContactWhatsApp(e, store)}
                          className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-700 hover:text-emerald-800 transition cursor-pointer shadow-2xs shrink-0"
                          title="WhatsApp"
                        >
                          <Phone className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                      )}

                      {/* Lien WaMeet direct si configuré */}
                      {((store as any).wameetUrl || (store as any).wameetHandle) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            const raw = (store as any).wameetUrl || (store as any).wameetHandle;
                            const url = raw.startsWith('http') ? raw : `https://wameet.net/${raw.replace('@', '')}`;
                            window.open(url, '_blank');
                          }}
                          className="p-1.5 sm:p-2 rounded-lg sm:rounded-xl bg-purple-50 hover:bg-purple-100 border border-purple-200 text-purple-700 transition cursor-pointer shadow-2xs shrink-0"
                          title="Profil WaMeet"
                        >
                          <Video className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
          );
        })()}
      </main>

      {/* ==================================================================== */}
      {/* CARROUSEL INFINI BAS (DÉFILANT DE DROITE À GAUCHE • ×3 SUR MOBILE)   */}
      {/* ==================================================================== */}
      {marketProducts.length > 0 && (
        <section className="w-full bg-slate-50 border-t border-gray-200 py-5 overflow-hidden">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#0056D2] text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                Découverte
              </span>
              <h4 className="text-xs sm:text-sm font-black text-slate-900">
                Continuez la découverte • Offres en boucle
              </h4>
            </div>
            <span className="text-[10px] sm:text-xs font-semibold text-slate-500">
              Défilement continu →
            </span>
          </div>

          <div className="overflow-hidden">
            <div className="nana-marquee-rtl gap-2 sm:gap-3 px-2" style={{ animationDuration: '32s' }}>
              {[...marketProducts.slice(0, 14), ...marketProducts.slice(0, 14)].map((item, idx) => (
                <div
                  key={`bottom_marquee_${idx}_${item.storeId}_${item.id}`}
                  onClick={() => handleVisitProduct(item)}
                  onMouseEnter={() => prefetchStorefrontForOffer(item)}
                  onTouchStart={() => prefetchStorefrontForOffer(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleVisitProduct(item);
                    }
                  }}
                  className="w-[30vw] min-w-[104px] max-w-[140px] sm:w-44 sm:max-w-none shrink-0 bg-white rounded-xl border border-gray-200 hover:border-blue-300 overflow-hidden shadow-2xs hover:shadow-md transition cursor-pointer group"
                >
                  <div className="aspect-[4/3] bg-gray-100 relative overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <Package className="w-5 h-5" />
                      </div>
                    )}
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-white/95 text-[8.5px] font-bold text-slate-800 shadow-xs truncate max-w-[85%]">
                      {item.storeName}
                    </span>
                  </div>
                  <div className="p-1.5 sm:p-2.5 space-y-0.5">
                    <div className="text-[10px] sm:text-xs font-bold text-gray-900 line-clamp-1 group-hover:text-blue-700">
                      {item.name}
                    </div>
                    <div className="text-[10.5px] sm:text-xs font-black text-blue-700">
                      {item.price.toLocaleString('fr-FR')} F
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* PIED DE PAGE DISCRET DU CENTRE COMMERCIAL                           */}
      {/* ==================================================================== */}
      <footer className="mt-auto border-t border-gray-200 bg-gray-50 py-8 px-4 text-center text-xs text-gray-500 space-y-1.5">
        <div className="flex items-center justify-center mb-1">
          <MouhounLogo size="sm" />
        </div>
        <p>Paiements sécurisés par Wave, Orange Money, MTN MoMo et Cartes Bancaires.</p>
        <p className="text-[11px] text-gray-400">
          © {new Date().getFullYear()} Mouhoun. Tous droits réservés.
        </p>
      </footer>

      {/* ==================================================================== */}
      {/* APERÇU RAPIDE (QUICK VIEW) SANS QUITTER LA MARKETPLACE               */}
      {/* ==================================================================== */}
      <AnimatePresence>
        {quickViewProduct && (() => {
          const matchedStore = stores.find(
            (s) =>
              (quickViewProduct.storeSlug && s.slug === quickViewProduct.storeSlug) ||
              (quickViewProduct.storeId && (s.storeId === quickViewProduct.storeId || s.id === quickViewProduct.storeId))
          );
          const storeLogo = matchedStore?.logoUrl || (quickViewProduct as any).storeLogoUrl || '';
          const cleanCallPhone = String(quickViewProduct.whatsappPhone || matchedStore?.whatsappPhone || '').replace(/[^0-9+]/g, '');
          const quickProductUrl = buildMarketplaceProductUrl(quickViewProduct);
          const handleCopyQuickProductUrl = async () => {
            try {
              if (navigator?.clipboard?.writeText) {
                await navigator.clipboard.writeText(quickProductUrl);
              } else {
                const ta = document.createElement('textarea');
                ta.value = quickProductUrl;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
              }
              setCopiedQuickLink(true);
              setTimeout(() => setCopiedQuickLink(false), 2200);
            } catch {}
          };

          return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setQuickViewProduct(null)}
            className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col"
            >
              {/* En-tête Boutique : Logo + Nom de la boutique + Bouton Appel + Fermer (compact mobile) */}
              <div className="px-3.5 py-2.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full overflow-hidden bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
                    {storeLogo ? (
                      <img src={storeLogo} alt={quickViewProduct.storeName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-black text-[#0056D2]">
                        {(quickViewProduct.storeName || 'B').charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-xs sm:text-sm font-black text-slate-900 truncate">
                        {quickViewProduct.storeName}
                      </span>
                      {quickViewProduct.verified && <CheckCircle2 className="w-3.5 h-3.5 text-[#0056D2] shrink-0" />}
                    </div>
                    {quickViewProduct.city && (
                      <div className="text-[10px] text-slate-500 truncate">{quickViewProduct.city}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      openStoreShare({
                        storeName: matchedStore?.storeName || quickViewProduct.storeName,
                        shopUrl: matchedStore?.shopUrl || quickViewProduct.shopUrl,
                        slug: matchedStore?.slug || quickViewProduct.slug || quickViewProduct.storeId,
                        logoUrl: storeLogo || matchedStore?.logoUrl,
                        bannerImage: matchedStore?.bannerImage,
                        description:
                          matchedStore?.description ||
                          `Découvrez la boutique ${matchedStore?.storeName || quickViewProduct.storeName} sur Mouhoun.`,
                        category: matchedStore?.category || quickViewProduct.category,
                        themePrefix: (matchedStore as any)?.themePrefix || quickViewProduct.themePrefix,
                        activeThemeId: (matchedStore as any)?.activeThemeId || quickViewProduct.activeThemeId,
                      })
                    }
                    className="w-8 h-8 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0056D2] flex items-center justify-center transition cursor-pointer shrink-0"
                    title="Partager le site de la boutique"
                    aria-label={`Partager le site de la boutique ${matchedStore?.storeName || quickViewProduct.storeName}`}
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  {cleanCallPhone && (
                    <a
                      href={`tel:${cleanCallPhone}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0056D2] text-[11px] font-black transition"
                      title="Appeler la boutique"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>Appeler</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Fermer l'aperçu rapide"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Barre lien produit copiable en haut de la vue large (Bio TikTok, Statut WhatsApp, Facebook, Telegram) */}
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1 bg-white border border-slate-200 rounded-xl px-2.5 py-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#0056D2] shrink-0" />
                  <span className="text-[11px] font-mono text-slate-700 truncate select-all">
                    {quickProductUrl}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyQuickProductUrl}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black flex items-center gap-1.5 shrink-0 transition cursor-pointer active:scale-95 ${
                    copiedQuickLink
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#0056D2] hover:bg-blue-700 text-white shadow-xs'
                  }`}
                  title="Copier le lien produit pour Bio TikTok, Statut WhatsApp, Facebook, Telegram"
                >
                  {copiedQuickLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedQuickLink ? 'Copié !' : 'Copier'}</span>
                </button>
              </div>

              {/* Zone image / vidéo interactive à fond foncé (#121722) */}
              <div className="relative aspect-[16/10] bg-[#121722] overflow-hidden shrink-0">
                {(() => {
                  const qvAny = quickViewProduct as any;
                  const slideVideo = Array.isArray(qvAny?.mediaSlides)
                    ? qvAny.mediaSlides.find((s: any) => s && s.type === 'video' && s.url)?.url
                    : undefined;
                  const routineVideo = Array.isArray(qvAny?.routineVideoUrls)
                    ? qvAny.routineVideoUrls.find((u: any) => typeof u === 'string' && u.trim())
                    : undefined;
                  const candidateVideo = [quickViewProduct.videoUrl, slideVideo, routineVideo]
                    .map((u) => (typeof u === 'string' ? u.trim() : ''))
                    .find((u) => u && !u.toLowerCase().startsWith('blob:'));

                  if (candidateVideo) {
                    return (
                      <MarketplaceAutoPlayVideo
                        videoUrl={candidateVideo}
                        posterUrl={quickViewProduct.imageUrl}
                        alt={quickViewProduct.name}
                        interactive
                        className="w-full h-full"
                      />
                    );
                  }
                  if (quickViewProduct.imageUrl) {
                    return (
                      <ZoomableProductImage
                        src={quickViewProduct.imageUrl}
                        alt={quickViewProduct.name}
                        className="w-full h-full"
                        imgClassName="w-full h-full object-contain"
                      />
                    );
                  }
                  return (
                    <div className="w-full h-full flex items-center justify-center text-slate-600">
                      <Package className="w-12 h-12" />
                    </div>
                  );
                })()}
              </div>

              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
                <div className="space-y-1">
                  {quickViewProduct.category && (
                    <span className="inline-block px-2 py-0.5 rounded-full bg-blue-50 text-[#0056D2] text-[10px] font-bold">
                      {quickViewProduct.category}
                    </span>
                  )}
                  <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                    {quickViewProduct.name}
                  </h3>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-lg sm:text-xl font-black text-[#0056D2]">
                      {quickViewProduct.price.toLocaleString('fr-FR')} FCFA
                    </span>
                    {quickViewProduct.originalPrice && quickViewProduct.originalPrice > quickViewProduct.price && (
                      <span className="text-xs sm:text-sm text-slate-400 line-through">
                        {quickViewProduct.originalPrice.toLocaleString('fr-FR')} FCFA
                      </span>
                    )}
                  </div>
                </div>

                {quickViewProduct.description && (
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                    {quickViewProduct.description}
                  </p>
                )}

                {quickViewDiagnosticConfig?.enabled && (
                  <div className="pt-2">
                    <ExpressProductDiagnostic
                      product={{
                        id: quickViewProduct.id,
                        name: quickViewProduct.name,
                        imageUrl: quickViewProduct.imageUrl || '',
                        price: quickViewProduct.price,
                        currency: 'F CFA',
                        merchantName: quickViewProduct.storeName,
                      }}
                      config={quickViewDiagnosticConfig}
                      onEvaluate={diagnosticService.evaluateDiagnostic}
                      onProceedToOrder={async (submissionId) => {
                        await diagnosticService.markConverted(submissionId);
                        handleVisitProduct(quickViewProduct);
                      }}
                      onSelectAlternative={(alternativeProductId) => {
                        const alt = marketProducts.find((p) => p.id === alternativeProductId);
                        if (alt) setQuickViewProduct(alt);
                      }}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleVisitProduct(quickViewProduct)}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white text-xs font-black shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span className="truncate">Voir sur la boutique</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openProductShare(quickViewProduct)}
                    className="p-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0056D2] transition cursor-pointer shrink-0"
                    title="Partager ce produit"
                    aria-label="Partager ce produit"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                  {quickViewProduct.hasLiveDemo ? (
                    <BuyerLiveCallButton
                      productId={quickViewProduct.id}
                      productName={quickViewProduct.name}
                      productPrice={quickViewProduct.price}
                      productImage={quickViewProduct.imageUrl}
                      storeName={quickViewProduct.storeName}
                      whatsappPhone={quickViewProduct.whatsappPhone || ''}
                      sellerId={quickViewProduct.storeId}
                      buttonText="Voir en Direct"
                      className="py-2.5 px-3 rounded-xl bg-rose-600/15 hover:bg-rose-600/25 backdrop-blur-md border border-rose-400/50 text-rose-600 text-xs font-black shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    />
                  ) : cleanCallPhone ? (
                    <a
                      href={`tel:${cleanCallPhone}`}
                      className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-700 transition cursor-pointer shrink-0"
                      title="Appeler le vendeur"
                      aria-label="Appeler le vendeur"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                  ) : null}
                </div>
              </div>
            </motion.div>

            {/* Négociation Pro : affiché UNIQUEMENT si Diagnostic Express n'est PAS actif sur ce produit */}
            {isDiagnosticConfigChecked && !quickViewDiagnosticConfig?.enabled && (
              <div onClick={(e) => e.stopPropagation()}>
                <ProNegotiationCookie
                  product={{
                    id: quickViewProduct.id,
                    name: quickViewProduct.name,
                    imageUrl: quickViewProduct.imageUrl || '',
                    displayedPrice: quickViewProduct.price,
                    currency: 'F CFA',
                    merchantName: quickViewProduct.storeName,
                  }}
                  minDwellForExitSeconds={8}
                  autoOpenDelaySeconds={25}
                  maxAttempts={3}
                  offerExpiryMinutes={15}
                  bottomOffsetClass="bottom-24 sm:bottom-6"
                  onLoadStatus={negotiationService.getStatus}
                  onEvaluateOffer={negotiationService.evaluateOffer}
                  onOrderAcceptedOffer={async (acceptedPrice, checkoutToken) => {
                    const targetUrl = buildMarketplaceProductUrl(quickViewProduct);
                    if (targetUrl) {
                      const sep = targetUrl.includes('?') ? '&' : '?';
                      window.open(
                        `${targetUrl}${sep}negToken=${encodeURIComponent(checkoutToken)}&negPrice=${encodeURIComponent(String(acceptedPrice))}`,
                        '_blank',
                        'noopener,noreferrer'
                      );
                    } else {
                      handleVisitProduct(quickViewProduct);
                    }
                  }}
                />
              </div>
            )}
          </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* MODALE UNIVERSELLE DE PARTAGE RÉSEAUX SOCIAUX & COPIE DE LIEN */}
      <SocialShareModal
        isOpen={Boolean(sharePayload)}
        onClose={() => setSharePayload(null)}
        payload={sharePayload}
      />

      {/* ==================================================================== */}
      {/* OFFRE CENTRÉE AU MILIEU DE L'ÉCRAN (LENTE & FACILE À CLIQUER)        */}
      {/* ==================================================================== */}
      <AnimatePresence>
        {showSellNudge && !quickViewProduct && (
          <motion.aside
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            onMouseEnter={() => setIsNudgeHovered(true)}
            onMouseLeave={() => setIsNudgeHovered(false)}
            aria-label="Ouvrir votre boutique sur Mouhoun"
            className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[60] w-[calc(100%-32px)] max-w-md pointer-events-auto"
          >
            <div className="relative overflow-hidden rounded-2xl bg-white/55 backdrop-blur-2xl backdrop-saturate-150 text-[#0F172A] border border-white/80 ring-1 ring-[#1D4ED8]/20 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.22),0_4px_20px_-4px_rgba(29,78,216,0.16),inset_0_1px_0_rgba(255,255,255,0.9)] px-4 py-3.5 flex items-center gap-3">
              {/* Reflet lumineux élégant */}
              <motion.span
                aria-hidden="true"
                animate={{ x: ['-120%', '260%'] }}
                transition={{ duration: 3.0, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }}
                className="pointer-events-none absolute inset-y-0 w-20 -skew-x-12 bg-gradient-to-r from-transparent via-white/60 to-transparent"
              />

              {/* Pastille lumineuse */}
              <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-[#1D4ED8] via-blue-600 to-indigo-600 flex items-center justify-center shrink-0 shadow-md shadow-blue-600/30 ring-1 ring-white/70">
                {SELL_NUDGE_MESSAGES[sellNudgeIndex]?.emoji === 'PRO' || !SELL_NUDGE_MESSAGES[sellNudgeIndex]?.emoji ? (
                  <span className="text-[10px] font-black uppercase tracking-wider text-white">PRO</span>
                ) : (
                  <span className="text-base sm:text-lg">{SELL_NUDGE_MESSAGES[sellNudgeIndex]?.emoji}</span>
                )}
              </div>

              {/* Message élégant + CTA */}
              <div className="min-w-0 flex-1">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={sellNudgeIndex}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.2 }}
                    className="text-[11.5px] sm:text-xs font-extrabold text-[#0F172A] leading-snug [text-shadow:0_1px_2px_rgba(255,255,255,0.85)]"
                  >
                    {SELL_NUDGE_MESSAGES[sellNudgeIndex]?.text}
                  </motion.p>
                </AnimatePresence>

                <div className="flex items-center gap-2 mt-1.5">
                  <button
                    type="button"
                    onClick={handleTriggerMerchantSignup}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#1D4ED8] via-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-[10.5px] sm:text-[11px] font-black shadow-sm shadow-blue-600/25 transition active:scale-95 cursor-pointer"
                  >
                    <span>{SELL_NUDGE_MESSAGES[sellNudgeIndex]?.cta || 'Ouvrir ma boutique'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <span className="hidden xs:inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-600/25 text-emerald-800 text-[10px] font-extrabold backdrop-blur-sm">
                    ⚡ Gratuit • 30s
                  </span>
                </div>
              </div>

              {/* Fermeture discrète */}
              <button
                type="button"
                onClick={() => {
                  lastNudgeDismissedAtRef.current = Date.now();
                  setShowSellNudge(false);
                }}
                aria-label="Fermer"
                className="self-start p-1 rounded-full text-slate-600 hover:text-[#0F172A] hover:bg-white/70 transition cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              {/* Barre de progression douce (5.5s avant disparition automatique) */}
              {!isNudgeHovered && (
                <motion.div
                  key={`bar_${sellNudgeIndex}`}
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: 0 }}
                  transition={{ duration: 5.5, ease: 'linear' }}
                  style={{ transformOrigin: 'left' }}
                  className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2.5px] bg-gradient-to-r from-[#1D4ED8] via-blue-500 to-sky-400"
                />
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* BOUTON FLOTTANT RETOUR EN HAUT */}
      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.85, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.85, y: 12 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-5 right-5 z-50 w-11 h-11 rounded-full bg-slate-900 hover:bg-blue-600 text-white shadow-xl flex items-center justify-center transition cursor-pointer"
            title="Retour en haut"
            aria-label="Retour en haut de la Marketplace"
          >
            <ArrowUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MarketDirectory;

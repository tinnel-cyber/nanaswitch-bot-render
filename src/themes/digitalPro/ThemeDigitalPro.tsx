import React, { useState, useMemo, useRef, useEffect, Suspense, lazy } from 'react';
import { 
  ShoppingBag, Search, X, ChevronRight, Check, Star, 
  ShieldCheck, Zap, MessageCircle, ArrowLeft, Laptop, 
  BookOpen, Sparkles, Download, Layers, Play, Eye, 
  Edit3, Trash2, Share2, Plus, Minus, Lock, CheckCircle2,
  Palette, ShoppingCart, Copy, GraduationCap, User, Flame, ArrowRight, Package
} from 'lucide-react';
import { StudentAuthModal } from '../../components/lms/student/StudentAuthModal';
import { getCurrentStudent, navigateToStudentDashboard, fetchStudentDashboardCloud } from '../../services/studentAuthService';
import { fetchStorefrontPlrCourses } from '../../apps/packs/plrApi';
import { StoreThemeProps } from '../../types/theme';
import { ProductGridSkeleton } from '../../components/common/ProductGridSkeleton';
import { StoreProductItem } from '../../components/storeBuilder/types';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';
import { buildPublicShopUrl } from '../../config/domains';
import { AdminSectionEditTrigger } from '../../components/storeBuilder/AdminSectionEditTrigger';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { DigitalWideProductView } from '../../components/storeBuilder/DigitalWideProductView';
import { AdaptiveHeaderEngine } from '../../components/storeBuilder/headers/AdaptiveHeaderEngine';
import { AdaptiveFooterEngine } from '../../components/storeBuilder/footers/AdaptiveFooterEngine';
import { LiveEditable } from '../../components/storeBuilder/LiveEditable';
import { hasExplicitProductFunnel } from '../themeUtils';

const LazyPlrCoursePlayer = lazy(() => import('../../apps/packs/student/PlrCoursePlayer'));
const LazyPlrPackManager = lazy(() => import('../../apps/packs/merchant/PlrPackManager'));


import { SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT } from '../../utils/shopifyPlaceholder';

const DIGITAL_FALLBACK_COVER = SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT;

export const ThemeDigitalPro: React.FC<StoreThemeProps> = (props) => {
  // S'assurer que isAdminPreview est défini (par défaut false si non fourni)
  const isAdminPreview = Boolean(
    props.isAdminPreview ??
    (typeof window !== 'undefined' && ((window as any).isAdminPreview || (window as any).__isAdminPreview)) ??
    false
  );

  const {
    storeConfig,
    storeTheme,
    whiteLabelConfig,
    allProducts,
    filteredProducts,
    categories,
    selectedCategory,
    onSelectCategory,
    searchQuery,
    onSearchChange,
    onClearSearch,
    selectedProduct,
    onSelectProduct,
    onAddToCart,
    onBuyNow,
    getProductWhatsAppUrl,
    isPublicView = false,
    isStoreAdmin,
    isProductEditor,
    canDelete,
    onOpenEditProduct,
    onEditProduct,
    onPreviewFunnel,
    onSelectCustomizerSection,
    onOpenFunnel,
    onRemoveProduct,
    onShareProduct,
    onOpenAddProduct,
    onOpenThemeSelector,
    customConfig,
    cartCount: parentCartCount,
    onOpenCart: parentOpenCart
  } = props;
  // État local pour le tunnel produit (60/40)
  const [tunnelProductState, setTunnelProductState] = useState<StoreProductItem | null>(null);
  const [tunnelQuantity, setTunnelQuantity] = useState<number>(1);
  const [cartCount, setCartCount] = useState<number>(0);
  const activeCartCount = parentCartCount !== undefined ? parentCartCount : cartCount;

  const handleOpenCart = () => {
    playTapBeep();
    if (parentOpenCart) {
      parentOpenCart();
    } else {
      window.dispatchEvent(new CustomEvent('nana:open_cart'));
    }
  };
  const [activeThumbnailIndex, setActiveThumbnailIndex] = useState<number>(0);
  const [copyFunnelToast, setCopyFunnelToast] = useState(false);
  const [isStudentAuthOpen, setIsStudentAuthOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const handleCopyTunnelLink = (prod: StoreProductItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!prod.linkedFunnelId) return;
    playTapBeep();
    const storeSlug = (storeConfig.slug || 'boutique').replace(/^store-/, '');
    const url = buildPublicShopUrl(storeSlug, { funnelSlugOrId: prod.linkedFunnelId });

    try {
      if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    } catch {}
    setCopyFunnelToast(true);
    setTimeout(() => setCopyFunnelToast(false), 2500);
  };

  // Le produit affiché en mode tunnel est soit l'état local, soit le selectedProduct transmis par les props
  const activeTunnel = tunnelProductState || selectedProduct;

  // Synchronisation automatique des cours publiés du Campus Privé & des Packs PLR vers le Thème Digital Pro
  const [publishedCampusProducts, setPublishedCampusProducts] = useState<StoreProductItem[]>([]);
  const [publishedPlrProducts, setPublishedPlrProducts] = useState<StoreProductItem[]>([]);
  const [enrolledCourseIds, setEnrolledCourseIds] = useState<string[]>([]);
  const [activePlrCourseId, setActivePlrCourseId] = useState<string | null>(null);
  const [plrManagerOpen, setPlrManagerOpen] = useState(false);

  const resolvedTenantId = String(
    (storeConfig as any)?.tenantId ||
    (storeConfig as any)?.id ||
    storeConfig?.slug ||
    props.storeSlug ||
    ''
  );
  const canManagePlr = Boolean(isStoreAdmin || !isPublicView || isAdminPreview);

  useEffect(() => {
    let active = true;
    const tenantId = resolvedTenantId;
    const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    fetch(`/api/lms/courses/published${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.success || !Array.isArray(json.products)) return;
        const mapped: StoreProductItem[] = json.products.map((p: any) => ({
          id: p.id,
          name: p.name,
          price: Number(p.price) || 0,
          category: p.category || 'Nos Formations',
          badge: p.badge || 'Campus Privé • Accès à vie',
          stock: 9999,
          rating: 5.0,
          reviewCount: 0,
          salesCount: 0,
          image: p.image || DIGITAL_FALLBACK_COVER,
          description: p.description || '',
          metadata: p.metadata || {
            course_id: p.courseId || String(p.id).replace(/^course_prod_/, ''),
            enrollment_source: 'digital_pro',
            is_campus_course: true
          }
        } as any));
        setPublishedCampusProducts(mapped);
      })
      .catch(() => {});

    // Chargement des formations Packs PLR publiées de la boutique (lecture directe sur le site)
    if (tenantId) {
      fetchStorefrontPlrCourses(tenantId)
        .then((plrList) => {
          if (!active || !Array.isArray(plrList)) return;
          const mappedPlr: StoreProductItem[] = plrList.map((c) => ({
            id: `plr_course_${c.id}`,
            name: c.title,
            price: Number(c.price) || 0,
            category: 'Nos Formations',
            badge:
              c.pricing_model === 'subscription'
                ? `Abonnement • ${c.active_modules_count || 1} dossiers`
                : c.pricing_model === 'free'
                  ? 'Formation Gratuite'
                  : `Espace Cours • ${c.active_modules_count || 1} dossiers`,
            stock: 9999,
            rating: 5.0,
            reviewCount: 0,
            salesCount: 0,
            image: c.thumbnail_url || DIGITAL_FALLBACK_COVER,
            description: c.description || '',
            metadata: {
              plr_course_id: c.id,
              is_plr_course: true,
              plr_kind: 'plr_course_enrollment',
              pricing_model: c.pricing_model,
              billing_interval: c.billing_interval,
              enrollment_source: 'digital_pro_plr',
            },
          } as any));
          setPublishedPlrProducts(mappedPlr);
        })
        .catch(() => {});
    }

    fetchStudentDashboardCloud()
      .then((cloud) => {
        if (active && Array.isArray(cloud?.enrolledCourseIds)) {
          setEnrolledCourseIds(cloud.enrolledCourseIds);
        }
      })
      .catch(() => {});

    return () => { active = false; };
  }, [resolvedTenantId]);

  // Fusion temps réel : produits numériques + formations Packs PLR + cours publiés du Campus Privé (ZÉRO MOCK)
  const displayProducts = useMemo(() => {
    const base = allProducts && allProducts.length > 0
      ? (filteredProducts.length > 0 ? filteredProducts : allProducts)
      : [];

    const seenIds = new Set(base.map((p) => p.id));
    const extraPlr = publishedPlrProducts.filter((cp) => !seenIds.has(cp.id));
    extraPlr.forEach((cp) => seenIds.add(cp.id));
    const extraCampus = publishedCampusProducts.filter((cp) => !seenIds.has(cp.id));
    const merged = [...extraPlr, ...extraCampus, ...base];

    if (merged.length > 0) {
      return merged.map((prod) => {
        const pAny = prod as any;
        const cid = pAny?.metadata?.course_id || (String(prod.id).startsWith('course_prod_') ? String(prod.id).replace(/^course_prod_/, '') : '');
        if (cid && enrolledCourseIds.includes(cid)) {
          return { ...prod, badge: 'Déjà inscrit • Accès Campus' };
        }
        return prod;
      });
    }
    return [];
  }, [allProducts, filteredProducts, publishedPlrProducts, publishedCampusProducts, enrolledCourseIds]);

  // Détermination intelligente du badge dynamique anti-débordement
  const getProductBadge = (prod: StoreProductItem): string => {
    if (prod.badge && prod.badge.trim().length > 0) {
      return prod.badge.trim();
    }
    const cat = (prod.category || '').toLowerCase();
    const title = (prod.name || '').toLowerCase();
    if (cat.includes('formation') || title.includes('formation') || title.includes('cours') || title.includes('masterclass')) {
      return 'Accès à vie';
    }
    if (cat.includes('ebook') || cat.includes('livre') || title.includes('ebook') || title.includes('guide') || title.includes('pdf')) {
      return 'PDF Inclus';
    }
    if (cat.includes('template') || cat.includes('logiciel') || title.includes('pack') || title.includes('template')) {
      return 'Fichiers inclus';
    }
    return 'Téléchargement immédiat';
  };

  const handleOpenTunnel = (prod: StoreProductItem) => {
    playTapBeep();
    if (prod.linkedFunnelId && onOpenFunnel) {
      onOpenFunnel(prod, {} as any);
      return;
    }
    setTunnelQuantity(1);
    setActiveThumbnailIndex(0);
    setTunnelProductState(prod);
    onSelectProduct(prod);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseTunnel = () => {
    playTapBeep();
    setTunnelProductState(null);
    onSelectProduct(null as any);
  };

  // Premier produit mis en avant (Offre Numérique Phare) : uniquement sur un vrai produit du catalogue
  const specialOfferProduct = useMemo(() => {
    if (displayProducts.length === 0) return null;
    if (customConfig?.specialOfferProductId) {
      const picked = displayProducts.find(p => p.id === customConfig.specialOfferProductId);
      if (picked) return picked;
    }
    return displayProducts.find(p => p.originalPrice && p.originalPrice > p.price) || displayProducts[0] || null;
  }, [displayProducts, customConfig?.specialOfferProductId]);

  const handleExecuteBuyNow = (prod: StoreProductItem, qty: number = 1) => {
    playTapBeep();
    const pAny = prod as any;

    // Formations Packs PLR : ouverture directe dans le lecteur intégré (sans quitter la boutique)
    const plrCourseId =
      pAny?.metadata?.plr_course_id ||
      (String(prod.id || '').startsWith('plr_course_') ? String(prod.id).replace(/^plr_course_/, '') : '');
    if (plrCourseId) {
      setActivePlrCourseId(plrCourseId);
      return;
    }

    const linkedCourseId =
      pAny?.metadata?.course_id ||
      (String(prod.id || '').startsWith('course_prod_') ? String(prod.id).replace(/^course_prod_/, '') : '');

    // Si l'étudiant est déjà inscrit à cette formation Campus Privé, accès direct au Tableau de Bord Étudiant
    if (linkedCourseId && enrolledCourseIds.includes(linkedCourseId)) {
      navigateToStudentDashboard();
      return;
    }

    // Sinon on enrichit le produit avec la source 'digital_pro' pour enrôlement Campus ou Double Accès Téléchargement
    const enrichedProd: StoreProductItem = {
      ...prod,
      ...(linkedCourseId
        ? {
            metadata: {
              ...(pAny?.metadata || {}),
              course_id: linkedCourseId,
              enrollment_source: 'digital_pro',
              is_campus_course: true
            }
          }
        : {})
    } as any;
    onBuyNow(enrichedProd, qty);
  };

  const handleFocusSearch = () => {
    playTapBeep();
    if (activeTunnel) handleCloseTunnel();
    const searchEl = document.getElementById('digital-search-bar');
    if (searchEl) {
      searchEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      searchInputRef.current?.focus();
    }
  };

  return (
    <div 
      className="theme-digital-pro min-h-screen w-full bg-[#FFFFFF] text-[#0F172A] flex flex-col font-sans selection:bg-[#0056D2] selection:text-white"
      style={{
        // Variables CSS strictes du Thème Digital Pro
        // @ts-ignore
        '--digital-accent': '#0056D2',
        '--digital-accent-hover': '#0046AB',
        '--digital-bg': '#FFFFFF',
        '--digital-card-bg': '#FFFFFF',
        '--digital-radius': '16px',
        '--digital-shadow': '0 10px 30px -5px rgba(0, 0, 0, 0.05)',
        '--digital-shadow-hover': '0 20px 35px -5px rgba(0, 86, 210, 0.12)',
        '--digital-gray-light': '#F8F9FA'
      }}
    >
      <style>{`
        /* =========================================================================
           DESIGN SYSTEM CONTRAINT (ANTI-ERREUR & ANTI-DÉBORDEMENT)
           La règle absolue : Même avec une mauvaise image et un texte trop long,
           le CSS force un rendu visuel luxueux, digne d'Apple ou de Stripe.
           ========================================================================= */
        .digital-card {
          border-radius: 16px !important;
          background-color: #FFFFFF !important;
          box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.05) !important;
          border: none !important;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1) !important;
        }
        .digital-card:hover {
          box-shadow: 0 20px 35px -5px rgba(0, 86, 210, 0.12) !important;
          transform: translateY(-4px) !important;
        }
        /* 1. Le conteneur de l'image force le carré parfait (Format Facebook / Insta Ads 1080x1080) */
        .product-image-container,
        .digital-img-container {
          width: 100% !important;
          aspect-ratio: 1 / 1 !important; /* Le fameux format carré Facebook Ads */
          overflow: hidden !important;
          border-radius: 12px 12px 0 0 !important; /* Garde l'arrondi premium juste en haut */
          background-color: #F8F9FA !important; /* Fond léger au cas où l'image a un fond transparent */
          position: relative !important;
        }

        /* 2. L'image remplit le conteneur sans se déformer */
        .product-image-container img,
        .digital-img-container img,
        .digital-img-contain {
          width: 100% !important;
          height: 100% !important;
          object-fit: cover !important; /* Essentiel : remplit tout le carré proprement */
          display: block !important;
        }
        .digital-title-clamped {
          display: -webkit-box !important;
          -webkit-line-clamp: 2 !important;
          -webkit-box-orient: vertical !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          line-height: 1.35 !important;
        }
        @keyframes digitalTickerScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .digital-ticker-track {
          display: inline-flex;
          white-space: nowrap;
          animation: digitalTickerScroll 24s linear infinite;
          will-change: transform;
        }
        .digital-ticker-track:hover {
          animation-play-state: paused;
        }
      `}</style>

      {/* MINCE BANDEAU DÉFILANT ÉLÉGANT (Configurable par le marchand) */}
      {(() => {
        const tickerText = String(
          customConfig?.announcementBarText ||
            (storeConfig as any)?.promoTickerText ||
            ''
        ).trim();
        const showTicker = (customConfig?.announcementBarEnabled ?? true) && Boolean(tickerText);
        if (!showTicker && !isAdminPreview && !isStoreAdmin) return null;
        return (
          <div
            className="w-full h-8 overflow-hidden flex items-center relative text-white text-[11px] font-bold tracking-wide"
            style={{ backgroundColor: customConfig?.primaryAccentColor || '#0056D2' }}
          >
            {showTicker ? (
              <div className="digital-ticker-track flex items-center gap-10 px-4">
                {[0, 1, 2, 3].map((i) => (
                  <span key={i} className="inline-flex items-center gap-2 shrink-0">
                    <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                    <span>{tickerText}</span>
                  </span>
                ))}
              </div>
            ) : (
              <div className="w-full px-4 flex items-center justify-center gap-2 text-white/90 text-[11px]">
                <span>Bandeau défilant désactivé</span>
                {(props.onOpenTickerModal || onSelectCustomizerSection) && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      if (props.onOpenTickerModal) props.onOpenTickerModal();
                      else onSelectCustomizerSection?.(1);
                    }}
                    className="underline font-black hover:text-amber-200 cursor-pointer"
                  >
                    + Coller une annonce défilante
                  </button>
                )}
              </div>
            )}
            {showTicker && !isPublicView && (props.onOpenTickerModal || onSelectCustomizerSection) && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  if (props.onOpenTickerModal) props.onOpenTickerModal();
                  else onSelectCustomizerSection?.(1);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded bg-black/30 hover:bg-black/50 text-[10px] font-bold text-white cursor-pointer"
                title="Modifier le bandeau défilant"
              >
                ✏️ Bandeau
              </button>
            )}
          </div>
        );
      })()}

      {/* =========================================================================
          1. NAVIGATION HEADER ADAPTATIF OU ÉPURÉE
         ========================================================================= */}
      {customConfig?.headerStyle && (customConfig.headerStyle as string) !== 'none' ? (
        <div className="relative group">
          <AdminSectionEditTrigger
            label="✏️ Modifier l'En-Tête & Navigation ⚡"
            targetAccordion={1}
            onSelectSection={onSelectCustomizerSection}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
            position="top-right"
          />
          <AdaptiveHeaderEngine
            config={customConfig}
            products={displayProducts}
            categories={categories}
            storeSlug={storeConfig?.slug || storeConfig?.storeName || 'boutique'}
            onOpenFunnel={onOpenFunnel ? ((p: StoreProductItem) => onOpenFunnel(p, {} as any)) : undefined}
            onSelectProduct={handleOpenTunnel}
            onResetToHome={() => {
              if (activeTunnel) handleCloseTunnel();
              if (onSelectCategory) onSelectCategory('Tous');
            }}
            onSelectCategory={onSelectCategory}
            onSearch={onSearchChange}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
          />
        </div>
      ) : (
        <>
          <div className="relative group">
        <AdminSectionEditTrigger
          label="✏️ Modifier l'En-Tête & Navigation ⚡"
          targetAccordion={1}
          onSelectSection={onSelectCustomizerSection}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
          position="top-right"
        />
        <header
          className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md shadow-[0_4px_20px_-4px_rgba(0,0,0,0.03)] transition-all"
          style={customConfig?.headerBgColor ? { backgroundColor: customConfig.headerBgColor } : undefined}
        >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 flex items-center justify-between gap-4">
          
          {/* Logo & Identité du Vendeur */}
          <div 
            onClick={() => {
              if (activeTunnel) handleCloseTunnel();
            }}
            className="flex items-center gap-3 cursor-pointer group"
          >
            {(customConfig?.logoUrl || storeConfig.logoUrl) ? (
              <img 
                src={customConfig?.logoUrl || storeConfig.logoUrl} 
                alt={customConfig?.storeName || storeConfig.storeName} 
                className="h-10 w-auto max-w-[140px] object-contain rounded-xl"
              />
            ) : (
              <div className="flex items-center">
                <span className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
                  {customConfig?.storeName || storeConfig.storeName || 'Nanasore'}
                </span>
                <span className="text-2xl sm:text-3xl font-black text-[#0056D2] leading-none">.</span>
              </div>
            )}
          </div>

          {/* Liens de Navigation Centraux (Boutique, Produits, Nos Formations, Abonnements, Contact) */}
          <nav className="hidden md:flex items-center gap-1.5 lg:gap-2">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                if (activeTunnel) handleCloseTunnel();
                onSelectCategory('Tous');
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                !activeTunnel && (selectedCategory === 'Tous' || !selectedCategory)
                  ? 'bg-[#EBF3FC] text-[#0056D2]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Boutique
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                if (activeTunnel) handleCloseTunnel();
                const gridEl = document.getElementById('digital-products-grid');
                if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all flex items-center gap-1 cursor-pointer"
            >
              <span>Produits</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                if (activeTunnel) handleCloseTunnel();
                onSelectCategory('Nos Formations');
                const gridEl = document.getElementById('digital-products-grid');
                if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth' });
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                !activeTunnel && selectedCategory === 'Nos Formations'
                  ? 'bg-[#EBF3FC] text-[#0056D2]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Nos Formations
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                if (activeTunnel) handleCloseTunnel();
                onSelectCategory('Abonnements');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                !activeTunnel && selectedCategory === 'Abonnements'
                  ? 'bg-[#EBF3FC] text-[#0056D2]'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              Abonnements
            </button>

            {storeConfig.whatsappPhone && (
              <a
                href={`https://wa.me/${storeConfig.whatsappPhone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Bonjour, je souhaite des informations sur votre catalogue digital ${storeConfig.storeName}.`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all flex items-center gap-1.5"
              >
                <span>Contact</span>
              </a>
            )}

            {/* Raccourci Galerie de Thèmes (Connecté au Sélecteur) */}
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onOpenThemeSelector?.();
              }}
              className="px-3.5 py-1.5 rounded-full text-xs font-bold text-[#0056D2] bg-blue-50/70 hover:bg-blue-100/70 transition-all flex items-center gap-1.5 cursor-pointer ml-1"
              title="Changer de thème visuel (Galerie Multi-Layouts)"
            >
              <Palette className="w-3.5 h-3.5 text-[#0056D2]" />
              <span>Thèmes</span>
            </button>
          </nav>

          {/* Actions Droite : Recherche Rapide, Panier & Espace Élève */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleFocusSearch}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-full transition cursor-pointer"
              title="Rechercher"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleOpenCart}
              className="flex items-center gap-1.5 p-2 text-slate-700 hover:bg-slate-100 rounded-full transition cursor-pointer active:scale-95"
              title="Panier"
            >
              <ShoppingCart className="w-4 h-4" />
              <span className="text-xs font-bold text-slate-900">
                {activeCartCount > 99 ? '99+' : activeCartCount}
              </span>
            </button>

            {!isPublicView && isStoreAdmin && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onOpenAddProduct?.();
                }}
                className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold text-xs transition cursor-pointer"
                title="Ajouter un produit digital"
              >
                <Plus className="w-3.5 h-3.5 text-[#0056D2]" />
                <span>Nouveau produit</span>
              </button>
            )}

            {canManagePlr && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setPlrManagerOpen(true);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#1E3A8A] hover:bg-[#1D4ED8] text-white font-bold text-xs shadow-xs transition cursor-pointer"
                title="Installer un Pack de Formation PLR, activer vos dossiers et publier vos cours"
              >
                <Package className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Packs PLR</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                const student = getCurrentStudent();
                if (student) {
                  navigateToStudentDashboard();
                } else {
                  setIsStudentAuthOpen(true);
                }
              }}
              className="bg-[#0056D2] hover:bg-[#0046AB] text-white font-bold text-xs px-4 py-2 rounded-xl transition shadow-sm hover:shadow active:scale-95 flex items-center gap-2 cursor-pointer"
              title="Accéder à mon espace étudiant & formations"
            >
              <GraduationCap className="w-3.5 h-3.5 text-white" />
              <span className="hidden sm:inline">Se connecter / Espace Élève</span>
              <span className="sm:hidden">Espace Élève</span>
            </button>
          </div>
        </div>
      </header>
      </div>
      </>
      )}

      {/* =========================================================================
          VUE 1 : PAGE DÉTAIL PRODUIT & TUNNEL DE VENTE 60/40 (SI PRODUIT SÉLECTIONNÉ)
         ========================================================================= */}
      {activeTunnel ? (
        <DigitalWideProductView
          product={activeTunnel}
          allProducts={displayProducts}
          categories={categories}
          storeName={storeConfig.storeName || 'Nanasore'}
          whatsappPhone={storeConfig.whatsappPhone || ''}
          onBack={handleCloseTunnel}
          onSelectProduct={(prod) => {
            handleOpenTunnel(prod);
          }}
          onAddToCart={(prod, qty) => {
            playValidationBeep();
            setCartCount(prev => prev + (qty || 1));
            onAddToCart(prod, qty || 1);
          }}
          onBuyNow={(prod, qty) => {
            handleExecuteBuyNow(prod, qty);
          }}
          isPublicView={isPublicView}
          isAdminPreview={isAdminPreview}
        />
      ) : (

        /* =========================================================================
            VUE 2 : PAGE D'ACCUEIL & CATALOGUE COMPACT (PRODUITS DÈS LE 1ER ÉCRAN)
           ========================================================================= */
        <main className="flex-1 w-full flex flex-col space-y-6 pb-8">

          {/* -----------------------------------------------------------------------
              2. HERO COMPACT + PROMO DU 1ER VRAI PRODUIT (SANS MOCKUP FLOTTANT)
             ----------------------------------------------------------------------- */}
          <section
            className="w-full relative overflow-hidden py-5 sm:py-7 px-4 sm:px-6 lg:px-8 border-b border-slate-100 group"
            style={{
              background: 'radial-gradient(circle at 80% 25%, #F0F7FF 0%, #FFFFFF 70%)'
            }}
          >
            <AdminSectionEditTrigger
              label="✏️ Personnaliser le Hero (Titre & Textes) ⚡"
              targetAccordion={2}
              onSelectSection={onSelectCustomizerSection}
              isPublicView={isPublicView}
              isAdminPreview={isAdminPreview}
              position="top-right"
            />
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center">

              {/* Colonne Gauche : Titre dégradé animé + Recherche compacte */}
              <div className={`${specialOfferProduct ? 'lg:col-span-6' : 'lg:col-span-12 max-w-3xl'} space-y-3.5 text-left`}>
                <LiveEditable
                  label="Titre Principal Hero"
                  field="heroTitle"
                  value={customConfig?.heroTitle || (storeConfig.welcomeText && storeConfig.welcomeText.length > 5 ? storeConfig.welcomeText : (customConfig?.storeName || storeConfig.storeName || 'Nos Ressources & Formations'))}
                  targetAccordion={2}
                  isAdminPreview={isAdminPreview}
                >
                  <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#0F172A] tracking-tight leading-[1.15]">
                    {customConfig?.heroTitle ||
                      (storeConfig.welcomeText && storeConfig.welcomeText.length > 5
                        ? storeConfig.welcomeText
                        : (customConfig?.storeName || storeConfig.storeName || 'Nos Ressources & Formations'))}
                  </h1>
                </LiveEditable>

                {customConfig?.heroDescription && (
                  <LiveEditable
                    label="Description Hero"
                    field="heroDescription"
                    value={customConfig.heroDescription}
                    type="textarea"
                    targetAccordion={2}
                    isAdminPreview={isAdminPreview}
                  >
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-xl">
                      {customConfig.heroDescription}
                    </p>
                  </LiveEditable>
                )}

                {/* Barre de Recherche compacte */}
                <div
                  id="digital-search-bar"
                  className="p-1.5 rounded-2xl bg-white border border-slate-200/80 flex items-center gap-2 max-w-xl shadow-xs"
                >
                  <div className="relative flex-1 flex items-center pl-2.5">
                    <Search className="w-4 h-4 text-slate-400 shrink-0" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchQuery}
                      onChange={(e) => onSearchChange(e.target.value)}
                      placeholder="Rechercher une formation, un e-book..."
                      className="w-full bg-transparent border-none py-2 px-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={onClearSearch}
                        className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                        title="Effacer la recherche"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      const gridEl = document.getElementById('digital-products-grid');
                      if (gridEl) gridEl.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="bg-[#0056D2] hover:bg-[#0046AB] text-white font-bold text-xs px-4 py-2.5 rounded-xl transition cursor-pointer shrink-0"
                  >
                    Explorer
                  </button>
                </div>
              </div>

              {/* Colonne Droite : UNIQUEMENT la promo du 1er vrai produit du catalogue (zéro mock flottant) */}
              {specialOfferProduct && (
                <div className="lg:col-span-6">
                  <div className="rounded-2xl border border-blue-200/80 bg-white/95 p-3.5 sm:p-4 flex flex-col sm:flex-row items-center gap-4 shadow-md hover:shadow-lg transition">
                    <div
                      onClick={() => handleOpenTunnel(specialOfferProduct)}
                      className="w-full sm:w-28 h-40 sm:h-28 rounded-xl bg-slate-100 overflow-hidden shrink-0 cursor-pointer"
                    >
                      <img
                        src={specialOfferProduct.image || DIGITAL_FALLBACK_COVER}
                        alt={specialOfferProduct.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = DIGITAL_FALLBACK_COVER;
                        }}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 w-full space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0056D2] font-black text-[10px] uppercase tracking-wider inline-flex items-center gap-1">
                          <Flame className="w-3 h-3 fill-blue-500 text-blue-500" />
                          <span>À la une</span>
                        </span>
                        {specialOfferProduct.originalPrice && specialOfferProduct.originalPrice > specialOfferProduct.price && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-black text-[10px]">
                            -{Math.round(((specialOfferProduct.originalPrice - specialOfferProduct.price) / specialOfferProduct.originalPrice) * 100)}%
                          </span>
                        )}
                      </div>
                      <h3
                        onClick={() => handleOpenTunnel(specialOfferProduct)}
                        className="text-sm sm:text-base font-black text-[#0F172A] leading-snug line-clamp-2 cursor-pointer hover:text-[#0056D2] transition"
                      >
                        {specialOfferProduct.name}
                      </h3>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="flex items-baseline gap-2">
                          <span className="text-lg sm:text-xl font-black text-[#0056D2]">
                            {formatCFA(specialOfferProduct.price)}
                          </span>
                          {specialOfferProduct.originalPrice && specialOfferProduct.originalPrice > specialOfferProduct.price && (
                            <span className="text-[11px] text-slate-400 line-through">
                              {formatCFA(specialOfferProduct.originalPrice)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenTunnel(specialOfferProduct)}
                            className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition cursor-pointer"
                          >
                            Voir
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExecuteBuyNow(specialOfferProduct, 1)}
                            className="px-3.5 py-2 rounded-xl bg-[#0056D2] hover:bg-[#0046AB] text-white font-bold text-xs transition cursor-pointer shadow-xs"
                          >
                            Acheter
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </section>

          {/* -----------------------------------------------------------------------
              3. LES VRAIES AFFICHES PRODUITS (REMONTÉES IMMÉDIATEMENT SOUS LE HERO)
             ----------------------------------------------------------------------- */}
          <section id="digital-products-grid" className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 space-y-5 relative group">
            <AdminSectionEditTrigger
              label="✏️ Modifier la Grille & Titres ⚡"
              targetAccordion={3}
              onSelectSection={onSelectCustomizerSection}
              isPublicView={isPublicView}
              isAdminPreview={isAdminPreview}
              position="top-right"
            />
            
            {/* En-tête de section avec Titre et Filtres par Catégories */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
                  {customConfig?.catalogTitle || "Catalogue & Formations"}
                </h2>
                {customConfig?.catalogSubtitle && (
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    {customConfig.catalogSubtitle}
                  </p>
                )}
              </div>

              {/* Pilules de Filtrage */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onSelectCategory('Tous');
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                    selectedCategory === 'Tous' || !selectedCategory
                      ? 'bg-[#0056D2] text-white shadow-sm'
                      : 'bg-[#F8F9FA] text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tous ({displayProducts.length})
                </button>

                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      onSelectCategory(cat);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-[#0056D2] text-white shadow-sm'
                        : 'bg-[#F8F9FA] text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Grille de Produits Réels (ZÉRO MOCK) */}
            {isPublicView && props.isLoadingProducts && displayProducts.length === 0 ? (
              <ProductGridSkeleton count={4} />
            ) : displayProducts.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center space-y-3">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-200/70 text-slate-500 flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-800">
                  Aucun produit numérique ou formation publié pour le moment
                </p>
                {!isPublicView && onOpenAddProduct && (
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      onOpenAddProduct();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0056D2] hover:bg-[#0046AB] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Publier mon premier produit</span>
                  </button>
                )}
              </div>
            ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {displayProducts.map((prod, idx) => {
                const badgeText = getProductBadge(prod);

                return (
                  <article
                    key={`${prod.id}-${idx}`}
                    className="digital-card overflow-hidden rounded-2xl flex flex-col justify-between group cursor-pointer bg-white border border-slate-100/80 hover:border-blue-500/20 shadow-sm hover:shadow-xl transition-all relative"
                    onClick={() => handleOpenTunnel(prod)}
                  >
                    <AdminProductQuickBar
                      product={prod}
                      isPublicView={isPublicView}
                      isAdminPreview={isAdminPreview}
                      storeSlug={storeConfig.slug || storeConfig.storeName}
                      onEditProduct={onEditProduct || ((p, opts) => onOpenEditProduct?.(p))}
                      onPreviewFunnel={onPreviewFunnel}
                    />
                    <div>
                      {/* 1. Conteneur d'Image Strict Carré 1:1 (Facebook/Insta Ads 1080x1080) */}
                      <div className="product-image-container relative">
                        <img
                          src={prod.image || DIGITAL_FALLBACK_COVER}
                          alt={prod.name}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = DIGITAL_FALLBACK_COVER;
                          }}
                          className="transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />

                        {/* Badges Dynamiques en absolute en haut à droite (fond beige clair, texte noir) */}
                        <div className="absolute top-2.5 right-2.5 z-10 pointer-events-none">
                          <span className="bg-[#FFFBEB] text-[#0F172A] text-[10px] sm:text-[11px] font-extrabold px-3 py-1 rounded-full shadow-sm tracking-tight border border-amber-200/50">
                            {badgeText}
                          </span>
                        </div>

                        {/* Actions commerçant discrètes en hover (si connecté admin) */}
                        {!isPublicView && isProductEditor && (
                          <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                playTapBeep();
                                onOpenEditProduct?.(prod);
                              }}
                              className="p-1.5 rounded-lg bg-white/90 text-slate-700 hover:text-[#0056D2] shadow-sm cursor-pointer"
                              title="Modifier ce produit"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            {canDelete && onRemoveProduct && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  playTapBeep();
                                  onRemoveProduct(prod.id, prod.name, e);
                                }}
                                className="p-1.5 rounded-lg bg-white/90 text-slate-700 hover:text-rose-600 shadow-sm cursor-pointer"
                                title="Supprimer ce produit"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Titre Anti-débordement (Bridé strictement à 2 lignes avec line-clamp) */}
                      <div className="p-3.5 sm:p-4 pb-1">
                        <h3 
                          className="digital-title-clamped font-extrabold text-sm sm:text-base text-[#0F172A] group-hover:text-[#0056D2] transition-colors leading-snug"
                          title={prod.name}
                        >
                          {prod.name}
                        </h3>
                      </div>
                    </div>

                    {/* Footer de la Carte : Prix en gras à gauche, 2 boutons à droite (Sans bordure dure) */}
                    <div className="p-3.5 sm:p-4 pt-1 flex items-end justify-between gap-2">
                      {/* Prix à Gauche */}
                      <div>
                        <div className="text-[10px] font-medium text-slate-400 uppercase tracking-wider">
                          Prix
                        </div>
                        <div className="font-extrabold text-base sm:text-lg text-[#0F172A] tracking-tight">
                          {formatCFA(prod.price)}
                        </div>
                      </div>

                      {/* Boutons d'Action Digital : Acheter en priorité (+ Tunnel optionnel) */}
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {hasExplicitProductFunnel(prod) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenTunnel(prod);
                            }}
                            className="px-2.5 py-1.5 rounded-xl border border-[#0056D2] text-[#0056D2] hover:bg-[#F0F7FF] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                            title="Voir le tunnel de vente complet"
                          >
                            Voir tunnel
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playValidationBeep();
                            handleExecuteBuyNow(prod, 1);
                          }}
                          className="px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#0056D2] hover:bg-[#0046AB] text-white text-[11px] sm:text-xs font-extrabold shadow-sm hover:shadow transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1.5 whitespace-nowrap"
                          title="Acheter ce produit digital"
                        >
                          <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                          <span>Acheter</span>
                        </button>
                      </div>
                    </div>

                  </article>
                );
              })}
            </div>
            )}

          </section>

          {/* -----------------------------------------------------------------------
              4. LA BARRE DE RÉASSURANCE UNIVERSELLE
              Intègre une barre discrète avec un fond gris ultra-clair (#F8F9FA).
              Texte centré avec icônes :
              ⚡ Accès instantané après paiement • 🔒 Paiement 100% Sécurisé Mobile Money & Cartes • 💬 Assistance 24/7 via WhatsApp
             ----------------------------------------------------------------------- */}
          <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pb-10 relative group">
            <AdminSectionEditTrigger
              label="✏️ Modifier la Réassurance & Garanties ⚡"
              targetAccordion={4}
              onSelectSection={onSelectCustomizerSection}
              isPublicView={isPublicView}
              isAdminPreview={isAdminPreview}
              position="top-right"
            />
            <div className="p-4 sm:p-5 rounded-2xl bg-[#F8F9FA] text-center shadow-xs">
              <p className="text-xs sm:text-sm font-semibold text-slate-700 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
                <span className="flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                  {customConfig?.reassurance1Title || 'Accès instantané après paiement'}
                </span>
                <span className="text-slate-300 hidden sm:inline">•</span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  {customConfig?.reassurance2Title || 'Paiement 100% Sécurisé Mobile Money & Cartes'}
                </span>
                <span className="text-slate-300 hidden sm:inline">•</span>
                <span className="flex items-center gap-1.5">
                  <MessageCircle className="w-4 h-4 text-[#0056D2]" />
                  {customConfig?.reassurance3Title || 'Assistance 24/7 via WhatsApp'}
                </span>
              </p>
            </div>
          </section>

        </main>
      )}

      {/* =========================================================================
          FOOTER ADAPTATIF OU DISCRET & SÉCURITÉ DE MARQUE
         ========================================================================= */}
      {customConfig?.footerStyle && (customConfig.footerStyle as string) !== 'none' ? (
        <div className="relative group/footer-section">
          <AdminSectionEditTrigger
            label="✏️ Modifier le Footer & Coordonnées ⚡"
            targetAccordion={5}
            onSelectSection={onSelectCustomizerSection}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
            position="top-right"
          />
          <AdaptiveFooterEngine
            config={customConfig}
            products={displayProducts}
            storeSlug={storeConfig?.slug || storeConfig?.storeName || 'boutique'}
            categories={categories}
            onOpenFunnel={onOpenFunnel ? ((p: StoreProductItem) => onOpenFunnel(p, {} as any)) : undefined}
            onSelectProduct={handleOpenTunnel}
            onResetToHome={() => {
              if (activeTunnel) handleCloseTunnel();
              if (onSelectCategory) onSelectCategory('Tous');
            }}
            onSelectCategory={onSelectCategory}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
          />
        </div>
      ) : (
        <footer className="w-full bg-[#FFFFFF] border-t border-slate-100 py-6 px-4 text-center text-xs text-slate-400 relative group">
          <AdminSectionEditTrigger
            label="✏️ Modifier le Footer & Coordonnées ⚡"
            targetAccordion={5}
            onSelectSection={onSelectCustomizerSection}
            isPublicView={isPublicView}
            isAdminPreview={isAdminPreview}
            position="top-right"
          />
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              {customConfig?.copyrightText || `© ${new Date().getFullYear()} ${customConfig?.storeName || storeConfig.storeName || 'Nanasore'}. Tous droits réservés.`}
            </div>
            <div className="flex items-center gap-4 text-slate-500 font-medium">
              <span>{customConfig?.storeTagline || 'Formations & E-learning'}</span>
              <span>•</span>
              <span>{customConfig?.footerAddress || 'Produits Numériques'}</span>
              <span>•</span>
              <span>{customConfig?.footerAboutText || 'Propulsé par Sebpay & NaNa'}</span>
            </div>
          </div>
        </footer>
      )}

      {/* Modal d'Authentification Élève (Connexion & Inscription) */}
      <StudentAuthModal
        isOpen={isStudentAuthOpen}
        onClose={() => setIsStudentAuthOpen(false)}
      />

      {/* Bouton rapide Marchand : Studio Packs PLR (mode édition, aperçu ou marchand connecté) */}
      {canManagePlr && (
        <button
          type="button"
          onClick={() => setPlrManagerOpen(true)}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#1E3A8A] px-4 py-3 text-xs font-bold text-white shadow-lg hover:bg-[#1D4ED8] cursor-pointer"
        >
          <Package className="h-4 w-4" /> Studio Packs PLR
        </button>
      )}

      {/* Espace de Lecture Pro intégré directement dans la boutique (Bleu Royal & Blanc Cassé) */}
      {activePlrCourseId && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#F8F6F1] text-sm font-semibold text-[#1E3A8A]">
              Ouverture de votre espace de lecture...
            </div>
          }
        >
          <LazyPlrCoursePlayer
            courseId={activePlrCourseId}
            storeName={customConfig?.storeName || storeConfig.storeName}
            storeLogoUrl={customConfig?.logoUrl || storeConfig.logoUrl}
            onClose={() => setActivePlrCourseId(null)}
            onRequestPurchase={(cid) => {
              const found = publishedPlrProducts.find((p: any) => p?.metadata?.plr_course_id === cid);
              setActivePlrCourseId(null);
              if (found) onBuyNow(found, 1);
            }}
          />
        </Suspense>
      )}

      {/* Studio Marchand & Gérant Délégué : installation 1 clic, activation dossier par dossier, vidéos Copy-on-Write */}
      {plrManagerOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-[#F8F6F1]">
          <Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center text-sm font-semibold text-[#1E3A8A]">
                Chargement du Studio Packs...
              </div>
            }
          >
            <LazyPlrPackManager
              tenantId={String((storeConfig as any)?.tenantId || (storeConfig as any)?.id || '')}
              storeSlug={storeConfig?.slug || props.storeSlug}
              storeName={customConfig?.storeName || storeConfig.storeName}
              storeLogoUrl={customConfig?.logoUrl || storeConfig.logoUrl}
              onPreviewCourse={(cid) => {
                setPlrManagerOpen(false);
                setActivePlrCourseId(cid);
              }}
              onClose={() => setPlrManagerOpen(false)}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
};

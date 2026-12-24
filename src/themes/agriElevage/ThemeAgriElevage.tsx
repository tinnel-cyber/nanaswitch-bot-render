import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  Phone,
  MessageCircle,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Play,
  X,
  Sprout,
  Truck,
  Users,
  Info,
  Volume2,
  Package,
} from 'lucide-react';
import { StoreThemeProps, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep } from '../../utils/audio';
import {
  SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT,
  SHOPIFY_BANNER_PLACEHOLDER_LIGHT,
} from '../../utils/shopifyPlaceholder';
import { parseCatalogMediaUrl, ParsedCatalogMedia } from '../../utils/socialVideoEmbed';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { WhatsAppQuickOrderModal } from '../../components/common/WhatsAppQuickOrderModal';
import { StoreTrustBar } from '../../components/common/StoreTrustBar';
import { ZoomableProductImage } from '../../components/common/ZoomableProductImage';
import { MarketplaceAutoPlayVideo } from '../../components/directory/MarketplaceAutoPlayVideo';
import { StoreInfoModal } from '../../components/common/StoreInfoModal';
import { MerchantOtherProductsMarquee } from '../../components/common/MerchantOtherProductsMarquee';
import { BuyerLiveCallButton } from '../../components/live/BuyerLiveCallButton';
import {
  AdaptiveProductRichText,
  getSmartRichDescription,
} from '../../apps/studio/components/storeBuilder/AdaptiveProductRichText';

/**
 * Thème Production : Terre & Récolte Pro (Agriculture & Élevage)
 * - Zéro mock / zéro donnée factice : 100 % alimenté par les vrais produits & infos de la boutique
 * - Placeholders gris neutres (style Shopify) lorsque les visuels ne sont pas encore téléversés
 * - Palette signature : Vert Forêt (#0B2E22), Or Récolte (#C88A2E), Crème (#FAF7F2), Terre (#E6DFD3)
 * - Devis Escrow (Séquestre gros & bétail), commande WhatsApp, panier direct et Voir Direct réel (conditionné au toggle marchand hasLiveDemo)
 */
export const ThemeAgriElevage: React.FC<StoreThemeProps> = ({
  storeSlug,
  storeConfig,
  customConfig,
  allProducts,
  filteredProducts,
  isLoadingProducts,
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
  cartCount = 0,
  onOpenCart,
  isPublicView,
  isStoreAdmin,
  isProductEditor,
  isAdminPreview,
  onEditProduct,
  onPreviewFunnel,
  onOpenAddProduct,
  onToggleLiveDemo,
  onRemoveProduct,
  onShareProduct,
  whiteLabelConfig,
}) => {
  const [activeProduct, setActiveProduct] = useState<StoreProductItem | null>(() => selectedProduct || null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [waModalProduct, setWaModalProduct] = useState<StoreProductItem | null>(null);
  const [isStoreInfoOpen, setIsStoreInfoOpen] = useState(false);
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);

  // Modale Devis Escrow (Séquestre Gros & Bétail)
  const [escrowProduct, setEscrowProduct] = useState<StoreProductItem | null>(null);
  const [escrowQty, setEscrowQty] = useState(1);
  const [escrowDeliveryMode, setEscrowDeliveryMode] = useState<'pickup' | 'delivery'>('pickup');
  const [escrowBuyerNote, setEscrowBuyerNote] = useState('');

  // Modale lecture vidéo produit au clic (jamais d'autoplay au scroll)
  const [videoModalProduct, setVideoModalProduct] = useState<{
    title: string;
    media: ParsedCatalogMedia;
  } | null>(null);

  useEffect(() => {
    if (selectedProduct) {
      setActiveProduct(selectedProduct);
      setActiveImageIdx(0);
      setDetailQty(1);
    }
  }, [selectedProduct?.id]);

  const displayStoreName =
    customConfig?.storeName ||
    storeConfig?.storeName ||
    (storeConfig as any)?.name ||
    'Exploitation Agricole & Élevage';

  const logoUrl = customConfig?.logoUrl || storeConfig?.logoUrl || '';
  const heroBannerUrl =
    (customConfig as any)?.heroBannerImageUrl ||
    (storeConfig as any)?.bannerImage ||
    '';
  const voiceNoteUrl =
    (customConfig as any)?.voiceNoteUrl ||
    (storeConfig as any)?.voiceNoteUrl ||
    '';

  const locationLabel =
    customConfig?.storeLocationText ||
    [
      (customConfig as any)?.city || (storeConfig as any)?.city || '',
      (customConfig as any)?.country || (storeConfig as any)?.country || '',
    ]
      .filter(Boolean)
      .join(', ');

  const whatsappPhone = String(
    customConfig?.whatsappNumber || storeConfig?.whatsappPhone || ''
  ).trim();
  const cleanPhoneDigits = whatsappPhone.replace(/[^0-9]/g, '');

  const tagline =
    customConfig?.heroDescription ||
    customConfig?.heroSubtitle ||
    storeConfig?.welcomeText ||
    'Production directe • Inspection Voir Direct • Paiement Séquestre Escrow';

  const heroBadgeText =
    customConfig?.heroBadgeText || 'Devis Escrow & Vente Directe';
  const heroTitleText = customConfig?.heroTitle || displayStoreName;
  const heroCtaLabel = customConfig?.heroCtaText || 'Explorer les lots';

  const agriHeroSlides = useMemo(() => {
    const configured = Array.isArray(customConfig?.heroSlides) ? customConfig.heroSlides.slice(0, 3) : [];
    return [0, 1, 2].map((i) => {
      const s: any = configured[i] || {};
      if (i === 0) {
        return {
          image: heroBannerUrl || s.image || '',
          badge: customConfig?.heroBadgeText || customConfig?.heroSubtitle || s.badge || 'Devis Escrow & Vente Directe',
          title: customConfig?.heroTitle || s.title || displayStoreName,
          subtitle: customConfig?.heroDescription || customConfig?.heroSubtitle || s.subtitle || storeConfig?.welcomeText || 'Production directe • Inspection Voir Direct • Paiement Séquestre Escrow',
          ctaText: customConfig?.heroCtaText || s.ctaText || 'Explorer les lots',
        };
      }
      return {
        image: s.image || '',
        badge: s.badge || '',
        title: s.title || '',
        subtitle: s.subtitle || '',
        ctaText: s.ctaText || '',
      };
    }).filter((s) => s.image || s.badge || s.title || s.subtitle || s.ctaText);
  }, [
    customConfig?.heroSlides,
    customConfig?.heroBadgeText,
    customConfig?.heroSubtitle,
    customConfig?.heroTitle,
    customConfig?.heroDescription,
    customConfig?.heroCtaText,
    heroBannerUrl,
    displayStoreName,
    storeConfig?.welcomeText,
  ]);

  const safeHeroSlideIndex = agriHeroSlides.length > 0 ? heroSlideIndex % agriHeroSlides.length : 0;
  const activeHeroSlide = agriHeroSlides[safeHeroSlideIndex] || {
    image: heroBannerUrl,
    badge: heroBadgeText,
    title: heroTitleText,
    subtitle: tagline,
    ctaText: heroCtaLabel,
  };

  useEffect(() => {
    if (agriHeroSlides.length <= 1) {
      setHeroSlideIndex(0);
      return;
    }
    const timer = setInterval(() => {
      setHeroSlideIndex((prev) => (prev + 1) % agriHeroSlides.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [agriHeroSlides.length]);

  const storeOwnerId =
    (storeConfig as any)?.ownerId ||
    (storeConfig as any)?.tenantId ||
    (storeConfig as any)?.id ||
    storeSlug ||
    '';

  const displayList = useMemo(() => {
    return (filteredProducts && filteredProducts.length > 0 ? filteredProducts : allProducts) || [];
  }, [filteredProducts, allProducts]);

  // Produits ayant réellement le toggle Voir Direct activé par le producteur
  const liveReadyProduct = useMemo(() => {
    return (allProducts || []).find((p) => Boolean((p as any)?.hasLiveDemo)) || null;
  }, [allProducts]);

  const effectiveCategories = useMemo(() => {
    const set = new Set<string>(['Tout']);
    (categories || []).forEach((c) => {
      if (c && c !== 'Tous' && c !== 'Toutes' && c !== 'Tout') set.add(c);
    });
    (allProducts || []).forEach((p) => {
      if (p.category && p.category.trim()) set.add(p.category.trim());
    });
    return Array.from(set);
  }, [categories, allProducts]);

  const openDetail = (prod: StoreProductItem) => {
    playTapBeep();
    setActiveProduct(prod);
    setActiveImageIdx(0);
    setDetailQty(1);
    if (onSelectProduct) onSelectProduct(prod);
  };

  const openEscrowQuote = (prod: StoreProductItem, qty = 1) => {
    playTapBeep();
    setEscrowProduct(prod);
    setEscrowQty(Math.max(1, qty));
    setEscrowDeliveryMode('pickup');
    setEscrowBuyerNote('');
  };

  const getProductPrimaryImage = (prod: StoreProductItem): string => {
    const raw = prod as any;
    const candidate = String(raw.image || raw.photoUrl || raw.secondaryImage || '').trim();
    if (!candidate || candidate.includes('unsplash.com')) {
      return SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT;
    }
    return candidate;
  };

  const getProductVideoMedia = (prod: StoreProductItem): ParsedCatalogMedia | null => {
    const raw = prod as any;
    const candidates: string[] = [];
    if (typeof raw.videoUrl === 'string' && raw.videoUrl.trim()) candidates.push(raw.videoUrl.trim());
    if (Array.isArray(raw.mediaSlides)) {
      raw.mediaSlides.forEach((s: any) => {
        if (s && s.type === 'video' && (s.url || s.src)) candidates.push(String(s.url || s.src));
      });
    }
    for (const url of candidates) {
      const parsed = parseCatalogMediaUrl(url, 'video');
      if (parsed.type === 'video') return parsed;
    }
    return null;
  };

  const activeMedia = useMemo<ParsedCatalogMedia[]>(() => {
    if (!activeProduct) return [];
    const list: ParsedCatalogMedia[] = [];
    const seen = new Set<string>();
    const pushItem = (u: any, forcedType?: 'image' | 'video') => {
      if (typeof u !== 'string') return;
      const clean = u.trim();
      if (!clean || seen.has(clean) || clean.includes('unsplash.com')) return;
      seen.add(clean);
      list.push(parseCatalogMediaUrl(clean, forcedType));
    };
    const raw = activeProduct as any;
    pushItem(raw.image, 'image');
    pushItem(raw.secondaryImage, 'image');
    if (typeof raw.videoUrl === 'string') pushItem(raw.videoUrl, 'video');
    if (Array.isArray(raw.mediaSlides)) {
      raw.mediaSlides.forEach((slide: any) => {
        if (!slide) return;
        if (typeof slide === 'string') pushItem(slide);
        else pushItem(slide.url || slide.imageUrl || slide.src, slide.type === 'video' ? 'video' : undefined);
      });
    }
    [raw.images, raw.gallery, raw.additionalImages, raw.galleryImages].forEach((arr) => {
      if (Array.isArray(arr)) {
        arr.forEach((item: any) => {
          if (typeof item === 'string') pushItem(item);
          else if (item && typeof item === 'object') {
            pushItem(item.url || item.imageUrl || item.src, item.type === 'video' ? 'video' : undefined);
          }
        });
      }
    });
    return list.length > 0 ? list : [parseCatalogMediaUrl(SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT, 'image')];
  }, [activeProduct]);

  const handleConfirmEscrowQuote = () => {
    if (!escrowProduct) return;
    playTapBeep();
    const unitPrice = Number(escrowProduct.price || 0);
    const total = unitPrice * escrowQty;
    const modeLabel = escrowDeliveryMode === 'pickup' ? 'Retrait sur exploitation' : 'Livraison / Transport convenu';

    if (cleanPhoneDigits) {
      const msg = [
        `Bonjour ${displayStoreName},`,
        `Je souhaite initier un Devis Escrow (Séquestre) sur Nanasore :`,
        `• Lot : ${escrowProduct.name}`,
        `• Quantité : ${escrowQty}`,
        `• Prix estimé : ${formatCFA(total)}`,
        `• Réception : ${modeLabel}`,
        escrowBuyerNote.trim() ? `• Précisions : ${escrowBuyerNote.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      window.open(`https://wa.me/${cleanPhoneDigits}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    } else {
      onBuyNow(escrowProduct, escrowQty);
    }
    setEscrowProduct(null);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#16221D] flex flex-col">
      {/* ===================================================================== */}
      {/* STICKY GLASSMORPHISM HEADER */}
      {/* ===================================================================== */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#E6DFD3]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2.5">
          {/* Identité Exploitation / Coopérative */}
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={displayStoreName}
                className="w-10 h-10 rounded-2xl object-cover border border-[#E6DFD3] bg-slate-100 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-2xl bg-[#0B2E22] text-[#E3A84B] flex items-center justify-center shadow-sm shrink-0">
                <Sprout className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-serif font-bold text-sm sm:text-lg text-[#0B2E22] truncate leading-tight">
                  {displayStoreName}
                </h1>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              </div>
              <p className="text-[11px] text-slate-500 font-medium truncate">
                {[customConfig?.storeTagline, locationLabel].filter(Boolean).join(' • ') ||
                  locationLabel ||
                  'Terre & Récolte Pro • Nanasore'}
              </p>
            </div>
          </div>

          {/* Barre de recherche Desktop */}
          <div className="hidden md:flex flex-1 max-w-sm relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher un lot, une récolte, du bétail..."
              className="w-full pl-9 pr-8 py-2 rounded-full bg-white border border-[#E6DFD3] focus:border-[#0B2E22] text-xs text-slate-900 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Actions Droite */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Escrow Garanti</span>
            </div>

            <button
              type="button"
              onClick={() => setIsStoreInfoOpen(true)}
              className="p-2 rounded-full bg-white border border-[#E6DFD3] text-[#0B2E22] hover:bg-[#F1EBE0] transition cursor-pointer"
              title="Informations sur la boutique"
            >
              <Info className="w-4 h-4" />
            </button>

            {onOpenCart && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onOpenCart();
                }}
                className="relative p-2.5 rounded-full bg-[#0B2E22] hover:bg-[#144736] text-white transition cursor-pointer"
                title="Voir le panier"
              >
                <ShoppingBag className="w-4 h-4" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C88A2E] text-[#071F17] text-[10px] font-black flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* HERO BANNER SOBRE & AUTHENTIQUE (0 MOCK, PLACEHOLDER GRIS SI VIDE) */}
      {/* ===================================================================== */}
      <section className="relative bg-[#0B2E22] text-white overflow-hidden">
        <div className="absolute inset-0 nana-agri-hero-pattern opacity-70 pointer-events-none" />
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#C88A2E]/20 blur-3xl pointer-events-none nana-hero-float" />
        <div
          className="absolute -bottom-32 -left-24 w-80 h-80 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none nana-hero-float"
          style={{ animationDelay: '2.2s' }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
            {/* Colonne Gauche : Identité réelle */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                {locationLabel && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#E3A84B] text-xs font-semibold">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{locationLabel}</span>
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{activeHeroSlide.badge || heroBadgeText}</span>
                </span>
              </div>

              <h2 className="nana-hero-title font-serif text-2xl sm:text-4xl font-bold leading-tight tracking-tight">
                {activeHeroSlide.title || heroTitleText}
              </h2>

              <p className="text-sm sm:text-base text-emerald-100/90 max-w-2xl leading-relaxed">
                {activeHeroSlide.subtitle || tagline}
              </p>

              {customConfig?.heroPriceHighlight && (
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-[#E3A84B]">
                  <Package className="w-3.5 h-3.5" />
                  <span>{customConfig.heroPriceHighlight}</span>
                </p>
              )}

              {/* Actions Hero */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href="#catalogue-agri"
                  className="nana-shimmer inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#C88A2E] hover:bg-[#E3A84B] text-[#071F17] font-bold text-xs sm:text-sm shadow-lg shadow-[#C88A2E]/30 transition active:scale-95"
                >
                  <span>{activeHeroSlide.ctaText || heroCtaLabel} ({displayList.length})</span>
                </a>

                {liveReadyProduct && (
                  <BuyerLiveCallButton
                    productId={liveReadyProduct.id}
                    productName={liveReadyProduct.name}
                    productPrice={Number(liveReadyProduct.price || 0)}
                    productImage={getProductPrimaryImage(liveReadyProduct)}
                    storeName={displayStoreName}
                    whatsappPhone={whatsappPhone}
                    sellerId={storeOwnerId}
                    buttonText="Voir Direct (Live)"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-xs sm:text-sm transition active:scale-95 cursor-pointer"
                  />
                )}

                {cleanPhoneDigits && (
                  <a
                    href={`tel:+${cleanPhoneDigits}`}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-xs sm:text-sm transition"
                  >
                    <Phone className="w-4 h-4 text-[#E3A84B]" />
                    <span>Appeler</span>
                  </a>
                )}
              </div>

              {/* Vrai lecteur audio si le producteur a téléversé une note vocale */}
              {voiceNoteUrl && (
                <div className="mt-3 p-3 rounded-2xl bg-white/10 border border-white/15 flex items-center gap-3 max-w-md">
                  <div className="w-9 h-9 rounded-full bg-[#C88A2E]/25 text-[#E3A84B] flex items-center justify-center shrink-0">
                    <Volume2 className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-emerald-100 mb-1">Note vocale du producteur</p>
                    <audio controls preload="none" src={voiceNoteUrl} className="w-full h-8" />
                  </div>
                </div>
              )}
            </div>

            {/* Colonne Droite : Visuel réel de l'exploitation ou Placeholder gris neutre */}
            <div className="lg:col-span-5">
              <div className="nana-card-lift rounded-3xl overflow-hidden border border-white/15 bg-slate-200/10 aspect-[16/10] shadow-xl relative">
                {activeHeroSlide.image && !activeHeroSlide.image.includes('unsplash.com') ? (
                  <img
                    src={activeHeroSlide.image}
                    alt={displayStoreName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={SHOPIFY_BANNER_PLACEHOLDER_LIGHT}
                    alt="Visuel de l'exploitation"
                    className="w-full h-full object-cover opacity-90"
                  />
                )}
              </div>
              {agriHeroSlides.length > 1 && (
                <div className="mt-3 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHeroSlideIndex((prev) => (prev - 1 + agriHeroSlides.length) % agriHeroSlides.length)}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Slide précédent"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {agriHeroSlides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setHeroSlideIndex(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        safeHeroSlideIndex === idx ? 'w-7 bg-[#E3A84B]' : 'w-2 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setHeroSlideIndex((prev) => (prev + 1) % agriHeroSlides.length)}
                    className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Slide suivant"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* TRUST STRIP (3 GARANTIES AGRI / ÉLEVAGE) */}
      {/* ===================================================================== */}
      <div className="bg-white border-b border-[#E6DFD3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div className="nana-reveal flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FBF3E4] text-[#C88A2E] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#0B2E22]">{customConfig?.reassurance1Title || 'Paiement Séquestre (Escrow)'}</p>
                <p className="text-slate-500 text-xs">{customConfig?.reassurance1Desc || 'Libéré après pesée / confirmation de livraison'}</p>
              </div>
            </div>
            <div className="nana-reveal flex items-center gap-3" style={{ transitionDelay: '70ms' }}>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#0B2E22]">{customConfig?.reassurance2Title || 'Retrait Ferme ou Livraison'}</p>
                <p className="text-slate-500 text-xs">{customConfig?.reassurance2Desc || 'Enlèvement direct sur site ou transport convenu'}</p>
              </div>
            </div>
            <div className="nana-reveal flex items-center gap-3" style={{ transitionDelay: '140ms' }}>
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0B2E22] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-[#0B2E22]">{customConfig?.reassurance3Title || 'Gros, Demi-Gros & Détail'}</p>
                <p className="text-slate-500 text-xs">{customConfig?.reassurance3Desc || 'Commande directe WhatsApp ou Mobile Money en XOF'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CATALOGUE RÉEL DES LOTS & RÉCOLTES */}
      {/* ===================================================================== */}
      <main id="catalogue-agri" className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Recherche Mobile */}
        <div className="md:hidden mb-5 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher un lot, une récolte, du bétail..."
            className="w-full pl-10 pr-8 py-2.5 rounded-2xl bg-white border border-[#E6DFD3] text-sm text-slate-900 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* En-tête catalogue + filtres catégories */}
        <div className="nana-reveal flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-widest text-[#C88A2E]">
              {customConfig?.catalogSubtitle || 'Catalogue Direct Producteur'}
            </span>
            <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#0B2E22] mt-0.5">
              {customConfig?.catalogTitle || 'Lots & Produits Disponibles'}
            </h3>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {effectiveCategories.map((cat) => {
              const isSelected =
                (cat === 'Tout' && (!selectedCategory || selectedCategory === 'Tout' || selectedCategory === 'Tous')) ||
                selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onSelectCategory(cat === 'Tout' ? 'Tous' : cat);
                  }}
                  className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                    isSelected
                      ? 'bg-[#0B2E22] text-white shadow-sm'
                      : 'bg-white border border-[#E6DFD3] text-slate-700 hover:border-[#0B2E22]/40'
                  }`}
                >
                  {cat}
                </button>
              );
            })}

            {(isStoreAdmin || isProductEditor || isAdminPreview) && onOpenAddProduct && (
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="px-4 py-2 rounded-full text-xs font-black bg-[#C88A2E] hover:bg-[#E3A84B] text-[#071F17] whitespace-nowrap flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ajouter un lot</span>
              </button>
            )}
          </div>
        </div>

        {/* Grille Produits ou Placeholders gris si vide / chargement */}
        {isLoadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="rounded-3xl bg-white border border-[#E6DFD3] overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-4 space-y-3">
                  <div className="h-3 w-24 bg-slate-200 rounded" />
                  <div className="h-5 w-3/4 bg-slate-200 rounded" />
                  <div className="h-6 w-1/2 bg-slate-200 rounded" />
                  <div className="h-10 w-full bg-slate-200 rounded-2xl" />
                </div>
              </div>
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <div className="space-y-6">
            <div className="nana-reveal rounded-3xl bg-white border border-[#E6DFD3] p-8 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Package className="w-7 h-7" />
              </div>
              <h4 className="font-serif text-lg font-bold text-[#0B2E22]">
                Aucun lot publié pour le moment
              </h4>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                Les produits agricoles, récoltes et lots d’élevage ajoutés depuis le tableau de bord apparaîtront automatiquement ici.
              </p>
              {(isStoreAdmin || isProductEditor || isAdminPreview) && onOpenAddProduct && (
                <button
                  type="button"
                  onClick={onOpenAddProduct}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#0B2E22] hover:bg-[#144736] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Publier mon premier lot</span>
                </button>
              )}
            </div>

            {/* Placeholders gris neutres en mode aperçu studio */}
            {isAdminPreview && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 opacity-75">
                {[1, 2, 3, 4].map((slot) => (
                  <div key={slot} className="nana-reveal nana-card-lift rounded-3xl bg-white border border-dashed border-slate-300 overflow-hidden" style={{ transitionDelay: `${slot * 60}ms` }}>
                    <img
                      src={SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT}
                      alt="Emplacement produit"
                      className="w-full aspect-[4/3] object-cover bg-slate-100"
                    />
                    <div className="p-4 space-y-2">
                      <div className="h-3 w-20 bg-slate-200 rounded" />
                      <div className="h-4 w-3/4 bg-slate-200 rounded" />
                      <div className="h-5 w-1/3 bg-slate-200 rounded" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 items-stretch">
            {displayList.map((product, idx) => {
              const imgUrl = getProductPrimaryImage(product);
              const videoMedia = getProductVideoMedia(product);
              const hasLiveDemo = Boolean((product as any)?.hasLiveDemo);
              const stockVal = typeof product.stock === 'number' ? product.stock : null;

              return (
                <article
                  key={product.id}
                  style={{ transitionDelay: `${Math.min(idx, 8) * 55}ms` }}
                  className="nana-reveal nana-card-lift bg-white rounded-3xl border border-[#E6DFD3] hover:border-[#C88A2E]/60 shadow-sm flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    {/* Visuel Produit (Image réelle ou Placeholder gris Shopify) */}
                    <div
                      onClick={() => openDetail(product)}
                      className="relative aspect-[4/3] bg-slate-100 overflow-hidden cursor-pointer group"
                    >
                      <img
                        src={imgUrl}
                        alt={product.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />

                      {/* Badge catégorie & disponibilité */}
                      <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {product.category && (
                          <span className="px-2.5 py-1 rounded-full bg-[#0B2E22]/85 backdrop-blur-sm text-white text-[10.5px] font-bold">
                            {product.category}
                          </span>
                        )}
                        {hasLiveDemo && (
                          <span className="px-2.5 py-1 rounded-full bg-red-600/90 text-white text-[10.5px] font-bold flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-white nana-live-dot" />
                            <span>Voir Direct</span>
                          </span>
                        )}
                      </div>

                      {/* Bouton lecture vidéo au clic si vidéo réelle disponible */}
                      {videoMedia && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playTapBeep();
                            setVideoModalProduct({ title: product.name, media: videoMedia });
                          }}
                          className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#C88A2E] hover:bg-[#E3A84B] text-[#071F17] text-[11px] font-extrabold shadow cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Vidéo</span>
                        </button>
                      )}
                    </div>

                    {/* Barre admin rapide pour propriétaire / gestionnaire */}
                    {(isStoreAdmin || isProductEditor || isAdminPreview) && (
                      <div className="px-3 pt-2">
                        <AdminProductQuickBar
                          product={product}
                          onEditProduct={onEditProduct}
                          onPreviewFunnel={onPreviewFunnel}
                          onToggleLiveDemo={onToggleLiveDemo}
                          onRemoveProduct={onRemoveProduct}
                          onShareProduct={onShareProduct}
                        />
                      </div>
                    )}

                    {/* Infos Produit */}
                    <div className="p-4 space-y-2 cursor-pointer" onClick={() => openDetail(product)}>
                      <h4 className="font-serif font-bold text-base text-[#0B2E22] leading-snug line-clamp-2">
                        {product.name}
                      </h4>
                      {product.description && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {product.description}
                        </p>
                      )}
                      <div className="flex items-baseline justify-between gap-2 pt-1">
                        <span className="font-extrabold text-lg text-[#0B2E22]">
                          {formatCFA(Number(product.price || 0))}
                        </span>
                        {stockVal !== null && stockVal > 0 && (
                          <span className="text-[10.5px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                            Stock : {stockVal}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Pied de carte : Commander + Devis Escrow */}
                  <div className="px-4 pb-4 pt-1 mt-auto grid grid-cols-5 gap-2">
                    <button
                      type="button"
                      onClick={() => openDetail(product)}
                      className="col-span-3 py-2.5 px-3 rounded-2xl bg-[#0B2E22] hover:bg-[#144736] text-white font-bold text-xs transition active:scale-95 cursor-pointer"
                    >
                      Voir &amp; Commander
                    </button>
                    <button
                      type="button"
                      onClick={() => openEscrowQuote(product, 1)}
                      className="col-span-2 py-2.5 px-2 rounded-2xl bg-[#FBF3E4] hover:bg-[#F3E2C3] text-[#0B2E22] font-bold text-xs border border-[#C88A2E]/35 transition active:scale-95 cursor-pointer"
                    >
                      Escrow
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Barre de confiance Nanasore */}
      <StoreTrustBar
        storeName={displayStoreName}
        whatsappPhone={whatsappPhone}
        storeSlug={storeSlug}
      />

      {/* Footer */}
      <footer className="bg-[#0B2E22] text-emerald-100/80 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-3 text-xs">
          {customConfig?.footerAboutText && (
            <p className="text-emerald-100/75 max-w-3xl leading-relaxed">
              {customConfig.footerAboutText}
            </p>
          )}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="font-serif font-bold text-white text-sm">{displayStoreName}</span>
              {locationLabel && (
                <>
                  <span className="text-white/30">•</span>
                  <span>{locationLabel}</span>
                </>
              )}
              {customConfig?.footerEmail && (
                <>
                  <span className="text-white/30">•</span>
                  <a href={`mailto:${customConfig.footerEmail}`} className="hover:text-white transition">
                    {customConfig.footerEmail}
                  </a>
                </>
              )}
            </div>
            <div className="text-center sm:text-right text-emerald-100/60">
              {customConfig?.copyrightText || `© ${new Date().getFullYear()} ${displayStoreName}. Tous droits réservés.`}
            </div>
          </div>
          {!whiteLabelConfig?.hidePoweredBy && (
            <div className="flex items-center justify-center sm:justify-end gap-2 pt-1">
              <span>{customConfig?.footerPoweredByText || whiteLabelConfig?.customFooterText || 'Propulsé par'}</span>
              <span className="px-2.5 py-1 rounded-lg bg-white/10 text-[#E3A84B] font-bold">
                Nanasore • Terre &amp; Récolte Pro
              </span>
            </div>
          )}
        </div>
      </footer>

      {/* ===================================================================== */}
      {/* FICHE PRODUIT LARGE (PDP) AVEC VOIR DIRECT CONDITIONNÉ & ESCROW */}
      {/* ===================================================================== */}
      {activeProduct && (
        <div
          className="nana-modal-backdrop fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="nana-modal-panel bg-white w-full sm:max-w-4xl max-h-[94vh] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* En-tête PDP */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-[#E6DFD3] bg-[#FAF7F2] flex items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B2E22] hover:underline cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Retour aux lots</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="p-1.5 rounded-full bg-white border border-[#E6DFD3] text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contenu PDP */}
            <div className="overflow-y-auto p-4 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Galerie Médias */}
                <div className="space-y-3">
                  <div className="rounded-2xl overflow-hidden bg-slate-100 border border-[#E6DFD3] aspect-square">
                    {activeMedia[activeImageIdx]?.type === 'video' ? (
                      <MarketplaceAutoPlayVideo
                        media={activeMedia[activeImageIdx]}
                        title={activeProduct.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ZoomableProductImage
                        src={activeMedia[activeImageIdx]?.url || SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT}
                        alt={activeProduct.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  {activeMedia.length > 1 && (
                    <div className="flex gap-2 overflow-x-auto pb-1">
                      {activeMedia.map((m, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setActiveImageIdx(i)}
                          className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer bg-slate-100 ${
                            i === activeImageIdx ? 'border-[#0B2E22]' : 'border-transparent opacity-70'
                          }`}
                        >
                          {m.type === 'video' ? (
                            <div className="w-full h-full flex items-center justify-center bg-slate-900 text-white">
                              <Play className="w-5 h-5" />
                            </div>
                          ) : (
                            <img src={m.url} alt="" className="w-full h-full object-cover" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Infos & Tunnel d'achat */}
                <div className="space-y-4 flex flex-col">
                  <div>
                    {activeProduct.category && (
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#C88A2E]">
                        {activeProduct.category}
                      </span>
                    )}
                    <h3 className="font-serif text-2xl font-bold text-[#0B2E22] mt-1">
                      {activeProduct.name}
                    </h3>
                    <div className="mt-2 flex items-center gap-3">
                      <span className="text-2xl font-black text-[#0B2E22]">
                        {formatCFA(Number(activeProduct.price || 0))}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                        Escrow disponible
                      </span>
                    </div>
                  </div>

                  {/* Sélecteur Quantité */}
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DFD3]">
                    <span className="text-xs font-bold text-[#0B2E22]">Quantité</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                        className="w-8 h-8 rounded-xl bg-white border border-[#E6DFD3] flex items-center justify-center text-[#0B2E22] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-8 text-center font-black text-sm text-[#0B2E22]">{detailQty}</span>
                      <button
                        type="button"
                        onClick={() => setDetailQty((q) => q + 1)}
                        className="w-8 h-8 rounded-xl bg-[#0B2E22] text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Boutons d'action réels */}
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        onBuyNow(activeProduct, detailQty);
                      }}
                      className="w-full py-3.5 px-4 rounded-2xl bg-[#0B2E22] hover:bg-[#144736] text-white font-extrabold text-sm shadow-sm transition cursor-pointer"
                    >
                      Acheter maintenant • {formatCFA(Number(activeProduct.price || 0) * detailQty)}
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openEscrowQuote(activeProduct, detailQty)}
                        className="py-3 px-3 rounded-2xl bg-[#FBF3E4] hover:bg-[#F3E2C3] border border-[#C88A2E]/40 text-[#0B2E22] font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4 text-[#C88A2E]" />
                        <span>Devis Escrow</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setWaModalProduct(activeProduct);
                        }}
                        className="py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>WhatsApp</span>
                      </button>
                    </div>

                    {/* Voir Direct réel — STRICTEMENT conditionné au toggle marchand hasLiveDemo */}
                    {Boolean((activeProduct as any)?.hasLiveDemo) && (
                      <BuyerLiveCallButton
                        productId={activeProduct.id}
                        productName={activeProduct.name}
                        productPrice={Number(activeProduct.price || 0)}
                        productImage={getProductPrimaryImage(activeProduct)}
                        storeName={displayStoreName}
                        whatsappPhone={whatsappPhone}
                        sellerId={storeOwnerId}
                        buttonText="Voir ce lot en direct (Appel Vidéo)"
                        className="w-full py-3 px-4 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                      />
                    )}
                  </div>

                  {/* Description riche */}
                  <div className="pt-2 border-t border-[#E6DFD3]">
                    <AdaptiveProductRichText
                      description={getSmartRichDescription(activeProduct)}
                      productName={activeProduct.name}
                    />
                  </div>
                </div>
              </div>

              {/* Autres lots du même producteur */}
              {allProducts.length > 1 && (
                <MerchantOtherProductsMarquee
                  products={allProducts}
                  currentProductId={activeProduct.id}
                  onSelectProduct={openDetail}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODALE DEVIS ESCROW (SÉQUESTRE GROS & BÉTAIL) */}
      {/* ===================================================================== */}
      {escrowProduct && (
        <div
          className="nana-modal-backdrop fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEscrowProduct(null)}
        >
          <div
            className="nana-modal-panel bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#0B2E22] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <span className="text-[10.5px] uppercase tracking-wider font-bold text-[#E3A84B]">
                  Séquestre NaNa Switch
                </span>
                <h3 className="font-serif text-lg font-bold">Devis Escrow (Gros &amp; Bétail)</h3>
              </div>
              <button
                type="button"
                onClick={() => setEscrowProduct(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DFD3]">
                <div className="min-w-0">
                  <p className="font-bold text-[#0B2E22] text-sm truncate">{escrowProduct.name}</p>
                  <p className="text-xs text-slate-500">Prix unitaire</p>
                </div>
                <span className="font-bold text-[#C88A2E] text-sm whitespace-nowrap">
                  {formatCFA(Number(escrowProduct.price || 0))}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0B2E22]">Quantité / Nombre de lots</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEscrowQty((q) => Math.max(1, q - 1))}
                    className="w-9 h-9 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-[#0B2E22] font-bold flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-8 text-center font-black text-base text-[#0B2E22]">{escrowQty}</span>
                  <button
                    type="button"
                    onClick={() => setEscrowQty((q) => q + 1)}
                    className="w-9 h-9 rounded-xl bg-[#0B2E22] text-white font-bold flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setEscrowDeliveryMode('pickup')}
                  className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                    escrowDeliveryMode === 'pickup'
                      ? 'border-[#0B2E22] bg-emerald-50/50'
                      : 'border-[#E6DFD3] bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-[#0B2E22]">Retrait sur exploitation</p>
                  <p className="text-[11px] text-emerald-700 mt-0.5">Pesée &amp; validation sur place</p>
                </button>
                <button
                  type="button"
                  onClick={() => setEscrowDeliveryMode('delivery')}
                  className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer ${
                    escrowDeliveryMode === 'delivery'
                      ? 'border-[#0B2E22] bg-emerald-50/50'
                      : 'border-[#E6DFD3] bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-[#0B2E22]">Livraison convenue</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">Transport à valider sur devis</p>
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0B2E22] mb-1">
                  Précisions (lieu, date souhaitée, poids...) :
                </label>
                <textarea
                  rows={2}
                  value={escrowBuyerNote}
                  onChange={(e) => setEscrowBuyerNote(e.target.value)}
                  placeholder="Optionnel : indiquez votre ville ou vos conditions de réception..."
                  className="w-full rounded-xl border border-[#E6DFD3] px-3 py-2 text-xs text-slate-900 outline-none focus:border-[#0B2E22]"
                />
              </div>

              <div className="p-4 rounded-2xl bg-[#0B2E22] text-white flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-200">Total estimé Escrow</p>
                  <p className="text-[11px] text-emerald-200/75">Fonds libérés après confirmation de réception</p>
                </div>
                <p className="font-serif text-xl font-bold text-[#E3A84B]">
                  {formatCFA(Number(escrowProduct.price || 0) * escrowQty)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleConfirmEscrowQuote}
                className="nana-shimmer w-full py-3.5 rounded-2xl bg-[#C88A2E] hover:bg-[#E3A84B] text-[#071F17] font-extrabold text-sm transition active:scale-95 cursor-pointer"
              >
                Demander le Devis Escrow
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODALE VIDÉO PRODUIT AU CLIC */}
      {/* ===================================================================== */}
      {videoModalProduct && (
        <div
          className="nana-modal-backdrop fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setVideoModalProduct(null)}
        >
          <div
            className="nana-modal-panel bg-[#071F17] border border-white/15 w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 flex items-center justify-between border-b border-white/10 text-white">
              <span className="font-serif font-bold text-sm truncate">{videoModalProduct.title}</span>
              <button
                type="button"
                onClick={() => setVideoModalProduct(null)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              <MarketplaceAutoPlayVideo
                media={videoModalProduct.media}
                title={videoModalProduct.title}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Modale Commande Rapide WhatsApp */}
      <WhatsAppQuickOrderModal
        isOpen={Boolean(waModalProduct)}
        onClose={() => setWaModalProduct(null)}
        payload={
          waModalProduct
            ? {
                storeId: (storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || '',
                storeName: displayStoreName,
                vendorWhatsapp: whatsappPhone,
                productId: waModalProduct.id,
                productName: waModalProduct.name,
                productPrice: Number(waModalProduct.price) || 0,
                productImage: waModalProduct.image,
                quantity: 1,
                variantLabel: waModalProduct.category,
                productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
              }
            : null
        }
      />

      {/* Modale Infos Boutique */}
      <StoreInfoModal
        isOpen={isStoreInfoOpen}
        onClose={() => setIsStoreInfoOpen(false)}
        storeName={displayStoreName}
        storeConfig={storeConfig}
        customConfig={customConfig}
      />
    </div>
  );
};

export default ThemeAgriElevage;

import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  ShoppingBag,
  Phone,
  MessageCircle,
  Package,
  X,
  ArrowRight,
  Store,
  ShieldCheck,
  CheckCircle2,
  Plus,
  Minus,
  ChevronLeft,
  Play,
  ExternalLink,
  Info,
} from 'lucide-react';
import { StoreThemeProps, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep } from '../../utils/audio';
import { SHOPIFY_PRODUCT_PLACEHOLDER_DARK } from '../../utils/shopifyPlaceholder';
import { parseCatalogMediaUrl, ParsedCatalogMedia } from '../../utils/socialVideoEmbed';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { WhatsAppQuickOrderModal } from '../../components/common/WhatsAppQuickOrderModal';
import { StoreTrustBar } from '../../components/common/StoreTrustBar';
import { ZoomableProductImage } from '../../components/common/ZoomableProductImage';
import { MarketplaceAutoPlayVideo } from '../../components/directory/MarketplaceAutoPlayVideo';
import { StoreInfoModal } from '../../components/common/StoreInfoModal';
import { MerchantOtherProductsMarquee } from '../../components/common/MerchantOtherProductsMarquee';
import { truncateProductTitleEssential } from '../../components/directory/MarketplaceProductRowCarousel';
import {
  AdaptiveProductRichText,
  getSmartRichDescription,
} from '../../apps/studio/components/storeBuilder/AdaptiveProductRichText';

/**
 * Thème Premium & Simple #1 : Boutique Directe Pro (Bleu Royal #0056D2 & Blanc Cassé #F4F6F9)
 * - Zéro surcharge, zéro fausse promo, zéro bouton caché au survol
 * - Produits visibles dès le 1er écran dans une grille alignée (items-stretch + mt-auto)
 * - Cadre image foncé (#121722) en object-cover pour sublimer les vraies photos prises au téléphone
 * - Commande directe WhatsApp + Achat + Appel vendeur intégrés
 */
export const ThemeMinimalRoyal: React.FC<StoreThemeProps> = ({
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
  cartCount = 0,
  onOpenCart,
  isPublicView,
  isAdminPreview,
  onEditProduct,
  onPreviewFunnel,
  onOpenAddProduct,
}) => {
  const [activeProduct, setActiveProduct] = useState<StoreProductItem | null>(() => selectedProduct || null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [waModalProduct, setWaModalProduct] = useState<StoreProductItem | null>(null);
  const [isStoreInfoOpen, setIsStoreInfoOpen] = useState(false);

  useEffect(() => {
    if (selectedProduct) {
      setActiveProduct(selectedProduct);
      setActiveImageIdx(0);
      setDetailQty(1);
    }
  }, [selectedProduct?.id]);

  const displayStoreName =
    customConfig?.storeName || storeConfig?.storeName || (storeConfig as any)?.name || 'Ma Boutique';
  const logoUrl = customConfig?.logoUrl || storeConfig?.logoUrl || '';
  const whatsappPhone = String(
    customConfig?.whatsappNumber || storeConfig?.whatsappPhone || ''
  ).trim();
  const cleanPhoneDigits = whatsappPhone.replace(/[^0-9]/g, '');
  const tagline =
    customConfig?.heroSubtitle ||
    storeConfig?.welcomeText ||
    'Commande rapide • Livraison suivie • Paiement sécurisé';

  const displayList = useMemo(() => {
    return (filteredProducts && filteredProducts.length > 0 ? filteredProducts : allProducts) || [];
  }, [filteredProducts, allProducts]);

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
  };

  const activeMedia = useMemo<ParsedCatalogMedia[]>(() => {
    if (!activeProduct) return [];
    const list: ParsedCatalogMedia[] = [];
    const seen = new Set<string>();
    const pushItem = (u: any, forcedType?: 'image' | 'video') => {
      if (typeof u !== 'string') return;
      const clean = u.trim();
      if (!clean || seen.has(clean)) return;
      seen.add(clean);
      list.push(parseCatalogMediaUrl(clean, forcedType));
    };
    const raw = activeProduct as any;
    pushItem(raw.image, 'image');
    pushItem(raw.secondaryImage, 'image');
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
          else if (item && typeof item === 'object') pushItem(item.url || item.imageUrl || item.src, item.type === 'video' ? 'video' : undefined);
        });
      }
    });
    return list.length > 0 ? list : [parseCatalogMediaUrl(SHOPIFY_PRODUCT_PLACEHOLDER_DARK, 'image')];
  }, [activeProduct]);

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-slate-900 flex flex-col">
      {/* HEADER COMPACT 1 LIGNE (Logo + Nom + Recherche + Panier + Appel) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.05)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2.5">
          {/* Identité Boutique */}
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={displayStoreName}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0056D2] text-white flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
                {displayStoreName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-slate-900 truncate leading-tight">
                {displayStoreName}
              </h1>
              <p className="text-[10.5px] text-slate-500 truncate hidden sm:block">{tagline}</p>
            </div>
          </div>

          {/* Recherche Desktop */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Rechercher dans ${displayStoreName}...`}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#F4F6F9] border border-slate-200 focus:border-[#0056D2] focus:bg-white text-xs font-medium text-slate-800 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Effacer la recherche"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Actions droites compactes */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsStoreInfoOpen(true);
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-100 hover:bg-blue-50 text-[#0056D2] transition cursor-pointer"
              title="Infos & localisation de la boutique"
              aria-label="Infos boutique"
            >
              <Info className="w-4 h-4" />
            </button>
            {cleanPhoneDigits && (
              <a
                href={`tel:+${cleanPhoneDigits}`}
                className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 transition"
                title="Appeler la boutique"
                aria-label="Appeler la boutique"
              >
                <Phone className="w-4 h-4" />
              </a>
            )}
            {onOpenCart && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onOpenCart();
                }}
                className="relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white text-xs font-extrabold shadow-xs transition cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Panier</span>
                {cartCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#0056D2] text-[10px] font-black flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Recherche Mobile */}
        <div className="md:hidden px-3 pb-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Rechercher un produit...`}
              className="w-full pl-8 pr-8 py-2 rounded-xl bg-[#F4F6F9] border border-slate-200 focus:border-[#0056D2] focus:bg-white text-xs font-medium text-slate-800 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                aria-label="Effacer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* CONTENU PRINCIPAL : CATÉGORIES + PRODUITS DIRECTS */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        {/* Barre Catégories épurée */}
        {effectiveCategories.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-1">
            {effectiveCategories.map((cat) => {
              const isAll = cat === 'Tout';
              const active = isAll
                ? !selectedCategory || selectedCategory === 'Tous' || selectedCategory === 'Toutes' || selectedCategory === 'Tout'
                : selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onSelectCategory(isAll ? 'Tous' : cat);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-[#0056D2] text-white border-[#0056D2] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:text-[#0056D2]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Grille Produits alignée haut & bas (items-stretch + mt-auto) */}
        {isLoadingProducts && displayList.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-full flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden animate-pulse">
                <div className="aspect-square bg-slate-200" />
                <div className="p-3 flex-1 flex flex-col gap-2">
                  <div className="h-3.5 bg-slate-200 rounded w-4/5" />
                  <div className="mt-auto pt-2 space-y-2">
                    <div className="h-4 bg-slate-200 rounded w-1/2" />
                    <div className="h-9 bg-slate-100 rounded-xl w-full" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-10 text-center space-y-3 shadow-xs">
            <Package className="w-10 h-10 text-slate-400 mx-auto" />
            <h2 className="text-base font-black text-slate-900">Aucun produit affiché pour le moment</h2>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Ajoutez vos premiers articles pour qu'ils s'affichent immédiatement ici avec leur photo plein cadre.
            </p>
            {onOpenAddProduct && !isPublicView && (
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="px-4 py-2.5 rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer shadow-xs"
              >
                + Ajouter un produit
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 items-stretch">
            {displayList.map((prod) => (
              <div
                key={prod.id}
                onClick={() => openDetail(prod)}
                className="group relative h-full flex flex-col bg-white rounded-xl border-[1.5px] border-slate-300/90 hover:border-[#0056D2] overflow-hidden shadow-[0_8px_24px_-4px_rgba(15,23,42,0.14),0_3px_8px_-2px_rgba(15,23,42,0.08)] hover:shadow-[0_14px_32px_-6px_rgba(15,23,42,0.22)] transition-all duration-200 cursor-pointer hover:-translate-y-0.5 sm:hover:scale-[1.015] hover:z-10"
              >
                <AdminProductQuickBar
                  product={prod}
                  isPublicView={isPublicView}
                  isAdminPreview={isAdminPreview}
                  storeSlug={storeSlug}
                  onEditProduct={onEditProduct}
                  onPreviewFunnel={onPreviewFunnel}
                />

                {/* Grande zone photo (aspect-[4/5]) pour mettre le produit en avant */}
                <div className="aspect-[4/5] w-full shrink-0 bg-[#121722] overflow-hidden relative">
                  <img
                    src={prod.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                    alt={prod.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {prod.originalPrice && prod.originalPrice > prod.price && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-[#0056D2] text-white text-[10px] font-black shadow-md pointer-events-none">
                      -{Math.round(((prod.originalPrice - prod.price) / prod.originalPrice) * 100)}%
                    </span>
                  )}
                </div>

                {/* Zone basse compacte : essentiel abrégé du nom + prix + bouton */}
                <div className="flex-1 flex flex-col p-2 sm:p-2.5 border-t border-slate-100">
                  <h3
                    title={prod.name}
                    className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors truncate leading-snug"
                  >
                    {truncateProductTitleEssential(prod.name, 26)}
                  </h3>

                  <div className="mt-auto pt-1.5 space-y-1.5">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-black text-[#0056D2]">
                        {formatCFA(prod.price)}
                      </span>
                      {prod.originalPrice && prod.originalPrice > prod.price && (
                        <span className="text-[11px] text-slate-400 line-through font-medium">
                          {formatCFA(prod.originalPrice)}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openDetail(prod);
                      }}
                      className="w-full py-2 rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white text-[11px] sm:text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1 shadow-2xs"
                    >
                      <span>Commander</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Barre de Confiance compacte en bas de catalogue */}
        <div className="pt-4">
          <StoreTrustBar
            storeId={(storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || ''}
            storeName={displayStoreName}
          />
        </div>
      </main>

      {/* PIED DE PAGE ÉPURÉ */}
      <footer className="bg-white border-t border-slate-200/80 py-5 px-4 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-bold text-slate-700">© {new Date().getFullYear()} {displayStoreName}</span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0056D2]" />
            Boutique officielle vérifiée
          </span>
        </div>
      </footer>

      {/* VUE LARGE PRODUIT PLEIN ÉCRAN MOBILE + MINIATURES CATALOGUE ALTERNÉES ROND / RECTANGLE */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="bg-white w-full h-full sm:h-auto sm:max-w-2xl sm:max-h-[94vh] rounded-none sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Barre sombre supérieure type application mobile (Retour, Logo + Nom Boutique, Appeler, Fermer) */}
            <div className="px-3 py-2.5 bg-[#121722] text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white shrink-0 cursor-pointer transition"
                  aria-label="Retour"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                {logoUrl ? (
                  <img src={logoUrl} alt={displayStoreName} className="w-8 h-8 rounded-full object-cover border border-white/25 bg-white shrink-0" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#0056D2] text-white flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white truncate leading-tight">{displayStoreName}</div>
                  <div className="text-[10px] text-slate-300 truncate">{(storeConfig as any)?.city || 'Boutique vérifiée'}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setIsStoreInfoOpen(true);
                  }}
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition"
                  aria-label="Infos boutique"
                  title="Infos & localisation de la boutique"
                >
                  <Info className="w-4 h-4" />
                </button>
                {cleanPhoneDigits && (
                  <a
                    href={`tel:+${cleanPhoneDigits}`}
                    className="w-9 h-9 rounded-full bg-emerald-500/90 hover:bg-emerald-500 text-white flex items-center justify-center transition"
                    aria-label="Appeler la boutique"
                    title="Appeler la boutique"
                  >
                    <Phone className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Contenu scrollable */}
            <div className="flex-1 overflow-y-auto">
              {/* Grande image / vidéo presque plein écran sur téléphone + Miniatures catalogue superposées */}
              <div className="relative w-full h-[58vh] sm:h-[420px] bg-[#121722] overflow-hidden shrink-0">
                {(() => {
                  const currentMedia = activeMedia[activeImageIdx] || activeMedia[0];
                  if (currentMedia?.isVideo) {
                    return (
                      <MarketplaceAutoPlayVideo
                        key={currentMedia.url}
                        videoUrl={currentMedia.url}
                        posterUrl={currentMedia.thumbnailUrl || activeProduct.image}
                        alt={activeProduct.name}
                        interactive
                        className="w-full h-full"
                      />
                    );
                  }
                  return (
                    <ZoomableProductImage
                      src={currentMedia?.url || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                      alt={activeProduct.name}
                      className="w-full h-full"
                      imgClassName="w-full h-full object-cover"
                    />
                  );
                })()}
                {!activeMedia[activeImageIdx]?.isVideo && (
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                )}

                {activeMedia.length > 1 && (
                  <div className="absolute inset-x-0 bottom-3 px-3 flex flex-col gap-2 z-20">
                    <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5">
                      {activeMedia.map((media, idx) => {
                        const thumbShape = String((activeProduct as any).catalogThumbShape || 'alternate');
                        const isStar = thumbShape === 'star';
                        const isRound = thumbShape === 'round' || (thumbShape === 'alternate' && idx % 2 === 1);
                        const isActive = idx === activeImageIdx;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              playTapBeep();
                              setActiveImageIdx(idx);
                            }}
                            style={
                              isStar
                                ? {
                                    clipPath:
                                      'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
                                  }
                                : undefined
                            }
                            className={`relative w-14 h-14 sm:w-16 sm:h-16 shrink-0 overflow-hidden bg-[#121722] shadow-lg transition cursor-pointer ${
                              isStar ? 'p-[2px] bg-white' : `border-2 ${isRound ? 'rounded-full' : 'rounded-xl'}`
                            } ${
                              isActive
                                ? isStar
                                  ? 'scale-110 opacity-100'
                                  : 'border-white ring-2 ring-[#0056D2] scale-105 opacity-100'
                                : isStar
                                  ? 'opacity-80 hover:opacity-100'
                                  : 'border-white/50 opacity-80 hover:opacity-100'
                            }`}
                          >
                            {media.isVideo ? (
                              <div className="relative w-full h-full flex items-center justify-center bg-slate-900">
                                {media.thumbnailUrl && (
                                  <img src={media.thumbnailUrl} alt="Vidéo" className="w-full h-full object-cover opacity-75" />
                                )}
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/35 text-white">
                                  <Play className="w-4 h-4 fill-current" />
                                  <span className="text-[8px] font-black leading-none mt-0.5">Vidéo</span>
                                </div>
                              </div>
                            ) : (
                              <img
                                src={media.url}
                                alt={`Vue ${idx + 1}`}
                                style={
                                  isStar
                                    ? {
                                        clipPath:
                                          'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
                                      }
                                    : undefined
                                }
                                className="w-full h-full object-cover"
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-center gap-1.5">
                      {activeMedia.map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 rounded-full transition-all ${
                            idx === activeImageIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/50'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Détails produit + Description riche formatée proprement */}
              <div className="p-4 sm:p-6 space-y-4">
                <div className="space-y-1.5">
                  <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                    {activeProduct.name}
                  </h2>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xl sm:text-2xl font-black text-[#0056D2]">
                      {formatCFA(activeProduct.price)}
                    </span>
                    {activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.price && (
                      <span className="text-sm text-slate-400 line-through font-medium">
                        {formatCFA(activeProduct.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Quantité */}
                <div className="flex items-center justify-between bg-[#F4F6F9] rounded-2xl px-4 py-2.5">
                  <span className="text-xs font-bold text-slate-700">Quantité</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-sm font-black w-6 text-center">{detailQty}</span>
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => q + 1)}
                      className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Description formatée proprement (jamais de balises HTML brutes) */}
                {getSmartRichDescription(activeProduct) && (
                  <div className="pt-2 border-t border-slate-100">
                    <AdaptiveProductRichText
                      html={getSmartRichDescription(activeProduct)}
                      themeVariant="shopify"
                    />
                  </div>
                )}

                {/* Autres produits du même marchand (1 ligne défilante, ou 2 lignes 5x5 si >= 10) */}
                <MerchantOtherProductsMarquee
                  currentProductId={activeProduct.id}
                  allProducts={allProducts}
                  storeName={displayStoreName}
                  onSelectProduct={(nextProd) => {
                    setActiveProduct(nextProd);
                    setActiveImageIdx(0);
                    setDetailQty(1);
                    onSelectProduct?.(nextProd);
                  }}
                />
              </div>
            </div>

            {/* Barre d'actions fixe en bas (toujours accessible sur mobile) */}
            <div className="p-3 sm:px-6 sm:py-3.5 bg-white border-t border-slate-200 shrink-0 space-y-2">
              <div className="flex items-center gap-2">
                <div className="p-[2px] rounded-lg bg-gradient-to-r from-[#0056D2] via-blue-500 to-sky-400 shrink-0 shadow-xs">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      onAddToCart(activeProduct, detailQty);
                      setActiveProduct(null);
                    }}
                    className="px-4 py-2.5 rounded-[6px] bg-white hover:bg-blue-50 text-[#0056D2] font-extrabold text-xs sm:text-sm transition cursor-pointer block"
                  >
                    Ajouter
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setWaModalProduct(activeProduct);
                  }}
                  className="flex-1 py-3 px-4 rounded-lg bg-[#25D366] hover:bg-emerald-600 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Commander sur WhatsApp</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onBuyNow(activeProduct, detailQty);
                  setActiveProduct(null);
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0056D2] hover:bg-blue-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Acheter maintenant • {formatCFA(activeProduct.price * detailQty)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODALE COMMANDE EXPRESS WHATSAPP */}
      {waModalProduct && (
        <WhatsAppQuickOrderModal
          isOpen={Boolean(waModalProduct)}
          onClose={() => setWaModalProduct(null)}
          payload={{
            storeId: (storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || '',
            storeName: displayStoreName,
            vendorWhatsapp: whatsappPhone,
            productId: waModalProduct.id,
            productName: waModalProduct.name,
            productPrice: Number(waModalProduct.price) || 0,
            productImage: waModalProduct.image,
            quantity: detailQty,
            variantLabel: waModalProduct.category,
            productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          }}
        />
      )}

      {/* MODALE INFOS & CARTE LOCALISATION BOUTIQUE */}
      <StoreInfoModal
        isOpen={isStoreInfoOpen}
        onClose={() => setIsStoreInfoOpen(false)}
        storeId={(storeConfig as any)?.id || (storeConfig as any)?.storeId || ''}
        storeSlug={storeSlug || storeConfig?.slug || ''}
        storeConfig={storeConfig}
        customConfig={customConfig}
      />
    </div>
  );
};

export default ThemeMinimalRoyal;

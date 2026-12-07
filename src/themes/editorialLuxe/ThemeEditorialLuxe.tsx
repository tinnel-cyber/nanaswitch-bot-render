import React, { useState, useMemo } from 'react';
import {
  Search,
  ShoppingBag,
  Phone,
  MessageCircle,
  Package,
  X,
  Store,
  ShieldCheck,
  Plus,
  Minus,
  CheckCircle2,
} from 'lucide-react';
import { StoreThemeProps, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep } from '../../utils/audio';
import { SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT } from '../../utils/shopifyPlaceholder';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { WhatsAppQuickOrderModal } from '../../components/common/WhatsAppQuickOrderModal';
import { StoreTrustBar } from '../../components/common/StoreTrustBar';

/**
 * Thème Premium & Simple #2 : Atelier Prestige (Mode, Beauté, Créateurs & Lifestyle)
 * - Esthétique éditoriale épurée (Ivoire doux #FAF9F7 & Encre #111827)
 * - Grandes photos portrait (aspect-[4/5] object-cover) qui mettent en valeur les produits
 * - Zéro popup agressive, zéro faux compteur, navigation ultra-fluide sur téléphone
 */
export const ThemeEditorialLuxe: React.FC<StoreThemeProps> = ({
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
  const [activeProduct, setActiveProduct] = useState<StoreProductItem | null>(null);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [showSearch, setShowSearch] = useState(false);
  const [waModalProduct, setWaModalProduct] = useState<StoreProductItem | null>(null);

  const displayStoreName =
    customConfig?.storeName || storeConfig?.storeName || (storeConfig as any)?.name || 'Atelier';
  const logoUrl = customConfig?.logoUrl || storeConfig?.logoUrl || '';
  const whatsappPhone = String(
    customConfig?.whatsappNumber || storeConfig?.whatsappPhone || ''
  ).trim();
  const cleanPhoneDigits = whatsappPhone.replace(/[^0-9]/g, '');
  const tagline =
    customConfig?.heroSubtitle ||
    storeConfig?.welcomeText ||
    'Collection sélectionnée • Commande directe & livraison rapide';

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
    onSelectProduct(prod);
  };

  const activeImages = useMemo(() => {
    if (!activeProduct) return [];
    const list: string[] = [];
    if (activeProduct.image) list.push(activeProduct.image);
    const extras = (activeProduct as any).images || (activeProduct as any).gallery || [];
    if (Array.isArray(extras)) {
      extras.forEach((u: any) => {
        if (typeof u === 'string' && u.trim() && !list.includes(u)) list.push(u);
      });
    }
    return list.length > 0 ? list : [SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT];
  }, [activeProduct]);

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#111827] flex flex-col">
      {/* HEADER ÉDITORIAL MINIMALISTE */}
      <header className="sticky top-0 z-30 bg-[#FAF9F7]/95 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {/* Logo & Nom */}
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={displayStoreName}
                className="w-9 h-9 rounded-full object-cover border border-stone-300 bg-white shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#111827] text-white flex items-center justify-center font-serif font-bold text-sm shrink-0">
                {displayStoreName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-lg font-black tracking-tight text-[#111827] truncate">
                {displayStoreName}
              </h1>
              <p className="text-[10.5px] text-stone-500 truncate hidden sm:block">{tagline}</p>
            </div>
          </div>

          {/* Actions droites */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSearch((v) => !v)}
              className="p-2 rounded-full bg-white border border-stone-200 text-stone-700 hover:border-stone-400 transition cursor-pointer"
              aria-label="Rechercher"
              title="Rechercher"
            >
              <Search className="w-4 h-4" />
            </button>

            {cleanPhoneDigits && (
              <a
                href={`tel:+${cleanPhoneDigits}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-stone-200 text-stone-800 hover:border-stone-400 text-xs font-bold transition"
                title="Appeler la boutique"
              >
                <Phone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Appeler</span>
              </a>
            )}

            {onOpenCart && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onOpenCart();
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#111827] hover:bg-stone-800 text-white text-xs font-bold transition cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Panier</span>
                {cartCount > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#111827] text-[10px] font-black flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Barre de recherche dépliable */}
        {(showSearch || searchQuery) && (
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={`Rechercher dans ${displayStoreName}...`}
                className="w-full pl-10 pr-9 py-2.5 rounded-full bg-white border border-stone-200 focus:border-[#111827] text-xs font-medium outline-none transition"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* CONTENU PRINCIPAL */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Filtres catégories minimalistes */}
        {effectiveCategories.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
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
                  className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-[#111827] text-white border-[#111827]'
                      : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Grille Produits Portrait 4:5 alignée (items-stretch + mt-auto) */}
        {isLoadingProducts && displayList.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 items-stretch">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-full flex flex-col bg-white rounded-2xl border border-stone-200 overflow-hidden animate-pulse">
                <div className="aspect-[4/5] bg-stone-200" />
                <div className="p-3 space-y-2">
                  <div className="h-3.5 bg-stone-200 rounded w-3/4" />
                  <div className="h-4 bg-stone-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : displayList.length === 0 ? (
          <div className="bg-white rounded-3xl border border-stone-200 p-10 text-center space-y-3">
            <Package className="w-10 h-10 text-stone-400 mx-auto" />
            <h2 className="text-base font-black text-[#111827]">Votre collection est prête</h2>
            <p className="text-xs text-stone-500 max-w-sm mx-auto">
              Ajoutez vos articles pour les présenter en grand format portrait épuré.
            </p>
            {onOpenAddProduct && !isPublicView && (
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="px-5 py-2.5 rounded-full bg-[#111827] hover:bg-stone-800 text-white text-xs font-bold cursor-pointer"
              >
                + Ajouter un article
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5 items-stretch">
            {displayList.map((prod) => (
              <div
                key={prod.id}
                onClick={() => openDetail(prod)}
                className="group relative h-full flex flex-col bg-white rounded-2xl border border-stone-200/80 hover:border-stone-400 overflow-hidden shadow-[0_4px_18px_rgba(17,24,39,0.05)] hover:shadow-[0_14px_32px_rgba(17,24,39,0.12)] transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
              >
                <AdminProductQuickBar
                  product={prod}
                  isPublicView={isPublicView}
                  isAdminPreview={isAdminPreview}
                  storeSlug={storeSlug}
                  onEditProduct={onEditProduct}
                  onPreviewFunnel={onPreviewFunnel}
                />

                {/* Grande photo portrait 4:5 plein cadre sur fond anthracite subtil */}
                <div className="aspect-[4/5] w-full shrink-0 bg-[#18181B] overflow-hidden relative">
                  <img
                    src={prod.image || SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT}
                    alt={prod.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>

                {/* Pied de carte sobre & aligné */}
                <div className="flex-1 flex flex-col p-3 sm:p-3.5">
                  <h3 className="text-xs sm:text-sm font-bold text-[#111827] line-clamp-2 leading-snug">
                    {prod.name}
                  </h3>

                  <div className="mt-auto pt-2.5 space-y-2">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-[#111827]">
                        {formatCFA(prod.price)}
                      </span>
                      {prod.originalPrice && prod.originalPrice > prod.price && (
                        <span className="text-[11px] text-stone-400 line-through">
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
                      className="w-full py-2 rounded-full bg-[#111827] hover:bg-stone-800 text-white text-[11px] sm:text-xs font-bold transition cursor-pointer"
                    >
                      Voir &amp; Commander
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4">
          <StoreTrustBar
            storeId={(storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || ''}
            storeName={displayStoreName}
          />
        </div>
      </main>

      <footer className="border-t border-stone-200/80 py-6 px-4 text-center text-xs text-stone-500 bg-white">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-bold text-[#111827]">© {new Date().getFullYear()} {displayStoreName}</span>
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#111827]" />
            Boutique officielle vérifiée
          </span>
        </div>
      </footer>

      {/* VUE DÉTAIL PRODUIT ÉDITORIALE */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="bg-[#FAF9F7] w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-stone-200 flex items-center justify-between gap-2 bg-white">
              <div className="flex items-center gap-2 min-w-0">
                {logoUrl ? (
                  <img src={logoUrl} alt={displayStoreName} className="w-7 h-7 rounded-full object-cover border border-stone-200 shrink-0" />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-[#111827] text-white flex items-center justify-center shrink-0">
                    <Store className="w-3.5 h-3.5" />
                  </div>
                )}
                <span className="text-xs font-extrabold text-[#111827] truncate">{displayStoreName}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {cleanPhoneDigits && (
                  <a
                    href={`tel:+${cleanPhoneDigits}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-100 text-[#111827] text-xs font-bold hover:bg-stone-200 transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Appeler</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="p-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="aspect-[4/5] sm:aspect-[4/3] w-full rounded-2xl bg-[#18181B] overflow-hidden">
                <img
                  src={activeImages[activeImageIdx] || SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT}
                  alt={activeProduct.name}
                  className="w-full h-full object-cover"
                />
              </div>

              {activeImages.length > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {activeImages.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`w-14 h-16 rounded-xl overflow-hidden border-2 shrink-0 bg-[#18181B] cursor-pointer ${
                        idx === activeImageIdx ? 'border-[#111827]' : 'border-transparent opacity-70'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <h2 className="text-lg sm:text-xl font-black text-[#111827] leading-snug">
                  {activeProduct.name}
                </h2>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xl sm:text-2xl font-black text-[#111827]">
                    {formatCFA(activeProduct.price)}
                  </span>
                  {activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.price && (
                    <span className="text-sm text-stone-400 line-through">
                      {formatCFA(activeProduct.originalPrice)}
                    </span>
                  )}
                </div>
                {activeProduct.description && (
                  <p className="text-xs sm:text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                    {activeProduct.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between bg-white border border-stone-200 rounded-full px-4 py-2">
                <span className="text-xs font-bold text-stone-700">Quantité</span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                    className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-700 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-black w-6 text-center">{detailQty}</span>
                  <button
                    type="button"
                    onClick={() => setDetailQty((q) => q + 1)}
                    className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setWaModalProduct(activeProduct);
                  }}
                  className="w-full py-3 px-4 rounded-full bg-[#16A34A] hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Commander sur WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onBuyNow(activeProduct, detailQty);
                    setActiveProduct(null);
                  }}
                  className="w-full py-3 px-4 rounded-full bg-[#111827] hover:bg-stone-800 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Acheter maintenant</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onAddToCart(activeProduct, detailQty);
                  setActiveProduct(null);
                }}
                className="w-full py-2.5 rounded-full bg-white border border-stone-300 hover:bg-stone-100 text-[#111827] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Ajouter au panier</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {waModalProduct && (
        <WhatsAppQuickOrderModal
          isOpen={Boolean(waModalProduct)}
          onClose={() => setWaModalProduct(null)}
          product={{
            id: waModalProduct.id,
            name: waModalProduct.name,
            price: waModalProduct.price,
            image: waModalProduct.image,
          }}
          initialQuantity={detailQty}
          storeName={displayStoreName}
          whatsappPhone={whatsappPhone}
          storeId={(storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || ''}
        />
      )}
    </div>
  );
};

export default ThemeEditorialLuxe;

import React, { useState, useMemo } from 'react';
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
} from 'lucide-react';
import { StoreThemeProps, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep } from '../../utils/audio';
import { SHOPIFY_PRODUCT_PLACEHOLDER_DARK } from '../../utils/shopifyPlaceholder';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { WhatsAppQuickOrderModal } from '../../components/common/WhatsAppQuickOrderModal';
import { StoreTrustBar } from '../../components/common/StoreTrustBar';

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
  const [waModalProduct, setWaModalProduct] = useState<StoreProductItem | null>(null);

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
    return list.length > 0 ? list : [SHOPIFY_PRODUCT_PLACEHOLDER_DARK];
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
            {cleanPhoneDigits && (
              <a
                href={`tel:+${cleanPhoneDigits}`}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#0056D2] text-xs font-bold transition"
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
                className="group relative h-full flex flex-col bg-white rounded-2xl border border-slate-200/80 hover:border-blue-300 overflow-hidden shadow-[0_4px_16px_rgba(15,23,42,0.07)] hover:shadow-[0_12px_28px_rgba(15,23,42,0.14)] transition-all duration-200 cursor-pointer hover:-translate-y-0.5 sm:hover:scale-[1.015] hover:z-10"
              >
                <AdminProductQuickBar
                  product={prod}
                  isPublicView={isPublicView}
                  isAdminPreview={isAdminPreview}
                  storeSlug={storeSlug}
                  onEditProduct={onEditProduct}
                  onPreviewFunnel={onPreviewFunnel}
                />

                {/* Cadre photo foncé #121722 plein bord pour sublimer les photos téléphone */}
                <div className="aspect-square w-full shrink-0 bg-[#121722] overflow-hidden relative">
                  <img
                    src={prod.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                    alt={prod.name}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>

                {/* Contenu propre : titre en haut, prix + bouton toujours visible en bas */}
                <div className="flex-1 flex flex-col p-2.5 sm:p-3.5">
                  <div className="space-y-1">
                    {prod.category && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block truncate">
                        {prod.category}
                      </span>
                    )}
                    <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors line-clamp-2 leading-snug">
                      {prod.name}
                    </h3>
                  </div>

                  <div className="mt-auto pt-3 space-y-2">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-[#0056D2]">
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

      {/* VUE DÉTAIL PRODUIT SIMPLE & COMPLÈTE */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Barre supérieure boutique + Appel + Fermer */}
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
              <div className="flex items-center gap-2 min-w-0">
                {logoUrl ? (
                  <img src={logoUrl} alt={displayStoreName} className="w-7 h-7 rounded-lg object-cover border border-slate-200 shrink-0" />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-[#0056D2] text-white flex items-center justify-center shrink-0">
                    <Store className="w-3.5 h-3.5" />
                  </div>
                )}
                <span className="text-xs font-extrabold text-slate-900 truncate">{displayStoreName}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {cleanPhoneDigits && (
                  <a
                    href={`tel:+${cleanPhoneDigits}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-[#0056D2] text-xs font-bold hover:bg-blue-100 transition"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    <span>Appeler</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setActiveProduct(null)}
                  className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 space-y-4">
              {/* Image principale plein cadre sur fond foncé */}
              <div className="aspect-square sm:aspect-[4/3] w-full rounded-2xl bg-[#121722] overflow-hidden">
                <img
                  src={activeImages[activeImageIdx] || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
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
                      className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 bg-[#121722] cursor-pointer ${
                        idx === activeImageIdx ? 'border-[#0056D2]' : 'border-transparent opacity-70'
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                  {activeProduct.name}
                </h2>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xl sm:text-2xl font-black text-[#0056D2]">
                    {formatCFA(activeProduct.price)}
                  </span>
                  {activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.price && (
                    <span className="text-sm text-slate-400 line-through">
                      {formatCFA(activeProduct.originalPrice)}
                    </span>
                  )}
                </div>
                {activeProduct.description && (
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                    {activeProduct.description}
                  </p>
                )}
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

              {/* Boutons d'action clairs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setWaModalProduct(activeProduct);
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-[#16A34A] hover:bg-emerald-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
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
                  className="w-full py-3 px-4 rounded-xl bg-[#0056D2] hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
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
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Ajouter au panier</span>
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

export default ThemeMinimalRoyal;

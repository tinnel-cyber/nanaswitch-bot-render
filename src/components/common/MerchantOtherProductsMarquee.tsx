import React, { useMemo } from 'react';
import { StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep } from '../../utils/audio';

interface MerchantOtherProductsMarqueeProps {
  currentProductId: string;
  allProducts: StoreProductItem[];
  storeName?: string;
  isService?: boolean;
  darkMode?: boolean;
  onSelectProduct: (product: StoreProductItem) => void;
}

const getShortTitle = (name?: string): string => {
  const clean = String(name || 'Produit').trim().replace(/\s+/g, ' ');
  if (clean.length <= 26) return clean;
  return clean.slice(0, 24).trimEnd() + '…';
};

export const MerchantOtherProductsMarquee: React.FC<MerchantOtherProductsMarqueeProps> = ({
  currentProductId,
  allProducts,
  storeName,
  isService = false,
  darkMode = false,
  onSelectProduct,
}) => {
  const otherProducts = useMemo(() => {
    const seen = new Set<string>();
    return (allProducts || []).filter((p) => {
      if (!p || !p.id || p.id === currentProductId || seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }, [allProducts, currentProductId]);

  if (otherProducts.length === 0) return null;

  // Si le marchand a au moins 10 produits (ou 10 autres produits), afficher 2 lignes 5x5 :
  // Ligne 1 : gauche -> droite | Ligne 2 : droite -> gauche
  const useTwoRows = (allProducts?.length || 0) >= 10 && otherProducts.length >= 6;
  const row1Base = useTwoRows ? otherProducts.slice(0, 5) : otherProducts;
  const row2Base = useTwoRows ? otherProducts.slice(5, 10) : [];

  // Répéter les items pour un défilement continu sans coupure même sur grand écran
  const buildTrack = (items: StoreProductItem[]) => {
    if (items.length === 0) return [];
    const minLoop = items.length < 4 ? Math.ceil(6 / items.length) : 2;
    const singleHalf: StoreProductItem[] = [];
    for (let i = 0; i < Math.max(1, Math.floor(minLoop / 2)); i++) {
      singleHalf.push(...items);
    }
    return [...singleHalf, ...singleHalf];
  };

  const row1Track = buildTrack(row1Base);
  const row2Track = buildTrack(row2Base);

  const displayStore = storeName?.trim() || (isService ? 'ce prestataire' : 'ce marchand');
  const headingText = isService
    ? `Autres prestations de ${displayStore}`
    : `Autres produits de ${displayStore}`;
  const subText = isService
    ? 'Découvrez aussi ces offres du même prestataire'
    : 'Découvrez aussi ces articles dans la même boutique';

  const renderCard = (item: StoreProductItem, key: string) => {
    const thumb =
      item.image ||
      (item as any).photoUrl ||
      (Array.isArray(item.images) && item.images[0]) ||
      '';
    const price = Number((item as any).sellingPrice ?? item.price ?? 0);

    return (
      <button
        key={key}
        type="button"
        onClick={() => {
          playTapBeep();
          onSelectProduct(item);
        }}
        className={`group shrink-0 w-[124px] sm:w-[144px] rounded-xl overflow-hidden text-left transition active:scale-[0.98] cursor-pointer border ${
          darkMode
            ? 'bg-slate-900/95 border-slate-700/80 hover:border-amber-400/70'
            : 'bg-white border-slate-300/90 hover:border-[#0056D2] shadow-2xs'
        }`}
      >
        <div
          className={`relative w-full aspect-[4/5] overflow-hidden ${
            darkMode ? 'bg-slate-950' : 'bg-[#121722]'
          }`}
        >
          {thumb ? (
            <img
              src={thumb}
              alt={item.name}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[10px] font-bold text-slate-400">
              Aperçu
            </div>
          )}
        </div>
        <div className="p-2">
          <p
            className={`text-[11px] font-bold leading-tight truncate ${
              darkMode ? 'text-slate-100' : 'text-slate-900'
            }`}
          >
            {getShortTitle(item.name)}
          </p>
          <p
            className={`mt-0.5 text-[11px] font-black ${
              darkMode ? 'text-amber-400' : 'text-[#0056D2]'
            }`}
          >
            {price > 0 ? formatCFA(price) : 'Sur devis'}
          </p>
        </div>
      </button>
    );
  };

  return (
    <section
      aria-label={headingText}
      className={`mt-5 pt-4 border-t overflow-hidden ${
        darkMode ? 'border-slate-800' : 'border-slate-200'
      }`}
    >
      <style>{`
        @keyframes nanaMerchantMarqueeLtr {
          0% { transform: translate3d(-50%, 0, 0); }
          100% { transform: translate3d(0%, 0, 0); }
        }
        @keyframes nanaMerchantMarqueeRtl {
          0% { transform: translate3d(0%, 0, 0); }
          100% { transform: translate3d(-50%, 0, 0); }
        }
        .nana-merchant-track-ltr {
          display: flex;
          width: max-content;
          animation: nanaMerchantMarqueeLtr 24s linear infinite;
          will-change: transform;
        }
        .nana-merchant-track-rtl {
          display: flex;
          width: max-content;
          animation: nanaMerchantMarqueeRtl 24s linear infinite;
          will-change: transform;
        }
        .nana-merchant-marquee-wrap:hover .nana-merchant-track-ltr,
        .nana-merchant-marquee-wrap:hover .nana-merchant-track-rtl,
        .nana-merchant-marquee-wrap:active .nana-merchant-track-ltr,
        .nana-merchant-marquee-wrap:active .nana-merchant-track-rtl {
          animation-play-state: paused;
        }
      `}</style>

      {/* Courte phrase d'introduction */}
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h4
            className={`text-xs sm:text-sm font-black tracking-tight truncate ${
              darkMode ? 'text-white' : 'text-slate-900'
            }`}
          >
            {headingText}
          </h4>
          <p
            className={`text-[11px] mt-0.5 truncate ${
              darkMode ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {subText}
          </p>
        </div>
        <span
          className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full ${
            darkMode
              ? 'bg-slate-800 text-amber-300'
              : 'bg-blue-50 text-[#0056D2]'
          }`}
        >
          {otherProducts.length} {isService ? 'offre' : 'article'}
          {otherProducts.length > 1 ? 's' : ''}
        </span>
      </div>

      {/* Ligne 1 : défilement gauche -> droite */}
      <div className="nana-merchant-marquee-wrap overflow-hidden">
        <div className="nana-merchant-track-ltr gap-2.5 pr-2.5">
          {row1Track.map((item, idx) => renderCard(item, `r1-${item.id}-${idx}`))}
        </div>
      </div>

      {/* Ligne 2 (si >= 10 produits, format 5x5) : défilement droite -> gauche */}
      {useTwoRows && row2Track.length > 0 && (
        <div className="nana-merchant-marquee-wrap overflow-hidden mt-2.5">
          <div className="nana-merchant-track-rtl gap-2.5 pr-2.5">
            {row2Track.map((item, idx) => renderCard(item, `r2-${item.id}-${idx}`))}
          </div>
        </div>
      )}
    </section>
  );
};

export default MerchantOtherProductsMarquee;

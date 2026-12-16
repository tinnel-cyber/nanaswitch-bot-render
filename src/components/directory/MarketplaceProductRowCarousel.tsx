import React, { useEffect, useRef, useState } from 'react';
import { Eye, Package, Play } from 'lucide-react';
import { MarketplaceProductOffer, prefetchStorefrontForOffer } from '../../services/marketDirectoryService';

/**
 * Abrège intelligemment le nom d'un produit pour ne garder que l'essentiel
 * sans couper brutalement au milieu d'un mot, et ajoute "..." si le nom est long.
 */
export function truncateProductTitleEssential(rawName: string, maxChars: number = 22): string {
  const cleaned = String(rawName || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'Produit';
  if (cleaned.length <= maxChars) return cleaned;
  const slice = cleaned.slice(0, maxChars).trimEnd();
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(maxChars * 0.55) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[.,;:\-–—]+$/, '').trim()}...`;
}

interface MarketplaceProductRowCarouselProps {
  products: MarketplaceProductOffer[];
  rowIndex: number;
  autoScroll?: boolean;
  onVisitProduct: (prod: MarketplaceProductOffer) => void;
  onQuickView: (prod: MarketplaceProductOffer) => void;
}

/**
 * Rangée horizontale Marketplace :
 * - Affiche 3 produits côte à côte sur mobile (et 4-5 sur PC)
 * - Si autoScroll=true (1ère ligne de chaque section de 3 couches) : défile automatiquement en boucle dès l'arrivée au viewport
 * - Si autoScroll=false (2ème & 3ème lignes) : en arrêt (zéro RAF, performances maximales), défilement manuel au doigt/souris
 * - Image toujours prioritaire (chargement ultra-rapide même en mauvaise connexion ; la vidéo ne se lance qu'en vue PDP / QuickView)
 * - Proportions asymétriques : grande zone image (aspect-[4/5]) + petit bloc nom/prix compact + fine bordure élégante
 */
export const MarketplaceProductRowCarousel: React.FC<MarketplaceProductRowCarouselProps> = ({
  products,
  rowIndex,
  autoScroll = false,
  onVisitProduct,
  onQuickView
}) => {
  const rowContainerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [isRowInView, setIsRowInView] = useState(autoScroll && rowIndex === 0);
  const isUserInteractingRef = useRef(false);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canInfiniteScroll = autoScroll && products.length >= 4;
  // Duplique la liste uniquement pour les rangées en auto-défilement (économie mémoire & DOM sur les lignes manuelles)
  const renderItems = canInfiniteScroll ? [...products, ...products] : products;

  // Détecte quand le scroll vertical arrive à ce niveau de rangée (uniquement si autoScroll activé)
  useEffect(() => {
    if (!canInfiniteScroll) return;
    const el = rowContainerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsRowInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsRowInView(entry.isIntersecting && entry.intersectionRatio >= 0.25);
      },
      { threshold: [0, 0.25, 0.6] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [canInfiniteScroll]);

  // Défilement horizontal automatique fluide gauche -> droite (boucle infinie) uniquement sur la 1ère ligne de section
  useEffect(() => {
    if (!canInfiniteScroll || !isRowInView) return;
    const track = trackRef.current;
    if (!track) return;

    let rafId = 0;
    let lastTs = 0;
    const speedPxPerSec = 26; // vitesse douce et lisible

    const step = (ts: number) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(50, ts - lastTs);
      lastTs = ts;

      if (!isUserInteractingRef.current && track.scrollWidth > track.clientWidth) {
        const halfWidth = track.scrollWidth / 2;
        track.scrollLeft += (speedPxPerSec * dt) / 1000;
        if (track.scrollLeft >= halfWidth) {
          track.scrollLeft -= halfWidth;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [canInfiniteScroll, isRowInView]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    };
  }, []);

  const pauseAutoScroll = () => {
    isUserInteractingRef.current = true;
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
  };

  const scheduleResumeAutoScroll = () => {
    if (resumeTimerRef.current) clearTimeout(resumeTimerRef.current);
    resumeTimerRef.current = setTimeout(() => {
      isUserInteractingRef.current = false;
    }, 2200);
  };

  const renderCard = (prod: MarketplaceProductOffer, idx: number) => {
    const isLiveNow = Boolean(prod.isLiveNow);
    const hasDiscount = Boolean(prod.originalPrice && prod.originalPrice > prod.price);
    const discountPct = hasDiscount
      ? Math.round(((prod.originalPrice! - prod.price) / prod.originalPrice!) * 100)
      : 0;

    return (
      <div
        key={`${prod.storeId}_${prod.id}_${idx}`}
        onClick={() => onVisitProduct(prod)}
        onMouseEnter={() => prefetchStorefrontForOffer(prod)}
        onTouchStart={() => prefetchStorefrontForOffer(prod)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onVisitProduct(prod);
          }
        }}
        className={`group relative shrink-0 flex flex-col bg-white rounded-xl overflow-hidden transition-all duration-200 cursor-pointer hover:-translate-y-0.5 ${
          canInfiniteScroll
            ? 'w-[calc((100%-16px)/3)] min-w-[112px] sm:w-[195px] md:w-[210px]'
            : 'w-full'
        } ${
          isLiveNow
            ? 'border-[1.5px] border-blue-500 ring-1 ring-blue-200 shadow-[0_4px_14px_rgba(0,86,210,0.16)]'
            : 'border-[1.5px] border-slate-300/90 hover:border-[#0056D2] shadow-[0_4px_14px_rgba(15,23,42,0.08)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.15)]'
        }`}
      >
        {/* GRANDE ZONE IMAGE (aspect-[4/5] -> ~72% du cadre) — toujours image légère d'abord, jamais de vidéo lourde */}
        <div className="aspect-[4/5] w-full shrink-0 bg-[#121722] overflow-hidden relative">
          {prod.imageUrl ? (
            <img
              src={prod.imageUrl}
              alt={prod.name}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-600">
              <Package className="w-6 h-6" />
            </div>
          )}

          {/* Badge discret si le produit contient aussi une vidéo (se lit uniquement en PDP / QuickView) */}
          {prod.videoUrl && (
            <span
              className="absolute top-1.5 left-1.5 inline-flex items-center justify-center w-5 h-5 rounded-full bg-black/65 text-white shadow-xs pointer-events-none"
              title="Vidéo disponible dans la fiche produit"
            >
              <Play className="w-2.5 h-2.5 fill-current translate-x-[0.5px]" />
            </span>
          )}

          {/* Badge LIVE ou Promo -XX% */}
          {(isLiveNow || Boolean(prod.hasLiveDemo)) ? (
            <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[8px] font-black uppercase shadow-md pointer-events-none">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
              <span>{prod.hasLiveDemo && !isLiveNow ? 'VOIR DIRECT' : 'LIVE'}</span>
            </span>
          ) : hasDiscount ? (
            <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-[#0056D2] text-white text-[9px] font-black shadow-md pointer-events-none">
              -{discountPct}%
            </span>
          ) : null}

          {/* Bouton Aperçu rapide */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prefetchStorefrontForOffer(prod);
              onQuickView(prod);
            }}
            title="Aperçu rapide"
            aria-label={`Aperçu rapide de ${prod.name}`}
            className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full bg-white/95 hover:bg-[#0056D2] text-slate-700 hover:text-white shadow-md flex items-center justify-center transition cursor-pointer"
          >
            <Eye className="w-3 h-3" />
          </button>
        </div>

        {/* ZONE BASSE COMPACTE (~28% du cadre) : uniquement l'essentiel abrégé du nom + prix */}
        <div className="px-1.5 py-1.5 sm:px-2.5 sm:py-2 flex flex-col justify-between bg-white border-t border-slate-100">
          <h4
            title={prod.name}
            className="text-[10.5px] sm:text-xs font-extrabold text-slate-900 group-hover:text-[#0056D2] transition-colors truncate leading-tight"
          >
            {truncateProductTitleEssential(prod.name, 20)}
          </h4>
          <div className="mt-1 flex items-baseline justify-between gap-1">
            <span className="text-[11px] sm:text-xs font-black text-[#0056D2] truncate">
              {prod.price.toLocaleString('fr-FR')} F
            </span>
            {hasDiscount && (
              <span className="hidden sm:inline text-[9.5px] text-slate-400 line-through truncate">
                {prod.originalPrice!.toLocaleString('fr-FR')} F
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div ref={rowContainerRef} className="w-full">
      {canInfiniteScroll ? (
        <div
          ref={trackRef}
          onMouseEnter={pauseAutoScroll}
          onMouseLeave={scheduleResumeAutoScroll}
          onTouchStart={pauseAutoScroll}
          onTouchEnd={scheduleResumeAutoScroll}
          onTouchCancel={scheduleResumeAutoScroll}
          className="flex items-stretch gap-2 sm:gap-3 overflow-x-auto no-scrollbar pb-1"
        >
          {renderItems.map((prod, idx) => renderCard(prod, idx))}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3 items-stretch">
          {products.map((prod, idx) => renderCard(prod, idx))}
        </div>
      )}
    </div>
  );
};

export default MarketplaceProductRowCarousel;

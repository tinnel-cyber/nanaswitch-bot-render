import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Store,
  ArrowRight,
  Package,
  MapPin,
  CheckCircle2,
  Loader2,
  Compass,
} from 'lucide-react';
import {
  MarketplaceProductOffer,
  fetchCrossStoreDiscoveryProducts,
  buildMarketplaceProductUrl,
  prefetchStorefrontForOffer,
} from '../../services/marketDirectoryService';

export interface CrossStoreDiscoveryFeedProps {
  currentStoreId?: string | null;
  currentStoreSlug?: string | null;
  preferredCategory?: string | null;
  onSelectOffer?: (offer: MarketplaceProductOffer) => void;
  onOpenMarketplace?: () => void;
}

const PAGE_SIZE = 12;
const MAX_OFFERS = 60;

export const CrossStoreDiscoveryFeed: React.FC<CrossStoreDiscoveryFeedProps> = ({
  currentStoreId,
  currentStoreSlug,
  preferredCategory,
  onSelectOffer,
  onOpenMarketplace,
}) => {
  const [offers, setOffers] = useState<MarketplaceProductOffer[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);

  const offsetRef = useRef<number>(0);
  const loadingRef = useRef<boolean>(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const loadPage = useCallback(
    async (reset: boolean) => {
      if (loadingRef.current) return;
      if (!reset && offsetRef.current >= MAX_OFFERS) {
        setHasMore(false);
        return;
      }
      loadingRef.current = true;

      if (reset) {
        setIsInitialLoading(true);
        offsetRef.current = 0;
      } else {
        setIsLoadingMore(true);
      }

      try {
        const res = await fetchCrossStoreDiscoveryProducts({
          excludeStoreId: currentStoreId,
          excludeSlug: currentStoreSlug,
          preferredCategory,
          offset: reset ? 0 : offsetRef.current,
          limit: PAGE_SIZE,
        });

        setTotal(res.total);

        if (reset) {
          const capped = res.items.slice(0, MAX_OFFERS);
          setOffers(capped);
          offsetRef.current = capped.length;
          setHasMore(res.hasMore && capped.length < MAX_OFFERS);
        } else {
          setOffers((prev) => {
            const seen = new Set(prev.map((p) => `${p.storeId}::${p.id}`));
            const fresh = res.items.filter((p) => !seen.has(`${p.storeId}::${p.id}`));
            return [...prev, ...fresh].slice(0, MAX_OFFERS);
          });
          offsetRef.current = Math.min(MAX_OFFERS, offsetRef.current + res.items.length);
          setHasMore(res.hasMore && offsetRef.current < MAX_OFFERS);
        }
      } finally {
        loadingRef.current = false;
        setIsInitialLoading(false);
        setIsLoadingMore(false);
      }
    },
    [currentStoreId, currentStoreSlug, preferredCategory]
  );

  // Recharger quand la boutique courante change (boucle infinie de boutique en boutique)
  useEffect(() => {
    loadPage(true);
  }, [loadPage]);

  // Infinite scroll via IntersectionObserver
  useEffect(() => {
    if (!hasMore || isInitialLoading || isLoadingMore) return;
    const node = sentinelRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadPage(false);
        }
      },
      { rootMargin: '240px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [hasMore, isInitialLoading, isLoadingMore, loadPage]);

  const handleCardClick = (offer: MarketplaceProductOffer) => {
    if (onSelectOffer) {
      onSelectOffer(offer);
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.href = buildMarketplaceProductUrl(offer);
    }
  };

  const handleMarketplaceClick = () => {
    if (onOpenMarketplace) {
      onOpenMarketplace();
      return;
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/market';
    }
  };

  const handleCreateStoreClick = () => {
    if (typeof window !== 'undefined') {
      window.location.href = '/signup';
    }
  };

  if (!isInitialLoading && offers.length === 0) {
    return null;
  }

  // Première ligne de produits (jusqu'à 6 articles) + suite chargée automatiquement en dessous
  const firstRowOffers = offers.slice(0, 6);
  const extraAutoLoadedOffers = offers.slice(6);

  return (
    <section
      aria-label="Voir les produits d'autres boutiques sur Mouhoun"
      className="w-full bg-slate-50 border-t border-slate-200/90 mt-8 py-7 sm:py-10 px-3 sm:px-6 font-sans text-slate-900 overflow-x-hidden"
    >
      <div className="max-w-7xl mx-auto space-y-5">
        {/* 1. EN-TÊTE COMPACT : Titre à gauche + Petit bouton "Voir le Marketplace" à droite */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-full bg-blue-50 text-[#0056D2] text-[10px] font-extrabold uppercase tracking-wide shrink-0">
              Sélection
            </span>
            <h2 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 truncate">
              Voir les produits d&apos;autres boutiques
            </h2>
          </div>

          <button
            type="button"
            onClick={handleMarketplaceClick}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-800 hover:text-blue-700 text-[11px] sm:text-xs font-bold shadow-2xs transition cursor-pointer shrink-0"
          >
            <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-600 shrink-0" />
            <span>Voir le Marketplace</span>
            <ArrowRight className="w-3 h-3 shrink-0" />
          </button>
        </div>

        {/* 2. UNE LIGNE DE PRODUITS D'AUTRES BOUTIQUES (Scroll horizontal fluide • ×3 visible sur mobile) */}
        {isInitialLoading ? (
          <div className="flex gap-2.5 sm:gap-4 overflow-hidden">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="w-[31vw] min-w-[112px] sm:w-48 shrink-0 rounded-xl sm:rounded-2xl bg-white border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="aspect-square bg-slate-200" />
                <div className="p-2 sm:p-3 space-y-1.5">
                  <div className="h-3 bg-slate-200 rounded w-3/4" />
                  <div className="h-3.5 bg-slate-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="flex gap-2 sm:gap-3.5 overflow-x-auto scrollbar-none pb-1 -mx-1 px-1 snap-x snap-mandatory">
              {firstRowOffers.map((offer) => {
                const discountPct =
                  offer.originalPrice && offer.originalPrice > offer.price
                    ? Math.round(((offer.originalPrice - offer.price) / offer.originalPrice) * 100)
                    : 0;
                const lowerTheme = String(offer.activeThemeId || '').toLowerCase();
                const isServiceOffer = lowerTheme.includes('service-portfolio') || lowerTheme.includes('service');
                const isDigitalOffer = lowerTheme.includes('digital');
                const isLiveOffer = lowerTheme.includes('livestream');

                return (
                  <article
                    key={`row_${offer.storeId}::${offer.id}`}
                    onClick={() => handleCardClick(offer)}
                    onMouseEnter={() => prefetchStorefrontForOffer(offer)}
                    onTouchStart={() => prefetchStorefrontForOffer(offer)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleCardClick(offer);
                      }
                    }}
                    className="w-[31vw] min-w-[112px] max-w-[155px] sm:w-48 sm:max-w-none shrink-0 snap-start group bg-white rounded-xl sm:rounded-2xl border border-slate-200/90 hover:border-blue-300 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between cursor-pointer"
                  >
                    <div>
                      <div className="aspect-square bg-slate-100 overflow-hidden relative">
                        {offer.imageUrl ? (
                          <img
                            src={offer.imageUrl}
                            alt={offer.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-300">
                            <Package className="w-6 h-6" />
                          </div>
                        )}
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-white/95 text-[8px] sm:text-[9.5px] font-bold text-slate-800 shadow-xs truncate max-w-[82%] inline-flex items-center gap-0.5 pointer-events-none">
                          <Store className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-blue-600 shrink-0" />
                          <span className="truncate">{offer.storeName}</span>
                        </span>
                        {discountPct > 0 && (
                          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[8px] sm:text-[9.5px] font-black shadow-xs pointer-events-none">
                            -{discountPct}%
                          </span>
                        )}
                        {(isServiceOffer || isDigitalOffer || isLiveOffer) && (
                          <span
                            className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full text-[7.5px] sm:text-[9px] font-black shadow-xs pointer-events-none ${
                              isServiceOffer
                                ? 'bg-amber-500 text-slate-950'
                                : isDigitalOffer
                                ? 'bg-purple-600 text-white'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {isServiceOffer ? 'Service' : isDigitalOffer ? 'Digital' : 'Live'}
                          </span>
                        )}
                      </div>
                      <div className="p-1.5 sm:p-2.5 space-y-0.5">
                        <h3 className="text-[10.5px] sm:text-xs font-bold text-slate-900 group-hover:text-blue-700 line-clamp-1 leading-tight">
                          {offer.name}
                        </h3>
                        <div className="flex items-baseline gap-1 flex-wrap">
                          <span className="text-[11px] sm:text-sm font-black text-blue-700">
                            {offer.price.toLocaleString('fr-FR')} F
                          </span>
                          {offer.originalPrice && offer.originalPrice > offer.price && (
                            <span className="text-[8.5px] sm:text-[10px] text-slate-400 line-through">
                              {offer.originalPrice.toLocaleString('fr-FR')} F
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* 3. CARTE MINCE STYLÉE : "Créer votre boutique ou service" */}
            <div
              role="button"
              tabIndex={0}
              onClick={handleCreateStoreClick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCreateStoreClick();
                }
              }}
              className="w-full rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-900 hover:from-blue-950 hover:to-indigo-800 border border-blue-400/25 px-4 sm:px-6 py-3 sm:py-3.5 shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                  <Store className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white tracking-tight truncate">
                    Créer votre boutique ou service
                  </div>
                  <div className="text-[10.5px] sm:text-xs text-blue-200/85 truncate">
                    Ouvrez votre espace en 1 clic et vendez sur Mouhoun
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white text-slate-950 text-[11px] sm:text-xs font-black shrink-0 group-hover:bg-amber-400 transition-colors shadow-xs">
                <span>Démarrer</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </div>

            {/* 4. ICÔNE "VOIR D'AUTRES BOUTIQUES" + CHARGEMENT AUTOMATIQUE AU SCROLL */}
            <div className="pt-1 space-y-4">
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    if (hasMore && !isLoadingMore) loadPage(false);
                    else handleMarketplaceClick();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-blue-700 text-xs font-bold shadow-2xs transition cursor-pointer"
                >
                  {isLoadingMore ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  ) : (
                    <Store className="w-3.5 h-3.5 text-blue-600" />
                  )}
                  <span>
                    {isLoadingMore
                      ? "Chargement d'autres boutiques..."
                      : "Voir d'autres boutiques"}
                  </span>
                  {total > 0 && (
                    <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700">
                      {total}
                    </span>
                  )}
                </button>
              </div>

              {/* Suite des produits chargée automatiquement en grille ×3 sur mobile */}
              {extraAutoLoadedOffers.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-3 lg:grid-cols-4 gap-2 sm:gap-4">
                  {extraAutoLoadedOffers.map((offer) => {
                    const discountPct =
                      offer.originalPrice && offer.originalPrice > offer.price
                        ? Math.round(((offer.originalPrice - offer.price) / offer.originalPrice) * 100)
                        : 0;
                    const lowerTheme = String(offer.activeThemeId || '').toLowerCase();
                    const isServiceOffer = lowerTheme.includes('service-portfolio') || lowerTheme.includes('service');
                    const isDigitalOffer = lowerTheme.includes('digital');
                    const isLiveOffer = lowerTheme.includes('livestream');

                    return (
                      <article
                        key={`extra_${offer.storeId}::${offer.id}`}
                        onClick={() => handleCardClick(offer)}
                        onMouseEnter={() => prefetchStorefrontForOffer(offer)}
                        onTouchStart={() => prefetchStorefrontForOffer(offer)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardClick(offer);
                          }
                        }}
                        className="group bg-white rounded-xl sm:rounded-2xl border border-slate-200/90 hover:border-blue-300 overflow-hidden shadow-2xs hover:shadow-md transition-all flex flex-col justify-between cursor-pointer hover:-translate-y-0.5"
                      >
                        <div>
                          <div className="aspect-square bg-slate-100 overflow-hidden relative">
                            {offer.imageUrl ? (
                              <img
                                src={offer.imageUrl}
                                alt={offer.name}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-300">
                                <Package className="w-6 h-6" />
                              </div>
                            )}
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded-full bg-white/95 text-[8px] sm:text-[9.5px] font-bold text-slate-800 shadow-xs truncate max-w-[82%] inline-flex items-center gap-0.5 pointer-events-none">
                              <Store className="w-2 h-2 sm:w-2.5 sm:h-2.5 text-blue-600 shrink-0" />
                              <span className="truncate">{offer.storeName}</span>
                              {offer.verified && (
                                <CheckCircle2 className="hidden sm:inline w-2.5 h-2.5 text-blue-600 shrink-0" />
                              )}
                            </span>
                            {discountPct > 0 && (
                              <span className="absolute top-1 right-1 px-1 py-0.5 rounded-full bg-rose-600 text-white text-[8px] sm:text-[9.5px] font-black shadow-xs pointer-events-none">
                                -{discountPct}%
                              </span>
                            )}
                            {(isServiceOffer || isDigitalOffer || isLiveOffer) && (
                              <span
                                className={`absolute bottom-1 left-1 px-1.5 py-0.5 rounded-full text-[7.5px] sm:text-[9px] font-black shadow-xs pointer-events-none ${
                                  isServiceOffer
                                    ? 'bg-amber-500 text-slate-950'
                                    : isDigitalOffer
                                    ? 'bg-purple-600 text-white'
                                    : 'bg-rose-600 text-white'
                                }`}
                              >
                                {isServiceOffer ? '🛠️ Service' : isDigitalOffer ? '💻 Digital' : '🔴 Live'}
                              </span>
                            )}
                          </div>
                          <div className="p-1.5 sm:p-3 space-y-0.5">
                            <h3 className="text-[10.5px] sm:text-sm font-bold text-slate-900 group-hover:text-blue-700 line-clamp-2 leading-tight">
                              {offer.name}
                            </h3>
                            <div className="flex items-baseline gap-1 flex-wrap">
                              <span className="text-[11px] sm:text-base font-black text-blue-700">
                                {offer.price.toLocaleString('fr-FR')} F
                              </span>
                              {offer.originalPrice && offer.originalPrice > offer.price && (
                                <span className="text-[8.5px] sm:text-[11px] text-slate-400 line-through">
                                  {offer.originalPrice.toLocaleString('fr-FR')} F
                                </span>
                              )}
                            </div>
                            {offer.city && (
                              <div className="hidden sm:flex items-center gap-1 text-[10px] text-slate-500 truncate">
                                <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                <span className="truncate">{offer.city}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Sentinelle invisible qui déclenche automatiquement le chargement d'autres boutiques au scroll */}
              <div ref={sentinelRef} className="h-4 w-full" aria-hidden="true" />
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default CrossStoreDiscoveryFeed;

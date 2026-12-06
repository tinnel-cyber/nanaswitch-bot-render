import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Sparkles,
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
        setHasMore(res.hasMore);

        if (reset) {
          setOffers(res.items);
          offsetRef.current = res.items.length;
        } else {
          setOffers((prev) => {
            const seen = new Set(prev.map((p) => `${p.storeId}::${p.id}`));
            const fresh = res.items.filter((p) => !seen.has(`${p.storeId}::${p.id}`));
            return [...prev, ...fresh];
          });
          offsetRef.current += res.items.length;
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

  if (!isInitialLoading && offers.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Découvrir d'autres produits sur NaNa Market"
      className="w-full bg-slate-50 border-t border-slate-200/90 mt-10 py-10 sm:py-14 px-4 sm:px-6 font-sans text-slate-900"
    >
      <div className="max-w-7xl mx-auto space-y-6">
        {/* En-tête de la boucle de découverte inter-boutiques */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-black uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>NaNa Market • Découverte Inter-Boutiques</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black tracking-tight text-slate-900">
              Autres produits d&apos;autres boutiques qui pourraient vous plaire
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Cliquez sur un article pour visiter directement sa boutique officielle et continuer votre découverte.
              {total > 0 && (
                <span className="ml-1.5 font-semibold text-slate-700">
                  ({total} offre{total > 1 ? 's' : ''} disponible{total > 1 ? 's' : ''})
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={handleMarketplaceClick}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-800 hover:text-blue-700 text-xs font-bold shadow-2xs transition cursor-pointer shrink-0"
          >
            <Compass className="w-3.5 h-3.5 text-blue-600" />
            <span>Explorer toute la Marketplace</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Grille de produits inter-boutiques */}
        {isInitialLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white border border-slate-200 overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-3 space-y-2">
                  <div className="h-3.5 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-1/2" />
                  <div className="h-8 bg-slate-100 rounded-xl w-full mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
              {offers.map((offer) => {
                const discountPct =
                  offer.originalPrice && offer.originalPrice > offer.price
                    ? Math.round(((offer.originalPrice - offer.price) / offer.originalPrice) * 100)
                    : 0;
                const lowerTheme = String(offer.activeThemeId || '').toLowerCase();
                const isServiceOffer = lowerTheme.includes('service-portfolio') || lowerTheme.includes('service');
                const isDigitalOffer = lowerTheme.includes('digital');
                const isLiveOffer = lowerTheme.includes('livestream');
                const ctaLabel = isServiceOffer
                  ? 'Voir la prestation'
                  : isDigitalOffer
                  ? "Voir l'offre digitale"
                  : isLiveOffer
                  ? 'Voir le Live'
                  : 'Voir sur la boutique';

                return (
                  <article
                    key={`${offer.storeId}::${offer.id}`}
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
                    className="group bg-white rounded-2xl border border-slate-200/90 hover:border-blue-300 overflow-hidden shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col justify-between cursor-pointer hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="aspect-[4/3] bg-slate-100 overflow-hidden relative">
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
                            <Package className="w-8 h-8" />
                          </div>
                        )}

                        {/* Badge boutique source */}
                        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1 pointer-events-none">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/95 backdrop-blur-xs text-[10px] font-bold text-slate-800 shadow-xs truncate max-w-[78%]">
                            <Store className="w-2.5 h-2.5 text-blue-600 shrink-0" />
                            <span className="truncate">{offer.storeName}</span>
                            {offer.verified && (
                              <CheckCircle2 className="w-2.5 h-2.5 text-blue-600 shrink-0" />
                            )}
                          </span>

                          {discountPct > 0 && (
                            <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black shadow-xs shrink-0">
                              -{discountPct}%
                            </span>
                          )}
                        </div>

                        {(isServiceOffer || isDigitalOffer || isLiveOffer) && (
                          <span
                            className={`absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[9.5px] font-black shadow-xs pointer-events-none ${
                              isServiceOffer
                                ? 'bg-amber-500 text-slate-950'
                                : isDigitalOffer
                                ? 'bg-purple-600 text-white'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {isServiceOffer ? '🛠️ Prestation' : isDigitalOffer ? '💻 Digital' : '🔴 Live'}
                          </span>
                        )}
                      </div>

                      <div className="p-3 space-y-1.5">
                        <h3 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2 leading-snug">
                          {offer.name}
                        </h3>

                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span className="text-sm sm:text-base font-black text-blue-700">
                            {offer.price.toLocaleString('fr-FR')} F
                          </span>
                          {offer.originalPrice && offer.originalPrice > offer.price && (
                            <span className="text-[11px] text-slate-400 line-through">
                              {offer.originalPrice.toLocaleString('fr-FR')} F
                            </span>
                          )}
                        </div>

                        {(offer.city || offer.category) && (
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 truncate">
                            {offer.city && (
                              <span className="inline-flex items-center gap-0.5 truncate">
                                <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                                {offer.city}
                              </span>
                            )}
                            {offer.city && offer.category && <span>•</span>}
                            {offer.category && <span className="truncate">{offer.category}</span>}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-3 pb-3 pt-1">
                      <div className="w-full py-2 px-3 rounded-xl bg-slate-900 group-hover:bg-blue-600 text-white text-[11px] sm:text-xs font-bold transition-colors flex items-center justify-center gap-1.5">
                        <span>{ctaLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Sentinelle Infinite Scroll + Bouton manuel */}
            <div ref={sentinelRef} className="pt-4 flex flex-col items-center justify-center gap-3">
              {isLoadingMore && (
                <div className="inline-flex items-center gap-2 text-xs font-bold text-blue-700">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Chargement d&apos;autres produits...</span>
                </div>
              )}

              {hasMore && !isLoadingMore && (
                <button
                  type="button"
                  onClick={() => loadPage(false)}
                  className="px-5 py-2.5 rounded-xl bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-400 text-slate-800 hover:text-blue-700 text-xs font-bold shadow-2xs transition cursor-pointer"
                >
                  Charger plus de produits d&apos;autres boutiques
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
};

export default CrossStoreDiscoveryFeed;

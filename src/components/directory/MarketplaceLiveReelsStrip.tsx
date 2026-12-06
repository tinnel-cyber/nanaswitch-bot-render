import React, { useMemo, useState } from 'react';
import { Play, Radio, Eye, X, ChevronUp, ChevronDown, MessageCircle, Zap, ExternalLink, Flame } from 'lucide-react';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';
import { WhatsAppQuickOrderModal, WhatsAppQuickOrderPayload } from '../common/WhatsAppQuickOrderModal';
import { isDigitalProduct } from '../../themes/themeUtils';

export interface MarketplaceReelItem {
  id: string;
  title: string;
  price: number;
  image?: string;
  videoUrl?: string;
  storeName: string;
  storeSlug: string;
  storeId?: string;
  storeWhatsapp?: string;
  isLiveNow?: boolean;
  liveViewersCount?: number;
  isDigital?: boolean;
  hasLiveDemo?: boolean;
  rawProduct?: any;
}

interface MarketplaceLiveReelsStripProps {
  products: any[];
  stores: any[];
  onVisitStore: (storeSlug: string) => void;
  onOpenProduct?: (product: any) => void;
}

function isDirectPlayableVideo(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(url.trim());
}

export const MarketplaceLiveReelsStrip: React.FC<MarketplaceLiveReelsStripProps> = ({
  products,
  stores,
  onVisitStore,
  onOpenProduct,
}) => {
  const [activeReelIndex, setActiveReelIndex] = useState<number | null>(null);
  const [waOrderPayload, setWaOrderPayload] = useState<WhatsAppQuickOrderPayload | null>(null);

  const reels = useMemo<MarketplaceReelItem[]>(() => {
    const storeBySlug = new Map<string, any>();
    for (const s of stores || []) {
      if (s?.slug) storeBySlug.set(String(s.slug), s);
      if (s?.id) storeBySlug.set(String(s.id), s);
    }

    const items: MarketplaceReelItem[] = [];
    const seen = new Set<string>();

    // 1. Priorité aux boutiques / produits EN DIRECT maintenant
    for (const p of products || []) {
      if (!p?.id || seen.has(p.id)) continue;
      const storeRef = storeBySlug.get(String(p.storeSlug || p.storeId || '')) || {};
      const isLive = Boolean(p.isLiveNow || storeRef.isLiveNow);
      const hasVideo = Boolean(p.videoUrl);
      const hasVisual = Boolean(p.image || p.videoUrl);
      if (!hasVisual) continue;

      if (isLive || hasVideo || p.hasLiveDemo) {
        seen.add(p.id);
        items.push({
          id: String(p.id),
          title: p.name || 'Offre en direct',
          price: Number(p.price) || 0,
          image: p.image,
          videoUrl: p.videoUrl,
          storeName: p.storeName || storeRef.storeName || 'Boutique',
          storeSlug: p.storeSlug || storeRef.slug || '',
          storeId: p.storeId || storeRef.id,
          storeWhatsapp: p.storeWhatsapp || storeRef.whatsappPhone || storeRef.wPhone || '',
          isLiveNow: isLive,
          liveViewersCount: Number(p.liveViewersCount || storeRef.liveViewersCount || 0),
          isDigital: isDigitalProduct(p, { storeThemeId: storeRef.themeId }),
          hasLiveDemo: Boolean(p.hasLiveDemo),
          rawProduct: p,
        });
      }
    }

    // 2. Compléter jusqu'à 10 cartes avec les meilleurs produits illustrés du Marketplace
    for (const p of products || []) {
      if (items.length >= 10) break;
      if (!p?.id || seen.has(p.id) || !p.image) continue;
      const storeRef = storeBySlug.get(String(p.storeSlug || p.storeId || '')) || {};
      seen.add(p.id);
      items.push({
        id: String(p.id),
        title: p.name || 'Produit tendance',
        price: Number(p.price) || 0,
        image: p.image,
        videoUrl: p.videoUrl,
        storeName: p.storeName || storeRef.storeName || 'Boutique',
        storeSlug: p.storeSlug || storeRef.slug || '',
        storeId: p.storeId || storeRef.id,
        storeWhatsapp: p.storeWhatsapp || storeRef.whatsappPhone || storeRef.wPhone || '',
        isLiveNow: Boolean(p.isLiveNow || storeRef.isLiveNow),
        liveViewersCount: Number(p.liveViewersCount || storeRef.liveViewersCount || 0),
        isDigital: isDigitalProduct(p, { storeThemeId: storeRef.themeId }),
        hasLiveDemo: Boolean(p.hasLiveDemo),
        rawProduct: p,
      });
    }

    // Tri : EN DIRECT en premier, puis vidéos, puis le reste
    return items.sort((a, b) => {
      if (a.isLiveNow && !b.isLiveNow) return -1;
      if (!a.isLiveNow && b.isLiveNow) return 1;
      if (a.videoUrl && !b.videoUrl) return -1;
      if (!a.videoUrl && b.videoUrl) return 1;
      return 0;
    });
  }, [products, stores]);

  if (reels.length === 0) return null;

  const activeReel = activeReelIndex !== null ? reels[activeReelIndex] || null : null;
  const liveCount = reels.filter((r) => r.isLiveNow).length;

  return (
    <>
      <section className="mb-6" aria-label="Vidéos & Lives Shopping en cours">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase tracking-wider shrink-0">
              <Radio className="w-3 h-3 animate-pulse" />
              Live &amp; Reels
            </span>
            <h3 className="text-sm sm:text-base font-black text-gray-900 truncate">
              Découvrir en vidéo &amp; en direct
            </h3>
            {liveCount > 0 && (
              <span className="text-[11px] font-bold text-rose-600 shrink-0">
                • {liveCount} en direct
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold text-gray-400 hidden sm:inline">
            Glissez pour explorer →
          </span>
        </div>

        {/* Bande horizontale 9:16 style TikTok Shopping */}
        <div className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scrollbar-hide">
          {reels.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveReelIndex(idx);
              }}
              className="group relative w-[124px] sm:w-[142px] aspect-[9/15] rounded-2xl overflow-hidden bg-slate-900 shrink-0 snap-start border border-gray-200 shadow-sm hover:shadow-md transition cursor-pointer text-left"
            >
              {item.image ? (
                <img
                  src={item.image}
                  alt={item.title}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950" />
              )}

              {/* Dégradé lisible */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35" />

              {/* Badge haut gauche */}
              <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                {item.isLiveNow ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black uppercase shadow">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                    LIVE
                  </span>
                ) : item.videoUrl ? (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-black/65 text-white text-[9px] font-bold backdrop-blur-xs">
                    <Play className="w-2.5 h-2.5 fill-white" />
                    Vidéo
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/60 text-amber-300 text-[9px] font-bold backdrop-blur-xs">
                    <Flame className="w-2.5 h-2.5" />
                    Top
                  </span>
                )}

                {item.isLiveNow && (item.liveViewersCount || 0) > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/60 text-white text-[9px] font-bold">
                    <Eye className="w-2.5 h-2.5" />
                    {item.liveViewersCount}
                  </span>
                )}
              </div>

              {/* Icône Play centrale discrète */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-9 h-9 rounded-full bg-black/45 border border-white/30 backdrop-blur-xs flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                </div>
              </div>

              {/* Infos produit en bas */}
              <div className="absolute bottom-2 left-2 right-2 space-y-0.5">
                <p className="text-[11px] font-extrabold text-white line-clamp-2 leading-tight drop-shadow">
                  {item.title}
                </p>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-black text-emerald-300 tabular-nums">
                    {item.price > 0 ? formatCFA(item.price) : 'Voir'}
                  </span>
                </div>
                <p className="text-[9px] text-white/75 truncate">{item.storeName}</p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Fullscreen Vertical TikTok Shopping Viewer */}
      {activeReel && activeReelIndex !== null && (
        <div
          className="fixed inset-0 z-[125] bg-black/92 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setActiveReelIndex(null)}
        >
          <div
            className="relative w-full h-full sm:max-w-[400px] sm:max-h-[86vh] sm:rounded-3xl overflow-hidden bg-slate-950 border border-white/15 shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Media full-bleed */}
            <div className="relative flex-1 bg-black overflow-hidden">
              {isDirectPlayableVideo(activeReel.videoUrl) ? (
                <video
                  key={activeReel.id}
                  src={activeReel.videoUrl}
                  poster={activeReel.image}
                  autoPlay
                  loop
                  playsInline
                  controls={false}
                  className="w-full h-full object-cover"
                />
              ) : activeReel.image ? (
                <img
                  src={activeReel.image}
                  alt={activeReel.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-900" />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/20 to-black/50 pointer-events-none" />

              {/* Top Bar */}
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-10">
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    const slug = activeReel.storeSlug;
                    setActiveReelIndex(null);
                    if (slug) onVisitStore(slug);
                  }}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white text-xs font-extrabold cursor-pointer hover:bg-black/80 transition max-w-[75%]"
                >
                  {activeReel.isLiveNow && (
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
                  )}
                  <span className="truncate">{activeReel.storeName}</span>
                  <ExternalLink className="w-3 h-3 text-white/70 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveReelIndex(null)}
                  className="w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white border border-white/15 flex items-center justify-center cursor-pointer transition"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Navigation Précédent / Suivant */}
              <div className="absolute right-3 top-1/2 -translate-y-1/2 flex flex-col gap-2 z-10">
                <button
                  type="button"
                  disabled={activeReelIndex <= 0}
                  onClick={() => {
                    playTapBeep();
                    setActiveReelIndex((i) => (i !== null && i > 0 ? i - 1 : i));
                  }}
                  className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-30 text-white border border-white/20 flex items-center justify-center cursor-pointer transition"
                  title="Offre précédente"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={activeReelIndex >= reels.length - 1}
                  onClick={() => {
                    playTapBeep();
                    setActiveReelIndex((i) => (i !== null && i < reels.length - 1 ? i + 1 : i));
                  }}
                  className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 disabled:opacity-30 text-white border border-white/20 flex items-center justify-center cursor-pointer transition"
                  title="Offre suivante"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </div>

              {/* Overlay Produit & Boutons d'achat direct */}
              <div className="absolute bottom-4 left-4 right-4 z-10 space-y-3">
                <div className="space-y-1 pr-12">
                  {activeReel.isLiveNow && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black uppercase">
                      🔴 EN DIRECT MAINTENANT
                    </span>
                  )}
                  <h4 className="text-base sm:text-lg font-black text-white leading-snug drop-shadow">
                    {activeReel.title}
                  </h4>
                  <p className="text-lg font-black text-emerald-400 tabular-nums drop-shadow">
                    {activeReel.price > 0 ? formatCFA(activeReel.price) : 'Voir dans la boutique'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!activeReel.isDigital && String(activeReel.storeWhatsapp || '').replace(/[^0-9]/g, '').length >= 6 ? (
                    <button
                      type="button"
                      onClick={() => {
                        playValidationBeep();
                        setWaOrderPayload({
                          storeId: activeReel.storeId || activeReel.storeSlug,
                          storeName: activeReel.storeName,
                          vendorWhatsapp: String(activeReel.storeWhatsapp || '').replace(/[^0-9]/g, ''),
                          productId: activeReel.id,
                          productName: activeReel.title,
                          productPrice: activeReel.price,
                          productImage: activeReel.image,
                          quantity: 1,
                          productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
                        });
                      }}
                      className="flex-1 py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 cursor-pointer transition active:scale-95"
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Commander sur WhatsApp</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        playValidationBeep();
                        const prod = activeReel.rawProduct;
                        const slug = activeReel.storeSlug;
                        setActiveReelIndex(null);
                        if (onOpenProduct && prod) {
                          onOpenProduct(prod);
                        } else if (slug) {
                          onVisitStore(slug);
                        }
                      }}
                      className="flex-1 py-3 px-4 rounded-2xl bg-[#0056D2] hover:bg-[#0046AB] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer transition active:scale-95"
                    >
                      <Zap className="w-4 h-4 shrink-0" />
                      <span>{activeReel.isDigital ? 'Acheter' : 'Voir & Commander'}</span>
                    </button>
                  )}

                  {activeReel.storeSlug && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        const slug = activeReel.storeSlug;
                        setActiveReelIndex(null);
                        onVisitStore(slug);
                      }}
                      className="py-3 px-3.5 rounded-2xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white border border-white/20 font-bold text-xs cursor-pointer transition shrink-0"
                    >
                      Boutique
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <WhatsAppQuickOrderModal
        isOpen={Boolean(waOrderPayload)}
        onClose={() => setWaOrderPayload(null)}
        payload={waOrderPayload}
      />
    </>
  );
};

export default MarketplaceLiveReelsStrip;

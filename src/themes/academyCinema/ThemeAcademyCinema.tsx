import React, { useState, useMemo } from 'react';
import {
  Play,
  Lock,
  Unlock,
  Film,
  BookOpen,
  Search,
  X,
  CheckCircle2,
  Clock,
  Layers,
  ShieldCheck,
  MessageCircle,
  Radio,
  ShoppingBag,
  Phone,
  ChevronRight,
} from 'lucide-react';
import { StoreThemeProps, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep } from '../../utils/audio';
import { SHOPIFY_PRODUCT_PLACEHOLDER_DARK } from '../../utils/shopifyPlaceholder';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { WhatsAppQuickOrderModal } from '../../components/common/WhatsAppQuickOrderModal';
import { StoreTrustBar } from '../../components/common/StoreTrustBar';
import {
  AdaptiveProductRichText,
  getSmartRichDescription,
  getSmartShortDescription,
} from '../../apps/studio/components/storeBuilder/AdaptiveProductRichText';

interface StructuredChapter {
  id: string;
  index: number;
  title: string;
  duration: string;
  videoUrl?: string;
  isFreePreview: boolean;
}

function toEmbedVideoUrl(url?: string): { type: 'iframe' | 'video' | 'none'; src: string } {
  const raw = String(url || '').trim();
  if (!raw) return { type: 'none', src: '' };
  if (raw.includes('youtube.com/watch')) {
    const match = raw.match(/[?&]v=([^&]+)/);
    if (match?.[1]) return { type: 'iframe', src: `https://www.youtube.com/embed/${match[1]}?rel=0` };
  }
  if (raw.includes('youtu.be/')) {
    const id = raw.split('youtu.be/')[1]?.split(/[?&]/)[0];
    if (id) return { type: 'iframe', src: `https://www.youtube.com/embed/${id}?rel=0` };
  }
  if (raw.includes('vimeo.com/')) {
    const id = raw.split('vimeo.com/')[1]?.split(/[?&/]/)[0];
    if (id) return { type: 'iframe', src: `https://player.vimeo.com/video/${id}` };
  }
  if (/\.(mp4|webm|ogg|m3u8)(\?|$)/i.test(raw) || raw.includes('r2.dev') || raw.includes('cloudflare')) {
    return { type: 'video', src: raw };
  }
  return { type: 'iframe', src: raw };
}

function extractStructuredChapters(prod: StoreProductItem): StructuredChapter[] {
  const raw = prod as any;
  const fromArray = raw.chapters || raw.modules || raw.lessons || raw.curriculum;
  if (Array.isArray(fromArray) && fromArray.length > 0) {
    return fromArray.map((item: any, idx: number) => ({
      id: String(item.id || `ch_${idx}`),
      index: idx + 1,
      title: String(item.title || item.name || `Module ${idx + 1}`),
      duration: String(item.duration || (idx === 0 ? '05:00' : '18:00')),
      videoUrl: item.videoUrl || item.url || (idx === 0 ? raw.videoUrl || raw.previewVideoUrl : undefined),
      isFreePreview: idx === 0 || Boolean(item.isFree || item.isPreview),
    }));
  }

  // Extraire depuis les lignes structurées de la description si disponibles
  const lines = String(prod.description || '')
    .split('\n')
    .map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim())
    .filter((l) => l.length >= 6 && l.length <= 120)
    .slice(0, 6);

  if (lines.length >= 2) {
    return lines.map((line, idx) => ({
      id: `line_${idx}`,
      index: idx + 1,
      title: line,
      duration: idx === 0 ? 'Aperçu gratuit' : 'Accès complet',
      videoUrl: idx === 0 ? raw.videoUrl || raw.previewVideoUrl : undefined,
      isFreePreview: idx === 0,
    }));
  }

  const lower = `${prod.name} ${prod.category || ''}`.toLowerCase();
  const isFilm = lower.includes('film') || lower.includes('cinéma') || lower.includes('cinema') || lower.includes('documentaire') || lower.includes('série');
  if (isFilm) {
    return [
      { id: 'trailer', index: 1, title: 'Bande-annonce officielle (HD)', duration: '02:30', videoUrl: raw.videoUrl || raw.previewVideoUrl, isFreePreview: true },
      { id: 'full_movie', index: 2, title: `${prod.name} — Version Intégrale HD`, duration: raw.duration || 'Film complet', isFreePreview: false },
      { id: 'bonus', index: 3, title: 'Making-of & Bonus exclusifs', duration: 'Bonus', isFreePreview: false },
    ];
  }

  return [
    { id: 'intro', index: 1, title: 'Module 1 — Introduction & Aperçu gratuit', duration: '06:00', videoUrl: raw.videoUrl || raw.previewVideoUrl, isFreePreview: true },
    { id: 'core_1', index: 2, title: 'Module 2 — Méthode complète étape par étape', duration: '24:00', isFreePreview: false },
    { id: 'core_2', index: 3, title: 'Module 3 — Études de cas & mise en pratique', duration: '32:00', isFreePreview: false },
    { id: 'resources', index: 4, title: 'Module 4 — Ressources téléchargeables & Replay', duration: 'Inclus', isFreePreview: false },
  ];
}

function detectFormatTag(prod: StoreProductItem): 'FILM' | 'COURSE' | 'LIVE' {
  const txt = `${prod.name} ${prod.category || ''} ${prod.description || ''}`.toLowerCase();
  if (txt.includes('live') || txt.includes('direct') || txt.includes('webinaire')) return 'LIVE';
  if (txt.includes('film') || txt.includes('cinéma') || txt.includes('cinema') || txt.includes('documentaire') || txt.includes('série') || txt.includes('movie')) return 'FILM';
  return 'COURSE';
}

/**
 * Thème Digital Pro #2 : Cinéma & Académie Vidéo Pro
 * Conçu pour héberger et vendre des cours vidéo structurés en modules/chapitres,
 * des masterclasses en direct/replay ou des films & documentaires complets HD.
 */
export const ThemeAcademyCinema: React.FC<StoreThemeProps> = ({
  storeSlug,
  storeConfig,
  customConfig,
  allProducts,
  filteredProducts,
  isLoadingProducts,
  searchQuery,
  onSearchChange,
  onClearSearch,
  onSelectProduct,
  onBuyNow,
  cartCount = 0,
  onOpenCart,
  isPublicView,
  isAdminPreview,
  onEditProduct,
  onPreviewFunnel,
  onOpenAddProduct,
}) => {
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'COURSE' | 'FILM' | 'LIVE'>('ALL');
  const [activeProduct, setActiveProduct] = useState<StoreProductItem | null>(null);
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(0);
  const [waModalProduct, setWaModalProduct] = useState<StoreProductItem | null>(null);

  const displayStoreName =
    customConfig?.storeName || storeConfig?.storeName || (storeConfig as any)?.name || 'Académie Studio';
  const logoUrl = customConfig?.logoUrl || storeConfig?.logoUrl || '';
  const whatsappPhone = String(
    customConfig?.whatsappNumber || storeConfig?.whatsappPhone || ''
  ).trim();
  const cleanPhoneDigits = whatsappPhone.replace(/[^0-9]/g, '');
  const tagline =
    customConfig?.heroSubtitle ||
    storeConfig?.welcomeText ||
    'Formations vidéo structurées, Masterclasses & Films originaux en streaming HD';

  const baseList = useMemo(() => {
    return (filteredProducts && filteredProducts.length > 0 ? filteredProducts : allProducts) || [];
  }, [filteredProducts, allProducts]);

  const visibleList = useMemo(() => {
    if (formatFilter === 'ALL') return baseList;
    return baseList.filter((p) => detectFormatTag(p) === formatFilter);
  }, [baseList, formatFilter]);

  const featuredItem = visibleList[0] || baseList[0] || null;

  const openTheater = (prod: StoreProductItem) => {
    playTapBeep();
    setActiveProduct(prod);
    setSelectedChapterIdx(0);
    onSelectProduct(prod);
  };

  const activeChapters = useMemo(() => {
    return activeProduct ? extractStructuredChapters(activeProduct) : [];
  }, [activeProduct]);

  const currentChapter = activeChapters[selectedChapterIdx] || activeChapters[0] || null;
  const activeVideo = useMemo(() => {
    if (!activeProduct) return { type: 'none' as const, src: '' };
    const candidate = currentChapter?.videoUrl || (activeProduct as any).videoUrl || (activeProduct as any).previewVideoUrl || '';
    return toEmbedVideoUrl(candidate);
  }, [activeProduct, currentChapter]);

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {/* HEADER CINÉMA / ACADÉMIE SOBRE */}
      <header className="sticky top-0 z-30 bg-[#0B0F19]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={displayStoreName}
                className="w-9 h-9 rounded-xl object-cover border border-white/15 bg-slate-900 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-blue-600/30">
                <Film className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-black text-white truncate leading-tight">
                {displayStoreName}
              </h1>
              <p className="text-[10.5px] text-slate-400 truncate hidden sm:block">{tagline}</p>
            </div>
          </div>

          {/* Recherche Desktop */}
          <div className="hidden md:flex flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher un cours, un module ou un film..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-white/[0.06] border border-white/10 focus:border-blue-500 text-xs text-white placeholder-slate-400 outline-none transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={onClearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cleanPhoneDigits && (
              <a
                href={`tel:+${cleanPhoneDigits}`}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-xs font-bold transition"
                title="Contacter l'académie"
              >
                <Phone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Contact</span>
              </a>
            )}
            {onOpenCart && cartCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onOpenCart();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold transition cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>{cartCount}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-6">
        {/* PROGRAMME VEDETTE (STYLE MASTERCLASS / CINÉMA) */}
        {featuredItem && (
          <section
            onClick={() => openTheater(featuredItem)}
            className="group relative rounded-3xl overflow-hidden border border-white/10 bg-[#121826] shadow-2xl cursor-pointer grid grid-cols-1 lg:grid-cols-12"
          >
            <div className="lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[300px] bg-black relative overflow-hidden">
              <img
                src={featuredItem.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                alt={featuredItem.name}
                className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F19] via-black/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#121826]" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-blue-600/95 group-hover:bg-blue-500 text-white flex items-center justify-center shadow-2xl shadow-blue-600/50 transition transform group-hover:scale-110">
                  <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-white ml-0.5" />
                </span>
              </div>
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-wider text-amber-300">
                {detectFormatTag(featuredItem) === 'FILM'
                  ? 'Film Complet HD'
                  : detectFormatTag(featuredItem) === 'LIVE'
                  ? 'Session Direct & Replay'
                  : 'Cours Vidéo Complet'}
              </span>
            </div>

            <div className="lg:col-span-5 p-5 sm:p-7 flex flex-col justify-center space-y-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                À la une • {displayStoreName}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
                {featuredItem.name}
              </h2>
              {getSmartShortDescription(featuredItem, 180) && (
                <p className="text-xs sm:text-sm text-slate-300 line-clamp-3 leading-relaxed">
                  {getSmartShortDescription(featuredItem, 180)}
                </p>
              )}
              <div className="flex items-center gap-3 text-[11px] text-slate-400 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Layers className="w-3.5 h-3.5 text-blue-400" />
                  {extractStructuredChapters(featuredItem).length} chapitres
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Accès immédiat à vie
                </span>
              </div>
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openTheater(featuredItem);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-lg shadow-blue-600/30 transition cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  <span>Voir le programme • {formatCFA(featuredItem.price)}</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {/* FILTRES FORMAT : TOUT / COURS / FILMS / LIVE */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {[
              { id: 'ALL', label: 'Tout le catalogue', icon: Layers },
              { id: 'COURSE', label: 'Cours Structurés', icon: BookOpen },
              { id: 'FILM', label: 'Films & Docs HD', icon: Film },
              { id: 'LIVE', label: 'Direct & Replays', icon: Radio },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = formatFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setFormatFilter(tab.id as any);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                      : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/[0.08]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-400 font-semibold">
            {visibleList.length} programme{visibleList.length > 1 ? 's' : ''}
          </span>
        </div>

        {/* GRILLE 16:9 CINÉMA ALIGNÉE */}
        {isLoadingProducts && visibleList.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-[#121826] border border-white/10 overflow-hidden animate-pulse">
                <div className="aspect-video bg-slate-800" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-slate-800 rounded w-4/5" />
                  <div className="h-3 bg-slate-800 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleList.length === 0 ? (
          <div className="rounded-3xl bg-[#121826] border border-white/10 p-10 text-center space-y-3">
            <Film className="w-10 h-10 text-blue-400 mx-auto" />
            <h3 className="text-base font-black text-white">Aucun cours ou film dans cette catégorie</h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Ajoutez vos formations vidéo structurées ou vos films complets pour les diffuser et les vendre en 1 clic.
            </p>
            {onOpenAddProduct && !isPublicView && (
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer"
              >
                + Publier un cours ou un film
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
            {visibleList.map((prod) => {
              const tag = detectFormatTag(prod);
              const chaptersCount = extractStructuredChapters(prod).length;
              return (
                <div
                  key={prod.id}
                  onClick={() => openTheater(prod)}
                  className="group relative h-full flex flex-col bg-[#121826] rounded-2xl border border-white/10 hover:border-blue-500/60 overflow-hidden shadow-lg hover:shadow-blue-950/50 transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
                >
                  <AdminProductQuickBar
                    product={prod}
                    isPublicView={isPublicView}
                    isAdminPreview={isAdminPreview}
                    storeSlug={storeSlug}
                    onEditProduct={onEditProduct}
                    onPreviewFunnel={onPreviewFunnel}
                  />

                  {/* Affiche 16:9 cinéma */}
                  <div className="aspect-video w-full shrink-0 bg-black relative overflow-hidden">
                    <img
                      src={prod.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                      alt={prod.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#121826] via-transparent to-black/30" />
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/75 backdrop-blur-xs border border-white/15 text-[10px] font-extrabold text-amber-300">
                      {tag === 'FILM' ? 'Film HD' : tag === 'LIVE' ? 'Live / Replay' : `${chaptersCount} modules`}
                    </span>
                    <span className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-blue-600/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    </span>
                  </div>

                  {/* Contenu aligné */}
                  <div className="flex-1 flex flex-col p-4">
                    <div className="space-y-1.5">
                      <h3 className="text-sm sm:text-base font-extrabold text-white group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                        {prod.name}
                      </h3>
                      {getSmartShortDescription(prod, 110) && (
                        <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                          {getSmartShortDescription(prod, 110)}
                        </p>
                      )}
                    </div>

                    <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-white/10">
                      <div>
                        <div className="text-base font-black text-white">{formatCFA(prod.price)}</div>
                        {prod.originalPrice && prod.originalPrice > prod.price && (
                          <div className="text-[11px] text-slate-500 line-through">
                            {formatCFA(prod.originalPrice)}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openTheater(prod);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold flex items-center gap-1 transition cursor-pointer"
                      >
                        <span>Accéder</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="pt-2">
          <StoreTrustBar
            storeId={(storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || ''}
            storeName={displayStoreName}
          />
        </div>
      </main>

      <footer className="border-t border-white/10 py-6 px-4 text-center text-xs text-slate-400 bg-[#070A12]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-bold text-white">© {new Date().getFullYear()} {displayStoreName}</span>
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
            Plateforme Vidéo &amp; Cours Officielle
          </span>
        </div>
      </footer>

      {/* SALLE DE LECTURE & PROGRAMME STRUCTURÉ */}
      {activeProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveProduct(null)}
        >
          <div
            className="bg-[#0F1524] text-slate-100 w-full sm:max-w-4xl max-h-[94vh] rounded-t-3xl sm:rounded-3xl border border-white/15 overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Barre du haut */}
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#0B0F19]">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400">
                  {displayStoreName} • Lecteur Officiel
                </div>
                <h2 className="text-sm sm:text-base font-black text-white truncate">
                  {activeProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Colonne gauche : Lecteur Vidéo HD + Description */}
              <div className="lg:col-span-7 space-y-4">
                <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/10 relative">
                  {currentChapter?.isFreePreview && activeVideo.type === 'video' ? (
                    <video
                      src={activeVideo.src}
                      poster={activeProduct.image || undefined}
                      controls
                      playsInline
                      className="w-full h-full object-contain bg-black"
                    />
                  ) : currentChapter?.isFreePreview && activeVideo.type === 'iframe' ? (
                    <iframe
                      src={activeVideo.src}
                      title={currentChapter.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <div className="w-full h-full relative">
                      <img
                        src={activeProduct.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                        alt={activeProduct.name}
                        className="w-full h-full object-cover opacity-45"
                      />
                      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center space-y-2.5 bg-black/45">
                        <div className="w-12 h-12 rounded-full bg-blue-600/25 border border-blue-400/40 flex items-center justify-center text-blue-300">
                          {currentChapter?.isFreePreview ? (
                            <Play className="w-5 h-5 fill-blue-300 ml-0.5" />
                          ) : (
                            <Lock className="w-5 h-5" />
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-extrabold text-white max-w-xs">
                          {currentChapter?.isFreePreview
                            ? currentChapter.title
                            : 'Chapitre réservé aux membres — Débloquez l’accès complet'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            onBuyNow(activeProduct, 1);
                            setActiveProduct(null);
                          }}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer shadow-lg"
                        >
                          Débloquer tout pour {formatCFA(activeProduct.price)}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {getSmartRichDescription(activeProduct) && (
                  <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-1.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                      À propos de ce programme
                    </h3>
                    <AdaptiveProductRichText
                      html={getSmartRichDescription(activeProduct)}
                      themeVariant="dark"
                    />
                  </div>
                )}
              </div>

              {/* Colonne droite : Liste structurée des Chapitres + Achat Direct */}
              <div className="lg:col-span-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-300">
                    <span>Programme structuré ({activeChapters.length})</span>
                    <span className="text-blue-400 text-[11px]">Accès immédiat</span>
                  </div>
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {activeChapters.map((ch, idx) => {
                      const selected = idx === selectedChapterIdx;
                      return (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setSelectedChapterIdx(idx);
                          }}
                          className={`w-full text-left p-3 rounded-xl border transition cursor-pointer flex items-center gap-3 ${
                            selected
                              ? 'bg-blue-600/20 border-blue-500 text-white'
                              : 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.08]'
                          }`}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                              ch.isFreePreview
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/10 text-slate-400'
                            }`}
                          >
                            {ch.isFreePreview ? (
                              <Unlock className="w-3.5 h-3.5" />
                            ) : (
                              <Lock className="w-3.5 h-3.5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold truncate">{ch.title}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3" />
                              <span>{ch.duration}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Bloc Achat Direct (Principal) + Question WhatsApp */}
                <div className="rounded-2xl bg-[#121826] border border-white/15 p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-slate-400 font-semibold">Accès complet</span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-black text-white">
                        {formatCFA(activeProduct.price)}
                      </span>
                      {activeProduct.originalPrice && activeProduct.originalPrice > activeProduct.price && (
                        <span className="text-xs text-slate-500 line-through">
                          {formatCFA(activeProduct.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      onBuyNow(activeProduct, 1);
                      setActiveProduct(null);
                    }}
                    className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Acheter &amp; Débloquer maintenant</span>
                  </button>

                  {whatsappPhone && (
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setWaModalProduct(activeProduct);
                      }}
                      className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Une question ? Écrire sur WhatsApp</span>
                    </button>
                  )}
                </div>
              </div>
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
          initialQuantity={1}
          storeName={displayStoreName}
          whatsappPhone={whatsappPhone}
          storeId={(storeConfig as any)?.id || (storeConfig as any)?.storeId || storeSlug || ''}
        />
      )}
    </div>
  );
};

export default ThemeAcademyCinema;

import React, { useState, useMemo, useEffect } from 'react';
import {
  Play,
  Film,
  BookOpen,
  Search,
  X,
  Layers,
  ShieldCheck,
  Radio,
  ShoppingBag,
  Phone,
  ChevronRight,
  Music,
  Newspaper,
  Heart,
  Calendar,
  Video,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { StoreThemeProps, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';
import { SHOPIFY_PRODUCT_PLACEHOLDER_DARK } from '../../utils/shopifyPlaceholder';
import { AdminProductQuickBar } from '../../components/storeBuilder/AdminProductQuickBar';
import { WhatsAppQuickOrderModal } from '../../components/common/WhatsAppQuickOrderModal';
import { StoreTrustBar } from '../../components/common/StoreTrustBar';
import { getSmartShortDescription } from '../../apps/studio/components/storeBuilder/AdaptiveProductRichText';
import { AcademyArtistBlogSection } from './AcademyArtistBlogSection';
import { AcademyProgramDetailView } from './AcademyProgramDetailView';

function detectFormatTag(prod: StoreProductItem): 'FILM' | 'COURSE' | 'MUSIC' | 'LIVE' {
  const txt = `${prod.name} ${prod.category || ''} ${prod.description || ''}`.toLowerCase();
  if (txt.includes('live') || txt.includes('direct') || txt.includes('webinaire')) return 'LIVE';
  if (
    txt.includes('musique') ||
    txt.includes('music') ||
    txt.includes('audio') ||
    txt.includes('album') ||
    txt.includes('single') ||
    txt.includes('son ') ||
    txt.includes('chanson') ||
    txt.includes('podcast') ||
    txt.includes('spotify') ||
    txt.includes('soundcloud')
  ) {
    return 'MUSIC';
  }
  if (
    txt.includes('film') ||
    txt.includes('cinéma') ||
    txt.includes('cinema') ||
    txt.includes('documentaire') ||
    txt.includes('série') ||
    txt.includes('movie')
  ) {
    return 'FILM';
  }
  return 'COURSE';
}

/**
 * Thème Cinéma, Académie & Musique Pro
 * - Onglet 1 : Catalogue Cours, Cinéma & Musique (liens streaming uniquement, pas d'upload direct)
 * - Onglet 2 : Blog & Quotidien de l'artiste/formateur + réseaux sociaux + collecteur Email & WhatsApp
 * - Vue PDP pleine largeur premium (style Prestation de Service en version Cinéma & Musique) :
 *   affiche/vidéo/audio plein bord, liste classée des cours/vidéos/films/musiques avec ❤️ J'aime,
 *   boutons Acheter / S'abonner au choix de l'auteur, booking professionnel Live Coaching 1-to-1 et avis clients.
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
  selectedProduct,
  onSelectProduct,
  onBuyNow,
  cartCount = 0,
  onOpenCart,
  isPublicView,
  isAdminPreview,
  isStoreAdmin,
  onEditProduct,
  onPreviewFunnel,
  onOpenAddProduct,
}) => {
  const [activeSection, setActiveSection] = useState<'CATALOG' | 'BLOG'>('CATALOG');
  const [formatFilter, setFormatFilter] = useState<'ALL' | 'COURSE' | 'FILM' | 'MUSIC' | 'LIVE'>('ALL');
  const [activeProduct, setActiveProduct] = useState<StoreProductItem | null>(() => selectedProduct || null);
  const [waModalProduct, setWaModalProduct] = useState<StoreProductItem | null>(null);

  // Booking Professionnel Live Coaching 1-to-1 (branché sur coaching_bookings Supabase)
  const [bookingProduct, setBookingProduct] = useState<StoreProductItem | null>(null);
  const [bookingSessionKind, setBookingSessionKind] = useState<'formation' | 'causerie'>('formation');
  const [bookingName, setBookingName] = useState('');
  const [bookingPhone, setBookingPhone] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('10:00');
  const [bookingNote, setBookingNote] = useState('');
  const [isSubmittingBooking, setIsSubmittingBooking] = useState(false);
  const [bookingConfirmedMsg, setBookingConfirmedMsg] = useState<string | null>(null);

  const resolvedSlug = storeSlug || storeConfig?.slug || 'academie-cinema';
  const cardLikesKey = `nana_academy_card_likes_${resolvedSlug}`;
  const [likedProductIds, setLikedProductIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(cardLikesKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  // Synchronisation avec selectedProduct transmis depuis la Marketplace (?product=...)
  useEffect(() => {
    if (selectedProduct) {
      setActiveSection('CATALOG');
      setActiveProduct(selectedProduct);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (selectedProduct === null) {
      setActiveProduct(null);
    }
  }, [selectedProduct]);

  const displayStoreName =
    customConfig?.storeName || storeConfig?.storeName || (storeConfig as any)?.name || 'Académie & Studio Cinéma';
  const logoUrl = customConfig?.logoUrl || storeConfig?.logoUrl || '';
  const whatsappPhone = String(
    customConfig?.whatsappNumber || storeConfig?.whatsappPhone || ''
  ).trim();
  const cleanPhoneDigits = whatsappPhone.replace(/[^0-9]/g, '');
  const tagline =
    customConfig?.heroSubtitle ||
    storeConfig?.welcomeText ||
    'Formations vidéo, Cinéma HD, Musique & Journal d’artiste';

  const baseList = useMemo(() => {
    return (filteredProducts && filteredProducts.length > 0 ? filteredProducts : allProducts) || [];
  }, [filteredProducts, allProducts]);

  const visibleList = useMemo(() => {
    if (formatFilter === 'ALL') return baseList;
    return baseList.filter((p) => detectFormatTag(p) === formatFilter);
  }, [baseList, formatFilter]);

  const featuredItem = visibleList[0] || baseList[0] || null;

  const openProgramDetail = (prod: StoreProductItem) => {
    playTapBeep();
    setActiveSection('CATALOG');
    setActiveProduct(prod);
    onSelectProduct?.(prod);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleCardLike = (e: React.MouseEvent, prodId: string) => {
    e.stopPropagation();
    playTapBeep();
    setLikedProductIds((prev) => {
      const next = prev.includes(prodId) ? prev.filter((id) => id !== prodId) : [...prev, prodId];
      try {
        localStorage.setItem(cardLikesKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingProduct || !bookingName.trim() || !bookingPhone.trim() || !bookingDate) return;
    setIsSubmittingBooking(true);
    playTapBeep();

    const kindLabel =
      bookingSessionKind === 'causerie'
        ? "Rencontre Privée VIP avec l'artiste"
        : 'Live de Formation 1-to-1';

    try {
      const bookingId = `rdv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await supabase
        .from('coaching_bookings')
        .insert({
          id: bookingId,
          coach_id: resolvedSlug,
          store_id: resolvedSlug,
          service_id: bookingProduct.id,
          service_name: `${bookingProduct.name} (${kindLabel})`,
          student_name: bookingName.trim(),
          student_phone: bookingPhone.trim(),
          scheduled_date: bookingDate,
          scheduled_time: bookingTime,
          notes: `[${kindLabel}] ${bookingNote.trim() || 'Demande de session Live 1-to-1'}`,
          amount: bookingProduct.price || 0,
          status: 'pending',
          created_at: new Date().toISOString(),
        })
        .then(null, () => {});

      playValidationBeep();
      setBookingConfirmedMsg(
        `Rendez-vous « ${kindLabel} » demandé pour « ${bookingProduct.name} » le ${bookingDate} à ${bookingTime}. ${displayStoreName} vient d'être notifié en direct !`
      );
      setTimeout(() => {
        setBookingProduct(null);
        setBookingConfirmedMsg(null);
        setBookingNote('');
      }, 3400);
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      {/* HEADER CINÉMA, ACADÉMIE & MUSIQUE */}
      <header className="sticky top-0 z-30 bg-[#0B0F19]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={displayStoreName}
                className="w-9 h-9 rounded-xl object-cover border border-white/15 bg-slate-900 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-blue-600/30">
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

          {/* Onglets principaux : Catalogue (Cours • Cinéma • Musique) vs Blog & Quotidien */}
          <nav className="flex items-center gap-1.5 bg-white/[0.05] p-1 rounded-2xl border border-white/10">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveSection('CATALOG');
                setActiveProduct(null);
                onSelectProduct?.(null as any);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                activeSection === 'CATALOG'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Cours, Cinéma &amp; Musique</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveSection('BLOG');
                setActiveProduct(null);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                activeSection === 'BLOG'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>Blog &amp; Quotidien</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {cleanPhoneDigits && (
              <a
                href={`tel:+${cleanPhoneDigits}`}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-xs font-bold transition"
                title="Contacter"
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
        {activeSection === 'BLOG' ? (
          /* ONGLET 2 : BLOG QUOTIDIEN DE L'ARTISTE + RÉSEAUX SOCIAUX + COLLECTEUR EMAIL & WHATSAPP */
          <AcademyArtistBlogSection
            storeSlug={resolvedSlug}
            brandName={displayStoreName}
            whatsappPhone={whatsappPhone}
            customConfig={customConfig}
            isAdminPreview={isAdminPreview}
            isStoreAdmin={isStoreAdmin}
          />
        ) : activeProduct ? (
          /* VUE PDP PLEINE LARGEUR PREMIUM (AFFICHE/VIDÉO/AUDIO + LISTE CLASSÉE PAR LIENS + LIKES + ACHETER/S'ABONNER + BOOKING LIVE 1-TO-1 + AVIS) */
          <AcademyProgramDetailView
            product={activeProduct}
            allProducts={allProducts || []}
            storeConfig={storeConfig}
            brandName={displayStoreName}
            storeSlug={resolvedSlug}
            logoUrl={logoUrl}
            whatsappPhone={whatsappPhone}
            isAdminPreview={isAdminPreview}
            isStoreAdmin={isStoreAdmin}
            onBack={() => {
              setActiveProduct(null);
              onSelectProduct?.(null as any);
            }}
            onSelectProduct={(nextProd) => openProgramDetail(nextProd)}
            onBookCoaching={(prod) => setBookingProduct(prod)}
            onBuyNow={onBuyNow}
            onOpenWhatsAppModal={(prod) => setWaModalProduct(prod)}
          />
        ) : (
          /* ONGLET 1 : CATALOGUE COURS, CINÉMA & MUSIQUE */
          <>
            {/* Barre de recherche compacte */}
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher un cours, un film ou une musique..."
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 focus:border-amber-400 text-xs text-white placeholder-slate-400 outline-none transition"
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

            {/* PROGRAMME VEDETTE */}
            {featuredItem && (
              <section
                onClick={() => openProgramDetail(featuredItem)}
                className="group relative rounded-3xl overflow-hidden border border-white/10 bg-[#121826] shadow-2xl cursor-pointer grid grid-cols-1 lg:grid-cols-12"
              >
                <div className="lg:col-span-7 aspect-video lg:aspect-auto lg:min-h-[320px] bg-black relative overflow-hidden">
                  <img
                    src={featuredItem.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                    alt={featuredItem.name}
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F19] via-black/20 to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#121826]" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-amber-400/95 group-hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-2xl shadow-amber-500/40 transition transform group-hover:scale-110">
                      {detectFormatTag(featuredItem) === 'MUSIC' ? (
                        <Music className="w-6 h-6 sm:w-7 sm:h-7" />
                      ) : (
                        <Play className="w-6 h-6 sm:w-7 sm:h-7 fill-slate-950 ml-0.5" />
                      )}
                    </span>
                  </div>
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[10px] font-black uppercase tracking-wider text-amber-300">
                    {detectFormatTag(featuredItem) === 'FILM'
                      ? 'Film Complet HD'
                      : detectFormatTag(featuredItem) === 'MUSIC'
                        ? 'Musique & Album Audio'
                        : detectFormatTag(featuredItem) === 'LIVE'
                          ? 'Session Direct & Replay'
                          : 'Cours Vidéo Structuré'}
                  </span>
                </div>

                <div className="lg:col-span-5 p-5 sm:p-7 flex flex-col justify-center space-y-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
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
                  <div className="pt-2 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProgramDetail(featuredItem);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs sm:text-sm font-black flex items-center gap-2 shadow-lg shadow-amber-500/25 transition cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-slate-950" />
                      <span>Découvrir • {formatCFA(featuredItem.price)}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* FILTRES FORMAT : TOUT / COURS / FILMS / MUSIQUE / LIVE */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
                {[
                  { id: 'ALL', label: 'Tout', icon: Layers },
                  { id: 'COURSE', label: 'Cours', icon: BookOpen },
                  { id: 'FILM', label: 'Cinéma & Films', icon: Film },
                  { id: 'MUSIC', label: 'Musique & Audio', icon: Music },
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
                          ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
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

            {/* GRILLE CINÉMA, COURS & MUSIQUE */}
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
                <Film className="w-10 h-10 text-amber-400 mx-auto" />
                <h3 className="text-base font-black text-white">Aucun cours, film ou musique dans cette catégorie</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Ajoutez une affiche de cours, de film ou d&apos;album, puis classez vos liens vidéos, épisodes et musiques directement dessous.
                </p>
                {onOpenAddProduct && !isPublicView && (
                  <button
                    type="button"
                    onClick={onOpenAddProduct}
                    className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer"
                  >
                    + Publier un cours, film ou album
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
                {visibleList.map((prod) => {
                  const tag = detectFormatTag(prod);
                  const isLiked = likedProductIds.includes(prod.id);
                  return (
                    <div
                      key={prod.id}
                      onClick={() => openProgramDetail(prod)}
                      className="group relative h-full flex flex-col bg-[#121826] rounded-2xl border border-white/10 hover:border-amber-400/60 overflow-hidden shadow-lg hover:shadow-amber-950/30 transition-all duration-200 cursor-pointer hover:-translate-y-0.5"
                    >
                      <AdminProductQuickBar
                        product={prod}
                        isPublicView={isPublicView}
                        isAdminPreview={isAdminPreview}
                        storeSlug={storeSlug}
                        onEditProduct={onEditProduct}
                        onPreviewFunnel={onPreviewFunnel}
                      />

                      {/* Affiche 16:9 */}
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
                          {tag === 'FILM'
                            ? 'Film HD'
                            : tag === 'MUSIC'
                              ? 'Musique / Audio'
                              : tag === 'LIVE'
                                ? 'Live / Replay'
                                : 'Cours & Épisodes'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => toggleCardLike(e, prod.id)}
                          aria-label="Aimer"
                          className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center transition cursor-pointer ${
                            isLiked
                              ? 'bg-rose-500/90 border-rose-400 text-white'
                              : 'bg-black/60 border-white/20 text-white hover:bg-black/80'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-white' : ''}`} />
                        </button>
                        <span className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition">
                          {tag === 'MUSIC' ? (
                            <Music className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 fill-slate-950 ml-0.5" />
                          )}
                        </span>
                      </div>

                      {/* Contenu aligné */}
                      <div className="flex-1 flex flex-col p-4">
                        <div className="space-y-1.5">
                          <h3 className="text-sm sm:text-base font-extrabold text-white group-hover:text-amber-300 transition-colors line-clamp-2 leading-snug">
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
                              openProgramDetail(prod);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1 transition cursor-pointer"
                          >
                            <span>Ouvrir</span>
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
          </>
        )}
      </main>

      <footer className="border-t border-white/10 py-6 px-4 text-center text-xs text-slate-400 bg-[#070A12]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span className="font-bold text-white">© {new Date().getFullYear()} {displayStoreName}</span>
          <span className="inline-flex items-center gap-1.5 text-[11px]">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            Plateforme Officielle — Cours, Cinéma &amp; Musique
          </span>
        </div>
      </footer>

      {/* MODALE BOOKING PROFESSIONNEL LIVE COACHING 1-TO-1 (FORMATION OU CAUSERIE AVEC L'ARTISTE) */}
      {bookingProduct && (
        <div
          className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setBookingProduct(null)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#0F1524] border border-amber-400/35 p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-white/10">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-400">
                  <Video className="w-3.5 h-3.5" />
                  Booking Professionnel • Live Coaching 1-to-1
                </span>
                <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                  {bookingProduct.name}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Réservez un créneau officiel pour ouvrir un Live de formation ou une Rencontre Privée avec {displayStoreName}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingProduct(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {bookingConfirmedMsg ? (
              <div className="p-5 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                <p className="text-sm font-bold text-emerald-200 leading-relaxed">{bookingConfirmedMsg}</p>
                {cleanPhoneDigits && (
                  <a
                    href={`https://wa.me/${cleanPhoneDigits}?text=${encodeURIComponent(
                      `Bonjour ${displayStoreName}, je viens de réserver une session (${bookingSessionKind === 'causerie' ? 'Rencontre Privée VIP' : 'Live de Formation 1-to-1'}) pour "${bookingProduct.name}".\nNom : ${bookingName}\nTéléphone : ${bookingPhone}\nDate : ${bookingDate} à ${bookingTime}\nNote : ${bookingNote || 'Merci de confirmer le créneau.'}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-lg transition"
                  >
                    <span>Envoyer aussi sur WhatsApp</span>
                  </a>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="space-y-3.5">
                {/* Choix du format Live 1-to-1 */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1.5">
                    Type de session Live 1-to-1 :
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setBookingSessionKind('formation')}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        bookingSessionKind === 'formation'
                          ? 'bg-amber-400/20 border-amber-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-black">Live de Formation</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Cours privé &amp; mentorat 1-to-1</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBookingSessionKind('causerie')}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        bookingSessionKind === 'causerie'
                          ? 'bg-amber-400/20 border-amber-400 text-white'
                          : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-xs font-black">Rencontre Privée</div>
                      <div className="text-[10px] text-slate-400 mt-0.5">Session VIP, projet ou featuring</div>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">Votre nom complet *</label>
                    <input
                      type="text"
                      required
                      value={bookingName}
                      onChange={(e) => setBookingName(e.target.value)}
                      placeholder="Ex: Moussa Diallo"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">Téléphone / WhatsApp *</label>
                    <input
                      type="tel"
                      required
                      value={bookingPhone}
                      onChange={(e) => setBookingPhone(e.target.value)}
                      placeholder="Ex: +226 70 00 00 00"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">Date souhaitée *</label>
                    <input
                      type="date"
                      required
                      value={bookingDate}
                      onChange={(e) => setBookingDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">Heure souhaitée *</label>
                    <input
                      type="time"
                      required
                      value={bookingTime}
                      onChange={(e) => setBookingTime(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Précisions / Objectif de la session
                  </label>
                  <textarea
                    rows={3}
                    value={bookingNote}
                    onChange={(e) => setBookingNote(e.target.value)}
                    placeholder="Expliquez ce que vous souhaitez aborder lors du Live 1-to-1..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingBooking}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl cursor-pointer transition"
                >
                  <Calendar className="w-4 h-4" />
                  <span>{isSubmittingBooking ? 'Envoi en cours...' : 'Confirmer le Rendez-vous Live 1-to-1'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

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
            quantity: 1,
            variantLabel: waModalProduct.category,
            productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
          }}
        />
      )}
    </div>
  );
};

export default ThemeAcademyCinema;

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Play,
  Lock,
  Unlock,
  Heart,
  Music,
  Film,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Star,
  Plus,
  Trash2,
  MessageCircle,
  ShieldCheck,
  Repeat,
  ShoppingBag,
  Headphones,
  ThumbsUp,
  Link2,
} from 'lucide-react';
import { StoreConfig, StoreProductItem } from '../../types/theme';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';
import { supabase } from '@/lib/supabase';
import { SHOPIFY_PRODUCT_PLACEHOLDER_DARK } from '../../utils/shopifyPlaceholder';
import { MarketplaceAutoPlayVideo } from '../../components/directory/MarketplaceAutoPlayVideo';
import { ZoomableProductImage } from '../../components/common/ZoomableProductImage';
import { MerchantOtherProductsMarquee } from '../../components/common/MerchantOtherProductsMarquee';
import { BuyerLiveCallButton } from '../../components/live/BuyerLiveCallButton';
import {
  AdaptiveProductRichText,
  getSmartRichDescription,
} from '../../apps/studio/components/storeBuilder/AdaptiveProductRichText';

export interface AcademyMediaEpisode {
  id: string;
  title: string;
  mediaKind: 'video' | 'audio' | 'episode';
  url: string;
  duration: string;
  isFreePreview: boolean;
  likes: number;
}

export type AuthorPurchaseMode = 'buy' | 'subscribe' | 'both';

interface AcademyReview {
  id: string;
  author: string;
  rating: number;
  comment: string;
  createdAt: number;
}

interface AcademyProgramDetailViewProps {
  product: StoreProductItem;
  allProducts: StoreProductItem[];
  storeConfig?: StoreConfig;
  brandName: string;
  storeSlug: string;
  logoUrl?: string;
  whatsappPhone?: string;
  isAdminPreview?: boolean;
  isStoreAdmin?: boolean;
  onBack: () => void;
  onSelectProduct: (prod: StoreProductItem) => void;
  onBookCoaching: (prod: StoreProductItem) => void;
  onBuyNow: (prod: StoreProductItem, qty: number) => void;
  onOpenWhatsAppModal: (prod: StoreProductItem) => void;
}

function getAudioEmbedUrl(rawUrl?: string): string | null {
  const clean = String(rawUrl || '').trim();
  if (!clean) return null;
  if (clean.includes('open.spotify.com/')) {
    return clean.replace('open.spotify.com/', 'open.spotify.com/embed/');
  }
  if (clean.includes('soundcloud.com/')) {
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(clean)}&color=%232563eb&auto_play=false`;
  }
  return null;
}

function isDirectAudioFile(rawUrl?: string): boolean {
  const clean = String(rawUrl || '').trim().toLowerCase();
  return /\.(mp3|wav|m4a|ogg|aac|flac)(\?|$)/i.test(clean);
}

function buildInitialEpisodes(prod: StoreProductItem): AcademyMediaEpisode[] {
  const raw = prod as any;
  const fromArr = raw.chapters || raw.modules || raw.lessons || raw.curriculum || raw.tracks;
  if (Array.isArray(fromArr) && fromArr.length > 0) {
    return fromArr.map((item: any, idx: number) => ({
      id: String(item.id || `ep_${prod.id}_${idx}`),
      title: String(item.title || item.name || `Épisode ${idx + 1}`),
      mediaKind: item.mediaKind === 'audio' || item.type === 'audio' ? 'audio' : item.mediaKind === 'video' ? 'video' : 'episode',
      url: String(item.videoUrl || item.audioUrl || item.url || (idx === 0 ? raw.videoUrl || raw.previewVideoUrl || '' : '')),
      duration: String(item.duration || (idx === 0 ? 'Aperçu' : 'Complet')),
      isFreePreview: idx === 0 || Boolean(item.isFree || item.isPreview),
      likes: Number(item.likes || 0),
    }));
  }

  const promoVideo = String(raw.videoUrl || raw.previewVideoUrl || '').trim();
  const isAudio = isDirectAudioFile(promoVideo) || Boolean(getAudioEmbedUrl(promoVideo));
  if (promoVideo) {
    return [
      {
        id: `ep_intro_${prod.id}`,
        title: isAudio ? 'Extrait Audio Officiel (Aperçu)' : 'Bande-annonce / Épisode 1 (Aperçu gratuit)',
        mediaKind: isAudio ? 'audio' : 'video',
        url: promoVideo,
        duration: 'Aperçu',
        isFreePreview: true,
        likes: 0,
      },
    ];
  }
  return [];
}

export const AcademyProgramDetailView: React.FC<AcademyProgramDetailViewProps> = ({
  product,
  allProducts,
  storeConfig,
  brandName,
  storeSlug,
  logoUrl,
  whatsappPhone,
  isAdminPreview = false,
  isStoreAdmin = false,
  onBack,
  onSelectProduct,
  onBookCoaching,
  onBuyNow,
  onOpenWhatsAppModal,
}) => {
  const canManage = Boolean(isAdminPreview || isStoreAdmin);
  const canonicalSlug = storeSlug.replace(/^(?:store-)?(?:client-)?/, '').trim() || storeSlug;
  const slugVariants = Array.from(
    new Set(
      [
        storeSlug,
        canonicalSlug,
        `client-${canonicalSlug}`,
        `store-${canonicalSlug}`,
        `store-client-${canonicalSlug}`,
      ].filter(Boolean)
    )
  );
  const episodesStorageKey = `nana_academy_episodes_${canonicalSlug}_${product.id}`;
  const metaStorageKey = `nana_academy_meta_${canonicalSlug}_${product.id}`;
  const likesStorageKey = `nana_academy_ep_likes_${canonicalSlug}_${product.id}`;
  const reviewsStorageKey = `nana_academy_reviews_${canonicalSlug}_${product.id}`;

  // 1. Épisodes / Vidéos / Musiques (uniquement par liens — aucun upload direct)
  const [episodes, setEpisodes] = useState<AcademyMediaEpisode[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(episodesStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return buildInitialEpisodes(product);
  });

  // 2. Mode boutons configuré par l'auteur : Acheter / S'abonner / Les deux
  const defaultPurchaseMode: AuthorPurchaseMode = (() => {
    const rawMode = String((product as any).purchaseMode || (product as any).billingMode || '').toLowerCase();
    if (rawMode === 'subscribe' || rawMode === 'subscription') return 'subscribe';
    if (rawMode === 'both') return 'both';
    return 'buy';
  })();

  const [purchaseMode, setPurchaseMode] = useState<AuthorPurchaseMode>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(metaStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.purchaseMode) return parsed.purchaseMode;
        }
      } catch {}
    }
    return defaultPurchaseMode;
  });

  const [subscriptionPrice, setSubscriptionPrice] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(metaStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.subscriptionPrice) return Number(parsed.subscriptionPrice);
        }
      } catch {}
    }
    return Number((product as any).subscriptionPrice || Math.max(2000, Math.round((product.price || 10000) / 3)));
  });

  // 3. Likes par épisode / vidéo / audio
  const [likedEpisodeIds, setLikedEpisodeIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(likesStorageKey);
        return raw ? JSON.parse(raw) : [];
      } catch {}
    }
    return [];
  });

  // 4. Avis clients (étoiles + commentaire)
  const [reviews, setReviews] = useState<AcademyReview[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(reviewsStorageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return Array.isArray((product as any).reviews) ? (product as any).reviews : [];
  });

  // État lecteur actif (null = affiche / bande-annonce principale du produit)
  const [activeEpisodeId, setActiveEpisodeId] = useState<string | null>(null);

  // Formulaire ajout de lien (Vidéo / Musique / Épisode) par l'auteur
  const [showAddLinkForm, setShowAddLinkForm] = useState(false);
  const [newEpKind, setNewEpKind] = useState<'video' | 'audio' | 'episode'>('video');
  const [newEpTitle, setNewEpTitle] = useState('');
  const [newEpUrl, setNewEpUrl] = useState('');
  const [newEpDuration, setNewEpDuration] = useState('05:00');
  const [newEpFree, setNewEpFree] = useState(true);
  const [epSaveNotice, setEpSaveNotice] = useState<string | null>(null);

  // Prise de rendez-vous (Coaching / Session privée avec l'artiste ou formateur)
  const [showBookingForm, setShowBookingForm] = useState(false);
  const [bookingName, setBookingName] = useState('');
  const [bookingDate, setBookingDate] = useState('');
  const [bookingNote, setBookingNote] = useState('');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  // Formulaire avis client
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  // Réinitialisation propre quand on passe à un autre produit
  useEffect(() => {
    setActiveEpisodeId(null);
    setShowAddLinkForm(false);
    setShowBookingForm(false);
    setBookingConfirmed(false);
    if (typeof window !== 'undefined') {
      try {
        const rawEp = localStorage.getItem(episodesStorageKey);
        setEpisodes(rawEp ? JSON.parse(rawEp) : buildInitialEpisodes(product));
        const rawMeta = localStorage.getItem(metaStorageKey);
        if (rawMeta) {
          const parsed = JSON.parse(rawMeta);
          if (parsed?.purchaseMode) setPurchaseMode(parsed.purchaseMode);
          if (parsed?.subscriptionPrice) setSubscriptionPrice(Number(parsed.subscriptionPrice));
        } else {
          setPurchaseMode(defaultPurchaseMode);
        }
        const rawLikes = localStorage.getItem(likesStorageKey);
        setLikedEpisodeIds(rawLikes ? JSON.parse(rawLikes) : []);
        const rawRev = localStorage.getItem(reviewsStorageKey);
        setReviews(rawRev ? JSON.parse(rawRev) : []);
      } catch {}
    }
  }, [product.id]);

  // Synchronisation Supabase cloud (épisodes, mode achat/abonnement, avis) sur toutes les variantes du slug (Studio client-* & site public)
  useEffect(() => {
    let cancelled = false;
    const epKeys = slugVariants.map((s) => `academy_ep_${s}_${product.id}`);
    const metaKeys = slugVariants.map((s) => `academy_meta_${s}_${product.id}`);
    const revKeys = slugVariants.map((s) => `academy_rev_${s}_${product.id}`);
    const allKeys = [...epKeys, ...metaKeys, ...revKeys];
    supabase
      .from('app_registry')
      .select('key, config_json, updated_at')
      .in('key', allKeys)
      .order('updated_at', { ascending: false })
      .then(({ data }) => {
        if (cancelled || !Array.isArray(data)) return;
        const latestEp = data.find(
          (row: any) => epKeys.includes(row.key) && Array.isArray(row.config_json?.episodes)
        );
        if (latestEp) {
          setEpisodes(latestEp.config_json.episodes);
          try {
            localStorage.setItem(episodesStorageKey, JSON.stringify(latestEp.config_json.episodes));
          } catch {}
        }
        const latestMeta = data.find(
          (row: any) => metaKeys.includes(row.key) && row.config_json?.purchaseMode
        );
        if (latestMeta) {
          setPurchaseMode(latestMeta.config_json.purchaseMode);
          if (latestMeta.config_json.subscriptionPrice) {
            setSubscriptionPrice(Number(latestMeta.config_json.subscriptionPrice));
          }
          try {
            localStorage.setItem(metaStorageKey, JSON.stringify(latestMeta.config_json));
          } catch {}
        }
        const latestRev = data.find(
          (row: any) => revKeys.includes(row.key) && Array.isArray(row.config_json?.reviews)
        );
        if (latestRev) {
          setReviews(latestRev.config_json.reviews);
          try {
            localStorage.setItem(reviewsStorageKey, JSON.stringify(latestRev.config_json.reviews));
          } catch {}
        }
      }, () => {});
    return () => {
      cancelled = true;
    };
  }, [canonicalSlug, product.id, episodesStorageKey, metaStorageKey, reviewsStorageKey]);

  const persistEpisodes = async (next: AcademyMediaEpisode[]) => {
    setEpisodes(next);
    try {
      localStorage.setItem(episodesStorageKey, JSON.stringify(next));
      await supabase.from('app_registry').upsert(
        {
          key: `academy_ep_${canonicalSlug}_${product.id}`,
          name: 'academy_episodes',
          tenant_id: canonicalSlug,
          module_key: 'academy_episodes',
          config_json: { productId: product.id, episodes: next, updated_at: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
    } catch {}
  };

  const persistAuthorMeta = async (nextMode: AuthorPurchaseMode, nextSubPrice: number) => {
    setPurchaseMode(nextMode);
    setSubscriptionPrice(nextSubPrice);
    const payload = { purchaseMode: nextMode, subscriptionPrice: nextSubPrice, updated_at: new Date().toISOString() };
    try {
      localStorage.setItem(metaStorageKey, JSON.stringify(payload));
      await supabase.from('app_registry').upsert(
        {
          key: `academy_meta_${canonicalSlug}_${product.id}`,
          name: 'academy_program_meta',
          tenant_id: canonicalSlug,
          module_key: 'academy_program_meta',
          config_json: payload,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
    } catch {}
  };

  const handleAddEpisodeLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEpTitle.trim() || !newEpUrl.trim()) return;
    playValidationBeep();
    const ep: AcademyMediaEpisode = {
      id: `ep-${Date.now()}`,
      title: newEpTitle.trim(),
      mediaKind: newEpKind,
      url: newEpUrl.trim(),
      duration: newEpDuration.trim() || 'Complet',
      isFreePreview: newEpFree,
      likes: 0,
    };
    await persistEpisodes([...episodes, ep]);
    setActiveEpisodeId(ep.id);
    setNewEpTitle('');
    setNewEpUrl('');
    setNewEpDuration('05:00');
    setShowAddLinkForm(false);
    setEpSaveNotice(`Lien « ${ep.title} » enregistré et synchronisé !`);
    setTimeout(() => setEpSaveNotice(null), 4500);
  };

  const handleDeleteEpisode = async (id: string) => {
    playTapBeep();
    if (activeEpisodeId === id) setActiveEpisodeId(null);
    await persistEpisodes(episodes.filter((ep) => ep.id !== id));
  };

  const handleLikeEpisode = (e: React.MouseEvent, epId: string) => {
    e.stopPropagation();
    playTapBeep();
    const already = likedEpisodeIds.includes(epId);
    const nextLiked = already ? likedEpisodeIds.filter((id) => id !== epId) : [...likedEpisodeIds, epId];
    setLikedEpisodeIds(nextLiked);
    try {
      localStorage.setItem(likesStorageKey, JSON.stringify(nextLiked));
    } catch {}
    const nextEps = episodes.map((ep) =>
      ep.id === epId ? { ...ep, likes: Math.max(0, (ep.likes || 0) + (already ? -1 : 1)) } : ep
    );
    persistEpisodes(nextEps);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewAuthor.trim() || !reviewComment.trim()) return;
    playValidationBeep();
    const rev: AcademyReview = {
      id: `rev-${Date.now()}`,
      author: reviewAuthor.trim(),
      rating: reviewRating,
      comment: reviewComment.trim(),
      createdAt: Date.now(),
    };
    const next = [rev, ...reviews];
    setReviews(next);
    try {
      localStorage.setItem(reviewsStorageKey, JSON.stringify(next));
      await supabase.from('app_registry').upsert(
        {
          key: `academy_rev_${canonicalSlug}_${product.id}`,
          name: 'academy_reviews',
          tenant_id: canonicalSlug,
          module_key: 'academy_reviews',
          config_json: { productId: product.id, reviews: next, updated_at: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
    } catch {}
    setReviewAuthor('');
    setReviewComment('');
    setReviewSubmitted(true);
    setTimeout(() => setReviewSubmitted(false), 3500);
  };

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingName.trim()) return;
    playValidationBeep();
    setBookingConfirmed(true);
    if (whatsappPhone) {
      const digits = whatsappPhone.replace(/[^0-9]/g, '');
      const msg = encodeURIComponent(
        `Bonjour ${brandName}, je souhaite prendre rendez-vous au sujet de "${product.name}".\nNom : ${bookingName.trim()}\nDate souhaitée : ${bookingDate || 'À convenir'}\nMessage : ${bookingNote.trim() || 'Merci de me confirmer un créneau.'}`
      );
      window.open(`https://wa.me/${digits}?text=${msg}`, '_blank', 'noopener,noreferrer');
    }
  };

  const activeEpisode = useMemo(
    () => episodes.find((ep) => ep.id === activeEpisodeId) || null,
    [episodes, activeEpisodeId]
  );

  const promoVideoUrl = String((product as any).videoUrl || (product as any).previewVideoUrl || '').trim();
  const totalLikes = episodes.reduce((acc, ep) => acc + (ep.likes || 0), 0);
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((acc, r) => acc + (r.rating || 5), 0) / reviews.length).toFixed(1)
      : '5.0';

  const handleSubscribeNow = () => {
    playTapBeep();
    onBuyNow(
      {
        ...product,
        name: `Abonnement — ${product.name}`,
        price: subscriptionPrice,
      },
      1
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Barre supérieure retour + stats */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/10">
        <button
          type="button"
          onClick={() => {
            playTapBeep();
            onBack();
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-slate-200 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>Retour au catalogue</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-amber-400">
            <Star className="w-3.5 h-3.5 fill-amber-400" />
            {avgRating} ({reviews.length} avis)
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-bold">
            <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
            {totalLikes}
          </span>
        </div>
      </div>

      {/* GRILLE PRINCIPALE PREMIUM (inspirée Prestation de Service mais plus cinématographique) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLONNE PRINCIPALE */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. AFFICHE / VIDÉO PUBLICITAIRE OU LECTEUR DE L'ÉPISODE / MUSIQUE ACTIF */}
          <div className="rounded-2xl sm:rounded-3xl overflow-hidden border border-white/15 bg-[#0F1524] shadow-2xl">
            <div className="relative w-full h-[54vh] sm:h-[440px] lg:h-[500px] bg-[#121722] overflow-hidden">
              {activeEpisode ? (
                !activeEpisode.isFreePreview && !canManage ? (
                  <div className="w-full h-full relative">
                    <img
                      src={product.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                      alt={product.name}
                      className="w-full h-full object-cover opacity-40"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center p-5 text-center space-y-3 bg-black/55">
                      <div className="w-14 h-14 rounded-full bg-amber-400/20 border border-amber-400/50 flex items-center justify-center text-amber-300">
                        <Lock className="w-6 h-6" />
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-white max-w-sm">
                        {activeEpisode.title} — Réservé aux membres
                      </h3>
                      <p className="text-xs text-slate-300 max-w-xs">
                        Débloquez l&apos;accès complet pour regarder toutes les vidéos, écouter tous les titres audio et télécharger vos bonus.
                      </p>
                      <button
                        type="button"
                        onClick={() => (purchaseMode === 'subscribe' ? handleSubscribeNow() : onBuyNow(product, 1))}
                        className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg cursor-pointer"
                      >
                        {purchaseMode === 'subscribe'
                          ? `S'abonner (${formatCFA(subscriptionPrice)} / mois)`
                          : `Débloquer maintenant (${formatCFA(product.price)})`}
                      </button>
                    </div>
                  </div>
                ) : activeEpisode.mediaKind === 'audio' ? (
                  <div className="w-full h-full relative flex flex-col justify-end p-5 sm:p-8 bg-gradient-to-br from-indigo-950 via-[#0F1524] to-slate-950">
                    {product.image && (
                      <img
                        src={product.image}
                        alt={activeEpisode.title}
                        className="absolute inset-0 w-full h-full object-cover opacity-25 blur-sm"
                      />
                    )}
                    <div className="relative z-10 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-rose-500 flex items-center justify-center text-slate-950 shadow-xl shrink-0">
                          <Headphones className="w-7 h-7" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                            Lecture Audio / Musique
                          </span>
                          <h3 className="text-base sm:text-xl font-black text-white truncate">
                            {activeEpisode.title}
                          </h3>
                          <p className="text-xs text-slate-300">{brandName}</p>
                        </div>
                      </div>
                      {getAudioEmbedUrl(activeEpisode.url) ? (
                        <iframe
                          src={getAudioEmbedUrl(activeEpisode.url)!}
                          title={activeEpisode.title}
                          className="w-full h-[160px] rounded-2xl border-0 shadow-xl"
                          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                        />
                      ) : isDirectAudioFile(activeEpisode.url) ? (
                        <audio src={activeEpisode.url} controls autoPlay className="w-full h-12 rounded-xl" />
                      ) : (
                        <div className="w-full h-[220px] rounded-2xl overflow-hidden border border-white/15">
                          <MarketplaceAutoPlayVideo
                            key={activeEpisode.url}
                            videoUrl={activeEpisode.url}
                            posterUrl={product.image}
                            alt={activeEpisode.title}
                            interactive
                            className="w-full h-full"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <MarketplaceAutoPlayVideo
                    key={activeEpisode.url}
                    videoUrl={activeEpisode.url}
                    posterUrl={product.image}
                    alt={activeEpisode.title}
                    interactive
                    className="w-full h-full"
                  />
                )
              ) : promoVideoUrl ? (
                <MarketplaceAutoPlayVideo
                  key={promoVideoUrl}
                  videoUrl={promoVideoUrl}
                  posterUrl={product.image}
                  alt={product.name}
                  interactive
                  className="w-full h-full"
                />
              ) : (
                <ZoomableProductImage
                  src={product.image || SHOPIFY_PRODUCT_PLACEHOLDER_DARK}
                  alt={product.name}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover"
                />
              )}

              {activeEpisode && (
                <button
                  type="button"
                  onClick={() => setActiveEpisodeId(null)}
                  className="absolute top-3 left-3 z-20 px-3 py-1.5 rounded-full bg-black/75 hover:bg-black text-white text-[11px] font-bold border border-white/15 cursor-pointer"
                >
                  ← Retour à l&apos;affiche
                </button>
              )}
            </div>

            {/* BARRE CRÉATEUR / ARTISTE COLLÉE EN BAS DE L'AFFICHE (comme Prestation de Service, en version Cinéma & Musique) */}
            <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-[#0B0F19] via-[#121826] to-[#0B0F19] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={brandName}
                    className="w-11 h-11 rounded-full object-cover border-2 border-amber-400/70 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-amber-500/20 border-2 border-amber-400/60 flex items-center justify-center text-amber-300 font-black text-base shrink-0">
                    {brandName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm sm:text-base font-black text-white truncate">{product.name}</h2>
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span className="font-bold text-amber-300">{brandName}</span>
                    <span>•</span>
                    <span>{episodes.length} contenu{episodes.length > 1 ? 's' : ''} classé{episodes.length > 1 ? 's' : ''}</span>
                  </p>
                </div>
              </div>
              <span className="text-base sm:text-lg font-black text-amber-400 shrink-0">
                {purchaseMode === 'subscribe'
                  ? `${formatCFA(subscriptionPrice)} / mois`
                  : formatCFA(product.price)}
              </span>
            </div>
          </div>

          {/* 2. LISTE CLASSÉE DES COURS, VIDÉOS, FILMS & MUSIQUES JUSTE EN BAS DE L'AFFICHE PUBLICITAIRE (LIENS UNIQUEMENT) */}
          <section className="rounded-3xl bg-[#121826] border border-white/10 p-4 sm:p-6 space-y-4 shadow-xl">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                  Contenu à consommer • Liens streaming
                </span>
                <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
                  Cours, Vidéos, Films &amp; Musiques ({episodes.length})
                </h3>
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setShowAddLinkForm((prev) => !prev);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un lien (Vidéo / Musique / Épisode)</span>
                </button>
              )}
            </div>

            {epSaveNotice && (
              <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{epSaveNotice}</span>
              </div>
            )}

            {/* Formulaire d'ajout par LIEN uniquement (pas d'upload direct) */}
            {canManage && showAddLinkForm && (
              <form
                onSubmit={handleAddEpisodeLink}
                className="p-4 rounded-2xl bg-[#0B0F19] border border-amber-400/40 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-black text-amber-300">
                  <Link2 className="w-4 h-4" />
                  <span>Insérer un lien Vidéo, Musique ou Épisode (aucun upload direct)</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'video', label: 'Vidéo / Film', icon: Film },
                    { id: 'audio', label: 'Musique / Audio', icon: Music },
                    { id: 'episode', label: 'Cours / Épisode', icon: BookOpen },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNewEpKind(opt.id as any)}
                        className={`py-2 px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          newEpKind === opt.id
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={newEpTitle}
                    onChange={(e) => setNewEpTitle(e.target.value)}
                    placeholder="Titre (ex: Épisode 1, Track #1 - Single, Film complet...)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                  <input
                    type="text"
                    value={newEpDuration}
                    onChange={(e) => setNewEpDuration(e.target.value)}
                    placeholder="Durée (ex: 04:15, 1h 20m)"
                    className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                  />
                </div>
                <input
                  type="url"
                  required
                  value={newEpUrl}
                  onChange={(e) => setNewEpUrl(e.target.value)}
                  placeholder={
                    newEpKind === 'audio'
                      ? 'Lien Spotify, SoundCloud, YouTube Music ou fichier .mp3/.wav...'
                      : 'Lien YouTube, Vimeo, TikTok ou vidéo .mp4...'
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newEpFree}
                      onChange={(e) => setNewEpFree(e.target.checked)}
                      className="rounded accent-amber-400"
                    />
                    <span>Aperçu gratuit (lisible sans achat)</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddLinkForm(false)}
                      className="px-3.5 py-1.5 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                    >
                      Ajouter le lien
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Liste interactive avec bouton ❤️ Aimer sur chaque vidéo, audio ou épisode */}
            {episodes.length === 0 ? (
              <div className="rounded-2xl bg-white/[0.03] border border-dashed border-white/15 p-6 text-center space-y-1.5">
                <p className="text-xs font-bold text-slate-300">
                  Aucun lien de cours, vidéo ou musique ajouté sous cette affiche pour le moment.
                </p>
                {canManage && (
                  <p className="text-[11px] text-slate-400">
                    Cliquez sur « Ajouter un lien » ci-dessus pour classer vos épisodes, films ou musiques par lien.
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                {episodes.map((ep, idx) => {
                  const isPlaying = activeEpisodeId === ep.id;
                  const isLiked = likedEpisodeIds.includes(ep.id);
                  const KindIcon = ep.mediaKind === 'audio' ? Music : ep.mediaKind === 'video' ? Film : BookOpen;
                  return (
                    <div
                      key={ep.id}
                      onClick={() => {
                        playTapBeep();
                        setActiveEpisodeId(ep.id);
                        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className={`p-3 sm:p-3.5 rounded-2xl border transition cursor-pointer flex items-center gap-3 ${
                        isPlaying
                          ? 'bg-blue-600/20 border-blue-500 shadow-lg'
                          : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08]'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          ep.mediaKind === 'audio'
                            ? 'bg-amber-400/20 text-amber-300'
                            : ep.isFreePreview
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {isPlaying ? (
                          <Play className="w-4 h-4 fill-current" />
                        ) : ep.isFreePreview || canManage ? (
                          <KindIcon className="w-4 h-4" />
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black text-slate-400">#{idx + 1}</span>
                          <h4 className="text-xs sm:text-sm font-extrabold text-white truncate">{ep.title}</h4>
                        </div>
                        <div className="flex items-center gap-2 text-[10.5px] text-slate-400 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {ep.duration}
                          </span>
                          <span>•</span>
                          <span className={ep.isFreePreview ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                            {ep.isFreePreview ? 'Aperçu gratuit' : 'Accès membre'}
                          </span>
                        </div>
                      </div>

                      {/* Bouton ❤️ Aimer pour chaque vidéo, audio ou épisode */}
                      <button
                        type="button"
                        onClick={(e) => handleLikeEpisode(e, ep.id)}
                        className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 transition cursor-pointer ${
                          isLiked
                            ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                            : 'bg-white/[0.05] border-white/10 text-slate-300 hover:bg-white/[0.12]'
                        }`}
                        title="Aimer ce contenu"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                        <span>{ep.likes || 0}</span>
                      </button>

                      {canManage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteEpisode(ep.id);
                          }}
                          className="shrink-0 p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-400 cursor-pointer"
                          title="Supprimer ce lien"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. DESCRIPTION + AUTRES PRODUITS DU CRÉATEUR */}
          <section className="rounded-3xl bg-[#121826] border border-white/10 p-5 sm:p-7 space-y-4">
            <h3 className="text-sm sm:text-base font-black text-white">À propos de ce programme</h3>
            {getSmartRichDescription(product) ? (
              <AdaptiveProductRichText html={getSmartRichDescription(product)} themeVariant="dark" />
            ) : (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Programme officiel {brandName} — streaming HD, accès sécurisé et suivi dédié.
              </p>
            )}

            <MerchantOtherProductsMarquee
              currentProductId={product.id}
              allProducts={allProducts}
              storeName={brandName}
              darkMode={true}
              onSelectProduct={(nextProd) => {
                onSelectProduct(nextProd);
                if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </section>

          {/* 4. AVIS & NOTES CLIENTS */}
          <section className="rounded-3xl bg-[#121826] border border-white/10 p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-black text-white">Avis des membres &amp; spectateurs</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Note moyenne : <strong className="text-amber-400">{avgRating} / 5</strong> ({reviews.length} avis)
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmitReview} className="p-4 rounded-2xl bg-[#0B0F19] border border-white/10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">Laisser un avis</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      onClick={() => setReviewRating(starVal)}
                      className="p-0.5 cursor-pointer"
                      aria-label={`${starVal} étoiles`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          starVal <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                required
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                placeholder="Votre nom"
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
              />
              <textarea
                rows={2}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Partagez votre avis sur ce cours, ce film ou cet album..."
                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Publier mon avis</span>
              </button>
              {reviewSubmitted && (
                <p className="text-xs font-bold text-emerald-400">Merci ! Votre avis a bien été publié.</p>
              )}
            </form>

            {reviews.length > 0 && (
              <div className="space-y-3">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-white">{rev.author}</span>
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: rev.rating || 5 }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{rev.comment}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* COLONNE DROITE (OU DIRECTEMENT SOUS L'AFFICHE SUR MOBILE) : ACTIONS PREMIUM — ACHETER / S'ABONNER (SEULEMENT SELON CHOIX AUTEUR) + PRISE DE RDV */}
        <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
          <div className="rounded-3xl bg-gradient-to-b from-[#151D31] to-[#0E1422] border border-amber-400/25 p-5 sm:p-6 shadow-2xl space-y-4">
            {/* Configuration Auteur (visible uniquement dans le Studio / Admin) */}
            {canManage && (
              <div className="p-3 rounded-2xl bg-black/40 border border-amber-400/30 space-y-2">
                <div className="text-[10.5px] font-black uppercase tracking-wider text-amber-300">
                  Choix auteur — Boutons affichés :
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'buy', label: 'Acheter' },
                    { id: 'subscribe', label: "S'abonner" },
                    { id: 'both', label: 'Les deux' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => persistAuthorMeta(opt.id as AuthorPurchaseMode, subscriptionPrice)}
                      className={`py-1.5 px-2 rounded-lg text-[10.5px] font-black cursor-pointer transition ${
                        purchaseMode === opt.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                {(purchaseMode === 'subscribe' || purchaseMode === 'both') && (
                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-[10.5px] text-slate-400 shrink-0">Prix abo/mois :</span>
                    <input
                      type="number"
                      min={0}
                      value={subscriptionPrice}
                      onChange={(e) => persistAuthorMeta(purchaseMode, Number(e.target.value) || 0)}
                      className="w-full px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-bold text-white outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-slate-400">
                {purchaseMode === 'subscribe' ? 'Abonnement mensuel' : 'Accès complet'}
              </span>
              <div className="text-right">
                <div className="text-2xl font-black text-white">
                  {purchaseMode === 'subscribe' ? formatCFA(subscriptionPrice) : formatCFA(product.price)}
                </div>
                {purchaseMode === 'subscribe' && (
                  <div className="text-[10.5px] text-amber-300 font-bold">par mois • sans engagement</div>
                )}
              </div>
            </div>

            {/* Bouton ACHETER (affiché si choix auteur = buy ou both) */}
            {(purchaseMode === 'buy' || purchaseMode === 'both') && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onBuyNow(product, 1);
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 transition cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Acheter maintenant • {formatCFA(product.price)}</span>
              </button>
            )}

            {/* Bouton S'ABONNER (affiché si choix auteur = subscribe ou both) */}
            {(purchaseMode === 'subscribe' || purchaseMode === 'both') && (
              <button
                type="button"
                onClick={handleSubscribeNow}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-blue-600/25 transition cursor-pointer"
              >
                <Repeat className="w-4 h-4" />
                <span>S&apos;abonner • {formatCFA(subscriptionPrice)} / mois</span>
              </button>
            )}

            {/* Bouton BOOKING PROFESSIONNEL LIVE COACHING 1-TO-1 (Formation ou Rencontre Privée) */}
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onBookCoaching(product);
              }}
              className="w-full py-3 px-4 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-amber-400/35 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-amber-400" />
              <span>Prendre Rendez-vous (Live 1-to-1)</span>
            </button>

            {/* Bouton OUVRIR UN LIVE 1-TO-1 DIRECT (Formation ou Rencontre Privée Vidéo) */}
            <BuyerLiveCallButton
              productId={product.id}
              productName={product.name}
              productPrice={product.price}
              productImage={product.image}
              storeName={brandName}
              whatsappPhone={whatsappPhone}
              sellerId={storeSlug}
              buttonText="Ouvrir un Live 1-to-1 (Formation / Rencontre Privée)"
              className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 cursor-pointer transition"
            />

            {/* Bouton WhatsApp direct */}
            {whatsappPhone && (
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onOpenWhatsAppModal(product);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Discuter sur WhatsApp</span>
              </button>
            )}

            <div className="pt-2 border-t border-white/10 flex items-center gap-2 text-[11px] text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Accès sécurisé instantané • Paiement Mobile Money &amp; Carte</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default AcademyProgramDetailView;

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  Share2,
  GraduationCap,
  ShoppingBag,
  MessageCircle,
  ExternalLink,
  HelpCircle,
  FileText,
  SlidersHorizontal,
  ChevronRight,
  Calendar,
  Lock,
  Mic,
  PhoneOff,
  Users,
  Upload,
  X,
  Sun,
  Moon,
  Menu,
  Hand,
  Radio,
  Zap,
  Settings,
  Smartphone,
  Wifi,
  Signal,
  Video,
  Tag,
  LayoutGrid,
  Home,
  SmilePlus,
  Layers,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { LiveSession, LiveBadgeColor, HandRaisedUser } from '../../../types/liveSession';
import { StoreProductItem } from '../../../components/storeBuilder/types';
import { StoreUser } from '../../../types';
import {
  getLiveSessionBySlug,
  subscribeLiveSession,
  updatePinnedProduct,
  getSavedLiveRoomConfig,
  updateLiveRoomConfig,
  subscribeLiveRoomConfig,
  hasLocalLiveEnrollment,
  verifyStoredLiveEnrollmentToken,
  FALLBACK_LIVE_SESSION,
} from '../../../services/liveSessionService';
import {
  createLiveStageSpeechChannel,
  type StageSpeechInvite,
} from '../../../services/liveStageSpeechService';
import {
  createLiveAuctionChannel,
  getSavedLiveAuction,
  type LiveAuctionState,
  type LiveAuctionBid,
} from '../../../services/liveAuctionService';
import {
  captureAffiliateReferralFromUrl,
  type AffiliateAttribution,
} from '../../../services/liveAffiliateService';
import { NanasoreOmniPlayer } from '../../../components/live/NanasoreOmniPlayer';
import { WhipLiveBroadcaster } from '../../../components/live/WhipLiveBroadcaster';
import { NanasoreLiveCommerceOverlay } from '../../../components/live/NanasoreLiveCommerceOverlay';
import { LiveProductCarousel } from '../../../components/live/LiveProductCarousel';
import { LiveClassroomInteractivePanel, LivePanelTab } from '../../../components/live/LiveClassroomInteractivePanel';
import { LiveShareModal } from '../../../components/live/LiveShareModal';
import { LiveMultistreamStudioModal } from '../../../components/live/LiveMultistreamStudioModal';
import { LiveSubscribeButton } from '../../../components/live/LiveSubscribeButton';
import { Live1to1BookingModal } from '../components/live/Live1to1BookingModal';
import { LiveAccessGate } from '../components/live/LiveAccessGate';
import { LiveAuctionWidget } from '../components/live/LiveAuctionWidget';
import { LiveAffiliatePayoutModal } from '../components/live/LiveAffiliatePayoutModal';
import { LiveAffiliateMiniWallet } from '../components/live/LiveAffiliateMiniWallet';
import { NativeCoaching1to1Room } from '../components/live/NativeCoaching1to1Room';
import { SlideOutFunnelDrawer } from '../../../components/SlideOutFunnelDrawer';
import { loadPublicLiveWhatsappUrl } from '../../../services/liveMultistreamService';
import { playTapBeep, playValidationBeep } from '../../../utils/audio';
import { uploadMediaToStorage } from '../../../lib/supabaseBridge';
import { saveCustomerOrderEverywhere } from '../../../services/orderSyncService';
import '../components/liveStudio/liveStudio.css';
import '../components/liveStudio/nanasore-pack-slides.css';
import '../components/liveStudio/nanasore-pack-slides.js';
import '../components/liveStudio/nanasore-liveshop-carousel.css';
import '../components/liveStudio/nanasore-liveshop-carousel.js';
import {
  QuizNodeBuilderModal,
  type PublishedLiveQuizPayload,
} from '../components/liveStudio/QuizNodeBuilderModal';
import {
  LiveStudioConfigModal,
  type LiveStudioModalKey,
  type LiveStudioSceneLayout,
} from '../components/liveStudio/LiveStudioConfigModal';

export interface PublicLiveSessionPageProps {
  sessionSlug?: string;
  initialSession?: LiveSession;
  isHost?: boolean;
  currentUser?: StoreUser | null;
  onBackToStore?: () => void;
}

export const PublicLiveSessionPage: React.FC<PublicLiveSessionPageProps> = ({
  sessionSlug,
  initialSession,
  isHost: initialIsHost = false,
  currentUser,
  onBackToStore,
}) => {
  // 1. DÉCLARATION STRICTE DE TOUS LES HOOKS AU SOMMET (ZÉRO ERREUR #310)
  const resolvedSlug = useMemo(() => {
    if (sessionSlug) return sessionSlug;
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      if (pathname.startsWith('/live/')) {
        const parts = pathname.split('/live/');
        if (parts[1]) return parts[1].split('/')[0].split('?')[0];
      }
      const params = new URLSearchParams(window.location.search);
      return params.get('live') || params.get('session') || 'masterclass-direct';
    }
    return 'masterclass-direct';
  }, [sessionSlug]);

  const [session, setSession] = useState<LiveSession>(initialSession || FALLBACK_LIVE_SESSION);
  const [supabaseUser, setSupabaseUser] = useState<any>(null);
  const [whatsappChannelUrl, setWhatsappChannelUrl] = useState<string>('');
  const [hasUnlockedPaidAccess, setHasUnlockedPaidAccess] = useState<boolean>(() =>
    hasLocalLiveEnrollment(initialSession?.id || resolvedSlug)
  );

  // Affiliation : capture automatique du lien de parrainage (?ref=CODE)
  const [affiliateAttribution, setAffiliateAttribution] = useState<AffiliateAttribution | null>(null);

  // Prise de parole Audio/Visio WebRTC native
  const [pendingStageInvite, setPendingStageInvite] = useState<StageSpeechInvite | null>(null);
  const [activeStageRoom, setActiveStageRoom] = useState<{
    roomId: string;
    label: string;
    mode: 'audio' | 'video';
  } | null>(null);
  const stageChannelRef = useRef<ReturnType<typeof createLiveStageSpeechChannel> | null>(null);

  // Vente aux Enchères en Direct (Mode Live Shopping)
  const [activeAuction, setActiveAuction] = useState<LiveAuctionState | null>(null);
  const auctionChannelRef = useRef<ReturnType<typeof createLiveAuctionChannel> | null>(null);
  const activeAuctionRef = useRef<LiveAuctionState | null>(null);

  // Identifiant unique du spectateur/enchérisseur courant
  const viewerClientId = useMemo(() => {
    if (currentUser?.id) return currentUser.id;
    if (typeof window !== 'undefined') {
      const key = 'nana_live_viewer_uid';
      let id = sessionStorage.getItem(key);
      if (!id) {
        id = `viewer_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        sessionStorage.setItem(key, id);
      }
      return id;
    }
    return 'viewer_anon';
  }, [currentUser?.id]);

  useEffect(() => {
    activeAuctionRef.current = activeAuction;
  }, [activeAuction]);

  useEffect(() => {
    const attr = captureAffiliateReferralFromUrl(resolvedSlug);
    setAffiliateAttribution(attr);
  }, [resolvedSlug]);

  // Vérification de session Supabase Auth en arrière-plan
  useEffect(() => {
    let isMounted = true;
    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (isMounted && data?.user) {
          setSupabaseUser(data.user);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Séparation stricte des domaines :
  // - nsore.shop => STRICTEMENT réservé aux spectateurs / acheteurs / étudiants (jamais de console studio)
  // - nanasore.com => réservé aux formateurs / animateurs / vendeurs authentifiés
  const isPublicSpectatorDomain = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const h = window.location.hostname.toLowerCase();
    return h === 'nsore.shop' || h.endsWith('.nsore.shop');
  }, []);

  const isVerifiedHost = useMemo(() => {
    if (isPublicSpectatorDomain) return false;
    if (initialIsHost) return true;
    const ownerStoreId = session.storeId || '';
    if (currentUser) {
      if (currentUser.role === 'SUPER_ADMIN') return true;
      if (ownerStoreId && (currentUser.id === ownerStoreId || currentUser.storeId === ownerStoreId)) return true;
    }
    if (supabaseUser) {
      const appMeta = supabaseUser.app_metadata || {};
      const meta = supabaseUser.user_metadata || {};
      if (String(appMeta.role || '').toUpperCase() === 'SUPER_ADMIN') return true;
      if (
        ownerStoreId &&
        (supabaseUser.id === ownerStoreId ||
          meta.tenant_id === ownerStoreId ||
          meta.store_id === ownerStoreId)
      ) {
        return true;
      }
    }
    return false;
  }, [isPublicSpectatorDomain, initialIsHost, currentUser, supabaseUser, session.storeId]);

  const [isPreviewingAsSpectator, setIsPreviewingAsSpectator] = useState<boolean>(false);
  const isHostMode = isVerifiedHost && !isPreviewingAsSpectator;

  const [activeClassroomTab, setActiveClassroomTab] = useState<LivePanelTab>('chat');
  const [selectedFunnelProduct, setSelectedFunnelProduct] = useState<StoreProductItem | null>(null);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isHostBroadcasterActive, setIsHostBroadcasterActive] = useState<boolean>(false);
  const [isMultistreamModalOpen, setIsMultistreamModalOpen] = useState<boolean>(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState<boolean>(false);
  const [isAffiliatePayoutModalOpen, setIsAffiliatePayoutModalOpen] = useState<boolean>(false);

  // Mode visuel de la salle : 'classroom' (Salle de Cours épurée) ou 'live_shopping' (Produits Physiques)
  const roomMode: 'classroom' | 'live_shopping' =
    session.sessionMode === 'live_shopping' ? 'live_shopping' : 'classroom';

  const liveStreamSlug = useMemo(
    () => resolvedSlug || session.sessionSlug || session.storeId || session.id,
    [resolvedSlug, session.sessionSlug, session.storeId, session.id]
  );

  const resolvedWhatsAppJoinHref = useMemo(() => {
    const raw = (whatsappChannelUrl || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return raw;
    const digits = raw.replace(/[^0-9]/g, '');
    return digits ? `https://wa.me/${digits}` : '';
  }, [whatsappChannelUrl]);

  // Chargement de la session + vérification serveur du jeton VIP + lien WhatsApp public (zéro clé RTMP)
  useEffect(() => {
    let isMounted = true;
    getLiveSessionBySlug(resolvedSlug).then((res) => {
      if (isMounted && res) {
        const savedCfg = getSavedLiveRoomConfig(res.id);
        setSession({ ...res, ...savedCfg });
        setHasUnlockedPaidAccess(hasLocalLiveEnrollment(res.id));
        verifyStoredLiveEnrollmentToken(res.id)
          .then((valid) => {
            if (isMounted) setHasUnlockedPaidAccess(valid);
          })
          .catch(() => {});
        const savedAuction = getSavedLiveAuction(res.id);
        if (savedAuction) setActiveAuction(savedAuction);
      }
    });

    loadPublicLiveWhatsappUrl(resolvedSlug)
      .then((waUrl) => {
        if (isMounted && waUrl) {
          setWhatsappChannelUrl(waUrl);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [resolvedSlug]);

  // Balises OpenGraph dynamiques
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const ogTitle = `EN DIRECT — ${session.storeName} | ${session.title}`;
    document.title = ogTitle;
    const setMeta = (prop: string, content: string) => {
      let el = document.querySelector(`meta[property="${prop}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('property', prop);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };
    setMeta('og:title', ogTitle);
    setMeta(
      'og:description',
      session.description || `Suivez la session en direct de ${session.storeName} sur Nanasore.`
    );
    if (session.posterUrl) setMeta('og:image', session.posterUrl);
    setMeta('og:type', 'video.other');
  }, [session.storeName, session.title, session.description, session.posterUrl]);

  // Abonnements temps réel : Session, Config salle, Prise de parole Audio/Visio, Enchères
  useEffect(() => {
    if (!session?.id) return;

    const unsubSession = subscribeLiveSession(session.id, (updated) => {
      setSession((prev) => ({ ...prev, ...updated }));
    });
    const unsubCfg = subscribeLiveRoomConfig(session.id, (cfg) => {
      setSession((prev) => ({ ...prev, ...cfg }));
    });

    const stageChannel = createLiveStageSpeechChannel(session.id, {
      onInvite: (invite) => {
        if (isHostMode) return;
        const myName =
          (typeof window !== 'undefined' && localStorage.getItem('nana_live_participant_name')) || '';
        const normTarget = (invite.targetName || '').trim().toLowerCase();
        const normMe = myName.trim().toLowerCase();
        if (!normTarget || !normMe || normTarget === normMe) {
          playValidationBeep();
          setPendingStageInvite(invite);
        }
      },
      onStageEnded: ({ roomId }) => {
        setActiveStageRoom((prev) => (prev?.roomId === roomId ? null : prev));
        setPendingStageInvite((prev) => (prev?.roomId === roomId ? null : prev));
      },
    });
    stageChannelRef.current = stageChannel;

    const auctionChannel = createLiveAuctionChannel(session.id, {
      onAuctionSync: (auction) => {
        setActiveAuction(auction);
      },
      onBidPlaced: (bid) => {
        setActiveAuction((prev) => {
          if (!prev || prev.id !== bid.auctionId || prev.status !== 'active') return prev;
          if (bid.amount <= prev.currentPrice && prev.bidsCount > 0) return prev;
          const updated: LiveAuctionState = {
            ...prev,
            currentPrice: bid.amount,
            highestBidderId: bid.bidderId,
            highestBidderName: bid.bidderName,
            bidsCount: prev.bidsCount + 1,
            recentBids: [bid, ...(prev.recentBids || [])].slice(0, 10),
          };
          return updated;
        });
      },
    });
    auctionChannelRef.current = auctionChannel;

    return () => {
      unsubSession();
      unsubCfg();
      stageChannel.cleanup();
      stageChannelRef.current = null;
      auctionChannel.cleanup();
      auctionChannelRef.current = null;
    };
  }, [session?.id, isHostMode]);

  // Bascule 1-Clic Mode Salle de Cours <-> Live Shopping Produits Physiques
  const handleChangeRoomMode = useCallback(
    async (mode: 'classroom' | 'live_shopping') => {
      if (!isVerifiedHost) return;
      const nextSessionMode = mode === 'live_shopping' ? 'live_shopping' : 'interactive_class';
      setSession((prev) => ({ ...prev, sessionMode: nextSessionMode }));
      await updateLiveRoomConfig(session.id, { sessionMode: nextSessionMode });
    },
    [isVerifiedHost, session.id]
  );

  // Mise à jour du Sas Payant / Adhésion VIP par le formateur
  const handleUpdateAccessGate = useCallback(
    async (cfg: { isPaid: boolean; accessPrice: number; accessLabel: string }) => {
      if (!isVerifiedHost) return;
      setSession((prev) => ({ ...prev, ...cfg }));
      await updateLiveRoomConfig(session.id, cfg);
    },
    [isVerifiedHost, session.id]
  );

  // Formateur donne la parole (Audio / Visio WebRTC natif) à un étudiant ayant levé la main
  const handleGrantStageSpeech = useCallback(
    async (user: HandRaisedUser, mode: 'audio' | 'video') => {
      if (!isVerifiedHost) return;
      const roomId = `stage-${session.id.slice(0, 12)}-${Date.now().toString(36)}`;
      const invite: StageSpeechInvite = {
        inviteId: `inv_${Date.now()}`,
        sessionId: session.id,
        roomId,
        targetUserId: user.id,
        targetName: user.name,
        hostName: session.hostName || session.storeName,
        mode,
        createdAt: Date.now(),
      };
      await stageChannelRef.current?.sendInvite(invite);
      setActiveStageRoom({
        roomId,
        label: `Intervention en direct avec ${user.name}`,
        mode,
      });
    },
    [isVerifiedHost, session.id, session.hostName, session.storeName]
  );

  // Vendeur lance une vente aux enchères en direct
  const handleLaunchAuction = useCallback(
    async (params: {
      productId?: string;
      productName: string;
      productImage?: string;
      startingPrice: number;
      minStep: number;
      durationSeconds: number;
    }) => {
      if (!isVerifiedHost) return;
      const newAuction: LiveAuctionState = {
        id: `auc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sessionId: session.id,
        productId: params.productId,
        productName: params.productName,
        productImage: params.productImage,
        startingPrice: params.startingPrice,
        currentPrice: params.startingPrice,
        minStep: params.minStep,
        bidsCount: 0,
        recentBids: [],
        status: 'active',
        endsAt: Date.now() + params.durationSeconds * 1000,
        createdAt: Date.now(),
      };
      setActiveAuction(newAuction);
      await auctionChannelRef.current?.broadcastAuction(newAuction);
    },
    [isVerifiedHost, session.id]
  );

  const handlePlaceAuctionBid = useCallback(
    async (amount: number) => {
      const current = activeAuctionRef.current;
      if (!current || current.status !== 'active') return;

      const storedName =
        (typeof window !== 'undefined' && localStorage.getItem('nana_live_participant_name')) ||
        currentUser?.name ||
        'Acheteur Live';

      const bid: LiveAuctionBid = {
        id: `bid_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        auctionId: current.id,
        bidderId: viewerClientId,
        bidderName: storedName,
        amount,
        createdAt: Date.now(),
      };

      const nextState: LiveAuctionState = {
        ...current,
        currentPrice: amount,
        highestBidderId: viewerClientId,
        highestBidderName: storedName,
        bidsCount: current.bidsCount + 1,
        recentBids: [bid, ...(current.recentBids || [])].slice(0, 10),
      };

      setActiveAuction(nextState);
      await auctionChannelRef.current?.broadcastBid(bid);
      await auctionChannelRef.current?.broadcastAuction(nextState, isVerifiedHost);
    },
    [viewerClientId, currentUser?.name, isVerifiedHost]
  );

  const handleEndAuction = useCallback(async () => {
    if (!isVerifiedHost) return;
    const current = activeAuctionRef.current;
    if (!current || current.status === 'ended') return;
    const endedState: LiveAuctionState = { ...current, status: 'ended' };
    setActiveAuction(endedState);
    await auctionChannelRef.current?.broadcastAuction(endedState, true);
  }, [isVerifiedHost]);

  const handleDismissAuction = useCallback(async () => {
    setActiveAuction(null);
    if (isVerifiedHost) {
      await auctionChannelRef.current?.broadcastAuction(null, false);
    }
  }, [isVerifiedHost]);

  // Épingler / Désépingler un produit en direct (Hôte vérifié uniquement)
  const handlePinProduct = useCallback(
    async (product: StoreProductItem) => {
      if (!isVerifiedHost) return;
      playValidationBeep();
      setSession((prev) => ({
        ...prev,
        pinnedProductId: product.id,
        pinnedProduct: product,
      }));
      await updatePinnedProduct(session.id, product);
    },
    [session.id, isVerifiedHost]
  );

  const handleUnpinProduct = useCallback(async () => {
    if (!isVerifiedHost) return;
    playTapBeep();
    setSession((prev) => ({
      ...prev,
      pinnedProductId: null,
      pinnedProduct: null,
    }));
    await updatePinnedProduct(session.id, null);
  }, [session.id, isVerifiedHost]);

  const handleOpenFunnel = useCallback((product: StoreProductItem) => {
    playValidationBeep();
    setSelectedFunnelProduct(product);
  }, []);

  const handleBuyWhatsApp = useCallback(
    (product: StoreProductItem) => {
      playTapBeep();
      const phone = (session.whatsappPhone || '').replace(/[^0-9]/g, '');
      const priceFormatted = new Intl.NumberFormat('fr-FR').format(product.price) + ' F CFA';
      const refNote = affiliateAttribution?.referrerCode
        ? ` (Réf affilié : ${affiliateAttribution.referrerCode})`
        : '';
      const msg = `Bonjour ${session.storeName}, je suis sur votre session en direct et je souhaite commander : *${product.name}* (${priceFormatted})${refNote}. Pouvez-vous m'envoyer le lien de paiement ?`;
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank');
    },
    [session.whatsappPhone, session.storeName, affiliateAttribution?.referrerCode]
  );

  const handleUpdateBadge = useCallback(
    async (cfg: { customBadgeLabel: string; customBadgeColor: LiveBadgeColor }) => {
      if (!isVerifiedHost) return;
      setSession((prev) => ({
        ...prev,
        customBadgeLabel: cfg.customBadgeLabel,
        customBadgeColor: cfg.customBadgeColor,
      }));
      await updateLiveRoomConfig(session.id, {
        customBadgeLabel: cfg.customBadgeLabel,
        customBadgeColor: cfg.customBadgeColor,
      });
    },
    [session.id, isVerifiedHost]
  );

  const handleBack = () => {
    playTapBeep();
    if (onBackToStore) {
      onBackToStore();
    } else if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  // Contrôle d'accès Cours / Adhésion Payante côté étudiant / spectateur
  const isAccessLockedForViewer =
    !isHostMode &&
    Boolean(session.isPaid) &&
    Number(session.accessPrice || 0) > 0 &&
    !hasUnlockedPaidAccess;

  const auctionLinkedProduct = useMemo(
    () => session.products?.find((p) => p.id === activeAuction?.productId),
    [session.products, activeAuction?.productId]
  );

  const viewerDisplayName =
    (typeof window !== 'undefined' && localStorage.getItem('nana_live_participant_name')) ||
    currentUser?.name ||
    'Participant';

  // =========================================================================
  // ÉTATS UI DE LA COQUE NANASORE LIVE PRO (BLEU ROYAL CLAIR / STUDIO SOMBRE)
  // =========================================================================
  const [studioTheme, setStudioTheme] = useState<'light' | 'dark'>('light');
  const [activeStudioModule, setActiveStudioModule] = useState<
    'shopping' | 'formation' | 'webinaire' | 'coaching' | 'multistream'
  >(() => (roomMode === 'live_shopping' ? 'shopping' : 'formation'));
  const [sceneLayout, setSceneLayout] = useState<LiveStudioSceneLayout>('solo');
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState<boolean>(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [activeConfigModal, setActiveConfigModal] = useState<LiveStudioModalKey>(null);
  const [isQuizBuilderOpen, setIsQuizBuilderOpen] = useState<boolean>(false);
  const [plaqueOverlayMode, setPlaqueOverlayMode] = useState<'overlay' | 'popup'>('overlay');
  const [phone916Mode, setPhone916Mode] = useState<boolean>(false);
  const [lowDataAudioMode, setLowDataAudioMode] = useState<boolean>(false);
  const [isChatDrawerOpen, setIsChatDrawerOpen] = useState<boolean>(false);
  const [isToolsOverlayOpen, setIsToolsOverlayOpen] = useState<boolean>(false);
  const [isReactionsPopupOpen, setIsReactionsPopupOpen] = useState<boolean>(false);
  const stageColRef = useRef<HTMLElement | null>(null);
  const [bannerTitle, setBannerTitle] = useState<string>('');
  const [tickerText, setTickerText] = useState<string>('');
  const [showBannerPlaque, setShowBannerPlaque] = useState<boolean>(false);
  const [showQuizPlaque, setShowQuizPlaque] = useState<boolean>(true);
  const [selectedQuizOption, setSelectedQuizOption] = useState<number | null>(null);
  const [floatingReactions, setFloatingReactions] = useState<Array<{ id: number; emoji: string }>>([]);

  const PRO_LIVE_REACTIONS = useMemo(
    () => [
      { emoji: '🔥', label: 'Feu' },
      { emoji: '❤️', label: 'J’adore' },
      { emoji: '👏', label: 'Bravo' },
      { emoji: '🤩', label: 'Top' },
      { emoji: '💯', label: '100 %' },
      { emoji: '🙌', label: 'Merci' },
      { emoji: '🚀', label: 'Go !' },
      { emoji: '💎', label: 'Pépite' },
      { emoji: '🎉', label: 'Super' },
      { emoji: '👍', label: 'Valide' },
      { emoji: '💡', label: 'Génial' },
      { emoji: '🙏', label: 'Respect' },
      { emoji: '🛍️', label: 'J’achète' },
      { emoji: '⚡', label: 'Rapide' },
      { emoji: '🎓', label: 'Utile' },
      { emoji: '✨', label: 'Pro' },
    ],
    []
  );

  const handleResetToHome = useCallback(() => {
    playTapBeep();
    setIsToolsOverlayOpen(false);
    setIsReactionsPopupOpen(false);
    setIsChatDrawerOpen(false);
    setSidebarOpenMobile(false);
    setActiveConfigModal(null);
    setPhone916Mode(false);
    if (stageColRef.current) {
      stageColRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    setActiveStudioModule((prev) => {
      if (roomMode === 'live_shopping' && prev === 'formation') return 'shopping';
      if (roomMode === 'classroom' && prev === 'shopping') return 'formation';
      return prev;
    });
  }, [roomMode]);

  // Initialisation & synchronisation temps réel de l'Add-on Packs & Slides LMS (double thème + Supabase)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const addon = (window as any).NanasorePackSlides;
    if (!addon?.init) return;
    addon.init({
      mountSelector: null,
      showLauncher: false,
      theme: studioTheme,
      tenantId: session.storeId || liveStreamSlug || 'default',
      supabaseClient: supabase,
      apiBaseUrl: window.location.origin,
    });
    addon.setRole?.(isHostMode ? 'instructor' : 'student');
    return () => {
      addon.destroy?.();
    };
  }, [session.storeId, liveStreamSlug]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).NanasorePackSlides?.setTheme?.(studioTheme);
  }, [studioTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).NanasorePackSlides?.setRole?.(isHostMode ? 'instructor' : 'student');
  }, [isHostMode]);

  const handleOpenPackSlides = useCallback(() => {
    playTapBeep();
    if (typeof window === 'undefined') return;
    const addon = (window as any).NanasorePackSlides;
    if (!addon) return;
    addon.setTheme?.(studioTheme);
    addon.setRole?.(isHostMode ? 'instructor' : 'student');
    addon.open?.();
  }, [studioTheme, isHostMode]);

  // État & Synchronisation Temps Réel de l'Add-on Carrousel Live Shopping (Supabase + Backend + Double Thème)
  const [liveShopCarouselMeta, setLiveShopCarouselMeta] = useState<{ count: number; isActive: boolean }>({
    count: 0,
    isActive: false,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const carousel = (window as any).NanasoreLiveShopCarousel;
    if (!carousel?.init) return;

    const tenantKey = session.storeId || liveStreamSlug || 'default';
    const sessionKey = session.id || liveStreamSlug || 'default';

    carousel.init({
      mountSelector: null,
      showLauncher: false,
      theme: studioTheme,
      role: isHostMode ? 'host' : 'spectator',
      tenantId: tenantKey,
      sessionId: sessionKey,
      supabaseClient: supabase,
      defaultWhatsapp: session.whatsappPhone || '',
      shopName: session.storeName || 'Boutique Nanasore Live',
      catalogProducts: session.products || [],
      onStateChange: (meta: { count: number; isActive: boolean }) => {
        setLiveShopCarouselMeta(meta);
      },
      onUploadMedia: async (file: File, mediaType: 'image' | 'video') => {
        const safeName = (file.name || `media_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
        if (mediaType === 'video') {
          try {
            const { data: sessData } = await supabase.auth.getSession();
            const token = sessData?.session?.access_token || '';
            const formData = new FormData();
            formData.append('fileName', safeName);
            formData.append('fileType', file.type || 'video/mp4');
            const resp = await fetch('/api/get-upload-url', {
              method: 'POST',
              headers: token ? { Authorization: `Bearer ${token}` } : undefined,
              body: formData,
            });
            if (resp.ok) {
              const json = await resp.json();
              if (json?.uploadUrl && !String(json.uploadUrl).includes('mock=true')) {
                const putResp = await fetch(json.uploadUrl, {
                  method: 'PUT',
                  headers: { 'Content-Type': file.type || 'video/mp4' },
                  body: file,
                });
                if (putResp.ok) {
                  return json.rawVideoUrl || json.finalVideoUrl || '';
                }
              }
            }
          } catch (s3Err) {
            console.warn('[LiveShopCarousel] Bascule upload vidéo vers Supabase Storage:', s3Err);
          }
        }
        const storagePath = `liveshop/${tenantKey}/${Date.now()}_${safeName}`;
        return await uploadMediaToStorage(file, storagePath);
      },
      onOrderConfirmed: async (orderPayload: {
        itemId: string;
        productId: string;
        title: string;
        unitPrice: number;
        qty: number;
        totalXof: number;
        operator: string;
        customerPhone: string;
      }) => {
        playValidationBeep();
        const orderId = `LIVE-${Date.now().toString(36).toUpperCase()}`;
        const nowIso = new Date().toISOString();

        // 1. Persistance Supabase + Dashboard Commerçant + File Hors-Ligne
        await saveCustomerOrderEverywhere(
          {
            id: orderId,
            storeId: tenantKey,
            customerName: viewerDisplayName || 'Client Live Shopping',
            customerPhone: orderPayload.customerPhone,
            deliveryAddress: 'Commande Live Shopping (Confirmation WhatsApp)',
            items: [
              {
                id: orderPayload.productId || orderPayload.itemId,
                name: orderPayload.title,
                price: orderPayload.unitPrice,
                quantity: orderPayload.qty,
              } as any,
            ],
            totalAmount: orderPayload.totalXof,
            paymentMethod: 'MOBILE_MONEY',
            paymentStatus: `EN ATTENTE (${orderPayload.operator})`,
            deliveryStatus: 'Nouvelle commande',
            paymentOperator: orderPayload.operator,
            createdAt: nowIso,
            status: 'pending',
          } as any,
          tenantKey
        );

        // 2. Notification serveur Backend (/api/payments/trigger)
        let serverStatus = 'pending_payment';
        try {
          const resp = await fetch('/api/payments/trigger', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              order_id: orderId,
              tenant_id: tenantKey,
              amount: orderPayload.totalXof,
              operator: orderPayload.operator,
              customer_name: viewerDisplayName || 'Client Live Shopping',
              customer_phone: orderPayload.customerPhone,
              affiliate_ref: affiliateAttribution?.referrerCode || '',
              deal: {
                id: orderPayload.productId || orderPayload.itemId,
                title: orderPayload.title,
                price: orderPayload.unitPrice,
                qty: orderPayload.qty,
              },
            }),
          });
          const data = await resp.json().catch(() => ({}));
          if (data?.status) serverStatus = data.status;
        } catch (netErr) {
          console.warn('[LiveShopCarousel] Backend /api/payments/trigger indisponible (commande sauvée Supabase):', netErr);
        }

        return {
          ok: true,
          orderId,
          status: serverStatus,
          message:
            serverStatus === 'confirmed'
              ? `Paiement confirmé (${orderId}) — Merci pour votre achat !`
              : `Commande ${orderId} enregistrée (${orderPayload.operator}). Le marchand a été notifié.`,
        };
      },
    });

    return () => {
      carousel.destroy?.();
    };
  }, [session.storeId, session.id, liveStreamSlug]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).NanasoreLiveShopCarousel?.setTheme?.(studioTheme);
  }, [studioTheme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).NanasoreLiveShopCarousel?.setRole?.(isHostMode ? 'host' : 'spectator');
  }, [isHostMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).NanasoreLiveShopCarousel?.setCatalogProducts?.(session.products || []);
  }, [session.products]);

  const handleOpenLiveShopCarousel = useCallback(() => {
    playTapBeep();
    if (typeof window === 'undefined') return;
    const carousel = (window as any).NanasoreLiveShopCarousel;
    if (!carousel) return;
    carousel.setTheme?.(studioTheme);
    carousel.setRole?.(isHostMode ? 'host' : 'spectator');
    if (isHostMode) carousel.openConfigurator?.();
    else carousel.openSpectator?.(0);
  }, [studioTheme, isHostMode]);

  const handleSelectStudioModule = (mod: 'shopping' | 'formation' | 'webinaire' | 'coaching' | 'multistream') => {
    playTapBeep();
    setActiveStudioModule(mod);
    setSidebarOpenMobile(false);
    if (mod === 'shopping') {
      handleChangeRoomMode('live_shopping');
    } else if (mod === 'formation' || mod === 'webinaire') {
      handleChangeRoomMode('classroom');
    } else if (mod === 'coaching') {
      setSceneLayout('coaching');
    } else if (mod === 'multistream') {
      setIsMultistreamModalOpen(true);
    }
  };

  const handleSendReaction = (emoji: string) => {
    playTapBeep();
    const id = Date.now() + Math.random();
    setFloatingReactions((prev) => [...prev.slice(-6), { id, emoji }]);
    setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 1750);
  };

  const handlePublishQuizFromBuilder = async (quiz: PublishedLiveQuizPayload) => {
    if (!isVerifiedHost) return;
    setShowQuizPlaque(true);
    setSelectedQuizOption(null);
    setSession((prev) => ({
      ...prev,
      activeQuiz: {
        id: quiz.id,
        question: quiz.question,
        options: quiz.options,
        correctIndex: quiz.correctIndex,
        isActive: true,
      },
    }));
    await updateLiveRoomConfig(session.id, {
      activeQuiz: {
        id: quiz.id,
        question: quiz.question,
        options: quiz.options,
        correctIndex: quiz.correctIndex,
        isActive: true,
      },
    });
  };

  const handleSaveBannerTicker = async (
    nextTitle: string,
    nextTicker: string,
    badgeLabel: string,
    badgeColor: LiveBadgeColor
  ) => {
    setBannerTitle(nextTitle.trim());
    setTickerText(nextTicker.trim());
    setShowBannerPlaque(Boolean(nextTitle.trim() || nextTicker.trim()));
    await handleUpdateBadge({ customBadgeLabel: badgeLabel, customBadgeColor: badgeColor });
  };

  const moduleLabels: Record<typeof activeStudioModule, string> = {
    shopping: 'Live Shopping',
    formation: 'Formation Live',
    webinaire: 'Webinaire Pro',
    coaching: 'Coaching 1-to-1',
    multistream: 'Multi-Stream RTMP',
  };

  return (
    <div className="nlp-shell font-sans" data-nlp-theme={studioTheme}>
      {/* =====================================================================
          1. TOPBAR COMPACTE — BLEU ROYAL & BLANC CASSÉ / STUDIO SOMBRE
         ===================================================================== */}
      <header className="nlp-topbar">
        <div className="nlp-brand">
          {isHostMode ? (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                if (typeof window !== 'undefined' && window.innerWidth <= 880) {
                  setSidebarOpenMobile((prev) => !prev);
                } else {
                  setSidebarCollapsed((prev) => !prev);
                }
              }}
              className="nlp-btn nlp-btn-sm nlp-btn-ghost"
              title="Menu Studio"
            >
              <Menu className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleBack}
              className="nlp-btn nlp-btn-sm nlp-btn-ghost"
              title="Retour"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}

          <div className="nlp-brand-icon">
            {(session.storeName || 'N').charAt(0).toUpperCase()}
          </div>

          <div className="flex flex-col min-w-0">
            <span className="nlp-brand-name max-w-[130px] sm:max-w-[240px]">
              {session.storeName}
            </span>
            <span className="nlp-brand-sub">
              {moduleLabels[activeStudioModule]} • {isHostMode ? 'Studio' : 'Direct'}
            </span>
          </div>
        </div>

        {/* Centre Topbar : Switch Studio / Spectateur (HÔTE VÉRIFIÉ UNIQUEMENT) */}
        <div className="flex items-center gap-2">
          {isVerifiedHost && (
            <div className="nlp-seg-pill" role="tablist">
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setIsPreviewingAsSpectator(false);
                }}
                className={`nlp-seg-btn ${isHostMode ? 'active' : ''}`}
              >
                Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setIsPreviewingAsSpectator(true);
                }}
                className={`nlp-seg-btn ${!isHostMode ? 'active' : ''}`}
              >
                Spectateur
              </button>
            </div>
          )}
        </div>

        {/* Droite Topbar : Signal Basse Data (Icône seule) + Switch Thème + Petit Bouton Outils */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Icône Signal Réseau / Basse Data (sans écriture sur téléphone) */}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setLowDataAudioMode((prev) => !prev);
            }}
            className={`nlp-btn nlp-btn-sm ${lowDataAudioMode ? 'nlp-btn-gold' : 'nlp-btn-ghost'}`}
            title={lowDataAudioMode ? 'Mode Basse Data 3G actif (Audio)' : 'Réseau optimal — Cliquer pour Basse Data 3G'}
            aria-label="Qualité réseau et Basse Data"
          >
            <Signal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setStudioTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
            }}
            className="nlp-theme-switch"
            title="Bleu Royal Clair / Studio Sombre"
            aria-label="Changer de thème"
          >
            <Sun className="w-3.5 h-3.5 text-amber-500 z-[1]" />
            <Moon className="w-3.5 h-3.5 text-blue-300 z-[1]" />
            <span className="nlp-theme-thumb" />
          </button>

          {/* Petit bouton Outils en haut (ouvre l'overlay d'outils) */}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setIsReactionsPopupOpen(false);
              setIsChatDrawerOpen(false);
              setIsToolsOverlayOpen((prev) => !prev);
            }}
            className={`nlp-btn nlp-btn-sm ${isToolsOverlayOpen ? 'nlp-btn-primary' : 'nlp-btn-ghost'}`}
            title="Outils du direct"
            aria-label="Ouvrir les outils"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="nlp-hide-mob">Outils</span>
          </button>

          {isHostMode && (
            <button
              type="button"
              onClick={() => {
                playValidationBeep();
                setIsHostBroadcasterActive((prev) => !prev);
              }}
              className={`nlp-btn nlp-btn-sm ${isHostBroadcasterActive ? 'nlp-btn-danger' : 'nlp-btn-primary'}`}
            >
              <span className={`nlp-sdot ${isHostBroadcasterActive ? 'nlp-sdot-red' : 'bg-white'}`} />
              <span className="nlp-hide-mob">{isHostBroadcasterActive ? 'Arrêter DIRECT' : 'Passer EN DIRECT'}</span>
              <span className="lg:hidden">{isHostBroadcasterActive ? 'STOP' : 'LIVE'}</span>
            </button>
          )}
        </div>
      </header>

      {/* =====================================================================
          2. SAS D'ACCÈS COURS PAYANT / BILLETTERIE VIP (SPECTATEUR)
         ===================================================================== */}
      {isAccessLockedForViewer ? (
        <div className="flex-1 overflow-y-auto nlp-scroll p-4">
          <LiveAccessGate
            session={session}
            onAccessGranted={() => setHasUnlockedPaidAccess(true)}
          />
        </div>
      ) : (
        <div className="nlp-body">
          {/* Backdrop mobile pour la sidebar Studio */}
          {isHostMode && sidebarOpenMobile && (
            <div className="nlp-sb-backdrop" onClick={() => setSidebarOpenMobile(false)} />
          )}

          {/* =================================================================
              3. SIDEBAR HIÉRARCHISÉE 3 SECTIONS (HÔTE STUDIO UNIQUEMENT)
             ================================================================= */}
          {isHostMode && (
            <aside
              className={`nlp-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
                sidebarOpenMobile ? 'mob-open' : ''
              }`}
            >
              <div className="nlp-sidebar-scroll nlp-scroll">
                {/* SECTION 1 : 5 MODULES MÉTIER */}
                <div>
                  <div className="nlp-sb-title">1. Modules Métier</div>
                  {[
                    { id: 'shopping', icon: '🛍️', label: 'Live Shopping', dot: 'nlp-sdot-amber', modal: 'shopping' as LiveStudioModalKey },
                    { id: 'formation', icon: '🎓', label: 'Formation Live', dot: 'nlp-sdot-amber', modal: 'formation' as LiveStudioModalKey },
                    { id: 'webinaire', icon: '🎙️', label: 'Webinaire Pro', dot: 'nlp-sdot-amber', modal: 'webinaire' as LiveStudioModalKey },
                    { id: 'coaching', icon: '🤝', label: 'Coaching 1-to-1', dot: 'nlp-sdot-amber', modal: 'coaching' as LiveStudioModalKey },
                    { id: 'multistream', icon: '📡', label: 'Multi-Stream RTMP', dot: 'nlp-sdot-gray', modal: null },
                  ].map((item) => (
                    <div key={item.id} className="nlp-sb-row">
                      <button
                        type="button"
                        onClick={() => handleSelectStudioModule(item.id as any)}
                        className={`nlp-sb-btn ${activeStudioModule === item.id ? 'active' : ''}`}
                      >
                        <span className={`nlp-sdot ${activeStudioModule === item.id ? 'nlp-sdot-green' : item.dot}`} />
                        <span>{item.icon}</span>
                        <span className="nlp-sb-txt">{item.label}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setSidebarOpenMobile(false);
                          if (item.id === 'multistream') setIsMultistreamModalOpen(true);
                          else setActiveConfigModal(item.modal);
                        }}
                        className="nlp-sb-gear"
                        title={`Configurer ${item.label}`}
                      >
                        <Settings className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* SECTION 2 : PRODUCTION STUDIO */}
                <div>
                  <div className="nlp-sb-title">2. Production Studio</div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('scenes');
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className="nlp-sdot nlp-sdot-green" />
                      <span>🎬</span>
                      <span className="nlp-sb-txt">Scènes &amp; Layouts</span>
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setIsQuizBuilderOpen(true);
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className={`nlp-sdot ${session.activeQuiz?.isActive ? 'nlp-sdot-green' : 'nlp-sdot-gray'}`} />
                      <span>⚡</span>
                      <span className="nlp-sb-txt">Quiz LMS (Nœuds)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setIsQuizBuilderOpen(true);
                      }}
                      className="nlp-sb-gear"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        handleOpenPackSlides();
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className="nlp-sdot nlp-sdot-amber" />
                      <span>📑</span>
                      <span className="nlp-sb-txt">Packs &amp; Slides LMS</span>
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        handleOpenLiveShopCarousel();
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className={`nlp-sdot ${liveShopCarouselMeta.isActive && liveShopCarouselMeta.count > 0 ? 'nlp-sdot-green' : 'nlp-sdot-amber'}`} />
                      <span>🛍️</span>
                      <span className="nlp-sb-txt">
                        Carrousel Live Shop{liveShopCarouselMeta.count > 0 ? ` (${liveShopCarouselMeta.count})` : ''}
                      </span>
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('banners');
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className={`nlp-sdot ${showBannerPlaque ? 'nlp-sdot-green' : 'nlp-sdot-gray'}`} />
                      <span>🏷️</span>
                      <span className="nlp-sb-txt">Bannières &amp; Ticker</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('banners');
                      }}
                      className="nlp-sb-gear"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setIsChatDrawerOpen((prev) => !prev);
                      }}
                      className={`nlp-sb-btn ${isChatDrawerOpen ? 'active' : ''}`}
                    >
                      <span className="nlp-sdot nlp-sdot-amber" />
                      <span>💬</span>
                      <span className="nlp-sb-txt">Chat &amp; Modération</span>
                    </button>
                  </div>
                </div>

                {/* SECTION 3 : CONFIG MATÉRIEL */}
                <div>
                  <div className="nlp-sb-title">3. Config Matériel</div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setIsHostBroadcasterActive((prev) => !prev);
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className={`nlp-sdot ${isHostBroadcasterActive ? 'nlp-sdot-green' : 'nlp-sdot-gray'}`} />
                      <span>📷</span>
                      <span className="nlp-sb-txt">Caméra</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('camera');
                      }}
                      className="nlp-sb-gear"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('mic');
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className={`nlp-sdot ${isHostBroadcasterActive ? 'nlp-sdot-green' : 'nlp-sdot-gray'}`} />
                      <span>🎤</span>
                      <span className="nlp-sb-txt">Micro &amp; Audio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('mic');
                      }}
                      className="nlp-sb-gear"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="nlp-sb-row">
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('session');
                      }}
                      className="nlp-sb-btn"
                    >
                      <span className="nlp-sdot nlp-sdot-gray" />
                      <span>⚙️</span>
                      <span className="nlp-sb-txt">Paramètres Session</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSidebarOpenMobile(false);
                        setActiveConfigModal('session');
                      }}
                      className="nlp-sb-gear"
                    >
                      <Settings className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="nlp-sb-footer">
                <span className="nlp-sb-txt text-[10.5px] font-bold opacity-70">
                  {studioTheme === 'light' ? 'Bleu Royal · Clair' : 'Studio · Sombre'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setPlaqueOverlayMode((prev) => (prev === 'overlay' ? 'popup' : 'overlay'));
                  }}
                  className="nlp-btn nlp-btn-xs nlp-btn-ghost"
                >
                  {plaqueOverlayMode === 'overlay' ? 'Overlay' : 'Popup'}
                </button>
              </div>
            </aside>
          )}

          {/* =================================================================
              4. ZONE CENTRALE : SCÈNE BROADCAST + CONTRÔLES + CHAT INTÉGRÉ
             ================================================================= */}
          <main ref={stageColRef} className="nlp-stage-col nlp-scroll">
            {/* Barre supérieure Desktop uniquement (sur téléphone la vidéo commence TOUT EN HAUT et tout est dans le bouton Outils) */}
            {isHostMode ? (
              <div className="hidden lg:flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { id: 'solo', label: 'Solo Cam' },
                    { id: 'split', label: 'Split 2' },
                    { id: 'grid4', label: 'Grille Webinaire 4' },
                    { id: 'pip', label: 'Partage Écran + PiP' },
                    { id: 'coaching', label: 'Coaching 1-to-1' },
                  ].map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setSceneLayout(sc.id as LiveStudioSceneLayout);
                      }}
                      className={`nlp-scene-chip ${sceneLayout === sc.id ? 'active' : ''}`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      if (activeStudioModule === 'multistream') setIsMultistreamModalOpen(true);
                      else setActiveConfigModal(activeStudioModule);
                    }}
                    className="nlp-btn nlp-btn-sm nlp-btn-ghost"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    <span>Configurer Module</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsQuizBuilderOpen(true);
                    }}
                    className="nlp-btn nlp-btn-sm nlp-btn-gold"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Quiz Nœuds</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Barre supérieure Spectateur Desktop uniquement (sur mobile tout est dans Outils + barre bas 4 boutons) */
              <div className="hidden lg:flex nlp-bar-card">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setPhone916Mode((prev) => !prev);
                    }}
                    className={`nlp-btn nlp-btn-sm ${phone916Mode ? 'nlp-btn-primary' : 'nlp-btn-ghost'}`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Format 9:16</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsBookingModalOpen(true);
                    }}
                    className="nlp-btn nlp-btn-sm nlp-btn-ghost"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>RDV 1-to-1</span>
                  </button>
                  {roomMode === 'classroom' && (
                    <button
                      type="button"
                      onClick={() => handleOpenPackSlides()}
                      className="nlp-btn nlp-btn-sm nlp-btn-primary"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Slides Cours</span>
                    </button>
                  )}
                  {(roomMode === 'live_shopping' || (liveShopCarouselMeta.isActive && liveShopCarouselMeta.count > 0)) && (
                    <button
                      type="button"
                      onClick={() => handleOpenLiveShopCarousel()}
                      className="nlp-btn nlp-btn-sm nlp-btn-gold"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>
                        Carrousel Produits{liveShopCarouselMeta.count > 0 ? ` (${liveShopCarouselMeta.count})` : ''}
                      </span>
                    </button>
                  )}
                  <LiveSubscribeButton
                    storeSlug={liveStreamSlug}
                    storeName={session.storeName}
                    variant="outline"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsToolsOverlayOpen(false);
                      setIsReactionsPopupOpen((prev) => !prev);
                    }}
                    className={`nlp-btn nlp-btn-sm ${isReactionsPopupOpen ? 'nlp-btn-primary' : 'nlp-btn-ghost'}`}
                  >
                    <SmilePlus className="w-3.5 h-3.5" />
                    <span>Réactions &amp; Main</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsShareModalOpen(true);
                    }}
                    className="nlp-btn nlp-btn-sm nlp-btn-primary"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Partager</span>
                  </button>
                </div>
              </div>
            )}

            {/* MINI-WALLET AFFILIATION (Desktop uniquement au-dessus ; sur mobile il est dans le menu Outils) */}
            {!isHostMode && (
              <div className="hidden lg:block">
                <LiveAffiliateMiniWallet
                  sessionSlug={liveStreamSlug}
                  sessionTitle={session.title}
                  defaultDisplayName={viewerDisplayName}
                />
              </div>
            )}

            {/* INVITATION PRISE DE PAROLE AUDIO / VISIO POUR LE SPECTATEUR */}
            {!isHostMode && pendingStageInvite && (
              <div className="p-3 rounded-2xl bg-gradient-to-r from-[#0F296D] to-[#1D4ED8] text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 shadow-lg">
                <div className="flex items-center gap-2.5">
                  <Mic className="w-5 h-5 text-amber-300 animate-bounce shrink-0" />
                  <div className="text-xs">
                    <div className="font-black uppercase text-blue-100">Prise de parole en direct</div>
                    <div className="font-bold">
                      {pendingStageInvite.hostName} vous invite sur scène ({pendingStageInvite.mode === 'audio' ? 'Audio' : 'Vidéo'}).
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stageChannelRef.current?.sendResponse({
                        inviteId: pendingStageInvite.inviteId,
                        roomId: pendingStageInvite.roomId,
                        accepted: false,
                        participantName: viewerDisplayName,
                        timestamp: Date.now(),
                      });
                      setPendingStageInvite(null);
                    }}
                    className="nlp-btn nlp-btn-sm bg-white/15 text-white"
                  >
                    Décliner
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playValidationBeep();
                      stageChannelRef.current?.sendResponse({
                        inviteId: pendingStageInvite.inviteId,
                        roomId: pendingStageInvite.roomId,
                        accepted: true,
                        participantName: viewerDisplayName,
                        timestamp: Date.now(),
                      });
                      setActiveStageRoom({
                        roomId: pendingStageInvite.roomId,
                        label: `Intervention avec ${pendingStageInvite.hostName}`,
                        mode: pendingStageInvite.mode,
                      });
                      setPendingStageInvite(null);
                    }}
                    className="nlp-btn nlp-btn-sm bg-white text-[#0F296D]"
                  >
                    Prendre la parole
                  </button>
                </div>
              </div>
            )}

            {/* GRILLE PRINCIPALE : SCÈNE BROADCAST + PANNEAU INTERACTIF */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-8 space-y-3">
                {/* MONITEUR VIDÉO BROADCAST PRINCIPAL */}
                <div className={`nlp-stage-frame ${phone916Mode ? 'phone-916' : ''}`}>
                  {/* HUD Supérieur */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex items-center justify-between gap-2 pointer-events-none">
                    <div className="flex items-center gap-1.5 flex-wrap pointer-events-auto">
                      <span className="nlp-hud-pill">
                        <span className={`nlp-sdot ${isHostBroadcasterActive || session.isLive ? 'nlp-sdot-red' : 'nlp-sdot-amber'}`} />
                        <span>{session.customBadgeLabel || (isHostBroadcasterActive || session.isLive ? 'EN DIRECT' : 'PRÊT')}</span>
                      </span>
                      {typeof session.viewerCount === 'number' && session.viewerCount > 0 && (
                        <span className="nlp-hud-pill">👁 {session.viewerCount}</span>
                      )}
                    </div>
                    <span className="nlp-hud-pill pointer-events-auto">
                      {moduleLabels[activeStudioModule]}
                    </span>
                  </div>

                  {/* Contenu Vidéo Réel : Mode Basse Data Audio / Coaching 1-to-1 / WHIP Broadcaster / OmniPlayer */}
                  {lowDataAudioMode && !isHostMode ? (
                    <div className="w-full min-h-[300px] sm:min-h-[380px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#060D20] via-[#0D1B3E] to-[#050914]">
                      <div className="flex items-end justify-center gap-1.5 h-11 mb-3">
                        <span className="nlp-eq-bar" />
                        <span className="nlp-eq-bar" style={{ animationDelay: '0.15s' }} />
                        <span className="nlp-eq-bar" style={{ animationDelay: '0.3s' }} />
                        <span className="nlp-eq-bar" style={{ animationDelay: '0.45s' }} />
                        <span className="nlp-eq-bar" style={{ animationDelay: '0.2s' }} />
                      </div>
                      <p className="text-sm font-extrabold text-white">{session.title}</p>
                      <p className="text-xs text-blue-200/80 mt-1">
                        Mode Basse Data 3G actif — Flux optimisé pour économiser vos Mo
                      </p>
                    </div>
                  ) : sceneLayout === 'coaching' && isHostMode ? (
                    <div className="w-full min-h-[340px] sm:min-h-[420px]">
                      <NativeCoaching1to1Room
                        roomId={`coaching-${liveStreamSlug}`}
                        storeSlug={liveStreamSlug}
                        storeName={session.storeName}
                        isHost={true}
                        onCallEnded={() => setSceneLayout('solo')}
                      />
                    </div>
                  ) : isHostMode && isHostBroadcasterActive ? (
                    <WhipLiveBroadcaster
                      storeSlug={liveStreamSlug}
                      storeName={session.storeName}
                      onLiveStopped={() => setIsHostBroadcasterActive(false)}
                    />
                  ) : (
                    <NanasoreOmniPlayer
                      session={session}
                      isHost={isHostMode}
                      onOpenFunnel={handleOpenFunnel}
                      onBuyWhatsApp={handleBuyWhatsApp}
                      onShareClick={() => setIsShareModalOpen(true)}
                      onUnpinProduct={isHostMode ? handleUnpinProduct : undefined}
                      onUpdateBadge={isHostMode ? handleUpdateBadge : undefined}
                    />
                  )}

                  {/* Overlay Commerce en Direct (Live Shopping) */}
                  {roomMode === 'live_shopping' && (
                    <NanasoreLiveCommerceOverlay
                      liveId={liveStreamSlug}
                      isHost={isHostMode}
                      availableProducts={session.products?.map((p) => ({
                        id: p.id,
                        title: p.name,
                        shortTitle: p.name,
                        price: p.price,
                        originalPrice: p.compareAtPrice,
                        imageUrl: p.imageUrl,
                        stockCount: p.inventoryQuantity,
                        operatorBadge: 'Wave & Orange Money',
                      }))}
                    />
                  )}

                  {/* Plaque Flottante Fermable : Quiz Interactif Temps Réel */}
                  {session.activeQuiz?.isActive && showQuizPlaque && (
                    <div
                      className={`nlp-plaque absolute z-25 w-[270px] max-w-[calc(100%-20px)] ${
                        plaqueOverlayMode === 'popup'
                          ? 'top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2'
                          : 'bottom-12 right-3'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#E5A94C]">
                          ⚡ Quiz en Direct
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowQuizPlaque(false)}
                          className="w-5 h-5 rounded bg-white/15 hover:bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="text-xs font-bold mb-2 leading-snug">{session.activeQuiz.question}</p>
                      <div className="space-y-1">
                        {(session.activeQuiz.options || []).map((opt, idx) => {
                          const answered = selectedQuizOption !== null;
                          const isCorrect = idx === session.activeQuiz?.correctIndex;
                          const isPicked = idx === selectedQuizOption;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                playValidationBeep();
                                setSelectedQuizOption(idx);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition cursor-pointer ${
                                answered && isCorrect
                                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                  : answered && isPicked
                                  ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                  : 'bg-white/10 border-white/15 hover:bg-blue-500/25 text-white'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Bandeau & Ticker Défilant sur Scène (Fermable ✕) */}
                  {showBannerPlaque && (bannerTitle || tickerText) && (
                    <div className="nlp-banner-bar absolute bottom-0 left-0 right-0 z-20">
                      <div className="min-w-0 flex-1 overflow-hidden">
                        {bannerTitle && <div className="text-xs font-extrabold text-white truncate">{bannerTitle}</div>}
                        {tickerText && (
                          <div className="overflow-hidden whitespace-nowrap">
                            <div className="nlp-ticker-track">
                              <span>{tickerText}</span>
                              <span>{tickerText}</span>
                            </div>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowBannerPlaque(false)}
                        className="w-5 h-5 rounded bg-white/15 hover:bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* Réactions flottantes */}
                  {floatingReactions.map((r) => (
                    <span key={r.id} className="nlp-reaction-float">
                      {r.emoji}
                    </span>
                  ))}
                </div>

                {/* BARRE A/V UNIVERSELLE COMPACTE (HÔTE STUDIO UNIQUEMENT) */}
                {isHostMode && (
                  <div className="nlp-bar-card">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="inline-flex items-center rounded-lg overflow-hidden" style={{ border: '1px solid var(--nlp-border-strong)', background: 'var(--nlp-bg-subtle)' }}>
                        <button
                          type="button"
                          onClick={() => setIsHostBroadcasterActive((prev) => !prev)}
                          className="px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className={`nlp-sdot ${isHostBroadcasterActive ? 'nlp-sdot-green' : 'nlp-sdot-gray'}`} />
                          <span>📷 Cam</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveConfigModal('camera')}
                          className="px-2 py-1.5 border-l cursor-pointer"
                          style={{ borderColor: 'var(--nlp-border)' }}
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="inline-flex items-center rounded-lg overflow-hidden" style={{ border: '1px solid var(--nlp-border-strong)', background: 'var(--nlp-bg-subtle)' }}>
                        <button
                          type="button"
                          onClick={() => setActiveConfigModal('mic')}
                          className="px-2.5 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <span className={`nlp-sdot ${isHostBroadcasterActive ? 'nlp-sdot-green' : 'nlp-sdot-gray'}`} />
                          <span>🎤 Mic</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveConfigModal('mic')}
                          className="px-2 py-1.5 border-l cursor-pointer"
                          style={{ borderColor: 'var(--nlp-border)' }}
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setPlaqueOverlayMode((prev) => (prev === 'overlay' ? 'popup' : 'overlay'))}
                        className="nlp-btn nlp-btn-sm nlp-btn-ghost"
                      >
                        Mode : {plaqueOverlayMode === 'overlay' ? 'Overlay' : 'Popup'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => setActiveConfigModal('scenes')} className="nlp-btn nlp-btn-sm nlp-btn-ghost">
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Scènes</span>
                      </button>
                      <button type="button" onClick={() => setIsQuizBuilderOpen(true)} className="nlp-btn nlp-btn-sm nlp-btn-gold">
                        <Zap className="w-3.5 h-3.5" />
                        <span>Quiz LMS</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* ENCHÈRE EN DIRECT (MODE LIVE SHOPPING) */}
                {roomMode === 'live_shopping' && activeAuction && (
                  <LiveAuctionWidget
                    auction={activeAuction}
                    isHost={isHostMode}
                    storeId={session.storeId || liveStreamSlug}
                    storeName={session.storeName}
                    whatsappPhone={session.whatsappPhone}
                    affiliateEnabled={auctionLinkedProduct?.affiliateEnabled !== false}
                    affiliateCommissionPercent={auctionLinkedProduct?.affiliateCommissionPercent || 10}
                    currentBidderId={viewerClientId}
                    currentBidderName={viewerDisplayName}
                    onPlaceBid={handlePlaceAuctionBid}
                    onEndAuction={handleEndAuction}
                    onDismissAuction={handleDismissAuction}
                  />
                )}

                {/* CARTOUCHE INFOS SESSION + REJOINDRE WHATSAPP */}
                <div
                  className="rounded-2xl p-4 space-y-1.5"
                  style={{
                    background: 'var(--nlp-bg-surface)',
                    border: '1px solid var(--nlp-border)',
                    boxShadow: 'var(--nlp-shadow-sm)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap text-[11px]">
                      <span className="px-2.5 py-0.5 rounded-full font-extrabold uppercase bg-blue-600/10 text-blue-600">
                        {moduleLabels[activeStudioModule]}
                      </span>
                      {session.isPaid && (session.accessPrice || 0) > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-600">
                          <Lock className="w-3 h-3" />
                          <span>Accès VIP vérifié</span>
                        </span>
                      )}
                      {session.hostName && (
                        <span className="opacity-75">
                          Animé par <strong>{session.hostName}</strong>
                        </span>
                      )}
                    </div>
                    {resolvedWhatsAppJoinHref && (
                      <a
                        href={resolvedWhatsAppJoinHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={playTapBeep}
                        className="nlp-btn nlp-btn-sm nlp-btn-emerald"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </a>
                    )}
                  </div>
                  <h1 className="text-base sm:text-lg font-extrabold leading-snug">{session.title}</h1>
                  {session.description && (
                    <p className="text-xs opacity-75 leading-relaxed">{session.description}</p>
                  )}
                </div>

                {/* CARROUSEL PRODUITS PHYSIQUES (LIVE SHOPPING) */}
                {roomMode === 'live_shopping' && (session.products || []).length > 0 && (
                  <div
                    className="rounded-2xl p-4"
                    style={{
                      background: 'var(--nlp-bg-surface)',
                      border: '1px solid var(--nlp-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wide flex items-center gap-1.5">
                        <ShoppingBag className="w-4 h-4 text-blue-600" />
                        <span>Produits présentés en direct</span>
                      </h3>
                    </div>
                    <LiveProductCarousel
                      products={session.products || []}
                      pinnedProductId={session.pinnedProductId}
                      whatsappPhone={session.whatsappPhone}
                      isHost={isHostMode}
                      onOpenFunnel={handleOpenFunnel}
                      onPinProduct={isHostMode ? handlePinProduct : undefined}
                      onUnpinProduct={isHostMode ? handleUnpinProduct : undefined}
                    />
                  </div>
                )}
              </div>

              {/* COLONNE DROITE DESKTOP : CHAT, Q&A, QUIZ & RESSOURCES (SUR MOBILE IL S'OUVRE EN POPUP FERMABLE) */}
              <div className="hidden lg:block lg:col-span-4">
                <LiveClassroomInteractivePanel
                  session={session}
                  isHost={isHostMode}
                  roomMode={roomMode}
                  activeTabOverride={activeClassroomTab}
                  onTabChange={setActiveClassroomTab}
                  onOpenFunnel={handleOpenFunnel}
                  onPinProduct={isHostMode ? handlePinProduct : undefined}
                  onUnpinProduct={isHostMode ? handleUnpinProduct : undefined}
                  className="h-[calc(100dvh-8.5rem)]"
                />
              </div>
            </div>
          </main>
        </div>
      )}

      {/* =====================================================================
          4B. OVERLAYS & POPUPS FERMABLES (OUTILS HAUT · ICÔNES PRO · CHAT MOBILE)
         ===================================================================== */}
      {!isAccessLockedForViewer && (isToolsOverlayOpen || isReactionsPopupOpen || isChatDrawerOpen) && (
        <div
          className={`nlp-popover-backdrop ${isChatDrawerOpen && !isToolsOverlayOpen && !isReactionsPopupOpen ? 'lg:hidden' : ''}`}
          onClick={() => {
            setIsToolsOverlayOpen(false);
            setIsReactionsPopupOpen(false);
            setIsChatDrawerOpen(false);
          }}
        />
      )}

      {/* OVERLAY OUTILS (OUVERT DEPUIS LE PETIT BOUTON OUTILS EN HAUT OU LA BARRE DU BAS) */}
      {!isAccessLockedForViewer && isToolsOverlayOpen && (
        <div className="nlp-tools-popover nlp-scroll" role="dialog" aria-label="Outils du direct">
          <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b" style={{ borderColor: 'var(--nlp-border)' }}>
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-extrabold uppercase tracking-wide">
                {isHostMode ? 'Outils Studio Pro' : 'Outils du Direct'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsToolsOverlayOpen(false)}
              className="nlp-btn nlp-btn-xs nlp-btn-ghost"
              aria-label="Fermer les outils"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {isHostMode ? (
            <div className="space-y-3">
              <div>
                <div className="text-[10px] font-extrabold uppercase opacity-60 mb-1.5">Scène de diffusion</div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'solo', label: 'Solo Cam' },
                    { id: 'split', label: 'Split 2' },
                    { id: 'grid4', label: 'Grille 4' },
                    { id: 'pip', label: 'Écran + PiP' },
                    { id: 'coaching', label: 'Coaching 1-to-1' },
                  ].map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setSceneLayout(sc.id as LiveStudioSceneLayout);
                        setIsToolsOverlayOpen(false);
                      }}
                      className={`nlp-scene-chip ${sceneLayout === sc.id ? 'active' : ''}`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    if (activeStudioModule === 'multistream') setIsMultistreamModalOpen(true);
                    else setActiveConfigModal(activeStudioModule);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-primary justify-start"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Configurer Module</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setIsQuizBuilderOpen(true);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-gold justify-start"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Quiz Nœuds</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    handleOpenLiveShopCarousel();
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Carrousel Shop</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    handleOpenPackSlides();
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Packs &amp; Slides</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setActiveConfigModal('banners');
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <Tag className="w-3.5 h-3.5" />
                  <span>Bannières</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setIsMultistreamModalOpen(true);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Multi-Stream</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setIsShareModalOpen(true);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Partager</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setIsReactionsPopupOpen(true);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <SmilePlus className="w-3.5 h-3.5" />
                  <span>Icônes Live</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                {(roomMode === 'live_shopping' || (liveShopCarouselMeta.isActive && liveShopCarouselMeta.count > 0)) && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsOverlayOpen(false);
                      handleOpenLiveShopCarousel();
                    }}
                    className="nlp-btn nlp-btn-sm nlp-btn-gold justify-start col-span-2"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>
                      Carrousel Produits{liveShopCarouselMeta.count > 0 ? ` (${liveShopCarouselMeta.count})` : ''}
                    </span>
                  </button>
                )}
                {roomMode === 'classroom' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsOverlayOpen(false);
                      handleOpenPackSlides();
                    }}
                    className="nlp-btn nlp-btn-sm nlp-btn-primary justify-start col-span-2"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Slides de Cours</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setLowDataAudioMode((prev) => !prev);
                  }}
                  className={`nlp-btn nlp-btn-sm justify-start ${lowDataAudioMode ? 'nlp-btn-gold' : 'nlp-btn-ghost'}`}
                >
                  <Signal className="w-3.5 h-3.5" />
                  <span>{lowDataAudioMode ? 'Audio 3G Actif' : 'Basse Data 3G'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setIsBookingModalOpen(true);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>RDV 1-to-1</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsToolsOverlayOpen(false);
                    setIsShareModalOpen(true);
                  }}
                  className="nlp-btn nlp-btn-sm nlp-btn-ghost justify-start"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Partager</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setPhone916Mode((prev) => !prev);
                    setIsToolsOverlayOpen(false);
                  }}
                  className={`nlp-btn nlp-btn-sm justify-start ${phone916Mode ? 'nlp-btn-primary' : 'nlp-btn-ghost'}`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Format 9:16</span>
                </button>
              </div>

              <div className="pt-1">
                <LiveSubscribeButton
                  storeSlug={liveStreamSlug}
                  storeName={session.storeName}
                  variant="outline"
                  className="w-full justify-center"
                />
              </div>

              {/* Mini-Wallet Affilié rangé proprement dans l'overlay Outils */}
              <div className="pt-2 border-t" style={{ borderColor: 'var(--nlp-border)' }}>
                <LiveAffiliateMiniWallet
                  sessionSlug={liveStreamSlug}
                  sessionTitle={session.title}
                  defaultDisplayName={viewerDisplayName}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* POPUP BOÎTE D'ICÔNES PRO (16 RÉACTIONS) + LEVER LA MAIN (FERMABLE ✕) */}
      {!isAccessLockedForViewer && isReactionsPopupOpen && (
        <div className="nlp-reactions-popup" role="dialog" aria-label="Réactions et Lever la main">
          <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b" style={{ borderColor: 'var(--nlp-border)' }}>
            <div className="flex items-center gap-2">
              <SmilePlus className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-extrabold uppercase tracking-wide">Réactions &amp; Prise de parole</span>
            </div>
            <button
              type="button"
              onClick={() => setIsReactionsPopupOpen(false)}
              className="nlp-btn nlp-btn-xs nlp-btn-ghost"
              aria-label="Fermer la boîte d'icônes"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1.5 mb-3">
            {PRO_LIVE_REACTIONS.map((item) => (
              <button
                key={item.emoji}
                type="button"
                onClick={() => handleSendReaction(item.emoji)}
                className="nlp-emoji-tile"
              >
                <span className="text-xl leading-none">{item.emoji}</span>
                <span className="text-[9.5px] font-bold opacity-75 truncate max-w-full">{item.label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              playValidationBeep();
              setIsReactionsPopupOpen(false);
              setActiveClassroomTab('qa');
              setIsChatDrawerOpen(true);
            }}
            className="nlp-btn nlp-btn-primary w-full py-2.5"
          >
            <Hand className="w-4 h-4" />
            <span>✋ Lever la main / Poser une question</span>
          </button>
        </div>
      )}

      {/* POPUP CHAT & Q&A SUR TÉLÉPHONE (FERMABLE PAR CROIX ✕) */}
      {!isAccessLockedForViewer && isChatDrawerOpen && (
        <div className="nlp-chat-popup-mobile lg:hidden" role="dialog" aria-label="Chat en direct">
          <div
            className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b shrink-0"
            style={{ background: 'var(--nlp-bg-surface)', borderColor: 'var(--nlp-border)' }}
          >
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-extrabold uppercase tracking-wide">
                {isHostMode ? 'Chat & Modération Live' : 'Chat & Questions en Direct'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsChatDrawerOpen(false)}
              className="nlp-btn nlp-btn-xs nlp-btn-ghost"
              aria-label="Fermer le chat"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-hidden">
            <LiveClassroomInteractivePanel
              session={session}
              isHost={isHostMode}
              roomMode={roomMode}
              activeTabOverride={activeClassroomTab}
              onTabChange={setActiveClassroomTab}
              onOpenFunnel={handleOpenFunnel}
              onPinProduct={isHostMode ? handlePinProduct : undefined}
              onUnpinProduct={isHostMode ? handleUnpinProduct : undefined}
              className="h-full border-0 rounded-none shadow-none"
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          5. BARRE INFÉRIEURE MOBILE NATIVE (4 JOLIS BOUTONS — SPECTATEUR & STUDIO)
         ===================================================================== */}
      {!isAccessLockedForViewer && (
        <nav className="nlp-mobile-bar" aria-label="Navigation mobile">
          <button
            type="button"
            onClick={handleResetToHome}
            className={`nlp-mob-btn ${
              !isToolsOverlayOpen && !isReactionsPopupOpen && !isChatDrawerOpen && !sidebarOpenMobile ? 'active' : ''
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Accueil</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setIsReactionsPopupOpen(false);
              setIsChatDrawerOpen(false);
              setSidebarOpenMobile(false);
              setIsToolsOverlayOpen((prev) => !prev);
            }}
            className={`nlp-mob-btn ${isToolsOverlayOpen ? 'active' : ''}`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>{isHostMode ? 'Outils Studio' : 'Outils'}</span>
          </button>

          {isHostMode ? (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsToolsOverlayOpen(false);
                setIsReactionsPopupOpen(false);
                setIsChatDrawerOpen(false);
                setSidebarOpenMobile((prev) => !prev);
              }}
              className={`nlp-mob-btn ${sidebarOpenMobile ? 'active' : ''}`}
            >
              <Menu className="w-4 h-4" />
              <span>Menu</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsToolsOverlayOpen(false);
                setIsChatDrawerOpen(false);
                setIsReactionsPopupOpen((prev) => !prev);
              }}
              className={`nlp-mob-btn ${isReactionsPopupOpen ? 'active' : ''}`}
            >
              <SmilePlus className="w-4 h-4" />
              <span>Icônes &amp; Main</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setIsToolsOverlayOpen(false);
              setIsReactionsPopupOpen(false);
              setSidebarOpenMobile(false);
              setActiveClassroomTab('chat');
              setIsChatDrawerOpen((prev) => !prev);
            }}
            className={`nlp-mob-btn ${isChatDrawerOpen ? 'active' : ''}`}
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat</span>
          </button>
        </nav>
      )}

      {/* =====================================================================
          6. MODALES UNIVERSELLES, CONSTRUCTEUR QUIZ NŒUDS & MODULES EXISTANTS
         ===================================================================== */}
      {isHostMode && (
        <LiveStudioConfigModal
          modalKey={activeConfigModal}
          onClose={() => setActiveConfigModal(null)}
          session={session}
          sceneLayout={sceneLayout}
          onChangeSceneLayout={setSceneLayout}
          plaqueOverlayMode={plaqueOverlayMode}
          onTogglePlaqueMode={() => setPlaqueOverlayMode((prev) => (prev === 'overlay' ? 'popup' : 'overlay'))}
          isBroadcasterActive={isHostBroadcasterActive}
          onToggleBroadcaster={() => setIsHostBroadcasterActive((prev) => !prev)}
          lowDataMode={lowDataAudioMode}
          onToggleLowData={() => setLowDataAudioMode((prev) => !prev)}
          bannerTitle={bannerTitle}
          tickerText={tickerText}
          onSaveBannerTicker={handleSaveBannerTicker}
          onPinProduct={handlePinProduct}
          onUnpinProduct={handleUnpinProduct}
          onOpenFunnel={handleOpenFunnel}
          onLaunchAuction={handleLaunchAuction}
          onOpenAffiliatePayouts={() => setIsAffiliatePayoutModalOpen(true)}
          onUpdateAccessGate={handleUpdateAccessGate}
          onOpenBookingModal={() => setIsBookingModalOpen(true)}
          onOpenShareModal={() => setIsShareModalOpen(true)}
          onOpenMultistreamModal={() => setIsMultistreamModalOpen(true)}
          onOpenPackSlides={handleOpenPackSlides}
          onOpenLiveShopCarousel={handleOpenLiveShopCarousel}
          onOpenChatTab={(tab) => {
            setActiveClassroomTab(tab);
            setIsChatDrawerOpen(true);
          }}
          onBackToStore={handleBack}
        />
      )}

      {isHostMode && (
        <QuizNodeBuilderModal
          isOpen={isQuizBuilderOpen}
          onClose={() => setIsQuizBuilderOpen(false)}
          onPublishQuiz={handlePublishQuizFromBuilder}
          activeQuiz={session.activeQuiz}
        />
      )}

      {/* SALLE DE PRISE DE PAROLE AUDIO / VISIO WEBRTC NATIVE EN OVERLAY */}
      {activeStageRoom && (
        <div className="fixed inset-0 z-[9998] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-6">
          <div className="w-full max-w-4xl h-[82vh] bg-slate-950 border border-blue-500/40 rounded-3xl overflow-hidden shadow-2xl flex flex-col">
            <div className="px-4 py-3 bg-[#0F296D] text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Mic className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
                <span className="text-xs sm:text-sm font-black truncate">{activeStageRoom.label}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  stageChannelRef.current?.sendStageEnded(
                    activeStageRoom.roomId,
                    isHostMode ? 'host' : 'participant'
                  );
                  setActiveStageRoom(null);
                }}
                className="nlp-btn nlp-btn-sm nlp-btn-danger"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                <span>Couper la parole</span>
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <NativeCoaching1to1Room
                roomId={activeStageRoom.roomId}
                storeSlug={liveStreamSlug}
                storeName={session.storeName}
                isHost={isHostMode}
                onCallEnded={() => {
                  stageChannelRef.current?.sendStageEnded(
                    activeStageRoom.roomId,
                    isHostMode ? 'host' : 'participant'
                  );
                  setActiveStageRoom(null);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <LiveShareModal
        sessionSlug={liveStreamSlug}
        title={session.title}
        storeName={session.storeName}
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
      />

      {isVerifiedHost && (
        <LiveMultistreamStudioModal
          isOpen={isMultistreamModalOpen}
          storeSlug={liveStreamSlug}
          storeName={session.storeName}
          liveTitle={session.title}
          onClose={() => setIsMultistreamModalOpen(false)}
        />
      )}

      {isVerifiedHost && (
        <LiveAffiliatePayoutModal
          isOpen={isAffiliatePayoutModalOpen}
          onClose={() => setIsAffiliatePayoutModalOpen(false)}
          merchantId={session.storeId || liveStreamSlug}
          storeName={session.storeName}
        />
      )}

      <Live1to1BookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        sessionId={session.id}
        storeSlug={liveStreamSlug}
        coachName={session.hostName || session.storeName}
        isHost={isHostMode}
        defaultRoomUrl={session.coachingRoomUrl}
      />

      {selectedFunnelProduct && (
        <SlideOutFunnelDrawer
          funnelId={selectedFunnelProduct.linkedFunnelId || selectedFunnelProduct.id}
          isOpen={Boolean(selectedFunnelProduct)}
          onClose={() => setSelectedFunnelProduct(null)}
          renderMode="component"
        />
      )}
    </div>
  );
};

export default PublicLiveSessionPage;

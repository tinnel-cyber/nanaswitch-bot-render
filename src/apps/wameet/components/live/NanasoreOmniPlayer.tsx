import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { 
  Radio, 
  Users, 
  Zap, 
  Volume2, 
  VolumeX, 
  Maximize2, 
  Minimize2, 
  Camera, 
  CameraOff, 
  Mic, 
  MicOff, 
  Monitor, 
  Play, 
  Pause, 
  Sparkles, 
  ChevronRight, 
  Check, 
  Share2, 
  ShoppingBag, 
  RotateCcw,
  Smartphone,
  Tv,
  Square,
  GraduationCap,
  MessageCircle,
  X,
  Pencil,
  ExternalLink,
  Copy
} from 'lucide-react';
import { LiveSession, LiveAspectRatio, LiveBadgeColor, LiveSessionMode, LiveSourceType } from '../../../../types/liveSession';
import { StoreProductItem } from '../../../../components/storeBuilder/types';
import { HlsLivePlayer } from './HlsLivePlayer';
import { NanasoreChameleonPlayer } from './NanasoreChameleonPlayer';
import { NativeCoaching1to1Room } from './NativeCoaching1to1Room';
import { normalizeSafeJitsiUrl } from '../../../../config/liveStreamConfig';
import { playTapBeep, playValidationBeep } from '../../../../utils/audio';

export interface NanasoreOmniPlayerProps {
  session: LiveSession;
  isHost?: boolean;
  onOpenFunnel?: (product: StoreProductItem) => void;
  onBuyWhatsApp?: (product: StoreProductItem) => void;
  onShareClick?: () => void;
  onUnpinProduct?: () => void;
  onUpdateBadge?: (cfg: { customBadgeLabel: string; customBadgeColor: LiveBadgeColor }) => void;
  className?: string;
}

export const NanasoreOmniPlayer: React.FC<NanasoreOmniPlayerProps> = ({
  session,
  isHost = false,
  onOpenFunnel,
  onBuyWhatsApp,
  onShareClick,
  onUnpinProduct,
  onUpdateBadge,
  className = ''
}) => {
  // 1. DÉCLARATION STRICTE DE TOUS LES HOOKS AU SOMMET DU COMPOSANT (ZÉRO ERREUR #310)
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const urlCoachingRoomId = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').trim();
  }, []);

  const [aspectRatio, setAspectRatio] = useState<LiveAspectRatio>(session.aspectRatio || 'auto');
  const [detectedRatio, setDetectedRatio] = useState<LiveAspectRatio>('16:9');
  const [isEditingBadge, setIsEditingBadge] = useState<boolean>(false);
  const [badgeDraftLabel, setBadgeDraftLabel] = useState<string>(session.customBadgeLabel || '');
  const [badgeDraftColor, setBadgeDraftColor] = useState<LiveBadgeColor>(
    session.customBadgeColor || (session.sessionMode === 'live_shopping' ? 'red' : 'blue')
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isCameraActive, setIsCameraActive] = useState<boolean>(isHost);
  const [isMicActive, setIsMicActive] = useState<boolean>(isHost);
  const [isScreenSharing, setIsScreenSharing] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [showPinnedCard, setShowPinnedCard] = useState<boolean>(true);
  const [isFaceToFaceActive, setIsFaceToFaceActive] = useState<boolean>(
    session.sessionMode === 'coaching_1to1' || Boolean(urlCoachingRoomId)
  );

  // Compte à Rebours en Direct (Bleu & Blanc)
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number }>(() => {
    const remaining = Math.max(0, (session.countdownEndsAt || (Date.now() + 1000 * 7200)) - Date.now());
    const totalSecs = Math.floor(remaining / 1000);
    return {
      days: Math.floor(totalSecs / 86400),
      hours: Math.floor((totalSecs % 86400) / 3600),
      minutes: Math.floor((totalSecs % 3600) / 60),
      seconds: totalSecs % 60
    };
  });

  // Ticker du chrono chaque seconde
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        if (prev.days > 0) return { ...prev, days: prev.days - 1, hours: 23, minutes: 59, seconds: 59 };
        return { days: 0, hours: 2, minutes: 45, seconds: 18 }; // Relance élégante
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Synchronisation du produit épinglé
  useEffect(() => {
    if (session.pinnedProduct) {
      setShowPinnedCard(true);
    }
  }, [session.pinnedProductId, session.pinnedProduct]);

  // Gestion du flux WebRTC / Caméra locale pour le mode natif
  useEffect(() => {
    let localStream: MediaStream | null = null;

    if (session.sourceType === 'native_room' && isHost) {
      navigator.mediaDevices?.getUserMedia?.({ video: true, audio: true })
        .then(stream => {
          localStream = stream;
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
          setIsCameraActive(true);
          setIsMicActive(true);
        })
        .catch(err => {
          console.warn('[NanasoreOmniPlayer] WebRTC media access error:', err);
          setStreamError("Caméra ou micro inaccessible. Activez les permissions du navigateur.");
        });
    }

    return () => {
      if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [session.sourceType, isHost]);

  // Bascule du partage d'écran pour le formateur/hôte
  const handleToggleScreenShare = useCallback(async () => {
    playTapBeep();
    if (isScreenSharing) {
      // Revenir à la caméra
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (videoRef.current) {
          videoRef.current.srcObject = camStream;
        }
        setIsScreenSharing(false);
      } catch (e) {
        console.warn('Could not revert to camera:', e);
      }
    } else {
      // Partager l'écran
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = screenStream;
        }
        setIsScreenSharing(true);
        screenStream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
        };
      } catch (err) {
        console.warn('Screen share canceled or error:', err);
      }
    }
  }, [isScreenSharing]);

  // Bascule du plein écran
  const handleToggleFullscreen = useCallback(() => {
    playTapBeep();
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  const [copiedDirectUrl, setCopiedDirectUrl] = useState<boolean>(false);

  // Détection et conversion de la source vidéo universelle (YouTube, Google Meet, Zoom, Jitsi, Daily, Facebook, TikTok, etc.)
  const embedSource = useMemo(() => {
    const raw = (session.streamUrl || (session as any).meetingUrl || session.coachingRoomUrl || '').trim();
    if (!raw) return null;

    // 1. Google Meet (meet.google.com refuse les iframes tierces X-Frame-Options -> passerelle de lancement direct du vrai lien)
    if (raw.includes('meet.google.com')) {
      return {
        type: 'external_meeting' as const,
        label: 'Google Meet',
        url: raw.startsWith('http') ? raw : `https://${raw}`
      };
    }

    // 2. Zoom (zoom.us / zoom.com)
    if (raw.includes('zoom.us') || raw.includes('zoom.com')) {
      return {
        type: 'external_meeting' as const,
        label: 'Zoom Video',
        url: raw.startsWith('http') ? raw : `https://${raw}`
      };
    }

    // 3. Google Classroom
    if (raw.includes('classroom.google.com')) {
      return {
        type: 'external_meeting' as const,
        label: 'Google Classroom',
        url: raw.startsWith('http') ? raw : `https://${raw}`
      };
    }

    // 4. Jitsi Meet (normalisé hors de meet.jit.si pour éviter la coupure 5 minutes)
    if (raw.includes('meet.jit.si') || raw.includes('meet.ffmuc.net') || raw.includes('jitsi.')) {
      const safeJitsi = normalizeSafeJitsiUrl(raw);
      const baseJitsi = safeJitsi.split('#')[0];
      return {
        type: 'jitsi' as const,
        label: 'Jitsi Meet',
        url: `${baseJitsi}#config.prejoinPageEnabled=false&config.startWithAudioMuted=false&config.disableDeepLinking=true`
      };
    }

    // 5. YouTube Live / Vidéo
    const ytMatch = raw.match(/(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/live\/)([^"&?\/\s]{11})/i);
    if (ytMatch && ytMatch[1]) {
      return {
        type: 'youtube' as const,
        label: 'YouTube Live',
        url: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&mute=${isMuted ? 1 : 0}&enablejsapi=1&rel=0`
      };
    }

    // 7. Facebook Live
    if (raw.includes('facebook.com') || raw.includes('fb.watch') || raw.includes('fb.gg')) {
      return {
        type: 'facebook' as const,
        label: 'Facebook Live',
        url: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(raw)}&autoplay=true&mute=${isMuted ? '1' : '0'}`
      };
    }

    // 8. TikTok Live / Vidéo
    if (raw.includes('tiktok.com')) {
      const matchTiktok = raw.match(/\/video\/(\d+)/) || raw.match(/\/live\/(\d+)/);
      if (matchTiktok && matchTiktok[1]) {
        return {
          type: 'tiktok' as const,
          label: 'TikTok Live',
          url: `https://www.tiktok.com/player/v1/${matchTiktok[1]}?autoplay=1`
        };
      }
      return {
        type: 'external_meeting' as const,
        label: 'TikTok Live',
        url: raw
      };
    }

    // 9. Instagram Live / Reel
    if (raw.includes('instagram.com')) {
      const matchInsta = raw.match(/instagram\.com\/(p|reel|tv)\/([^/?#&]+)/);
      if (matchInsta) {
        return {
          type: 'instagram' as const,
          label: 'Instagram Live',
          url: `https://www.instagram.com/${matchInsta[1]}/${matchInsta[2]}/embed/captioned/`
        };
      }
      return {
        type: 'external_meeting' as const,
        label: 'Instagram Live',
        url: raw
      };
    }

    // 10. LinkedIn Live
    if (raw.includes('linkedin.com')) {
      return {
        type: 'external_meeting' as const,
        label: 'LinkedIn Live',
        url: raw
      };
    }

    // 11. Vimeo
    const vimeoMatch = raw.match(/vimeo\.com\/(?:video\/)?([0-9]+)/i);
    if (vimeoMatch && vimeoMatch[1]) {
      return {
        type: 'vimeo' as const,
        label: 'Vimeo Live',
        url: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1&muted=${isMuted ? 1 : 0}`
      };
    }

    // 12. Twitch
    if (raw.includes('twitch.tv')) {
      const channel = raw.split('twitch.tv/')[1]?.split('/')[0]?.split('?')[0];
      const host = typeof window !== 'undefined' ? window.location.hostname : 'nsore.shop';
      return {
        type: 'twitch' as const,
        label: 'Twitch Live',
        url: `https://player.twitch.tv/?channel=${channel}&parent=${host}&autoplay=true`
      };
    }

    // 13. MP4 / HLS / Simulive
    if (raw.endsWith('.mp4') || raw.endsWith('.m3u8') || session.sourceType === 'mp4' || session.sourceType === 'hls') {
      return {
        type: 'html5' as const,
        label: 'Flux Vidéo Direct',
        url: raw
      };
    }

    // 14. Tout autre lien HTTP/HTTPS collé par l'utilisateur -> ne jamais l'ignorer !
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return {
        type: 'external_meeting' as const,
        label: 'Salle en Direct',
        url: raw
      };
    }

    return null;
  }, [session.streamUrl, (session as any).meetingUrl, session.coachingRoomUrl, session.sourceType, isMuted]);

  // Résolution du badge dynamique (personnalisable par le vendeur, formateur, acheteur ou modérateur)
  const badgeConfig = useMemo(() => {
    const colorMap: Record<LiveBadgeColor, string> = {
      red: 'bg-rose-600',
      blue: 'bg-blue-600',
      emerald: 'bg-emerald-600',
      indigo: 'bg-indigo-600',
      amber: 'bg-amber-600',
    };
    const customLabel = (session.customBadgeLabel || '').trim();
    const customColor = session.customBadgeColor ? colorMap[session.customBadgeColor] : null;

    if (customLabel) {
      return {
        label: `EN DIRECT • ${customLabel.toUpperCase()}`,
        icon: Radio,
        color: customColor || (session.sessionMode === 'live_shopping' ? 'bg-rose-600' : 'bg-blue-600'),
      };
    }

    switch (session.sessionMode) {
      case 'live_shopping':
        return { label: 'EN DIRECT • LIVE SHOPPING', icon: ShoppingBag, color: customColor || 'bg-rose-600' };
      case 'webinar_training':
        return { label: 'SALLE DE FORMATION EN DIRECT', icon: GraduationCap, color: customColor || 'bg-blue-600' };
      case 'coaching_1to1':
        return { label: 'COACHING 1-TO-1 EN DIRECT', icon: Sparkles, color: customColor || 'bg-emerald-600' };
      case 'interactive_class':
        return { label: 'CLASSE INTERACTIVE EN DIRECT', icon: Users, color: customColor || 'bg-indigo-600' };
      default:
        return { label: 'EN DIRECT', icon: Radio, color: customColor || 'bg-blue-600' };
    }
  }, [session.sessionMode, session.customBadgeLabel, session.customBadgeColor]);

  // Ratio effectif Caméléon (Auto -> utilise le format détecté de la vidéo/société source)
  const effectiveRatio: LiveAspectRatio = aspectRatio === 'auto' ? detectedRatio : aspectRatio;

  const ratioClasses = useMemo(() => {
    if (effectiveRatio === '9:16') {
      return 'aspect-[9/16] max-h-[82vh] w-full max-w-[420px] mx-auto';
    }
    if (effectiveRatio === '1:1') {
      return 'aspect-square max-h-[75vh] w-full max-w-[600px] mx-auto';
    }
    if (effectiveRatio === '4:3') {
      return 'aspect-[4/3] max-h-[78vh] w-full mx-auto';
    }
    return 'aspect-video w-full'; // 16:9 Cinema par défaut
  }, [effectiveRatio]);

  const formatPrice = (p: number) => {
    return new Intl.NumberFormat('fr-FR').format(p) + ' F CFA';
  };

  return (
    <div 
      ref={containerRef}
      className={`w-full rounded-3xl overflow-hidden bg-slate-950 text-white relative shadow-2xl border border-blue-900/40 select-none ${className}`}
    >
      {/* 1. EN-TÊTE DU LECTEUR : BADGE PERSONNALISABLE + SPECTATEURS + COMPTE À REBOURS + FORMAT CAMÉLÉON */}
      <div className="absolute top-0 left-0 right-0 z-30 p-3 sm:p-4 bg-gradient-to-b from-black/85 via-black/40 to-transparent flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pointer-events-auto">
        {/* Gauche : Badge Personnalisable (éditable en 1 clic) + Nombre de Spectateurs */}
        <div className="flex items-center gap-2 flex-wrap">
          {isHost && isEditingBadge && onUpdateBadge ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                playValidationBeep();
                onUpdateBadge({
                  customBadgeLabel: badgeDraftLabel.trim(),
                  customBadgeColor: badgeDraftColor,
                });
                setIsEditingBadge(false);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-2xl bg-slate-950/95 border border-white/25 backdrop-blur-md shadow-xl"
            >
              {([
                { id: 'red', cls: 'bg-rose-600' },
                { id: 'blue', cls: 'bg-blue-600' },
                { id: 'emerald', cls: 'bg-emerald-600' },
                { id: 'indigo', cls: 'bg-indigo-600' },
                { id: 'amber', cls: 'bg-amber-500' },
              ] as const).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setBadgeDraftColor(c.id)}
                  className={`w-3.5 h-3.5 rounded-full ${c.cls} cursor-pointer ${
                    badgeDraftColor === c.id ? 'ring-2 ring-white scale-110' : 'opacity-60 hover:opacity-100'
                  }`}
                />
              ))}
              <input
                type="text"
                autoFocus
                value={badgeDraftLabel}
                onChange={(e) => setBadgeDraftLabel(e.target.value)}
                placeholder="ex: Conférence, Réunion, Coaching..."
                className="w-36 sm:w-44 bg-white/10 text-white placeholder:text-slate-400 text-[11px] font-bold px-2 py-0.5 rounded-lg border border-white/20 focus:outline-none focus:border-blue-400"
              />
              <button
                type="submit"
                className="px-2 py-0.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-black cursor-pointer"
              >
                OK
              </button>
              <button
                type="button"
                onClick={() => setIsEditingBadge(false)}
                className="p-0.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </form>
          ) : (
            <div className="inline-flex items-center gap-1">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${badgeConfig.color} text-white text-[11px] font-black uppercase tracking-wider shadow-lg`}>
                <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                <span className="truncate max-w-[200px] sm:max-w-[280px]">{badgeConfig.label}</span>
              </span>
              {isHost && onUpdateBadge && (
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setBadgeDraftLabel(session.customBadgeLabel || '');
                    setBadgeDraftColor(
                      session.customBadgeColor || (session.sessionMode === 'live_shopping' ? 'red' : 'blue')
                    );
                    setIsEditingBadge(true);
                  }}
                  title="Modifier le libellé & la couleur du badge (Conférence, Réunion, Formation, Vente...)"
                  className="w-6 h-6 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 text-white/90 hover:text-white flex items-center justify-center transition cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {typeof session.viewerCount === 'number' && session.viewerCount > 0 && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-bold text-slate-200">
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span>{session.viewerCount} spectateur{session.viewerCount > 1 ? 's' : ''}</span>
            </div>
          )}
        </div>

        {/* Droite : Bouton Face-à-Face 1-to-1 + Compte à Rebours + Switcher de Format Caméléon (Mobile & Desktop) */}
        <div className="flex items-center gap-1.5 sm:gap-2 self-end sm:self-auto flex-wrap justify-end">
          {session.sessionMode === 'coaching_1to1' && (
            <button
              type="button"
              onClick={() => {
                playValidationBeep();
                setIsFaceToFaceActive(!isFaceToFaceActive);
              }}
              className="px-2.5 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{isFaceToFaceActive ? 'Stream' : 'Face-à-Face 1-to-1'}</span>
            </button>
          )}

          {/* Chrono Compact Lumineux */}
          <div className="hidden md:flex items-center gap-1 bg-gradient-to-r from-blue-600 to-blue-700 px-2.5 py-1 rounded-xl border border-blue-400/40 shadow-md">
            <Zap className="w-3.5 h-3.5 text-yellow-300 fill-yellow-300 animate-pulse shrink-0" />
            <div className="flex items-center gap-1 text-[11px] font-black tracking-tight text-white">
              <span className="bg-white text-blue-600 px-1.5 py-0.5 rounded font-black text-[10px]">
                {String(timeLeft.hours).padStart(2, '0')}h
              </span>
              <span>:</span>
              <span className="bg-white text-blue-600 px-1.5 py-0.5 rounded font-black text-[10px]">
                {String(timeLeft.minutes).padStart(2, '0')}m
              </span>
              <span>:</span>
              <span className="bg-white text-blue-600 px-1.5 py-0.5 rounded font-black text-[10px]">
                {String(timeLeft.seconds).padStart(2, '0')}s
              </span>
            </div>
          </div>

          {/* Sélecteur de Ratio Caméléon (Auto / 16:9 / 1:1 / 9:16) — visible Mobile & Desktop */}
          <div className="flex items-center bg-black/65 backdrop-blur-md rounded-xl p-0.5 border border-white/15">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setAspectRatio('auto');
              }}
              title="Format Caméléon Automatique"
              className={`px-2 py-1 rounded-lg text-[10px] font-black transition cursor-pointer ${
                aspectRatio === 'auto' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              Auto
            </button>
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setAspectRatio('16:9');
              }}
              title="Format 16:9 Cinéma"
              className={`p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                aspectRatio === '16:9' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Tv className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setAspectRatio('1:1');
              }}
              title="Format 1:1 Carré"
              className={`p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                aspectRatio === '1:1' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Square className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setAspectRatio('9:16');
              }}
              title="Format 9:16 Mobile / Vertical"
              className={`p-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                aspectRatio === '9:16' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. ZONE CENTRALE DU LECTEUR CAMÉLÉON (AVEC FOND AMBIANT FLOUTÉ EN 9:16) */}
      <div className="relative w-full overflow-hidden flex items-center justify-center bg-slate-950 min-h-[280px] sm:min-h-[440px]">
        {/* Fond d'ambiance flouté (effet glassmorphism haute immersion) */}
        {effectiveRatio === '9:16' && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-40">
            <img 
              src={session.posterUrl || session.pinnedProduct?.image || 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=1080&auto=format&fit=crop&q=80'}
              alt="Fond ambiant"
              className="w-full h-full object-cover filter blur-3xl scale-150"
            />
          </div>
        )}

        {/* Le Conteneur Vidéo Adapté */}
        <div className={`relative ${ratioClasses} flex items-center justify-center transition-all duration-300 z-10`}>
          {isFaceToFaceActive ? (
            /* SALLE FACE-À-FACE COACHING 1-TO-1 NATIVE NANASORE (WebRTC + Supabase Realtime — 100 % Marque Blanche) */
            <div className="w-full h-full relative bg-slate-950">
              {session.coachingRoomUrl && /zoom\.us|meet\.google\.com|teams\.microsoft\.com/i.test(session.coachingRoomUrl) ? (
                <iframe
                  src={session.coachingRoomUrl}
                  title="Salon Face-à-Face Coaching 1-to-1"
                  className="w-full h-full border-none"
                  allow="camera; microphone; fullscreen; display-capture"
                  allowFullScreen
                />
              ) : (
                <NativeCoaching1to1Room
                  roomId={urlCoachingRoomId || session.id || session.sessionSlug || 'coaching-room'}
                  storeSlug={session.sessionSlug || session.storeId || session.id}
                  storeName={session.storeName}
                  isHost={isHost}
                  onCallEnded={() => setIsFaceToFaceActive(false)}
                />
              )}
            </div>
          ) : session.sourceType === 'native_room' && isHost ? (
            /* SALLE WEBRTC / CAMÉRA ET MICRO NATIF (HÔTE) */
            <div className="w-full h-full relative bg-slate-900 flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted={isHost || isMuted}
                className="w-full h-full object-cover"
              />
              {!isCameraActive && (
                <div className="absolute inset-0 bg-slate-900 flex flex-col items-center justify-center gap-3">
                  <div className="w-20 h-20 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center">
                    <CameraOff className="w-8 h-8 text-blue-400" />
                  </div>
                  <span className="text-sm font-bold text-slate-300">Caméra désactivée par le présentateur</span>
                </div>
              )}
            </div>
          ) : embedSource ? (
            embedSource.type === 'external_meeting' ? (
              <div className="w-full h-full relative flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950/80 space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-blue-600/20 text-blue-400 border border-blue-500/40 flex items-center justify-center shadow-lg">
                  <Radio className="w-8 h-8 animate-pulse" />
                </div>
                <div className="space-y-1.5 max-w-md mx-auto">
                  <span className="inline-block px-3 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[11px] font-black uppercase tracking-wider">
                    Salon {embedSource.label} Connecté
                  </span>
                  <h3 className="text-base sm:text-xl font-black text-white">
                    {session.title || `Session ${embedSource.label} en Direct`}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Cliquez ci-dessous pour rejoindre directement le salon <strong>{embedSource.label}</strong> configuré par l'organisateur :
                  </p>
                  <p className="text-[11px] font-mono text-blue-300/90 bg-slate-950/80 border border-slate-800 rounded-xl px-3 py-1.5 truncate max-w-sm mx-auto select-all">
                    {embedSource.url}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                  <a
                    href={embedSource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={playValidationBeep}
                    className="px-6 py-3.5 bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white font-extrabold text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 shadow-xl shadow-blue-950/60 transition cursor-pointer min-h-[44px]"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Rejoindre le Salon {embedSource.label}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      navigator.clipboard?.writeText(embedSource.url);
                      setCopiedDirectUrl(true);
                      setTimeout(() => setCopiedDirectUrl(false), 2500);
                    }}
                    className="px-4 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs rounded-2xl flex items-center justify-center gap-1.5 border border-slate-700 transition cursor-pointer min-h-[44px]"
                  >
                    {copiedDirectUrl ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedDirectUrl ? 'Lien copié !' : 'Copier le lien'}</span>
                  </button>
                </div>
              </div>
            ) : embedSource.type === 'jitsi' ? (
              <iframe
                src={embedSource.url}
                title={session.title || embedSource.label}
                className="w-full h-full border-none"
                allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write"
                allowFullScreen
              />
            ) : (
              /* LECTEUR UNIVERSEL MARQUE BLANCHE CAMÉLÉON NANASORE (YouTube, Vimeo, Dailymotion, Twitch, Facebook, TikTok, Instagram, HLS, MP4) */
              <NanasoreChameleonPlayer
                videoUrl={session.streamUrl || (session as any).meetingUrl || embedSource.url}
                title={session.title || session.storeName}
                storeSlug={session.sessionSlug || session.id}
                storeName={session.storeName}
                posterUrl={session.posterUrl}
                autoPlay={isPlaying}
                muted={isMuted}
                isFullscreen={isFullscreen}
                onMutedChange={setIsMuted}
                onRequestFullscreen={handleToggleFullscreen}
                onDetectedAspectRatio={(ratio) => setDetectedRatio(ratio)}
                className="w-full h-full"
              />
            )
          ) : (
            /* LECTEUR NATIF NANASORE LIVE (HLS MEDIAMTX RÉEL) */
            <HlsLivePlayer
              storeSlug={session.sessionSlug || session.id}
              storeName={session.storeName}
              posterUrl={session.posterUrl}
              autoPlay={isPlaying}
              muted={isMuted}
              className="w-full h-full"
            />
          )}
        </div>
      </div>

      {/* 3. 🔥 CARTE LUMINEUSE DU PRODUIT ÉPINGLÉ FLASH EN DIRECT (EN BAS DU LECTEUR) */}
      {session.pinnedProduct && showPinnedCard && (
        <div className="absolute bottom-16 sm:bottom-18 left-3 sm:left-6 right-3 sm:right-6 z-30 animate-in slide-in-from-bottom-3 duration-300 pointer-events-auto">
          <div className="bg-white text-slate-900 rounded-2xl p-3 sm:p-4 shadow-2xl border-2 border-blue-600 flex items-center justify-between gap-3 sm:gap-4 relative overflow-hidden group">
            {/* Onde lumineuse bleue de l'offre */}
            <div className="absolute -right-12 -top-12 w-28 h-28 bg-blue-500/10 rounded-full blur-xl pointer-events-none" />

            {/* Miniature Produit + Titre + Prix */}
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden border border-blue-200 shrink-0 bg-slate-50 relative">
                <img
                  src={session.pinnedProduct.image || session.posterUrl}
                  alt={session.pinnedProduct.name}
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 bg-blue-600 text-white text-[8px] font-black px-1.5 py-0.5 rounded-full">
                  📌 FLASH
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-black text-blue-600 uppercase tracking-wider">
                    ⚡ OFFRE DU LIVE EN DIRECT
                  </span>
                </div>
                <h4 className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1 leading-snug">
                  {session.pinnedProduct.name}
                </h4>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-base sm:text-lg font-black text-blue-600">
                    {formatPrice(session.pinnedProduct.price)}
                  </span>
                  {session.pinnedProduct.originalPrice && session.pinnedProduct.originalPrice > session.pinnedProduct.price && (
                    <span className="text-xs text-slate-400 line-through">
                      {formatPrice(session.pinnedProduct.originalPrice)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Boutons d'Action Rapide de la Carte Épinglée */}
            <div className="flex items-center gap-2 shrink-0">
              {onBuyWhatsApp && (
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onBuyWhatsApp(session.pinnedProduct!);
                  }}
                  className="hidden md:inline-flex items-center gap-1.5 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold text-xs py-2.5 px-3.5 rounded-xl shadow transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  playValidationBeep();
                  if (onOpenFunnel) {
                    onOpenFunnel(session.pinnedProduct!);
                  }
                }}
                className="bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-black text-xs sm:text-sm py-2.5 sm:py-3 px-3.5 sm:px-5 rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-2 transition cursor-pointer"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span className="hidden sm:inline">Payer / Profiter de l'Offre</span>
                <span className="sm:hidden">Acheter</span>
              </button>

              {/* Bouton Fermer la Carte Épinglée pour le spectateur ou désépingler pour le formateur */}
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  if (isHost && onUnpinProduct) {
                    onUnpinProduct();
                  } else {
                    setShowPinnedCard(false);
                  }
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                title={isHost ? "Désépingler du live" : "Masquer"}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. CONTRÔLES INFÉRIEURS DU LECTEUR (SON, CAMÉRA/MICRO HÔTE, PLEIN ÉCRAN, PARTAGE) */}
      <div className="p-3 sm:p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex items-center justify-between gap-3 z-20 relative pointer-events-auto">
        {/* Contrôles Formateur / Hôte en mode WebRTC direct */}
        {isHost && session.sourceType === 'native_room' ? (
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsCameraActive(!isCameraActive);
              }}
              className={`p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isCameraActive ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
              }`}
              title="Activer/Désactiver la caméra"
            >
              {isCameraActive ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
              <span className="hidden sm:inline">Caméra</span>
            </button>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsMicActive(!isMicActive);
              }}
              className={`p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isMicActive ? 'bg-blue-600 text-white' : 'bg-rose-600 text-white'
              }`}
              title="Activer/Couper le microphone"
            >
              {isMicActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              <span className="hidden sm:inline">Micro</span>
            </button>

            <button
              type="button"
              onClick={handleToggleScreenShare}
              className={`p-2 sm:px-3 sm:py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                isScreenSharing ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
              title="Partager mon écran d'ordinateur"
            >
              <Monitor className="w-4 h-4" />
              <span className="hidden sm:inline">Écran</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsMuted(!isMuted);
              }}
              className="p-2 rounded-xl bg-black/60 hover:bg-black/80 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{isMuted ? 'Activer le son' : 'Son activé'}</span>
            </button>
          </div>
        )}

        {/* Boutons d'Action Droite : Partager ce Live + Plein Écran */}
        <div className="flex items-center gap-2">
          {onShareClick && (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onShareClick();
              }}
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Partager</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleToggleFullscreen}
            className="p-2 rounded-xl bg-black/60 hover:bg-black/80 text-white transition cursor-pointer"
            title="Plein écran"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NanasoreOmniPlayer;

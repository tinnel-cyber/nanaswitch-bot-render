import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { extractYouTubeId, parseCatalogMediaUrl } from '../../utils/socialVideoEmbed';

interface MarketplaceAutoPlayVideoProps {
  videoUrl: string;
  posterUrl?: string;
  alt: string;
  interactive?: boolean;
  preserveLandscape16x9?: boolean;
  className?: string;
  onOrientationDetected?: (orientation: 'portrait' | 'square' | 'landscape', ratio: number) => void;
}

const YOUTUBE_OEMBED_RATIO_CACHE = new Map<string, number>();

/**
 * Détecte le ratio natif attendu d'une URL vidéo (9:16 vertical, 4:5 carré/portrait, ou 16:9 paysage).
 */
function detectVideoNaturalRatio(url: string, platform: string): { ratio: number; orientation: 'portrait' | 'square' | 'landscape' } {
  const lower = (url || '').toLowerCase();
  if (
    lower.includes('youtube.com/shorts/') ||
    platform === 'tiktok' ||
    lower.includes('instagram.com/reel')
  ) {
    return { ratio: 9 / 16, orientation: 'portrait' };
  }
  if (lower.includes('instagram.com/p/')) {
    return { ratio: 4 / 5, orientation: 'square' };
  }
  return { ratio: 16 / 9, orientation: 'landscape' };
}

function ratioToOrientation(ratio: number): 'portrait' | 'square' | 'landscape' {
  if (ratio < 0.85) return 'portrait';
  if (ratio > 1.2) return 'landscape';
  return 'square';
}

/**
 * Lecteur vidéo Furtif, 100% White-Label & Auto-Adaptatif (Marketplace, QuickView, PDP & Rich Text) :
 * - Détecte le vrai format de la vidéo (Shorts 9:16 même via youtu.be/watch via oEmbed, TikTok, Reels, 16:9, MP4 natif)
 * - Mesure l'espace en temps réel via ResizeObserver
 * - Recadrage optique furtif garantissant >= 140px rognés en haut et en bas sur YouTube (zéro avatar, zéro titre, zéro icône CC/Paramètres, zéro lien sortant)
 * - Bouclier de clic total anti-sortie + contrôles natifs White-Label (Play/Pause + Son) via postMessage
 * - Lecture automatique au scroll via IntersectionObserver (seuil 55%) + pause hors écran
 */
export const MarketplaceAutoPlayVideo: React.FC<MarketplaceAutoPlayVideoProps> = ({
  videoUrl,
  posterUrl,
  alt,
  interactive = false,
  preserveLandscape16x9 = false,
  className = 'w-full h-full',
  onOrientationDetected
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [isInView, setIsInView] = useState(interactive);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [measuredRatio, setMeasuredRatio] = useState<number | null>(null);

  const parsed = useMemo(() => parseCatalogMediaUrl(videoUrl, 'video'), [videoUrl]);
  const ytId = parsed.platform === 'youtube' ? extractYouTubeId(videoUrl) : null;
  const effectivePoster = posterUrl || parsed.thumbnailUrl || '';

  const detectedFormat = useMemo(
    () => detectVideoNaturalRatio(videoUrl, parsed.platform),
    [videoUrl, parsed.platform]
  );

  // Détection réelle du format YouTube (Short 9:16 vs Paysage 16:9) même si partagé en youtu.be/ID ou watch?v=ID
  useEffect(() => {
    if (!ytId) {
      setMeasuredRatio(null);
      return;
    }
    const cached = YOUTUBE_OEMBED_RATIO_CACHE.get(ytId);
    if (cached) {
      setMeasuredRatio(cached);
      onOrientationDetected?.(ratioToOrientation(cached), cached);
      return;
    }

    let cancelled = false;
    fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const w = Number(data.width || 0);
        const h = Number(data.height || 0);
        if (w > 0 && h > 0) {
          const r = w / h;
          YOUTUBE_OEMBED_RATIO_CACHE.set(ytId, r);
          setMeasuredRatio(r);
          onOrientationDetected?.(ratioToOrientation(r), r);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [ytId, onOrientationDetected]);

  // Ratio effectif de la vidéo (mesure réelle oEmbed / MP4, sinon détection URL/plateforme)
  const videoRatio = measuredRatio || detectedFormat.ratio;

  // Mesure dynamique du conteneur (téléphone, tablette, desktop, rotation d'écran)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setContainerSize({ width, height });
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  // Envoi de commande silencieuse à l'API YouTube (White-Label sans clic sur l'iframe)
  const sendYouTubeCmd = useCallback((func: string, args: any[] = []) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args }),
        '*'
      );
    } catch {}
  }, []);

  // Boucle infinie garantie façon YouTube Shorts : si YouTube signale la fin (state === 0), relance immédiate à 0s
  // Empêche l'apparition des vidéos suggérées de fin et assure une lecture continue en boucle
  useEffect(() => {
    if (!ytId || !isInView) return;
    const handleYouTubeMessage = (event: MessageEvent) => {
      if (!iframeRef.current?.contentWindow || event.source !== iframeRef.current.contentWindow) return;
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        const playerState =
          data?.event === 'onStateChange'
            ? data.info
            : data?.event === 'infoDelivery' && typeof data?.info?.playerState === 'number'
              ? data.info.playerState
              : null;

        if (playerState === 0 && isPlaying) {
          sendYouTubeCmd('seekTo', [0, true]);
          sendYouTubeCmd('playVideo');
        }
      } catch {}
    };

    window.addEventListener('message', handleYouTubeMessage);
    return () => window.removeEventListener('message', handleYouTubeMessage);
  }, [ytId, isInView, isPlaying, sendYouTubeCmd]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsInView(true);
      setIsPlaying(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const threshold = interactive ? 0.3 : 0.5;
        const visible = entry.isIntersecting && entry.intersectionRatio >= threshold;
        setIsInView(visible);
        setIsPlaying(visible);
        if (ytId) {
          if (visible) {
            if (isMuted) sendYouTubeCmd('mute');
            sendYouTubeCmd('playVideo');
          } else {
            sendYouTubeCmd('pauseVideo');
          }
        }
      },
      { threshold: [0, 0.3, 0.5, 0.8] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [interactive, ytId, isMuted, sendYouTubeCmd]);

  // Auto-play / pause pour les vidéos directes HTML5 (MP4 / WebM / MOV)
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !parsed.isDirectVideo) return;

    vid.muted = isMuted;
    if (isInView && isPlaying) {
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          vid.muted = true;
          setIsMuted(true);
          vid.play().catch(() => {});
        });
      }
    } else {
      vid.pause();
    }
  }, [isInView, isPlaying, isMuted, parsed.isDirectVideo]);

  const handleTogglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !isPlaying;
    setIsPlaying(next);
    if (parsed.isDirectVideo && videoRef.current) {
      if (next) videoRef.current.play().catch(() => {});
      else videoRef.current.pause();
    } else if (ytId) {
      sendYouTubeCmd(next ? 'playVideo' : 'pauseVideo');
    }
  };

  const handleToggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (parsed.isDirectVideo && videoRef.current) {
      videoRef.current.muted = nextMuted;
    } else if (ytId) {
      sendYouTubeCmd(nextMuted ? 'mute' : 'unMute');
      if (!nextMuted) sendYouTubeCmd('setVolume', [100]);
    }
  };

  // Calcul intelligent des dimensions de l'iframe :
  // Remplit TOUJOURS 100% de l'espace du conteneur (comme une image produit, sans rétrécir ni bandes noires sur les côtés)
  // tout en adaptant les proportions au format natif (9:16 Short / 4:5 / 16:9) et en rognant >= +280px sur YouTube (zéro branding)
  const adaptiveFrameMetrics = useMemo(() => {
    const cw = containerSize.width;
    const ch = containerSize.height;
    if (cw <= 0 || ch <= 0) {
      return {
        stageStyle: { width: '100%', height: '100%' } as React.CSSProperties,
        iframeStyle: {
          position: 'absolute' as const,
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: '100%',
          height: ytId ? 'calc(100% + 280px)' : 'calc(100% + 180px)'
        } as React.CSSProperties
      };
    }

    const containerRatio = cw / ch;
    const isTrueLandscape = videoRatio >= 1.25;

    // Si c'est une vraie vidéo 16:9 affichée dans un conteneur plus haut (ex: mobile PDP) avec preserveLandscape16x9 :
    // On la lit en vrai format 16:9 propre pleine largeur (zéro coupure gauche/droite) + recadrage furtif >= +280px (zéro branding)
    if (preserveLandscape16x9 && isTrueLandscape && containerRatio < 1.25) {
      const stageW = cw;
      const stageH = Math.min(ch, Math.round(cw / videoRatio));
      const stealthH = ytId ? Math.ceil(stageH + 280) : Math.ceil(stageH + 160);
      return {
        stageStyle: {
          width: `${stageW}px`,
          height: `${stageH}px`
        } as React.CSSProperties,
        iframeStyle: {
          position: 'absolute' as const,
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: `${stageW}px`,
          height: `${stealthH}px`
        } as React.CSSProperties
      };
    }

    // Mode COVER proportionnel au vrai ratio de la vidéo (9:16, 4:5 ou 16:9) :
    // Remplit 100% de la largeur ET de la hauteur du cadre sans bandes noires
    let baseW = cw;
    let baseH = ch;
    if (containerRatio > videoRatio) {
      // Conteneur plus large que la vidéo (ex: Short 9:16 dans un cadre carré ou 4:5)
      baseW = cw;
      baseH = cw / videoRatio;
    } else {
      // Conteneur plus haut que la vidéo (ex: YouTube 16:9 dans un cadre carré ou mobile portrait)
      baseH = ch;
      baseW = ch * videoRatio;
    }

    if (ytId) {
      // Pour YouTube : la largeur couvre tout le cadre et la hauteur ajoute au moins +280px (140px haut + 140px bas)
      // pour pousser avatar, titre, CC, paramètres et logo YouTube 100% hors du cadre visible
      const finalW = Math.ceil(Math.max(baseW, cw));
      const finalH = Math.ceil(Math.max(baseH, ch + 280));
      return {
        stageStyle: { width: '100%', height: '100%' } as React.CSSProperties,
        iframeStyle: {
          position: 'absolute' as const,
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: `${finalW}px`,
          height: `${finalH}px`
        } as React.CSSProperties
      };
    }

    const finalW = Math.ceil(Math.max(baseW, cw));
    const finalH = Math.ceil(Math.max(baseH, ch + 160));
    return {
      stageStyle: { width: '100%', height: '100%' } as React.CSSProperties,
      iframeStyle: {
        position: 'absolute' as const,
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${finalW}px`,
        height: `${finalH}px`
      } as React.CSSProperties
    };
  }, [containerSize, videoRatio, ytId, preserveLandscape16x9]);

  // Vidéo directe MP4/WebM : 16:9 propre si paysage dans un cadre haut en mode PDP, sinon cover plein espace
  const directVideoFitClass =
    preserveLandscape16x9 && videoRatio >= 1.25 && containerSize.height > containerSize.width
      ? 'object-contain'
      : 'object-cover';

  // URL furtive White-Label (youtube-nocookie + controls=0 + modestbranding=1 + rel=0 + iv_load_policy=3 + cc_load_policy=0)
  const getStealthEmbedUrl = (): string | null => {
    if (ytId) {
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? `&origin=${encodeURIComponent(window.location.origin)}`
          : '';
      return `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&cc_load_policy=0&disablekb=1&fs=0&loop=1&playlist=${ytId}&enablejsapi=1${origin}`;
    }
    if (!parsed.embedUrl) return null;
    if (parsed.platform === 'vimeo') {
      return `${parsed.embedUrl}?autoplay=1&muted=1&loop=1&playsinline=1&background=1&title=0&byline=0&portrait=0`;
    }
    if (parsed.platform === 'tiktok') {
      return `${parsed.embedUrl}?autoplay=1&muted=1`;
    }
    return parsed.embedUrl;
  };

  const stealthEmbedUrl = isInView ? getStealthEmbedUrl() : null;

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden bg-black select-none flex items-center justify-center ${className}`}
    >
      {parsed.isDirectVideo ? (
        <video
          ref={videoRef}
          src={parsed.url}
          poster={effectivePoster || undefined}
          muted={isMuted}
          loop
          playsInline
          controlsList="nodownload noplaybackrate"
          disablePictureInPicture
          preload="metadata"
          onLoadedMetadata={(e) => {
            const vid = e.currentTarget;
            if (vid.videoWidth > 0 && vid.videoHeight > 0) {
              const r = vid.videoWidth / vid.videoHeight;
              setMeasuredRatio(r);
              onOrientationDetected?.(ratioToOrientation(r), r);
            }
          }}
          className={`w-full h-full ${directVideoFitClass}`}
        />
      ) : isInView && stealthEmbedUrl ? (
        <div
          style={adaptiveFrameMetrics.stageStyle}
          className="relative overflow-hidden bg-black shrink-0"
        >
          <iframe
            ref={ytId ? iframeRef : undefined}
            key={stealthEmbedUrl}
            src={stealthEmbedUrl}
            title={alt}
            onLoad={() => {
              if (ytId) {
                try {
                  const win = iframeRef.current?.contentWindow;
                  if (win) {
                    win.postMessage(JSON.stringify({ event: 'listening' }), '*');
                    win.postMessage(JSON.stringify({ event: 'command', func: 'mute', args: [] }), '*');
                    win.postMessage(JSON.stringify({ event: 'command', func: 'playVideo', args: [] }), '*');
                    setTimeout(() => {
                      try {
                        iframeRef.current?.contentWindow?.postMessage(
                          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
                          '*'
                        );
                      } catch {}
                    }, 450);
                  }
                } catch {}
              }
            }}
            style={adaptiveFrameMetrics.iframeStyle}
            className="pointer-events-none border-0 select-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            tabIndex={-1}
          />
        </div>
      ) : effectivePoster ? (
        <img
          src={effectivePoster}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-950 text-white/75">
          <Play className="w-8 h-8 fill-current" />
        </div>
      )}

      {/* Bouclier transparent TOTAL anti-redirection vers YouTube / TikTok / Instagram */}
      {interactive && (
        <div
          onClick={handleTogglePlay}
          className="absolute inset-0 z-10 cursor-pointer"
          aria-label={isPlaying ? 'Mettre en pause' : 'Lire la vidéo'}
        />
      )}

      {/* Bouton Play central en pause (mode interactif) */}
      {interactive && !isPlaying && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="pointer-events-auto w-14 h-14 rounded-full bg-[#0056D2]/90 hover:bg-[#0044A8] text-white shadow-2xl flex items-center justify-center cursor-pointer transition"
            aria-label="Lire la vidéo"
          >
            <Play className="w-6 h-6 fill-current translate-x-0.5" />
          </button>
        </div>
      )}

      {/* Contrôles furtifs White-Label (Play/Pause + Son) sans aucun branding externe */}
      <div className="absolute top-2 right-2 z-20 flex items-center gap-1.5">
        {interactive && (parsed.isDirectVideo || Boolean(ytId)) && (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Lecture'}
            className="w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-xs transition cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current translate-x-0.5" />}
          </button>
        )}
        {(parsed.isDirectVideo || Boolean(ytId)) && (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
            className="w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-xs transition cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Badge discret 100% White-Label */}
      {!interactive && (
        <span className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-white text-[9px] font-black backdrop-blur-xs pointer-events-none">
          <Play className="w-2.5 h-2.5 fill-current text-blue-400" />
          <span>{isInView ? 'En lecture' : 'Vidéo'}</span>
        </span>
      )}
    </div>
  );
};

export default MarketplaceAutoPlayVideo;

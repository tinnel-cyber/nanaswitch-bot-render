import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { extractYouTubeId, parseCatalogMediaUrl } from '../../utils/socialVideoEmbed';

interface MarketplaceAutoPlayVideoProps {
  videoUrl: string;
  posterUrl?: string;
  alt: string;
  interactive?: boolean;
  className?: string;
}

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

/**
 * Lecteur vidéo Furtif, 100% White-Label & Auto-Adaptatif (Marketplace, QuickView & Vues Produits) :
 * - Détecte le format de la vidéo (Portrait 9:16, Carré 4:5/1:1, Paysage 16:9, ou dimensions natives MP4)
 * - Mesure en temps réel l'espace disponible & l'appareil via ResizeObserver
 * - Redimensionne automatiquement l'iframe ou la vidéo pour éviter toute déformation, bande noire excessive ou coupure
 * - YouTube via youtube-nocookie.com + recadrage optique furtif (zéro logo/titre/lien sortant)
 * - Lecture automatique au scroll via IntersectionObserver (seuil 55%) + pause hors écran
 */
export const MarketplaceAutoPlayVideo: React.FC<MarketplaceAutoPlayVideoProps> = ({
  videoUrl,
  posterUrl,
  alt,
  interactive = false,
  className = 'w-full h-full'
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const [isInView, setIsInView] = useState(interactive);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const [directVideoRatio, setDirectVideoRatio] = useState<number | null>(null);

  const parsed = useMemo(() => parseCatalogMediaUrl(videoUrl, 'video'), [videoUrl]);
  const ytId = parsed.platform === 'youtube' ? extractYouTubeId(videoUrl) : null;
  const effectivePoster = posterUrl || parsed.thumbnailUrl || '';

  const detectedFormat = useMemo(
    () => detectVideoNaturalRatio(videoUrl, parsed.platform),
    [videoUrl, parsed.platform]
  );

  // Ratio effectif de la vidéo (mesure réelle pour MP4/WebM, sinon détection URL/plateforme)
  const videoRatio = directVideoRatio || detectedFormat.ratio;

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

  useEffect(() => {
    if (interactive) {
      setIsInView(true);
      setIsPlaying(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const visible = entry.isIntersecting && entry.intersectionRatio >= 0.55;
        setIsInView(visible);
        setIsPlaying(visible);
      },
      { threshold: [0, 0.25, 0.55, 0.8] }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [interactive]);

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

  // Calcul intelligent des dimensions de l'iframe selon l'espace du conteneur et le format de la vidéo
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
          height: ytId ? '150%' : '136%'
        } as React.CSSProperties
      };
    }

    const containerRatio = cw / ch;
    const isVideoPortrait = videoRatio < 0.85;
    const isContainerPortrait = containerRatio < 0.95;

    // En mode carte Marketplace (!interactive) OU si vidéo et conteneur ont la même orientation -> mode COVER plein cadre sans bandes noires
    const useCover = !interactive || isVideoPortrait === isContainerPortrait;

    if (useCover) {
      let baseW = cw;
      let baseH = ch;
      if (containerRatio > videoRatio) {
        // Conteneur plus large que la vidéo
        baseW = cw;
        baseH = cw / videoRatio;
      } else {
        // Conteneur plus haut que la vidéo (ex: 16:9 dans une carte carrée 1:1 ou mobile portrait)
        baseH = ch;
        baseW = ch * videoRatio;
      }
      // Marge optique furtive pour rogner totalement le logo/titre YouTube ou les barres sociales
      const stealthFactor = ytId ? 1.24 : 1.16;
      const finalW = Math.ceil(baseW * stealthFactor);
      const finalH = Math.ceil(baseH * (ytId ? Math.max(stealthFactor, 1.38) : stealthFactor));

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

    // En mode interactif (QuickView / PDP) avec orientations opposées (ex: Short 9:16 sur PC large ou 16:9 sur mobile haut) :
    // On adapte la scène visible au ratio exact de la vidéo (zéro coupure) tout en gardant le recadrage furtif YouTube !
    let stageW = cw;
    let stageH = ch;
    if (containerRatio > videoRatio) {
      stageH = ch;
      stageW = Math.min(cw, Math.round(ch * videoRatio));
    } else {
      stageW = cw;
      stageH = Math.min(ch, Math.round(cw / videoRatio));
    }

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
        width: '100%',
        height: ytId ? '146%' : '128%'
      } as React.CSSProperties
    };
  }, [containerSize, videoRatio, interactive, ytId]);

  // Fit adaptatif pour vidéo directe MP4/WebM : cover sur carte ou même orientation, contain si orientations opposées en mode interactif
  const directVideoFitClass = useMemo(() => {
    if (!interactive) return 'object-cover';
    if (containerSize.width <= 0 || containerSize.height <= 0) return 'object-contain';
    const containerRatio = containerSize.width / containerSize.height;
    const ratioDiff = Math.abs(containerRatio - videoRatio) / Math.max(containerRatio, videoRatio);
    return ratioDiff <= 0.35 ? 'object-cover' : 'object-contain';
  }, [interactive, containerSize, videoRatio]);

  // URL furtive White-Label (youtube-nocookie + controls=0 + modestbranding=1 + rel=0 + iv_load_policy=3)
  const getStealthEmbedUrl = (): string | null => {
    if (ytId) {
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? `&origin=${encodeURIComponent(window.location.origin)}`
          : '';
      return `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&disablekb=1&fs=0&loop=1&playlist=${ytId}&enablejsapi=1${origin}`;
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
              setDirectVideoRatio(vid.videoWidth / vid.videoHeight);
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
                  iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), '*');
                } catch {}
              }
            }}
            style={adaptiveFrameMetrics.iframeStyle}
            className="pointer-events-none border-0 select-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            tabIndex={-1}
            loading="lazy"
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

      {/* Bouclier transparent anti-redirection vers les réseaux sociaux (en mode interactif : clic = Play/Pause) */}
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

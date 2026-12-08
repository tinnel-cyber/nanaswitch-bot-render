import React, { useCallback, useEffect, useRef, useState } from 'react';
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
 * Lecteur vidéo Furtif & 100% White-Label (Marketplace, QuickView & Vues Produits) :
 * - Aucune redirection vers YouTube / TikTok / Instagram (bouclier anti-clic sortant + pointer-events-none)
 * - YouTube via youtube-nocookie.com + recadrage optique h-[150%] centré (masque totalement logo, titre et boutons YT)
 * - Contrôles natifs White-Label (Lecture/Pause + Son) pilotés via postMessage / HTML5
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

  const parsed = parseCatalogMediaUrl(videoUrl, 'video');
  const ytId = parsed.platform === 'youtube' ? extractYouTubeId(videoUrl) : null;
  const effectivePoster = posterUrl || parsed.thumbnailUrl || '';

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
    <div ref={containerRef} className={`relative overflow-hidden bg-black select-none ${className}`}>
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
          className="w-full h-full object-cover"
        />
      ) : isInView && stealthEmbedUrl ? (
        ytId ? (
          /* Hack optique Furtif White-Label : h-[150%] centré + pointer-events-none -> zéro logo, zéro titre, zéro sortie vers YouTube */
          <iframe
            ref={iframeRef}
            key={stealthEmbedUrl}
            src={stealthEmbedUrl}
            title={alt}
            onLoad={() => {
              try {
                iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ event: 'listening' }), '*');
              } catch {}
            }}
            className="absolute top-1/2 left-0 -translate-y-1/2 w-full h-[150%] pointer-events-none border-0 select-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            tabIndex={-1}
            loading="lazy"
          />
        ) : (
          /* Recadrage furtif anti-fuite pour TikTok / Instagram / Vimeo : masque les barres sociales et bloque les clics sortants */
          <iframe
            key={stealthEmbedUrl}
            src={stealthEmbedUrl}
            title={alt}
            className="absolute top-1/2 left-0 -translate-y-1/2 w-full h-[138%] pointer-events-none border-0 select-none"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            tabIndex={-1}
            loading="lazy"
          />
        )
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

      {/* Badge discret 100% White-Label (jamais de nom de réseau social) */}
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

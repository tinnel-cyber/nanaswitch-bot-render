import React, { useEffect, useRef, useState } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import { extractYouTubeId, parseCatalogMediaUrl } from '../../utils/socialVideoEmbed';

interface MarketplaceAutoPlayVideoProps {
  videoUrl: string;
  posterUrl?: string;
  alt: string;
  interactive?: boolean;
  className?: string;
}

/**
 * Lecteur vidéo intelligent pour le Marketplace :
 * - Détecte l'arrivée dans l'écran au scroll via IntersectionObserver (seuil 60%)
 * - Lance automatiquement la lecture (muette pour compatibilité mobile iOS/Android) dès que la carte est visible
 * - Met en pause / décharge automatiquement hors écran pour préserver la fluidité et la data mobile
 * - Compatible MP4/WebM/MOV, YouTube / Shorts, Vimeo, TikTok et Instagram Reels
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
  const [isInView, setIsInView] = useState(interactive);
  const [isMuted, setIsMuted] = useState(!interactive);

  const parsed = parseCatalogMediaUrl(videoUrl, 'video');
  const effectivePoster = posterUrl || parsed.thumbnailUrl || '';

  useEffect(() => {
    if (interactive) {
      setIsInView(true);
      return;
    }
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInView(entry.isIntersecting && entry.intersectionRatio >= 0.55);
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

    if (isInView) {
      vid.muted = isMuted;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Si le navigateur bloque le son, forcer en muet et relancer
          vid.muted = true;
          setIsMuted(true);
          vid.play().catch(() => {});
        });
      }
    } else {
      vid.pause();
    }
  }, [isInView, isMuted, parsed.isDirectVideo]);

  // Construction de l'URL d'embed avec autoplay au scroll
  const getAutoplayEmbedUrl = (): string | null => {
    if (!parsed.embedUrl) return null;
    if (parsed.platform === 'youtube') {
      const ytId = extractYouTubeId(videoUrl);
      const muteFlag = interactive && !isMuted ? 0 : 1;
      const controlsFlag = interactive ? 1 : 0;
      const loopParams = ytId ? `&loop=1&playlist=${ytId}` : '';
      return `https://www.youtube.com/embed/${ytId}?autoplay=1&mute=${muteFlag}&playsinline=1&rel=0&modestbranding=1&controls=${controlsFlag}${loopParams}`;
    }
    if (parsed.platform === 'vimeo') {
      return `${parsed.embedUrl}?autoplay=1&muted=${interactive && !isMuted ? 0 : 1}&loop=1&playsinline=1${interactive ? '' : '&background=1'}`;
    }
    if (parsed.platform === 'tiktok') {
      return `${parsed.embedUrl}?autoplay=1&muted=1`;
    }
    if (parsed.platform === 'instagram') {
      return parsed.embedUrl;
    }
    return parsed.embedUrl;
  };

  const autoplayEmbedUrl = isInView ? getAutoplayEmbedUrl() : null;

  return (
    <div ref={containerRef} className={`relative overflow-hidden bg-[#121722] ${className}`}>
      {parsed.isDirectVideo ? (
        <>
          <video
            ref={videoRef}
            src={parsed.url}
            poster={effectivePoster || undefined}
            muted={isMuted}
            loop
            playsInline
            controls={interactive}
            preload="metadata"
            className="w-full h-full object-cover"
          />
          {!interactive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMuted((prev) => !prev);
              }}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className="absolute top-2 right-2 z-20 w-7 h-7 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center backdrop-blur-xs transition cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </>
      ) : isInView && autoplayEmbedUrl ? (
        <iframe
          key={autoplayEmbedUrl}
          src={autoplayEmbedUrl}
          title={alt}
          className={`w-full h-full border-0 bg-black ${interactive ? '' : 'pointer-events-none scale-[1.18]'}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen={interactive}
          loading="lazy"
        />
      ) : effectivePoster ? (
        <img
          src={effectivePoster}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-slate-950 text-white/70">
          <Play className="w-8 h-8 fill-current" />
        </div>
      )}

      {/* Badge discret Vidéo / Plateforme */}
      {!interactive && (
        <span className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-white text-[9px] font-black backdrop-blur-xs pointer-events-none">
          <Play className="w-2.5 h-2.5 fill-current text-blue-400" />
          <span>{isInView ? 'Lecture' : parsed.label}</span>
        </span>
      )}
    </div>
  );
};

export default MarketplaceAutoPlayVideo;

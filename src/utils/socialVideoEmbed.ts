/**
 * Helper universel pour détecter et intégrer les liens vidéo (YouTube, TikTok, Instagram, Vimeo, MP4)
 * dans les catalogues produits (AddProductModal + thèmes vitrines PDP).
 */

export type SocialVideoPlatform = 'youtube' | 'tiktok' | 'instagram' | 'vimeo' | 'mp4' | 'unknown';

export interface ParsedCatalogMedia {
  url: string;
  isVideo: boolean;
  platform: SocialVideoPlatform;
  label: string;
  embedUrl?: string;
  thumbnailUrl?: string;
  isDirectVideo: boolean;
}

export function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const patterns = [
    /(?:youtube(?:-nocookie)?\.com\/watch\?(?:.*&)?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube(?:-nocookie)?\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube(?:-nocookie)?\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube(?:-nocookie)?\.com\/live\/)([a-zA-Z0-9_-]{11})/
  ];
  for (const rx of patterns) {
    const m = trimmed.match(rx);
    if (m && m[1]) return m[1];
  }
  return null;
}

export function extractTikTokId(url: string): string | null {
  if (!url) return null;
  const m = url.trim().match(/tiktok\.com\/(?:@[^/]+\/)?(?:video|photo|embed\/(?:v2\/)?)\/?(\d+)/i);
  return m?.[1] || null;
}

export function extractInstagramEmbed(url: string): { kind: string; code: string } | null {
  if (!url) return null;
  const m = url.trim().match(/(?:instagram\.com|instagr\.am)\/(reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/i);
  if (!m) return null;
  const kind = m[1].toLowerCase() === 'reels' ? 'reel' : m[1].toLowerCase();
  return { kind, code: m[2] };
}

export function extractVimeoId(url: string): string | null {
  if (!url) return null;
  const m = url.trim().match(/vimeo\.com\/(?:video\/)?(\d+)/i);
  return m?.[1] || null;
}

export function isSocialOrDirectVideoUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const lower = url.trim().toLowerCase();
  if (!lower) return false;
  if (
    lower.includes('youtube.com/') ||
    lower.includes('youtube-nocookie.com/') ||
    lower.includes('youtu.be/') ||
    lower.includes('tiktok.com/') ||
    lower.includes('vm.tiktok.com') ||
    lower.includes('vt.tiktok.com') ||
    lower.includes('instagram.com/reel') ||
    lower.includes('instagram.com/reels') ||
    lower.includes('instagram.com/tv/') ||
    lower.includes('instagram.com/p/') ||
    lower.includes('instagr.am/') ||
    lower.includes('vimeo.com/')
  ) {
    return true;
  }
  return /\.(mp4|webm|mov|m4v|m3u8)(\?|#|$)/i.test(lower);
}

export function parseCatalogMediaUrl(rawUrl: string, forcedType?: 'image' | 'video'): ParsedCatalogMedia {
  const url = (rawUrl || '').trim();
  const detectedVideo = forcedType === 'video' || isSocialOrDirectVideoUrl(url);

  if (!detectedVideo) {
    return {
      url,
      isVideo: false,
      platform: 'unknown',
      label: 'Image',
      isDirectVideo: false
    };
  }

  const ytId = extractYouTubeId(url);
  if (ytId || /youtube(?:-nocookie)?\.com|youtu\.be/i.test(url)) {
    return {
      url,
      isVideo: true,
      platform: 'youtube',
      label: 'Vidéo',
      embedUrl: ytId
        ? `https://www.youtube-nocookie.com/embed/${ytId}?enablejsapi=1&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&disablekb=1&fs=0`
        : undefined,
      thumbnailUrl: ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : undefined,
      isDirectVideo: false
    };
  }

  const ttId = extractTikTokId(url);
  if (ttId || /tiktok\.com/i.test(url)) {
    return {
      url,
      isVideo: true,
      platform: 'tiktok',
      label: 'TikTok',
      embedUrl: ttId ? `https://www.tiktok.com/embed/v2/${ttId}` : undefined,
      isDirectVideo: false
    };
  }

  const ig = extractInstagramEmbed(url);
  if (ig || /instagram\.com|instagr\.am/i.test(url)) {
    return {
      url,
      isVideo: true,
      platform: 'instagram',
      label: 'Instagram',
      embedUrl: ig ? `https://www.instagram.com/${ig.kind}/${ig.code}/embed/` : undefined,
      isDirectVideo: false
    };
  }

  const vimeoId = extractVimeoId(url);
  if (vimeoId) {
    return {
      url,
      isVideo: true,
      platform: 'vimeo',
      label: 'Vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
      isDirectVideo: false
    };
  }

  const isDirect = /\.(mp4|webm|mov|m4v|m3u8)(\?|#|$)/i.test(url);
  return {
    url,
    isVideo: true,
    platform: isDirect ? 'mp4' : 'unknown',
    label: 'Vidéo',
    isDirectVideo: isDirect
  };
}

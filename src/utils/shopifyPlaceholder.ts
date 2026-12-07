/**
 * Placeholders gris minimalistes façon Shopify (Dawn / Polaris)
 * Remplace les illustrations SVG hardcodées ("caricatures") par des surfaces neutres
 * et élégantes lorsque la boutique n'a pas encore téléversé de photo réelle.
 */

const buildPlaceholderSvg = (opts: {
  width: number;
  height: number;
  bg: string;
  stroke: string;
  accent: string;
  kind?: 'product' | 'banner' | 'avatar';
}): string => {
  const { width, height, bg, stroke, accent, kind = 'product' } = opts;
  const cx = Math.round(width / 2);
  const cy = Math.round(height / 2);

  let icon = '';
  if (kind === 'avatar') {
    icon = `
      <circle cx="${cx}" cy="${cy - 14}" r="22" fill="none" stroke="${stroke}" stroke-width="3" />
      <path d="M ${cx - 38} ${cy + 42} C ${cx - 34} ${cy + 16}, ${cx + 34} ${cy + 16}, ${cx + 38} ${cy + 42}" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" />
    `;
  } else if (kind === 'banner') {
    icon = `
      <rect x="${cx - 64}" y="${cy - 44}" width="128" height="88" rx="12" fill="none" stroke="${stroke}" stroke-width="2.5" />
      <circle cx="${cx - 32}" cy="${cy - 16}" r="9" fill="${accent}" />
      <path d="M ${cx - 54} ${cy + 32} L ${cx - 16} ${cy - 4} L ${cx + 12} ${cy + 20} L ${cx + 30} ${cy + 4} L ${cx + 54} ${cy + 32}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    `;
  } else {
    icon = `
      <rect x="${cx - 46}" y="${cy - 46}" width="92" height="92" rx="14" fill="none" stroke="${stroke}" stroke-width="2.5" />
      <circle cx="${cx - 18}" cy="${cy - 18}" r="8" fill="${accent}" />
      <path d="M ${cx - 38} ${cy + 30} L ${cx - 10} ${cy + 2} L ${cx + 10} ${cy + 20} L ${cx + 22} ${cy + 8} L ${cx + 38} ${cy + 30}" fill="none" stroke="${stroke}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
    <rect width="${width}" height="${height}" fill="${bg}" />
    ${icon}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
};

/** Placeholder produit gris clair épuré (style Shopify Dawn) */
export const SHOPIFY_PRODUCT_PLACEHOLDER_LIGHT = buildPlaceholderSvg({
  width: 600,
  height: 600,
  bg: '#F3F4F6',
  stroke: '#CBD5E1',
  accent: '#CBD5E1',
  kind: 'product',
});

/** Placeholder produit gris ardoise sombre (pour thèmes dark comme LiveStream Pro) */
export const SHOPIFY_PRODUCT_PLACEHOLDER_DARK = buildPlaceholderSvg({
  width: 600,
  height: 600,
  bg: '#161B26',
  stroke: '#334155',
  accent: '#334155',
  kind: 'product',
});

/** Placeholder bannière 16:9 gris clair épuré */
export const SHOPIFY_BANNER_PLACEHOLDER_LIGHT = buildPlaceholderSvg({
  width: 1200,
  height: 675,
  bg: '#F1F5F9',
  stroke: '#CBD5E1',
  accent: '#CBD5E1',
  kind: 'banner',
});

/** Placeholder bannière 16:9 sombre épuré */
export const SHOPIFY_BANNER_PLACEHOLDER_DARK = buildPlaceholderSvg({
  width: 1200,
  height: 675,
  bg: '#131824',
  stroke: '#334155',
  accent: '#334155',
  kind: 'banner',
});

/** Placeholder avatar gris clair minimaliste */
export const SHOPIFY_AVATAR_PLACEHOLDER_LIGHT = buildPlaceholderSvg({
  width: 240,
  height: 240,
  bg: '#E2E8F0',
  stroke: '#94A3B8',
  accent: '#94A3B8',
  kind: 'avatar',
});

const LEGACY_MOCK_URL_REGEX = /^https?:\/\/images\.unsplash\.com\//i;

/**
 * Supprime récursivement les anciennes URLs mockées (images.unsplash.com)
 * sauvegardées dans une config thème ou un brouillon, sans jamais toucher
 * aux vraies photos vendeurs (S3, R2, Supabase, Cloudinary, data URLs...).
 */
export function stripLegacyMockImageUrls<T>(input: T): T {
  if (typeof input === 'string') {
    return (LEGACY_MOCK_URL_REGEX.test(input.trim()) ? '' : input) as unknown as T;
  }
  if (Array.isArray(input)) {
    return input.map((item) => stripLegacyMockImageUrls(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      out[k] = stripLegacyMockImageUrls(v);
    }
    return out as T;
  }
  return input;
}

const PURGE_FLAG_KEY = 'nana_mock_unsplash_purged_v1';

/**
 * Nettoie une seule fois les anciennes URLs Unsplash qui auraient été
 * mises en cache dans localStorage (brouillons studio, thèmes blancs, inventaires).
 */
export function purgeLegacyMockImagesFromLocalStorageOnce(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (localStorage.getItem(PURGE_FLAG_KEY) === '1') return;
    const keysToScan: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('nana') || k.includes('theme') || k.includes('studio') || k.includes('store'))) {
        keysToScan.push(k);
      }
    }
    for (const key of keysToScan) {
      const raw = localStorage.getItem(key);
      if (!raw || !raw.includes('images.unsplash.com')) continue;
      try {
        const parsed = JSON.parse(raw);
        const cleaned = stripLegacyMockImageUrls(parsed);
        localStorage.setItem(key, JSON.stringify(cleaned));
      } catch {
        // Si ce n'est pas du JSON, remplacer simplement l'URL brute
        if (LEGACY_MOCK_URL_REGEX.test(raw.trim())) {
          localStorage.setItem(key, '');
        }
      }
    }
    localStorage.setItem(PURGE_FLAG_KEY, '1');
  } catch {
    // Ignorer si localStorage est restreint
  }
}


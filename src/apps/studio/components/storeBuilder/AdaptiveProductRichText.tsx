import React, { useCallback, useMemo, useState } from 'react';
import { sanitizeRichHtml } from '../../../../utils/security';
import { MarketplaceAutoPlayVideo } from '../../../../components/directory/MarketplaceAutoPlayVideo';

/**
 * Nettoie et extrait le texte brut d'une chaîne HTML
 */
export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Renvoie product.shortDescription ou extrait proprement les premiers caractères
 * en texte brut (sans balise HTML) depuis richDescription ou description.
 */
export function getSmartShortDescription(product: any, maxLength: number = 140): string {
  if (!product) return '';
  if (product.shortDescription && typeof product.shortDescription === 'string' && product.shortDescription.trim()) {
    return product.shortDescription.trim();
  }
  const source = product.richDescription || product.description || '';
  const plain = stripHtmlToPlainText(source);
  if (!plain) return '';
  if (plain.length <= maxLength) return plain;
  return plain.slice(0, maxLength).trim() + '...';
}

/**
 * Renvoie le HTML Rich Text complet pour la fiche produit
 */
export function getSmartRichDescription(product: any): string {
  if (!product) return '';
  return product.richDescription || product.description || '';
}

export interface AdaptiveProductRichTextProps {
  html?: string;
  themeVariant?: 'light' | 'dark' | 'shopify' | 'digital';
  className?: string;
}

type RichTextSegment =
  | { kind: 'html'; content: string }
  | { kind: 'video'; url: string; initialVertical: boolean };

/**
 * Découpe le HTML Rich Text pour intercepter TOUTES les vidéos embarquées (anciennes et nouvelles :
 * <div...><iframe src="..."></iframe></div>, <iframe src="...">, <video src="...">)
 * afin de les rendre via notre lecteur furtif 100% White-Label auto-adaptatif.
 */
function splitRichHtmlWithStealthVideos(cleanHtml: string): RichTextSegment[] {
  if (!cleanHtml || !/<(?:iframe|video)\b/i.test(cleanHtml)) {
    return [{ kind: 'html', content: cleanHtml }];
  }

  const videoBlockRegex =
    /<div[^>]*>\s*<iframe[^>]+src=["']([^"']+)["'][^>]*>[\s\S]*?<\/iframe>\s*<\/div>|<iframe[^>]+src=["']([^"']+)["'][^>]*>[\s\S]*?<\/iframe>|<p[^>]*>\s*<video[^>]+src=["']([^"']+)["'][^>]*>[\s\S]*?<\/video>\s*<\/p>|<video[^>]+src=["']([^"']+)["'][^>]*>[\s\S]*?<\/video>/gi;

  const segments: RichTextSegment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = videoBlockRegex.exec(cleanHtml)) !== null) {
    const before = cleanHtml.slice(lastIndex, match.index);
    if (before.trim()) {
      segments.push({ kind: 'html', content: before });
    }
    const rawBlock = match[0];
    const url = (match[1] || match[2] || match[3] || match[4] || '')
      .replace(/&amp;/g, '&')
      .trim();
    if (url) {
      const lower = url.toLowerCase();
      const initialVertical =
        lower.includes('youtube.com/shorts/') ||
        lower.includes('tiktok.com') ||
        lower.includes('instagram.com/reel') ||
        /aspect-ratio\s*:\s*9\s*\/\s*16/i.test(rawBlock) ||
        /height\s*:\s*5[0-9]{2}px/i.test(rawBlock);
      segments.push({ kind: 'video', url, initialVertical });
    }
    lastIndex = match.index + rawBlock.length;
  }

  const after = cleanHtml.slice(lastIndex);
  if (after.trim()) {
    segments.push({ kind: 'html', content: after });
  }

  return segments.length > 0 ? segments : [{ kind: 'html', content: cleanHtml }];
}

const RichTextStealthVideoBlock: React.FC<{ url: string; initialVertical: boolean }> = ({
  url,
  initialVertical
}) => {
  const [orientation, setOrientation] = useState<'portrait' | 'square' | 'landscape'>(
    initialVertical ? 'portrait' : 'landscape'
  );

  const handleOrientationDetected = useCallback((detected: 'portrait' | 'square' | 'landscape') => {
    setOrientation(detected);
  }, []);

  const containerClass =
    orientation === 'portrait'
      ? 'w-full max-w-[360px] aspect-[9/16] mx-auto my-3 rounded-2xl overflow-hidden bg-black shadow-lg'
      : orientation === 'square'
        ? 'w-full max-w-[400px] aspect-[4/5] mx-auto my-3 rounded-2xl overflow-hidden bg-black shadow-lg'
        : 'w-full aspect-video my-3 rounded-2xl overflow-hidden bg-black shadow-lg';

  return (
    <div className={containerClass}>
      <MarketplaceAutoPlayVideo
        videoUrl={url}
        alt="Vidéo produit"
        interactive
        className="w-full h-full"
        onOrientationDetected={handleOrientationDetected}
      />
    </div>
  );
};

/**
 * Composant universel de rendu Rich Text adapté aux thèmes (Shopify, Dark, Light, Digital)
 * avec interception automatique de toutes les vidéos en lecteur furtif 100% White-Label.
 */
export const AdaptiveProductRichText: React.FC<AdaptiveProductRichTextProps> = ({
  html = '',
  themeVariant = 'shopify',
  className = ''
}) => {
  const cleanHtml = useMemo(() => {
    if (!html || !html.trim()) return '';
    const preCleaned = html
      .replace(/<div[^>]*class="[^"]*source-inline-chip[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '')
      .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    return sanitizeRichHtml(preCleaned);
  }, [html]);

  const segments = useMemo(() => splitRichHtmlWithStealthVideos(cleanHtml), [cleanHtml]);

  if (!html || !html.trim()) {
    return (
      <div className={`text-slate-500 text-sm leading-relaxed ${className}`}>
        <p>
          Ce produit n&apos;a pas encore de description détaillée renseignée. Tous nos articles sont vérifiés par notre équipe, garantis 100% authentiques et emballés avec le plus grand soin.
        </p>
      </div>
    );
  }

  const isHtml = /<[a-z][\s\S]*>/i.test(html);

  const themeClasses = themeVariant === 'shopify'
    ? 'text-slate-800 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-4 [&_h3]:mb-2 [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_table]:w-full [&_table]:border [&_table]:border-slate-200 [&_table]:my-4 [&_th]:border [&_th]:border-slate-200 [&_th]:bg-slate-50 [&_th]:p-2.5 [&_th]:font-bold [&_th]:text-slate-900 [&_td]:border [&_td]:border-slate-200 [&_td]:p-2.5 [&_strong]:font-bold [&_strong]:text-slate-900 [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-4'
    : themeVariant === 'dark'
    ? 'text-slate-300 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-white [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-100 [&_h3]:mt-4 [&_h3]:mb-2 [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_table]:w-full [&_table]:border [&_table]:border-slate-700 [&_table]:my-4 [&_th]:border [&_th]:border-slate-700 [&_th]:bg-slate-800 [&_th]:p-2.5 [&_th]:font-bold [&_th]:text-white [&_td]:border [&_td]:border-slate-700 [&_td]:p-2.5 [&_strong]:font-bold [&_strong]:text-white [&_img]:max-w-full [&_img]:rounded-lg [&_img]:my-4'
    : themeVariant === 'digital'
    ? 'text-slate-800 [&_h2]:text-xl [&_h2]:font-extrabold [&_h2]:text-blue-600 [&_h2]:mt-6 [&_h2]:mb-3 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-slate-900 [&_h3]:mt-4 [&_h3]:mb-2 [&_p]:mb-3 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:space-y-1.5 [&_table]:w-full [&_table]:border [&_table]:border-blue-100 [&_table]:my-4 [&_th]:border [&_th]:border-blue-100 [&_th]:bg-blue-50/50 [&_th]:p-2.5 [&_th]:font-bold [&_th]:text-blue-900 [&_td]:border [&_td]:border-blue-100 [&_td]:p-2.5 [&_strong]:font-bold [&_strong]:text-slate-900 [&_img]:max-w-full [&_img]:rounded-xl [&_img]:my-4'
    : 'text-slate-700 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_h2]:mt-4 [&_h2]:mb-2 [&_p]:mb-2.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1';

  if (!isHtml) {
    return (
      <div className={`whitespace-pre-line text-sm leading-relaxed ${themeClasses} ${className}`}>
        {html}
      </div>
    );
  }

  return (
    <div className={`prose max-w-none text-sm leading-relaxed ${themeClasses} ${className}`}>
      {segments.map((seg, idx) =>
        seg.kind === 'video' ? (
          <RichTextStealthVideoBlock
            key={`rt-vid-${idx}-${seg.url}`}
            url={seg.url}
            initialVertical={seg.initialVertical}
          />
        ) : (
          <div
            key={`rt-html-${idx}`}
            dangerouslySetInnerHTML={{ __html: seg.content }}
          />
        )
      )}
    </div>
  );
};

export default AdaptiveProductRichText;

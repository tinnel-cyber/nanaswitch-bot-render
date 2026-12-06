import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Share2, Copy, Check, Sparkles, Loader2, Palette } from 'lucide-react';
import { formatCFA, playTapBeep, playValidationBeep } from '../../utils/audio';

export interface StatusPosterPayload {
  storeName: string;
  productName: string;
  productPrice: number;
  originalPrice?: number;
  productImage?: string;
  productUrl?: string;
  isDigital?: boolean;
  hasLiveDemo?: boolean;
}

interface WhatsAppStatusPosterModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: StatusPosterPayload | null;
}

type PosterThemeKey = 'emerald' | 'luxury' | 'flash';

const POSTER_THEMES: Record<
  PosterThemeKey,
  {
    label: string;
    bgTop: string;
    bgBottom: string;
    accent: string;
    accentText: string;
    cardBg: string;
    ctaBg: string;
    ctaText: string;
  }
> = {
  emerald: {
    label: 'WhatsApp Pro',
    bgTop: '#064e3b',
    bgBottom: '#022c22',
    accent: '#10b981',
    accentText: '#ecfdf5',
    cardBg: 'rgba(255,255,255,0.08)',
    ctaBg: '#25D366',
    ctaText: '#022c22',
  },
  luxury: {
    label: 'Luxe Noir & Or',
    bgTop: '#0f172a',
    bgBottom: '#020617',
    accent: '#f59e0b',
    accentText: '#fffbeb',
    cardBg: 'rgba(255,255,255,0.07)',
    ctaBg: '#f59e0b',
    ctaText: '#0f172a',
  },
  flash: {
    label: 'Flash Promo',
    bgTop: '#7f1d1d',
    bgBottom: '#1e1b4b',
    accent: '#f43f5e',
    accentText: '#fff1f2',
    cardBg: 'rgba(255,255,255,0.09)',
    ctaBg: '#f43f5e',
    ctaText: '#ffffff',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, -1)}…`;
  }
  return lines;
}

function loadImageForCanvas(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export const WhatsAppStatusPosterModal: React.FC<WhatsAppStatusPosterModalProps> = ({
  isOpen,
  onClose,
  payload,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [themeKey, setThemeKey] = useState<PosterThemeKey>('emerald');
  const [isRendering, setIsRendering] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [shareToast, setShareToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !payload) return;
    let cancelled = false;

    const renderPoster = async () => {
      setIsRendering(true);
      const canvas = canvasRef.current;
      if (!canvas) {
        setIsRendering(false);
        return;
      }

      const W = 1080;
      const H = 1920;
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setIsRendering(false);
        return;
      }

      const t = POSTER_THEMES[themeKey];

      // 1. Background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, t.bgTop);
      bgGrad.addColorStop(1, t.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // Subtle decorative glow circles
      const glow1 = ctx.createRadialGradient(W * 0.85, H * 0.12, 40, W * 0.85, H * 0.12, 480);
      glow1.addColorStop(0, `${t.accent}44`);
      glow1.addColorStop(1, 'transparent');
      ctx.fillStyle = glow1;
      ctx.fillRect(0, 0, W, H);

      const glow2 = ctx.createRadialGradient(W * 0.15, H * 0.88, 40, W * 0.15, H * 0.88, 520);
      glow2.addColorStop(0, `${t.accent}33`);
      glow2.addColorStop(1, 'transparent');
      ctx.fillStyle = glow2;
      ctx.fillRect(0, 0, W, H);

      // 2. Top Store Pill
      const storeLabel = (payload.storeName || 'Boutique Officielle').toUpperCase();
      ctx.font = '800 32px system-ui, -apple-system, sans-serif';
      const storeWidth = Math.min(W - 140, ctx.measureText(storeLabel).width + 110);
      const pillX = (W - storeWidth) / 2;
      drawRoundedRect(ctx, pillX, 90, storeWidth, 78, 39);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`✓ ${storeLabel}`, W / 2, 130);

      // 3. Main Product Image Card (Full-bleed rounded square 900x900)
      const imgSize = 900;
      const imgX = (W - imgSize) / 2;
      const imgY = 220;

      ctx.save();
      drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 52);
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.clip();

      const loadedImg = payload.productImage ? await loadImageForCanvas(payload.productImage) : null;
      if (cancelled) return;

      if (loadedImg && loadedImg.naturalWidth > 0) {
        // Object-cover crop
        const scale = Math.max(imgSize / loadedImg.naturalWidth, imgSize / loadedImg.naturalHeight);
        const drawW = loadedImg.naturalWidth * scale;
        const drawH = loadedImg.naturalHeight * scale;
        const dx = imgX + (imgSize - drawW) / 2;
        const dy = imgY + (imgSize - drawH) / 2;
        ctx.drawImage(loadedImg, dx, dy, drawW, drawH);
      } else {
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(imgX, imgY, imgSize, imgSize);
        ctx.fillStyle = '#9ca3af';
        ctx.font = '700 44px system-ui, sans-serif';
        ctx.fillText('OFFRE DISPONIBLE', W / 2, imgY + imgSize / 2);
      }
      ctx.restore();

      // Border around image
      drawRoundedRect(ctx, imgX, imgY, imgSize, imgSize, 52);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Promo Discount Badge if originalPrice > productPrice
      if (payload.originalPrice && payload.originalPrice > payload.productPrice && payload.productPrice > 0) {
        const pct = Math.round(((payload.originalPrice - payload.productPrice) / payload.originalPrice) * 100);
        if (pct > 0) {
          drawRoundedRect(ctx, imgX + 36, imgY + 36, 210, 82, 41);
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '900 40px system-ui, sans-serif';
          ctx.fillText(`-${pct}%`, imgX + 141, imgY + 79);
        }
      }

      // Live Demo Anti-Scam Badge
      if (payload.hasLiveDemo) {
        drawRoundedRect(ctx, imgX + imgSize - 360, imgY + 36, 324, 72, 36);
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px system-ui, sans-serif';
        ctx.fillText('🔴 VOIR EN DIRECT', imgX + imgSize - 198, imgY + 74);
      }

      // 4. Product Title (2 lines max)
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 56px system-ui, -apple-system, sans-serif';
      const titleLines = wrapTextLines(ctx, payload.productName || 'Offre Spéciale', 920, 2);
      titleLines.forEach((line, i) => {
        ctx.fillText(line, W / 2, 1215 + i * 70);
      });

      // 5. Price Block
      const priceY = titleLines.length > 1 ? 1395 : 1345;
      const priceText = payload.productPrice > 0 ? formatCFA(payload.productPrice) : 'Sur devis';
      drawRoundedRect(ctx, 190, priceY - 56, 700, 124, 32);
      ctx.fillStyle = t.cardBg;
      ctx.fill();
      ctx.strokeStyle = `${t.accent}88`;
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = t.accent;
      ctx.font = '900 68px system-ui, -apple-system, sans-serif';
      ctx.fillText(priceText, W / 2, priceY + 6);

      // 6. Primary CTA Pill
      const ctaY = 1565;
      drawRoundedRect(ctx, 120, ctaY, W - 240, 128, 64);
      ctx.fillStyle = t.ctaBg;
      ctx.fill();

      ctx.fillStyle = t.ctaText;
      ctx.font = '900 42px system-ui, -apple-system, sans-serif';
      const ctaLabel = payload.isDigital ? '⚡ ACHETER MAINTENANT' : '💬 COMMANDER SUR WHATSAPP';
      ctx.fillText(ctaLabel, W / 2, ctaY + 66);

      // 7. Store Link + Subtle Viral Footer
      const cleanUrl = (payload.productUrl || '')
        .replace(/^https?:\/\//i, '')
        .slice(0, 48);
      if (cleanUrl) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 30px system-ui, sans-serif';
        ctx.fillText(`🔗 ${cleanUrl}`, W / 2, 1755);
      }

      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText('Boutique propulsée par Nanasore • Créez la vôtre en 60s', W / 2, 1845);

      if (!cancelled) setIsRendering(false);
    };

    renderPoster();
    return () => {
      cancelled = true;
    };
  }, [isOpen, payload, themeKey]);

  if (!isOpen || !payload) return null;

  const captionText = `${payload.productName} — ${
    payload.productPrice > 0 ? formatCFA(payload.productPrice) : 'Sur devis'
  }\n${payload.isDigital ? '⚡ Acheter en ligne ici :' : '💬 Commander directement ici :'} ${
    payload.productUrl || (typeof window !== 'undefined' ? window.location.href : '')
  }`;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playValidationBeep();
    const link = document.createElement('a');
    const slug = (payload.productName || 'produit').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
    link.download = `statut-${slug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    setShareToast('Affiche HD téléchargée ! Publiez-la dans votre Statut WhatsApp ou TikTok.');
    setTimeout(() => setShareToast(null), 3200);
  };

  const handleNativeShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    playValidationBeep();
    try {
      const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob && typeof navigator !== 'undefined' && (navigator as any).share) {
        const file = new File([blob], 'affiche-statut.png', { type: 'image/png' });
        if ((navigator as any).canShare?.({ files: [file] })) {
          await (navigator as any).share({
            files: [file],
            title: payload.productName,
            text: captionText,
          });
          return;
        }
      }
      handleDownload();
    } catch {
      // Annulation utilisateur ou partage non supporté -> fallback téléchargement
    }
  };

  const handleCopyCaption = async () => {
    playTapBeep();
    try {
      await navigator.clipboard.writeText(captionText);
      setCopiedCaption(true);
      setTimeout(() => setCopiedCaption(false), 2200);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-950 text-white rounded-3xl border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-emerald-950/70 to-slate-950">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-white truncate">Affiche Statut WhatsApp / TikTok</h3>
              <p className="text-[11px] text-slate-400 truncate">Format 9:16 HD prêt à publier en 1 clic</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer transition"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-3.5">
          {/* Theme selector */}
          <div className="flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-1" />
            {(Object.keys(POSTER_THEMES) as PosterThemeKey[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playTapBeep();
                  setThemeKey(key);
                }}
                className={`flex-1 py-1.5 px-2 rounded-xl text-[11px] font-bold transition cursor-pointer border ${
                  themeKey === key
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                {POSTER_THEMES[key].label}
              </button>
            ))}
          </div>

          {/* Canvas Preview */}
          <div className="relative mx-auto w-[210px] sm:w-[235px] aspect-[9/16] rounded-2xl overflow-hidden border border-white/15 bg-slate-900 shadow-xl">
            <canvas ref={canvasRef} className="w-full h-full block object-contain" />
            {isRendering && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
              </div>
            )}
          </div>

          {shareToast && (
            <div className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-3 py-2 text-center">
              {shareToast}
            </div>
          )}

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleNativeShare}
              className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/25 cursor-pointer transition active:scale-95"
            >
              <Share2 className="w-4 h-4 shrink-0" />
              <span>Partager Statut</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer transition active:scale-95"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Télécharger PNG</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyCaption}
            className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            {copiedCaption ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">Texte + lien copiés !</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-400" />
                <span>Copier le texte + lien pour la légende</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default WhatsAppStatusPosterModal;

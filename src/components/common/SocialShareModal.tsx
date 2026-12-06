import React, { useState } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  MessageCircle,
  Send,
  Globe,
  Sparkles,
  Smartphone,
  Package,
} from 'lucide-react';

export interface SocialSharePayload {
  url: string;
  title: string;
  description?: string;
  imageUrl?: string;
  price?: number;
  storeName?: string;
  isProduct?: boolean;
}

export interface SocialShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SocialSharePayload | null;
}

export const SocialShareModal: React.FC<SocialShareModalProps> = ({
  isOpen,
  onClose,
  payload,
}) => {
  const [copied, setCopied] = useState(false);
  const [statusHint, setStatusHint] = useState<string | null>(null);

  if (!isOpen || !payload) return null;

  const shareUrl = payload.url;
  const priceText =
    payload.price && payload.price > 0
      ? ` — ${payload.price.toLocaleString('fr-FR')} FCFA`
      : '';
  const shareText = payload.isProduct
    ? `🔥 ${payload.title}${priceText}${payload.storeName ? ` chez ${payload.storeName}` : ''}\nCommandez ici 👇`
    : `✨ Découvrez ${payload.title} sur NaNa Market 👇`;

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(shareText);
  const encodedFull = encodeURIComponent(`${shareText}\n${shareUrl}`);

  const copyToClipboard = async (textToCopy: string, hintMsg?: string) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textToCopy);
      } else {
        const ta = document.createElement('textarea');
        ta.value = textToCopy;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      if (hintMsg) setStatusHint(hintMsg);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function') {
      try {
        await (navigator as any).share({
          title: `${payload.title}${priceText}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {
        // Utilisateur a annulé
        return;
      }
    }
    copyToClipboard(shareUrl, 'Lien copié ! Collez-le directement dans votre statut ou story.');
  };

  const handleWhatsAppStatus = async () => {
    await copyToClipboard(
      `${shareText}\n${shareUrl}`,
      'Texte + lien copiés ! Ouvrez Statut WhatsApp et collez pour afficher l’aperçu photo.'
    );
    if (typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function') {
      try {
        await (navigator as any).share({
          title: `${payload.title}${priceText}`,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch {}
    }
    window.open(`https://wa.me/?text=${encodedFull}`, '_blank', 'noopener,noreferrer');
  };

  const networks = [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      sub: 'Chat & Groupes',
      bg: 'bg-emerald-500 hover:bg-emerald-600 text-white',
      icon: <MessageCircle className="w-5 h-5" />,
      onClick: () => window.open(`https://wa.me/?text=${encodedFull}`, '_blank', 'noopener,noreferrer'),
    },
    {
      id: 'whatsapp-status',
      label: 'Statut WhatsApp',
      sub: 'Aperçu photo',
      bg: 'bg-teal-600 hover:bg-teal-700 text-white',
      icon: <Sparkles className="w-5 h-5" />,
      onClick: handleWhatsAppStatus,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      sub: 'Fil & Statut',
      bg: 'bg-[#1877F2] hover:bg-[#166FE5] text-white',
      icon: (
        <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22 12.07C22 6.48 17.52 2 12 2S2 6.48 2 12.07c0 5.02 3.66 9.18 8.44 9.93v-7.03H7.9v-2.9h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.89h2.78l-.44 2.9h-2.34V22c4.78-.75 8.44-4.91 8.44-9.93z" />
        </svg>
      ),
      onClick: () =>
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}&quote=${encodedText}`,
          '_blank',
          'noopener,noreferrer'
        ),
    },
    {
      id: 'telegram',
      label: 'Telegram',
      sub: 'Canaux & Chats',
      bg: 'bg-[#229ED9] hover:bg-[#1E8EC4] text-white',
      icon: <Send className="w-5 h-5" />,
      onClick: () =>
        window.open(
          `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
          '_blank',
          'noopener,noreferrer'
        ),
    },
    {
      id: 'twitter',
      label: 'X / Twitter',
      sub: 'Post rapide',
      bg: 'bg-slate-900 hover:bg-slate-800 text-white',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
      onClick: () =>
        window.open(
          `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`,
          '_blank',
          'noopener,noreferrer'
        ),
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      sub: 'Réseau pro',
      bg: 'bg-[#0A66C2] hover:bg-[#0958A8] text-white',
      icon: <Globe className="w-5 h-5" />,
      onClick: () =>
        window.open(
          `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
          '_blank',
          'noopener,noreferrer'
        ),
    },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-slate-950/65 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Partager"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900 font-sans"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Share2 className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-black text-slate-900">
                {payload.isProduct ? 'Partager ce produit' : 'Partager'}
              </h3>
              <p className="text-[11px] text-slate-500">
                WhatsApp, Statut Facebook, Telegram &amp; tous les réseaux
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Carte d'aperçu visuel (montre l'image qui s'affichera sur Facebook / WhatsApp) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5 flex items-center gap-3">
            <div className="w-16 h-16 rounded-xl bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
              {payload.imageUrl ? (
                <img
                  src={payload.imageUrl}
                  alt={payload.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package className="w-6 h-6 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              {payload.storeName && (
                <div className="text-[10px] font-bold text-blue-600 uppercase tracking-wide truncate">
                  {payload.storeName}
                </div>
              )}
              <div className="text-xs font-black text-slate-900 line-clamp-2 leading-snug">
                {payload.title}
              </div>
              {payload.price && payload.price > 0 && (
                <div className="text-xs font-black text-emerald-700 mt-0.5">
                  {payload.price.toLocaleString('fr-FR')} FCFA
                </div>
              )}
            </div>
          </div>

          {/* Grille des réseaux sociaux */}
          <div className="grid grid-cols-3 gap-2">
            {networks.map((net) => (
              <button
                key={net.id}
                type="button"
                onClick={net.onClick}
                className={`${net.bg} rounded-2xl p-2.5 flex flex-col items-center justify-center gap-1 shadow-xs transition active:scale-95 cursor-pointer`}
              >
                {net.icon}
                <span className="text-[11px] font-black leading-tight text-center">{net.label}</span>
                <span className="text-[9px] opacity-85 leading-tight text-center">{net.sub}</span>
              </button>
            ))}
          </div>

          {/* Partage natif téléphone (Instagram, TikTok, Messenger, Stories...) */}
          <button
            type="button"
            onClick={handleNativeShare}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Smartphone className="w-4 h-4 text-amber-300" />
            <span>Plus d&apos;applications (Stories, Instagram, TikTok, SMS…)</span>
          </button>

          {/* Copier le lien */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-100 border border-slate-200">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 bg-transparent px-2 text-[11px] font-mono text-slate-700 focus:outline-none truncate"
              />
              <button
                type="button"
                onClick={() =>
                  copyToClipboard(
                    shareUrl,
                    payload.isProduct
                      ? 'Lien produit copié ! Collez-le sur un statut Facebook ou WhatsApp : l’image du produit s’affichera automatiquement.'
                      : 'Lien copié ! Collez-le sur vos réseaux ou statuts.'
                  )
                }
                className={`px-3 py-2 rounded-lg text-xs font-black flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                  copied
                    ? 'bg-emerald-600 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copié !' : 'Copier'}</span>
              </button>
            </div>

            {statusHint ? (
              <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                ✅ {statusHint}
              </p>
            ) : (
              <p className="text-[10.5px] text-slate-500 text-center">
                💡 En collant ce lien sur un <strong>statut Facebook</strong> ou <strong>WhatsApp</strong>, l&apos;aperçu photo s&apos;affiche automatiquement.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SocialShareModal;

import React, { useState } from 'react';
import { X, Sparkles, ExternalLink, Copy, Check, ClipboardPaste, Play, Film, Maximize2 } from 'lucide-react';
import { isSocialOrDirectVideoUrl } from '../../../../utils/socialVideoEmbed';

interface CatalogMediaSourceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInsertUrl: (url: string, type: 'image' | 'video') => void;
  onFillInput?: (url: string) => void;
}

interface QuickSourceItem {
  id: string;
  label: string;
  subtitle: string;
  shortDisplayUrl: string;
  href: string;
  badge: string;
  gradient: string;
}

export const CatalogMediaSourceModal: React.FC<CatalogMediaSourceModalProps> = ({
  isOpen,
  onClose,
  onInsertUrl,
  onFillInput
}) => {
  const [quickUrl, setQuickUrl] = useState('');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const aiStudioHref =
    typeof window !== 'undefined' && window.location?.origin
      ? `${window.location.origin}/ai-studio`
      : 'https://nanasore.com/ai-studio';

  const sources: QuickSourceItem[] = [
    {
      id: 'ai-pub',
      label: 'Générer image / vidéo pub',
      subtitle: 'Studio IA Nanasore (création visuels & vidéos promo)',
      shortDisplayUrl: 'nanasore.com/ai-studio',
      href: aiStudioHref,
      badge: 'IA Pub',
      gradient: 'from-blue-600 to-indigo-600'
    },
    {
      id: 'youtube',
      label: 'Vidéo YouTube',
      subtitle: 'Ouvrir YouTube / Shorts et copier le lien de votre vidéo',
      shortDisplayUrl: 'youtu.be',
      href: 'https://youtube.com',
      badge: 'YouTube',
      gradient: 'from-red-600 to-rose-600'
    },
    {
      id: 'tiktok',
      label: 'Vidéo TikTok',
      subtitle: 'Ouvrir TikTok et copier le lien de votre vidéo',
      shortDisplayUrl: 'tiktok.com',
      href: 'https://tiktok.com',
      badge: 'TikTok',
      gradient: 'from-slate-900 to-slate-700'
    },
    {
      id: 'instagram',
      label: 'Vidéo Instagram',
      subtitle: 'Ouvrir Instagram Reels et copier le lien de votre vidéo',
      shortDisplayUrl: 'instagr.am',
      href: 'https://instagr.am',
      badge: 'Instagram',
      gradient: 'from-pink-600 via-fuchsia-600 to-amber-500'
    }
  ];

  const openSource = (href: string, mode: 'popup' | 'full') => {
    if (typeof window === 'undefined') return;
    if (mode === 'popup') {
      const w = Math.min(980, Math.max(420, window.innerWidth - 60));
      const h = Math.min(760, Math.max(540, window.innerHeight - 60));
      const left = Math.max(0, Math.round((window.screen.width - w) / 2));
      const top = Math.max(0, Math.round((window.screen.height - h) / 2));
      const win = window.open(
        href,
        '_blank',
        `popup=yes,width=${w},height=${h},left=${left},top=${top},noopener,noreferrer`
      );
      if (!win) {
        window.open(href, '_blank', 'noopener,noreferrer');
      }
    } else {
      window.open(href, '_blank', 'noopener,noreferrer');
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setQuickUrl(text.trim());
        onFillInput?.(text.trim());
        setCopiedMsg('Lien collé !');
        setTimeout(() => setCopiedMsg(null), 2000);
      }
    } catch {
      setCopiedMsg('Utilisez Coller dans le champ ci-dessous');
      setTimeout(() => setCopiedMsg(null), 2200);
    }
  };

  const handleCopyQuickUrl = async () => {
    const clean = quickUrl.trim();
    if (!clean) return;
    try {
      await navigator.clipboard.writeText(clean);
      setCopiedMsg('Lien copié !');
      setTimeout(() => setCopiedMsg(null), 2000);
    } catch {}
    onFillInput?.(clean);
  };

  const handleInsertNow = () => {
    const clean = quickUrl.trim();
    if (!clean) return;
    const type: 'image' | 'video' = isSocialOrDirectVideoUrl(clean) ? 'video' : 'image';
    onInsertUrl(clean, type);
    setQuickUrl('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête */}
        <div className="px-4 py-3.5 bg-[#0056D2] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Film className="w-4 h-4 shrink-0" />
            <h3 className="text-sm font-black truncate">
              Ajouter une vidéo ou générer une pub
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer transition shrink-0"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Phrase guide claire */}
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <strong className="text-blue-700 dark:text-blue-300">Comment faire :</strong> Cliquez sur l&apos;un des 4 boutons ci-dessous (en <strong>Popup</strong> ou en <strong>Plein écran</strong>), puis <strong>copiez le lien de la vidéo</strong> et <strong>collez-le / insérez-le</strong> dans le champ lien du catalogue.
          </div>

          {/* Les 4 boutons reliés aux liens courts */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {sources.map((src) => (
              <div
                key={src.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 p-2.5 flex flex-col justify-between gap-2 shadow-2xs"
              >
                <button
                  type="button"
                  onClick={() => openSource(src.href, 'popup')}
                  className={`w-full py-2.5 px-3 rounded-xl bg-gradient-to-r ${src.gradient} text-white text-left font-bold text-xs shadow-sm hover:opacity-95 transition cursor-pointer flex items-center justify-between gap-2`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    {src.id === 'ai-pub' ? (
                      <Sparkles className="w-4 h-4 shrink-0" />
                    ) : (
                      <Play className="w-3.5 h-3.5 shrink-0 fill-current" />
                    )}
                    <span className="truncate">{src.label}</span>
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
                </button>

                <div className="flex items-center justify-between gap-1.5 text-[10.5px]">
                  <span className="text-slate-500 dark:text-slate-400 font-mono truncate">
                    {src.shortDisplayUrl}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openSource(src.href, 'popup')}
                      className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold hover:border-blue-400 cursor-pointer transition"
                      title="Ouvrir en fenêtre popup"
                    >
                      Popup
                    </button>
                    <button
                      type="button"
                      onClick={() => openSource(src.href, 'full')}
                      className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-blue-600 dark:text-blue-400 font-bold hover:border-blue-400 cursor-pointer transition flex items-center gap-0.5"
                      title="Ouvrir en entier (nouvel onglet)"
                    >
                      <Maximize2 className="w-2.5 h-2.5" />
                      <span>Entier</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Zone rapide : Coller / Copier / Insérer directement le lien vidéo dans le catalogue */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100">
                Coller ou copier le lien de la vidéo ici :
              </label>
              {copiedMsg && (
                <span className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  {copiedMsg}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="url"
                value={quickUrl}
                onChange={(e) => {
                  setQuickUrl(e.target.value);
                  onFillInput?.(e.target.value);
                }}
                placeholder="https://youtu.be/... ou https://tiktok.com/... ou https://instagram.com/reel/..."
                className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handlePasteFromClipboard}
                className="px-2.5 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition shrink-0"
                title="Coller depuis le presse-papiers"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                <span>Coller</span>
              </button>
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={handleInsertNow}
                disabled={!quickUrl.trim()}
                className="flex-1 py-2 px-3 rounded-xl bg-[#0056D2] hover:bg-[#0044A8] disabled:opacity-45 text-white text-xs font-black cursor-pointer transition shadow-sm"
              >
                + Insérer dans le catalogue
              </button>
              <button
                type="button"
                onClick={handleCopyQuickUrl}
                disabled={!quickUrl.trim()}
                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-blue-400 disabled:opacity-45 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                title="Copier le lien et remplir le champ du catalogue"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CatalogMediaSourceModal;

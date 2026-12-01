import React, { useEffect, useState } from 'react';
import { ThemeCustomizationConfig } from '../../types';
import { MoodStyleTokens } from './moodStyles';
import { StoreProductItem } from '../../apps/studio/components/storeBuilder/types';
import { playTapBeep, playValidationBeep } from '../../utils/audio';

interface StoreExtensionsRuntimeProps {
  config?: ThemeCustomizationConfig;
  moodStyle: MoodStyleTokens;
  whatsappPhone?: string;
  products?: StoreProductItem[];
  isPublicView?: boolean;
}

const SAMPLE_BUYERS = ['Aminata K.', 'Moussa T.', 'Fatou D.', 'Jean-Marc B.', 'Aïcha S.'];

export const StoreExtensionsRuntime: React.FC<StoreExtensionsRuntimeProps> = ({
  config,
  moodStyle,
  whatsappPhone,
  products = [],
  isPublicView = false,
}) => {
  const exts = config?.installedExtensions || {};
  const [scrollPct, setScrollPct] = useState(0);
  const [promoDismissed, setPromoDismissed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [socialToastIdx, setSocialToastIdx] = useState<number | null>(null);

  const isScrollEnabled = Boolean(exts.scroll_progress_bar?.enabled);
  const isDeliveryBarEnabled = Boolean(exts.delivery_countdown_bar?.enabled);
  const isWhatsappEnabled = Boolean(exts.whatsapp_floating_bubble?.enabled);
  const isSocialProofEnabled = Boolean(exts.live_social_proof_toast?.enabled);
  const isAntiCopyEnabled = Boolean(exts.anti_copy_shield?.enabled);
  const isPromoBannerEnabled = Boolean(exts.exit_intent_promo_banner?.enabled);

  // 1. Scroll progress bar
  useEffect(() => {
    if (!isScrollEnabled || typeof window === 'undefined') return;
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isScrollEnabled]);

  // 2. Anti-copy shield (public view only)
  useEffect(() => {
    if (!isAntiCopyEnabled || !isPublicView || typeof document === 'undefined') return;
    const blockContext = (e: MouseEvent) => e.preventDefault();
    document.addEventListener('contextmenu', blockContext);
    return () => document.removeEventListener('contextmenu', blockContext);
  }, [isAntiCopyEnabled, isPublicView]);

  // 3. Live social proof toast
  useEffect(() => {
    if (!isSocialProofEnabled || products.length === 0 || typeof window === 'undefined') {
      setSocialToastIdx(null);
      return;
    }
    const timer = window.setInterval(() => {
      setSocialToastIdx((prev) => (prev === null ? 0 : (prev + 1) % Math.min(products.length, 5)));
      window.setTimeout(() => setSocialToastIdx(null), 4500);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [isSocialProofEnabled, products.length]);

  const cleanPhone = (whatsappPhone || '').replace(/[^\d]/g, '');

  return (
    <>
      {/* Barre de progression lecture */}
      {isScrollEnabled && (
        <div className="fixed top-0 left-0 right-0 h-1 z-50 pointer-events-none bg-transparent">
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${scrollPct}%`, backgroundColor: moodStyle.primaryColor }}
          />
        </div>
      )}

      {/* Chrono expédition du jour */}
      {isDeliveryBarEnabled && (
        <div
          className="w-full py-1.5 px-3 text-center text-[11px] font-bold text-white"
          style={{ backgroundColor: moodStyle.accentColor || moodStyle.primaryColor }}
        >
          ⏱️ {exts.delivery_countdown_bar?.settings?.text || 'Commandez avant 17h00 pour une expédition dès aujourd’hui !'}
        </div>
      )}

      {/* Preuve sociale en direct */}
      {isSocialProofEnabled && socialToastIdx !== null && products[socialToastIdx] && (
        <div className="fixed bottom-24 lg:bottom-16 left-4 z-40 max-w-xs p-3 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-2xl flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2">
          <span className="text-lg">🛍️</span>
          <div className="min-w-0 text-[11px]">
            <p className="font-bold text-slate-900 dark:text-white truncate">
              {SAMPLE_BUYERS[socialToastIdx % SAMPLE_BUYERS.length]} ({exts.live_social_proof_toast?.settings?.cityLabel || 'Abidjan'})
            </p>
            <p className="text-slate-500 dark:text-slate-400 truncate">
              vient de commander <strong className="text-slate-800 dark:text-slate-200">{products[socialToastIdx].name}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Bandeau promo rétention */}
      {isPromoBannerEnabled && !promoDismissed && (
        <div className="fixed bottom-20 lg:bottom-5 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-950 text-white shadow-2xl border border-slate-700 flex items-center gap-2.5 text-xs">
          <span className="font-semibold hidden sm:inline">
            {exts.exit_intent_promo_banner?.settings?.promoText || '🎁 -10% immédiats avec le code :'}
          </span>
          <button
            type="button"
            onClick={() => {
              const code = exts.exit_intent_promo_banner?.settings?.promoCode || 'BIENVENUE10';
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                navigator.clipboard.writeText(code);
              }
              playValidationBeep();
              setCopiedCode(true);
              setTimeout(() => setCopiedCode(false), 2000);
            }}
            className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-black tracking-wider cursor-pointer"
          >
            {copiedCode ? '✓ COPIÉ' : (exts.exit_intent_promo_banner?.settings?.promoCode || 'BIENVENUE10')}
          </button>
          <button
            type="button"
            onClick={() => setPromoDismissed(true)}
            className="opacity-60 hover:opacity-100 cursor-pointer text-xs"
            aria-label="Fermer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Bulle WhatsApp flottante */}
      {isWhatsappEnabled && cleanPhone && (
        <a
          href={`https://wa.me/${cleanPhone}?text=${encodeURIComponent(
            exts.whatsapp_floating_bubble?.settings?.prefillText ||
              'Bonjour, je suis sur votre boutique et j’ai une question sur un produit.'
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => playTapBeep()}
          className="fixed bottom-20 lg:bottom-5 right-4 z-40 w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-2xl flex items-center justify-center text-xl transition transform hover:scale-105"
          title="Discuter sur WhatsApp"
        >
          💬
        </a>
      )}
    </>
  );
};

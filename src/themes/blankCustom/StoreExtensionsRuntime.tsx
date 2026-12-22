import React, { useEffect, useState } from 'react';
import { ThemeCustomizationConfig } from '../../types';
import { MoodStyleTokens } from './moodStyles';
import { StoreProductItem } from '../../apps/studio/components/storeBuilder/types';
import { playTapBeep, playValidationBeep } from '../../utils/audio';

interface StoreExtensionsRuntimeProps {
  config?: ThemeCustomizationConfig;
  installedExtensions?: Record<string, any>;
  moodStyle?: Partial<MoodStyleTokens>;
  whatsappPhone?: string;
  products?: StoreProductItem[];
  isPublicView?: boolean;
  onCtaClick?: () => void;
}

const SAMPLE_BUYERS = ['Aminata K.', 'Moussa T.', 'Fatou D.', 'Jean-Marc B.', 'Aïcha S.'];

export const StoreExtensionsRuntime: React.FC<StoreExtensionsRuntimeProps> = ({
  config,
  installedExtensions,
  moodStyle = {},
  whatsappPhone,
  products = [],
  isPublicView = false,
  onCtaClick,
}) => {
  const exts = installedExtensions || config?.installedExtensions || {};
  const [scrollPct, setScrollPct] = useState(0);
  const [promoDismissed, setPromoDismissed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [socialToastIdx, setSocialToastIdx] = useState<number | null>(null);
  const [cookiesAccepted, setCookiesAccepted] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [wheelWon, setWheelWon] = useState(false);
  const [heatmapClicks, setHeatmapClicks] = useState(0);
  const [abVariant, setAbVariant] = useState<'A' | 'B'>('A');
  const [activeCurrency, setActiveCurrency] = useState<'FCFA' | 'EUR' | 'USD'>('FCFA');
  const [isVoicePlaying, setIsVoicePlaying] = useState(false);
  const [leadWarning, setLeadWarning] = useState<string | null>(null);
  const [conciergeOpen, setConciergeOpen] = useState(false);
  const [conciergeInput, setConciergeInput] = useState('');
  const [conciergeMessages, setConciergeMessages] = useState<Array<{ from: 'bot' | 'user'; text: string }>>([]);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusCopied, setStatusCopied] = useState(false);

  const isScrollEnabled = Boolean(exts.scroll_progress_bar?.enabled);
  const isDeliveryBarEnabled = Boolean(exts.delivery_countdown_bar?.enabled);
  const isWhatsappEnabled = Boolean(exts.whatsapp_floating_bubble?.enabled);
  const isSocialProofEnabled = Boolean(exts.live_social_proof_toast?.enabled);
  const isAntiCopyEnabled = Boolean(exts.anti_copy_shield?.enabled);
  const isPromoBannerEnabled = Boolean(exts.exit_intent_promo_banner?.enabled);
  const isStickyAtcEnabled = Boolean(exts.sticky_atc_bar?.enabled);
  const isMarqueeEnabled = Boolean(exts.announcement_marquee?.enabled);
  const isTrustStripEnabled = Boolean(exts.trust_payment_strip?.enabled);
  const isCookieEnabled = Boolean(exts.cookie_consent_gdpr?.enabled);
  const isBackToTopEnabled = Boolean(exts.back_to_top_button?.enabled);
  const isSpinWheelEnabled = Boolean(exts.spin_wheel_popup?.enabled);
  const isFaqHelpdeskEnabled = Boolean(exts.faq_floating_helpdesk?.enabled);
  const isHeatmapEnabled = Boolean(exts.live_click_heatmap_tracker?.enabled);
  const isAbTestEnabled = Boolean(exts.ab_split_testing_engine?.enabled);
  const isCurrencySwitcherEnabled = Boolean(exts.smart_locale_currency_switcher?.enabled);
  const isVoicePitchEnabled = Boolean(exts.voice_pitch_bubble?.enabled);
  const isLeadVerifierEnabled = Boolean(exts.whatsapp_lead_verifier?.enabled);
  const isAiConciergeEnabled = Boolean(exts.ai_sales_concierge_widget?.enabled);
  const isStatusShareEnabled = Boolean(exts.whatsapp_status_share_kit?.enabled);

  // 1. Scroll progress bar / Sticky ATC / Back-to-top
  useEffect(() => {
    if ((!isScrollEnabled && !isStickyAtcEnabled && !isBackToTopEnabled && !isHeatmapEnabled) || typeof window === 'undefined') return;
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

  // 4. Heatmap & Analyseur de clics natif
  useEffect(() => {
    if (!isHeatmapEnabled || typeof document === 'undefined') return;
    const onDocClick = (e: MouseEvent) => {
      setHeatmapClicks((c) => c + 1);
      try {
        const key = 'nana_ext_heatmap_stats';
        const prev = JSON.parse(localStorage.getItem(key) || '{"clicks":0,"points":[]}');
        const xPct = Math.round((e.clientX / Math.max(1, window.innerWidth)) * 100);
        const yPct = Math.round((e.clientY / Math.max(1, window.innerHeight)) * 100);
        const points = Array.isArray(prev.points) ? prev.points.slice(-49) : [];
        points.push({ xPct, yPct, t: Date.now() });
        localStorage.setItem(key, JSON.stringify({ clicks: (prev.clicks || 0) + 1, points }));
      } catch {}
    };
    document.addEventListener('click', onDocClick, { passive: true });
    return () => document.removeEventListener('click', onDocClick);
  }, [isHeatmapEnabled]);

  // 5. Moteur A/B Testing 1-Clic
  useEffect(() => {
    if (!isAbTestEnabled || typeof window === 'undefined') return;
    const splitPct = Math.min(90, Math.max(10, Number(exts.ab_split_testing_engine?.settings?.splitPercent || 50)));
    let chosen: 'A' | 'B' = 'A';
    try {
      const saved = localStorage.getItem('nana_ab_variant');
      if (saved === 'A' || saved === 'B') {
        chosen = saved;
      } else {
        chosen = Math.random() * 100 < splitPct ? 'B' : 'A';
        localStorage.setItem('nana_ab_variant', chosen);
      }
      const stats = JSON.parse(localStorage.getItem('nana_ab_stats') || '{"A":0,"B":0}');
      stats[chosen] = (stats[chosen] || 0) + 1;
      localStorage.setItem('nana_ab_stats', JSON.stringify(stats));
    } catch {}
    setAbVariant(chosen);
    if (chosen === 'B' && exts.ab_split_testing_engine?.settings?.variantBHeadline) {
      const h1 = document.querySelector('h1');
      if (h1) {
        h1.textContent = String(exts.ab_split_testing_engine.settings.variantBHeadline);
      }
    }
  }, [isAbTestEnabled, exts.ab_split_testing_engine?.settings?.splitPercent, exts.ab_split_testing_engine?.settings?.variantBHeadline]);

  // 6. Anti-fausses commandes & validation numéro téléphone
  useEffect(() => {
    if (!isLeadVerifierEnabled || typeof document === 'undefined') return;
    const minDigits = Math.max(6, Number(exts.whatsapp_lead_verifier?.settings?.minDigits || 8));
    const onSubmit = (e: Event) => {
      const form = e.target as HTMLFormElement | null;
      if (!form) return;
      const telInputs = form.querySelectorAll('input[type="tel"], input[name*="phone"], input[name*="tel"]');
      for (const el of Array.from(telInputs)) {
        const val = String((el as HTMLInputElement).value || '').replace(/\D/g, '');
        if (!val) continue;
        const isRepeated = /^(\d)\1+$/.test(val);
        if (val.length < minDigits || isRepeated) {
          e.preventDefault();
          e.stopPropagation();
          setLeadWarning(`⚠️ Numéro invalide (${minDigits} chiffres min, sans répétition).`);
          setTimeout(() => setLeadWarning(null), 4000);
          return;
        }
      }
    };
    document.addEventListener('submit', onSubmit, true);
    return () => document.removeEventListener('submit', onSubmit, true);
  }, [isLeadVerifierEnabled, exts.whatsapp_lead_verifier?.settings?.minDigits]);

  const handleToggleVoicePitch = () => {
    playTapBeep();
    const audioUrl = exts.voice_pitch_bubble?.settings?.audioUrl;
    if (isVoicePlaying) {
      if (typeof window !== 'undefined' && window.speechSynthesis) window.speechSynthesis.cancel();
      setIsVoicePlaying(false);
      return;
    }
    if (audioUrl && typeof Audio !== 'undefined') {
      const audio = new Audio(audioUrl);
      setIsVoicePlaying(true);
      audio.onended = () => setIsVoicePlaying(false);
      audio.onerror = () => setIsVoicePlaying(false);
      audio.play().catch(() => setIsVoicePlaying(false));
      return;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const text =
        exts.voice_pitch_bubble?.settings?.fallbackText ||
        'Bienvenue ! Découvrez notre offre exclusive avec livraison rapide et paiement sécurisé.';
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.onend = () => setIsVoicePlaying(false);
      utter.onerror = () => setIsVoicePlaying(false);
      setIsVoicePlaying(true);
      window.speechSynthesis.speak(utter);
    }
  };

  const handleSendConcierge = (questionText: string) => {
    const q = questionText.trim();
    if (!q) return;
    playTapBeep();
    const summary =
      exts.ai_sales_concierge_widget?.settings?.offerSummary ||
      'Livraison express 24h-48h, paiement sécurisé Wave, Orange Money, MTN MoMo ou à la livraison.';
    const lower = q.toLowerCase();
    let reply = `${summary} Vous pouvez cliquer sur le bouton de commande pour finaliser en 30 secondes.`;
    if (lower.includes('prix') || lower.includes('coût') || lower.includes('combien')) {
      reply = `Le tarif promotionnel actuel est affiché directement sur la page. ${summary}`;
    } else if (lower.includes('livraison') || lower.includes('délai')) {
      reply = `🚚 Nous livrons sous 24h en capitale et 48h-72h en régions, avec suivi direct.`;
    } else if (lower.includes('paiement') || lower.includes('wave') || lower.includes('orange')) {
      reply = `💳 Paiements acceptés : Wave, Orange Money, MTN MoMo, Carte Bancaire et Cash à la livraison.`;
    }
    setConciergeMessages((prev) => [...prev, { from: 'user', text: q }, { from: 'bot', text: reply }]);
    setConciergeInput('');
  };

  const buildStatusPosterBlob = async (): Promise<Blob | null> => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, '#070b14');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Badge promo
    const badge = String(exts.whatsapp_status_share_kit?.settings?.promoBadge || 'OFFRE EXCLUSIVE • DISPONIBLE');
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(190, 340, 700, 84);
    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 34px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badge.slice(0, 34), 540, 394);

    // Titre du site
    const siteTitle = (document.title || 'Mon Site Web').slice(0, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px Inter, sans-serif';
    ctx.fillText(siteTitle.slice(0, 24), 540, 660);
    if (siteTitle.length > 24) {
      ctx.fillText(siteTitle.slice(24), 540, 760);
    }

    // Accroche
    const shareMsg = String(exts.whatsapp_status_share_kit?.settings?.shareText || 'Découvrez notre site et commandez en ligne :');
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '40px Inter, sans-serif';
    ctx.fillText(shareMsg.slice(0, 40), 540, 940);

    // Carte lien
    const currentUrl = typeof window !== 'undefined' ? window.location.href : 'https://nsore.shop';
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(120, 1280, 840, 200);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 34px monospace';
    ctx.fillText('🔗 ' + currentUrl.replace(/^https?:\/\//, '').slice(0, 34), 540, 1395);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '30px Inter, sans-serif';
    ctx.fillText('Cliquez sur le lien ci-dessous dans le Statut 👆', 540, 1620);

    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
  };

  const handleDownloadStatusPoster = async () => {
    playTapBeep();
    const blob = await buildStatusPosterBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'statut-whatsapp-9x16.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    playValidationBeep();
  };

  const handleNativeShareStatus = async () => {
    playTapBeep();
    const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
    const shareText = String(exts.whatsapp_status_share_kit?.settings?.shareText || '🔥 Découvrez notre site :');
    const blob = await buildStatusPosterBlob();
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        const files = blob ? [new File([blob], 'statut-whatsapp.png', { type: 'image/png' })] : undefined;
        await navigator.share({
          title: document.title || 'Mon Site',
          text: `${shareText} ${currentUrl}`,
          url: currentUrl,
          ...(files && (navigator as any).canShare?.({ files }) ? { files } : {})
        });
        return;
      } catch {}
    }
    if (typeof window !== 'undefined') {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${shareText} ${currentUrl}`)}`, '_blank', 'noopener,noreferrer');
    }
  };

  const cleanPhone = (whatsappPhone || '').replace(/[^\d]/g, '');

  return (
    <>
      {/* Alerte Anti-Fausses Commandes */}
      {leadWarning && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[70] px-4 py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs shadow-2xl">
          {leadWarning}
        </div>
      )}

      {/* Badge discret Heatmap & A/B Variant (utile en mode preview/créateur) */}
      {(isHeatmapEnabled || isAbTestEnabled) && (
        <div className="fixed top-14 left-3 z-30 flex items-center gap-1.5 pointer-events-none">
          {isHeatmapEnabled && (
            <span className="px-2 py-0.5 rounded-full bg-slate-950/85 border border-slate-700 text-[10px] font-bold text-emerald-300">
              🎯 {heatmapClicks} clics • {Math.round(scrollPct)}% scroll
            </span>
          )}
          {isAbTestEnabled && (
            <span className="px-2 py-0.5 rounded-full bg-slate-950/85 border border-indigo-500/40 text-[10px] font-bold text-indigo-300">
              🧪 Variante {abVariant}
            </span>
          )}
        </div>
      )}

      {/* Sélecteur Multi-Devises & Langue flottant */}
      {isCurrencySwitcherEnabled && (
        <div className="fixed top-14 right-3 z-40 flex items-center gap-1 p-1 rounded-full bg-slate-950/90 border border-slate-700 shadow-lg text-[10px] font-black">
          {(['FCFA', 'EUR', 'USD'] as const).map((cur) => (
            <button
              key={cur}
              type="button"
              onClick={() => {
                playTapBeep();
                setActiveCurrency(cur);
              }}
              className={`px-2 py-0.5 rounded-full cursor-pointer transition ${
                activeCurrency === cur ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {cur}
            </button>
          ))}
        </div>
      )}

      {/* Bulle Pitch Vocal du Fondateur */}
      {isVoicePitchEnabled && (
        <button
          type="button"
          onClick={handleToggleVoicePitch}
          className="fixed bottom-36 lg:bottom-20 left-4 z-40 px-3.5 py-2 rounded-full bg-slate-950/95 hover:bg-slate-900 border border-amber-500/40 text-white shadow-2xl flex items-center gap-2 text-xs font-bold cursor-pointer"
        >
          <span className={isVoicePlaying ? 'animate-pulse text-amber-400' : ''}>🎙️</span>
          <span>{isVoicePlaying ? 'Lecture en cours...' : (exts.voice_pitch_bubble?.settings?.speakerName || 'Message Audio')}</span>
        </button>
      )}

      {/* Concierge Commercial IA 24/7 */}
      {isAiConciergeEnabled && (
        <div className="fixed bottom-36 lg:bottom-20 right-4 z-40">
          {conciergeOpen && (
            <div className="mb-2 w-72 sm:w-80 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden text-xs text-white flex flex-col">
              <div className="px-3.5 py-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
                <span className="font-black">🤖 {exts.ai_sales_concierge_widget?.settings?.botName || 'Assistant Commercial'}</span>
                <button type="button" onClick={() => setConciergeOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
              </div>
              <div className="p-3 max-h-52 overflow-y-auto space-y-2">
                <div className="p-2 rounded-xl bg-slate-800 text-slate-200">
                  {exts.ai_sales_concierge_widget?.settings?.welcomeMessage ||
                    'Bonjour 👋 Comment puis-je vous aider à finaliser votre commande ?'}
                </div>
                {conciergeMessages.map((m, i) => (
                  <div
                    key={i}
                    className={`p-2 rounded-xl ${m.from === 'user' ? 'bg-amber-500 text-slate-950 font-bold ml-6' : 'bg-slate-800 text-slate-200 mr-4'}`}
                  >
                    {m.text}
                  </div>
                ))}
              </div>
              <div className="px-3 pb-2 flex flex-wrap gap-1">
                {['Délais livraison ?', 'Paiement Wave ?', 'Garantie ?'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => handleSendConcierge(chip)}
                    className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 text-[10px] text-amber-300 cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
              <div className="p-2 border-t border-slate-800 flex gap-1.5">
                <input
                  type="text"
                  value={conciergeInput}
                  onChange={(e) => setConciergeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSendConcierge(conciergeInput);
                  }}
                  placeholder="Posez votre question..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-[11px] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleSendConcierge(conciergeInput)}
                  className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-black text-[11px] cursor-pointer"
                >
                  OK
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setConciergeOpen((v) => !v);
            }}
            className="px-3.5 py-2 rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500 text-white font-black text-xs shadow-2xl cursor-pointer flex items-center gap-1.5"
          >
            <span>🤖</span>
            <span>Concierge IA</span>
          </button>
        </div>
      )}
      {/* Barre de progression lecture */}
      {isScrollEnabled && (
        <div className="fixed top-0 left-0 right-0 h-1 z-50 pointer-events-none bg-transparent">
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${scrollPct}%`, backgroundColor: 'var(--theme-accent, #2563EB)' }}
          />
        </div>
      )}

      {/* Chrono expédition du jour */}
      {isDeliveryBarEnabled && (
        <div
          className={`w-full py-1.5 px-3 text-center text-[11px] font-bold ${moodStyle.accentButton}`}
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

      {/* Bandeau Annonce Défilant (Shopify Marquee) */}
      {isMarqueeEnabled && (
        <div className="w-full py-1.5 px-4 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-500 text-slate-950 text-[11px] font-black text-center tracking-wide">
          {exts.announcement_marquee?.settings?.text ||
            '🔥 LIVRAISON EXPRESS 24H • PAIEMENT WAVE, ORANGE MONEY & CARTE • GARANTIE SATISFAIT OU REMBOURSÉ'}
        </div>
      )}

      {/* Badges Paiement & Sécurité */}
      {isTrustStripEnabled && (
        <div className="w-full py-2 px-4 bg-slate-950/90 border-y border-slate-800 text-center text-[11px] font-bold text-slate-300">
          🔒 {exts.trust_payment_strip?.settings?.label || 'Paiements 100% sécurisés : Wave • Orange Money • MTN MoMo • Visa • SSL'}
        </div>
      )}

      {/* Barre Achat Rapide Sticky (Shopify Sticky ATC) */}
      {isStickyAtcEnabled && scrollPct > 15 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3 shadow-2xl">
          <span className="text-xs font-black text-amber-300 truncate">
            🛒 {exts.sticky_atc_bar?.settings?.badgeText || 'Offre Spéciale'}
          </span>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              if (onCtaClick) onCtaClick();
              else if (typeof window !== 'undefined') window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
            }}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer shrink-0"
          >
            {exts.sticky_atc_bar?.settings?.ctaText || 'Commander maintenant 🚀'}
          </button>
        </div>
      )}

      {/* Bouton Retour en Haut */}
      {isBackToTopEnabled && scrollPct > 20 && (
        <button
          type="button"
          onClick={() => {
            playTapBeep();
            if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="fixed bottom-36 lg:bottom-20 right-4 z-40 w-10 h-10 rounded-full bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 shadow-xl flex items-center justify-center text-sm cursor-pointer"
          title="Retour en haut"
        >
          ⬆️
        </button>
      )}

      {/* Bulle Aide & FAQ Rapide */}
      {isFaqHelpdeskEnabled && (
        <div className="fixed bottom-20 lg:bottom-5 left-4 z-40">
          {helpOpen && (
            <div className="mb-2 w-64 p-3.5 rounded-2xl bg-slate-900 border border-slate-700 text-white shadow-2xl text-xs space-y-1.5">
              <div className="flex items-center justify-between font-black">
                <span>❓ {exts.faq_floating_helpdesk?.settings?.title || 'Besoin d’aide ?'}</span>
                <button type="button" onClick={() => setHelpOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
              </div>
              <p className="text-slate-300 leading-relaxed">
                {exts.faq_floating_helpdesk?.settings?.answer ||
                  'Livraison express sous 24h-48h. Paiement sécurisé Wave, Orange Money ou à la livraison.'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setHelpOpen((v) => !v);
            }}
            className="px-3.5 py-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-xl cursor-pointer flex items-center gap-1.5"
          >
            <span>❓</span>
            <span>Aide</span>
          </button>
        </div>
      )}

      {/* Widget Roue Cadeau / Code Surprise */}
      {isSpinWheelEnabled && (
        <div className="fixed top-24 right-4 z-40">
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setWheelOpen(true);
            }}
            className="px-3.5 py-2 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 text-white font-black text-xs shadow-xl cursor-pointer animate-bounce"
          >
            {exts.spin_wheel_popup?.settings?.buttonLabel || '🎁 Gagner -15%'}
          </button>
          {wheelOpen && (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="w-full max-w-xs p-5 rounded-3xl bg-slate-900 border border-amber-500/40 text-center text-white space-y-3 shadow-2xl">
                <div className="text-4xl">🎡</div>
                <h4 className="text-base font-black">Tentez votre chance !</h4>
                {!wheelWon ? (
                  <button
                    type="button"
                    onClick={() => {
                      playValidationBeep();
                      setWheelWon(true);
                    }}
                    className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    Tourner la Roue 🎯
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs">
                    <p className="font-bold text-emerald-300">Bravo ! Code débloqué :</p>
                    <p className="text-lg font-black text-white mt-1">
                      {exts.spin_wheel_popup?.settings?.rewardCode || 'CHANCE15'}
                    </p>
                  </div>
                )}
                <button type="button" onClick={() => setWheelOpen(false)} className="text-xs text-slate-400 hover:text-white cursor-pointer">
                  Fermer
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Bannière Cookies & RGPD */}
      {isCookieEnabled && !cookiesAccepted && (
        <div className="fixed bottom-16 lg:bottom-4 left-4 right-4 sm:left-auto sm:max-w-md z-40 p-3.5 rounded-2xl bg-slate-950/95 border border-slate-700 text-white shadow-2xl flex items-center justify-between gap-3 text-xs">
          <p className="text-slate-300 text-[11px] leading-snug">
            🍪 {exts.cookie_consent_gdpr?.settings?.message ||
              'Nous utilisons des cookies essentiels pour améliorer votre expérience.'}
          </p>
          <button
            type="button"
            onClick={() => {
              playValidationBeep();
              setCookiesAccepted(true);
            }}
            className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-[11px] shrink-0 cursor-pointer"
          >
            {exts.cookie_consent_gdpr?.settings?.acceptText || 'Accepter'}
          </button>
        </div>
      )}

      {/* Kit Statut WhatsApp & Affiche 9:16 */}
      {isStatusShareEnabled && (
        <>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setStatusModalOpen(true);
            }}
            className="fixed bottom-52 lg:bottom-36 right-4 z-40 px-3 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-2xl flex items-center gap-1.5 cursor-pointer"
            title="Insérer ce site dans un Statut WhatsApp"
          >
            <span>📲</span>
            <span>Statut WA</span>
          </button>

          {statusModalOpen && (
            <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-emerald-500/40 p-5 text-white space-y-3.5 shadow-2xl">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black">📲 Kit Statut WhatsApp (9:16)</h4>
                  <button type="button" onClick={() => setStatusModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Téléchargez l’affiche 9:16 générée aux couleurs du site ou partagez directement le lien vers votre Statut WhatsApp :
                </p>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleNativeShareStatus}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    📲 Partager vers Statut WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadStatusPoster}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    🖼️ Télécharger Affiche 9:16 (.png)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const currentUrl = typeof window !== 'undefined' ? window.location.href : '';
                      const shareText = String(exts.whatsapp_status_share_kit?.settings?.shareText || '🔥 Découvrez notre site :');
                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(`${shareText} ${currentUrl}`);
                      }
                      playValidationBeep();
                      setStatusCopied(true);
                      setTimeout(() => setStatusCopied(false), 2000);
                    }}
                    className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer border border-slate-700"
                  >
                    {statusCopied ? '✓ Lien + Texte copiés !' : '🔗 Copier Lien + Texte Statut'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </>
  );
};

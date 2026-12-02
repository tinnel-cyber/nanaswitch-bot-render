import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  PhysicalFunnelConfig
} from '../../../types/physicalFunnel';
import { ScarcityUrgencyBlock } from '../../../components/cro/ScarcityUrgencyBlock';
import { TrustBadgesBlock } from '../../../components/cro/TrustBadgesBlock';
import { FlashLiveCtaButton } from '../../../components/cro/FlashLiveCtaButton';
import { FlashLiveButton } from '../../../components/flashLive/FlashLiveButton';
import { InlineGeoCheckoutBlock } from '../../../components/cro/InlineGeoCheckoutBlock';
import { LiveSaleToast } from '../../../components/cro/LiveSaleToast';
import { SocialProofToast } from '../../../components/cro/SocialProofToast';
import { useLiveSalePulse } from '../../../hooks/useLiveSalePulse';
import { UpsellOffer } from '../../ultimate-funnel/components/UpsellOffer';
import { DownsellOffer } from '../../ultimate-funnel/components/DownsellOffer';
import { FunnelSuccessView } from '../../ultimate-funnel/components/FunnelSuccessView';
import { formatCFA, playValidationBeep } from '../../../utils/audio';
import { ArrowRight, ShieldCheck, Check, HelpCircle, Award, BookOpen, Clock, Flame, Zap } from 'lucide-react';
import { FunnelStep, OmniFunnelOrder } from '../../../types/omniFunnel';
import { getFunnelBySlug } from '../../../services/omniFunnelService';
import { injectFunnelSeoMeta } from '../../../utils/seoMetaService';
import { resolveFunnelTheme, resolveBlockTheme, resolveBlockButton, alpha } from '../../../lib/funnelColorLibrary';
import { computeBlockContainerStyle, compileScopedCustomCss } from '../../../components/storeBuilder/funnelPixelEngine';
import { StatsCountersProBlock, TabsToggleProBlock, PopupOfferProBlock, IconFeatureBoxProBlock, AccordionProBlock, HtmlShortcodeProBlock, FunnelHeaderProBlock, FunnelFooterProBlock } from '../../../components/storeBuilder/FunnelProWidgets';
import { StoreExtensionsRuntime } from '../../../themes/blankCustom/StoreExtensionsRuntime';
import { PublicPhysicalFunnelView } from '../../ultimate-funnel/components/PublicPhysicalFunnelView';

const PublicModularTunnelView = React.lazy(() =>
  import('../../modular-funnel/components/PublicModularTunnelView').then((m) => ({ default: m.PublicModularTunnelView || m.default }))
);

interface PublicDealPageViewProps {
  slug: string;
  funnelType?: 'f' | 'c' | 't' | 'ultimate' | 'checkout' | 'modular' | string;
  onBackToStore?: () => void;
  className?: string;
}

export const PublicDealPageView: React.FC<PublicDealPageViewProps> = ({
  slug,
  funnelType,
  onBackToStore,
  className = ''
}) => {
  // Délégation exclusive vers le moteur CRO Caisse Express (Produits Physiques)
  if (funnelType === 'c' || funnelType === 'checkout' || funnelType === 'cro_express') {
    return (
      <PublicPhysicalFunnelView
        slug={slug}
        onBackToStore={onBackToStore}
        className={className}
      />
    );
  }

  // Délégation exclusive vers le moteur Modulaire 12 Blocs (Nana Studio 3.0 / Divi)
  if (funnelType === 't' || funnelType === 'modular' || funnelType === 'modular_funnel' || funnelType === 'nana_studio_3' || funnelType === 'divi') {
    return (
      <React.Suspense fallback={<div className="min-h-screen w-full bg-[#030610]" />}>
        <PublicModularTunnelView
          slug={slug}
          onBackToStore={onBackToStore}
          className={className}
        />
      </React.Suspense>
    );
  }

  const [funnel, setFunnel] = useState<PhysicalFunnelConfig | null>(null);
  const [funnelStep, setFunnelStep] = useState<FunnelStep>('CHECKOUT');
  const [activeOrder, setActiveOrder] = useState<OmniFunnelOrder | null>(null);
  const [activePublicPageId, setActivePublicPageId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'sales';
    const urlParams = new URLSearchParams(window.location.search);
    const qPage = urlParams.get('page');
    if (qPage) return qPage;
    const h = window.location.hash || '';
    if (h.startsWith('#page-')) return h.replace('#page-', '');
    return 'sales';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      const h = window.location.hash || '';
      if (h.startsWith('#page-')) {
        setActivePublicPageId(h.replace('#page-', ''));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // FOMO social proof toast
  const { currentNotification, isVisible: isFomoVisible, dismiss: dismissFomo } = useLiveSalePulse(funnel?.title || 'cet article');

  useEffect(() => {
    let isCancelled = false;

    const cleanSlug = (slug || '').toLowerCase().trim().replace(/^(?:[fct][\/-]|funnel-|tunnel-)/i, '').replace(/[^a-z0-9-]/g, '') || slug;
    const cacheKey = funnelType ? `nana_funnel_${funnelType}_${cleanSlug}` : `nana_funnel_${cleanSlug}`;

    const loadLocalFallback = () => {
      const saved = localStorage.getItem(cacheKey) ||
        localStorage.getItem(`nana_funnel_f-${cleanSlug}`) ||
        localStorage.getItem(`nana_funnel_f_${cleanSlug}`) ||
        localStorage.getItem(`nana_funnel_${cleanSlug}`) ||
        (cleanSlug.includes('ia') ? (localStorage.getItem('nana_funnel_f-ia-masterclass') || localStorage.getItem('nana_funnel_f_ia-masterclass') || localStorage.getItem('nana_funnel_ia-masterclass') || localStorage.getItem('nana_funnel_ia')) : null);

      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          const payload = parsed.template_data || parsed;
          const str = JSON.stringify(payload).toLowerCase();
          if (
            str.includes('montre') ||
            str.includes('chronographe') ||
            str.includes('523275335684') ||
            str.includes('pousbila telecom - offre exclusive')
          ) {
            localStorage.removeItem(cacheKey);
            localStorage.removeItem(`nana_funnel_f-${cleanSlug}`);
            localStorage.removeItem(`nana_funnel_f_${cleanSlug}`);
            localStorage.removeItem(`nana_funnel_${cleanSlug}`);
          } else if (payload && (payload.blocks || payload.steps || payload.title)) {
            setFunnel(payload);
          }
        } catch {}
      }
    };

    // Récupération Supabase PRIORITAIRE (Network-First) pour garantir une parité 1:1 inter-domaines (nanasore.com -> nsore.shop)
    getFunnelBySlug(cleanSlug, funnelType).then((remoteFunnel) => {
      if (isCancelled) return;
      if (remoteFunnel) {
        const payload = remoteFunnel.template_data || remoteFunnel;
        const str = JSON.stringify(payload).toLowerCase();
        if (!str.includes('montre') && !str.includes('523275335684')) {
          setFunnel(payload);
          try {
            localStorage.setItem(cacheKey, JSON.stringify(payload));
            localStorage.setItem(`nana_funnel_f-${cleanSlug}`, JSON.stringify(payload));
            localStorage.setItem(`nana_funnel_f_${cleanSlug}`, JSON.stringify(payload));
            localStorage.setItem(`nana_funnel_${cleanSlug}`, JSON.stringify(payload));
          } catch {}
          return;
        }
      }
      loadLocalFallback();
    }).catch((err) => {
      console.warn('[PublicDealPageView] Fallback cache local suite à erreur réseau:', err);
      if (!isCancelled) loadLocalFallback();
    });

    return () => {
      isCancelled = true;
    };
  }, [slug, funnelType]);

  // 3. Injection dynamique des balises <meta> Open Graph & Twitter Card pour réseaux sociaux
  useEffect(() => {
    if (!funnel) return;

    const heroBlock = funnel.blocks?.find(b => b.type === 'HERO_PRODUCT' || b.type === 'hero_live_masterclass' || b.type === 'hero');
    const heroProps = heroBlock?.props || heroBlock?.data || {};

    const cleanupMeta = injectFunnelSeoMeta({
      title: funnel.ogMetadata?.title || funnel.title || (funnel as any).funnelTitle || 'Tunnel de Vente Flash Live Shopping',
      description: funnel.ogMetadata?.description || (funnel as any).subtitle || 'Session interactive en direct avec offres flash et bonus VIP réservés aux participants.',
      imageUrl: funnel.ogMetadata?.imageUrl || heroProps?.imageUrl || heroProps?.image || (funnel as any).image || (funnel as any).ogImageUrl,
      url: typeof window !== 'undefined' ? window.location.href : undefined,
      type: 'product',
      price: funnel.ogMetadata?.priceAmount || (funnel as any).salePrice || 35000,
      currency: funnel.ogMetadata?.currency || 'FCFA',
      siteName: 'Nanasore Funnels'
    });

    return () => {
      cleanupMeta();
    };
  }, [funnel]);

  const normalizedFunnel = useMemo(() => {
    if (!funnel) return null;
    const title = funnel.title || (funnel as any).funnelTitle || (funnel as any).name || 'Tunnel de Vente Flash Live Shopping';
    const price = Number((funnel as any).salePrice) || Number((funnel as any).price) || 35000;
    const originalPrice = Number((funnel as any).originalPrice) || 25000;
    const imageUrl = (funnel as any).ogImageUrl || (funnel as any).image || (funnel as any).imageUrl || '';
    const description = (funnel as any).subtitle || (funnel as any).description || 'Session interactive en direct avec offres flash et bonus VIP réservés aux participants.';

    let blocks: any[] = [];
    const stepsMap = (funnel as any).steps;
    if (stepsMap && activePublicPageId && Array.isArray(stepsMap[activePublicPageId]) && stepsMap[activePublicPageId].length > 0) {
      blocks = stepsMap[activePublicPageId];
    } else if (Array.isArray(funnel.blocks) && funnel.blocks.length > 0) {
      blocks = funnel.blocks;
    } else if (stepsMap) {
      blocks = stepsMap.sales || stepsMap.masterclass || stepsMap['page-vente'] || stepsMap.optin || Object.values(stepsMap)[0] || [];
    }

    // Si le tunnel n'a pas encore de blocs enregistrés, génération dynamique du gabarit complet Ultimate Funnel
    if (!blocks || blocks.length <= 2) {
      blocks = [
        {
          id: 's-hero',
          type: 'hero_live_masterclass',
          title: 'Hero 3D Live & Masterclass',
          visible: true,
          data: {
            headline: title,
            subheadline: description,
            promoBadge: (funnel as any).promoBadge || (funnel as any).discountBadge || '-53% OFFRE LIMITÉE',
            instructorName: (funnel as any).instructorName || (funnel as any).category || 'Nsore • Live / Webinaire Haute Fréquence',
            buttonText: `Rejoindre le Programme • ${formatCFA(price)} 🚀`,
            price,
            originalPrice,
            image: imageUrl,
            btnBgColor: '#f59e0b'
          }
        },
        {
          id: 's-timer',
          type: 'countdown_timer',
          title: 'Minuteur Urgence Défilant (FOMO)',
          visible: true,
          data: {
            title: '🚨 CETTE OFFRE SPÉCIALE PREND FIN DANS :',
            initialHours: 18,
            initialMinutes: 30,
            initialSeconds: 45
          }
        },
        {
          id: 's-seats',
          type: 'seats_progress_bar',
          title: 'Jauge de Rareté des Places en Direct',
          visible: true,
          data: {
            text: 'Dernières places disponibles avant clôture définitive !',
            percentage: 84
          }
        },
        {
          id: 's-syllabus',
          type: 'syllabus_modules',
          title: 'Programme & Spécifications',
          visible: true,
          data: {
            headline: 'Le Programme & Spécifications Clés',
            subheadline: 'Tout ce qui est inclus dans cette offre d’exception :',
            modules: [
              { title: 'Autonomie Record 50 Heures & Charge Rapide', lessons: '3 min = 1h30 d\'écoute', duration: 'Inclus' },
              { title: 'Connexion Multipoint Bluetooth 5.2', lessons: 'Bascule fluide PC / Smartphone', duration: 'HD 5.2' },
              { title: 'Microphone Intégré avec Réduction de Bruit', lessons: 'Appels mains-libres cristallins', duration: 'Certifié' }
            ]
          }
        },
        {
          id: 's-bio',
          type: 'instructor_bio',
          title: 'Fiche Formateur & Distinctions',
          visible: true,
          data: {
            name: (funnel as any).instructorName || 'Nsore • Live Haute Fréquence',
            title: 'Expert Certifié • NaNa Store Pro',
            bio: 'Spécialiste de la vente directe et des offres exclusives en direct pour l’Afrique de l’Ouest.',
            avatar: (funnel as any).instructorAvatar || imageUrl,
            badges: ['Note Clients 4.9/5', 'Certifié NaNa Pro', 'Support Direct WhatsApp']
          }
        },
        {
          id: 's-cta',
          type: 'neon_pulse_cta',
          title: 'Bouton Géant Pulse Néon 3D',
          visible: true,
          data: {
            buttonText: `COMMANDER EN 1-CLIC (${formatCFA(price)}) 🚀`,
            subtext: '🔒 Garantie satisfait ou échangé • Règlement Wave & Orange Money'
          }
        },
        {
          id: 'block-checkout',
          type: 'INLINE_CHECKOUT',
          title: 'Caisse Sécurisée 1-Clic',
          visible: true,
          data: {
            productName: title,
            price,
            originalPrice
          }
        },
        {
          id: 's-faq',
          type: 'faq_webinar',
          title: 'FAQ Levée des Objections',
          visible: true,
          data: {
            headline: 'Questions Fréquentes sur la Commande',
            items: [
              { q: 'Comment s’effectue le règlement ?', a: 'Vous pouvez régler instantanément par Wave, Orange Money ou Moov Money en 1 clic.' },
              { q: 'Quels sont les délais de livraison ?', a: 'Livraison express sécurisée avec vérification de l\'article en main propre avant validation.' },
              { q: 'Le produit est-il garanti ?', a: 'Oui, bénéficiez de la garantie de conformité et du service client dédié NaNa.' }
            ]
          }
        },
        {
          id: 's-trust',
          type: 'trust_badges_edu',
          title: 'Sceaux Accréditation & Paiement Sécurisé',
          visible: true,
          data: {
            text: 'Plateforme certifiée • Transactions 100% sécurisées • Accréditation NaNa Pro',
            badges: ['Cryptage SSL 256-Bit', 'Paiement Wave Direct', 'Orange Money Agréé', 'Garantie Totale']
          }
        }
      ];
    }

    return {
      ...funnel,
      title,
      blocks
    };
  }, [funnel, slug, activePublicPageId]);

  const resolvedTheme = useMemo(() => resolveFunnelTheme(funnel || {}), [funnel]);
  const brandColor = resolvedTheme.primary;
  const accentColor = resolvedTheme.accent;
  const pageBgColor = resolvedTheme.bg;
  const fontFamily = (funnel as any)?.settings?.fontFamily || (funnel as any)?.fontFamily || 'Inter, sans-serif';

  useEffect(() => {
    if (pageBgColor && typeof document !== 'undefined') {
      const prev = document.body.style.backgroundColor;
      document.body.style.backgroundColor = pageBgColor;
      return () => {
        document.body.style.backgroundColor = prev;
      };
    }
  }, [pageBgColor]);

  if (!normalizedFunnel) {
    return (
      <div className="min-h-screen w-full bg-[#020617] text-slate-100 flex items-center justify-center p-4">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  const scrollToCheckout = () => {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('inline-checkout') || document.querySelector('[data-checkout-section]');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    } else if (typeof window !== 'undefined') {
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    }
  };

  const heroBlock = normalizedFunnel.blocks.find((b: any) => b.type === 'HERO_PRODUCT' || b.type === 'hero_live_masterclass' || b.type === 'hero') || normalizedFunnel.blocks[0];
  const heroProps = heroBlock?.props || heroBlock?.data || {};

  // Étape 2 : Post-Purchase OTO Upsell
  if (funnelStep === 'UPSELL' && activeOrder) {
    return (
      <UpsellOffer
        order={activeOrder}
        onAcceptUpsell={(updatedOrder) => {
          setActiveOrder(updatedOrder);
          setFunnelStep('SUCCESS');
        }}
        onDeclineUpsell={() => {
          setFunnelStep('DOWNSELL');
        }}
      />
    );
  }

  // Étape 3 : Post-Purchase Downsell
  if (funnelStep === 'DOWNSELL' && activeOrder) {
    return (
      <DownsellOffer
        order={activeOrder}
        onAcceptDownsell={(updatedOrder) => {
          setActiveOrder(updatedOrder);
          setFunnelStep('SUCCESS');
        }}
        onDeclineDownsell={() => {
          setFunnelStep('SUCCESS');
        }}
      />
    );
  }

  // Étape 4 : Confirmation Finale
  if (funnelStep === 'SUCCESS' && activeOrder) {
    return <FunnelSuccessView order={activeOrder} />;
  }

  // Auto-délégation : Si les données chargées indiquent un tunnel Modulaire (12 Blocs Nana Studio 3.0)
  const isUltimateStudio = funnel && (funnel.funnelType === 'ultimate' || (funnel as any).funnelStudio === 'ultimate_studio');
  if (funnel && !isUltimateStudio && (funnel.funnelType === 'modular' || (funnel as any).funnelStudio === 'nana_studio_3' || (funnel as any).linkPrefix === 't' || (Array.isArray((funnel as any).pages) && (funnel as any).pages.length > 0))) {
    return (
      <React.Suspense fallback={<div className="min-h-screen w-full bg-[#030610]" />}>
        <PublicModularTunnelView
          slug={slug}
          onBackToStore={onBackToStore}
          className={className}
        />
      </React.Suspense>
    );
  }

  const publicPagesList: Array<{ id: string; name: string; isCustom?: boolean }> = Array.isArray((funnel as any)?.pages)
    ? (funnel as any).pages
    : [];
  const hasPublicCustomPages = publicPagesList.some((p) => p.isCustom);

  return (
    <div
      style={{
        background: resolvedTheme.pageGradient || pageBgColor,
        backgroundColor: pageBgColor,
        color: resolvedTheme.text,
        fontFamily
      }}
      className={`min-h-screen w-full flex flex-col font-sans overflow-x-hidden ${className}`}
    >
      <StoreExtensionsRuntime
        installedExtensions={(funnel as any)?.installedExtensions || (funnel as any)?.settings?.installedExtensions || {}}
        whatsappPhone={(funnel as any)?.merchantWhatsapp || (funnel as any)?.settings?.merchantWhatsapp || ''}
        isPublicView={true}
        onCtaClick={scrollToCheckout}
      />

      {/* Barre de navigation Multi-Pages (affichée si le site contient des pages personnalisées) */}
      {hasPublicCustomPages && (
        <nav
          aria-label="Navigation des pages du site"
          className="sticky top-0 z-50 w-full px-4 py-2 bg-slate-950/85 backdrop-blur-md border-b border-white/10 flex items-center justify-center gap-2 flex-wrap"
        >
          {publicPagesList.map((p) => {
            const isActive = activePublicPageId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setActivePublicPageId(p.id);
                  if (typeof window !== 'undefined') {
                    window.location.hash = `page-${p.id}`;
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }
                }}
                style={isActive ? { backgroundColor: brandColor, color: resolvedTheme.onPrimary } : undefined}
                className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                  isActive ? 'shadow-md' : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {p.name}
              </button>
            );
          })}
        </nav>
      )}

      {/* Barre d'Annonce Flash Supérieure (Affichée uniquement si configurée) */}
      {Boolean(normalizedFunnel.announcementBar || (normalizedFunnel as any).topBannerText) && (
        <div
          className="sticky top-0 z-40 backdrop-blur-md border-b px-3 py-2 text-center text-xs font-black flex items-center justify-center gap-2"
          style={{
            background: resolvedTheme.ctaGradient,
            backgroundColor: brandColor,
            color: resolvedTheme.onPrimary,
            borderColor: alpha(brandColor, 0.35)
          }}
        >
          <span className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: resolvedTheme.onPrimary }} />
          <span>{normalizedFunnel.announcementBar || (normalizedFunnel as any).topBannerText}</span>
        </div>
      )}

      {/* Conteneur de Page Haute Vitesse 60 FPS */}
      <main className="flex-1 max-w-2xl w-full mx-auto p-4 sm:p-6 space-y-6 pb-20">
        {normalizedFunnel.blocks.filter((b: any) => b.visible !== false).map((block: any) => {
          const blockProps = block.props || block.data || {};
          const blockBg = blockProps.bgColor && blockProps.bgColor !== 'transparent' ? blockProps.bgColor : undefined;
          const blk = resolveBlockTheme(blockProps, resolvedTheme);
          const blkPrimary = blk.primaryText;
          const blkAccent = blk.accentText;
          const isHero = block.type === 'HERO_PRODUCT' || block.type === 'hero' || block.type === 'hero_live_masterclass' || block.type === 'hero_3d_product' || block.type === 'hero_vsl';
          const isScarcity = block.type === 'SCARCITY_URGENCY' || block.type === 'urgency';
          const isCountdownTimer = block.type === 'countdown_timer';
          const isSeatsBar = block.type === 'seats_progress_bar';
          const isFlashLive = block.type === 'FLASH_LIVE_CTA' || block.type === 'live';
          const isBenefits = block.type === 'BENEFITS_LIST' || block.type === 'benefits' || block.type === 'features';
          const isSyllabus = block.type === 'syllabus_modules';
          const isInstructor = block.type === 'instructor_bio';
          const isFaq = block.type === 'faq_webinar' || block.type === 'faq';
          const isCtaButton = block.type === 'neon_pulse_cta' || block.type === 'dual_action_cta';
          const isTrustBadges = block.type === 'TRUST_BADGES' || block.type === 'badges' || block.type === 'trust_badges_edu';
          const isCheckout = block.type === 'INLINE_CHECKOUT' || block.type === 'checkout' || block.type === 'checkout_1click_course' || block.type === 'pricing_checkout_cta';
          const isGridRow = block.type === 'grid_row_container';
          const pxStyle = blockProps.pixelStyle || {};
          const visClass =
            pxStyle.hideOnMobile && pxStyle.hideOnDesktop
              ? 'hidden'
              : pxStyle.hideOnMobile
                ? 'hidden md:block'
                : pxStyle.hideOnDesktop
                  ? 'block md:hidden'
                  : '';
          const computedPxCss = computeBlockContainerStyle(pxStyle, 'desktop');

          const renderBlockInner = () => {
            if (block.type === 'atomic_heading') {
              const Tag = (['h1', 'h2', 'h3', 'h4'].includes(blockProps.tag) ? blockProps.tag : 'h2') as any;
              const defaultSize =
                Tag === 'h1' ? 'text-3xl sm:text-5xl' : Tag === 'h3' ? 'text-xl sm:text-2xl' : Tag === 'h4' ? 'text-lg' : 'text-2xl sm:text-4xl';
              return <Tag className={`${defaultSize} font-black tracking-tight`} style={{ color: blk.text }}>{blockProps.headline || ''}</Tag>;
            }
            if (block.type === 'atomic_text') {
              return <p className="text-sm sm:text-base leading-relaxed opacity-90" style={{ color: blk.text }}>{blockProps.subheadline || ''}</p>;
            }
            if (block.type === 'atomic_image') {
              return (
                <figure className="space-y-2 flex flex-col items-center">
                  {blockProps.image && (
                    <img src={blockProps.image} alt={blockProps.caption || ''} className="w-full max-h-[460px] object-cover rounded-2xl shadow-lg" />
                  )}
                  {blockProps.caption && <figcaption className="text-xs opacity-75 text-center" style={{ color: blk.text }}>{blockProps.caption}</figcaption>}
                </figure>
              );
            }
            if (block.type === 'atomic_spacer') {
              const h = typeof blockProps.heightPx === 'number' ? blockProps.heightPx : 40;
              return (
                <div className="w-full flex items-center justify-center" style={{ height: `${h}px` }}>
                  {blockProps.showDivider && <div className="w-full border-t border-current opacity-20" />}
                </div>
              );
            }
            if (block.type === 'pricing_table_pro') {
              const plans = Array.isArray(blockProps.plans) ? blockProps.plans : [];
              const planBtn = resolveBlockButton(blockProps, resolvedTheme);
              return (
                <section className="space-y-5">
                  {blockProps.headline && <h3 className="text-2xl font-black text-center" style={{ color: blk.text }}>{blockProps.headline}</h3>}
                  <div className={`grid grid-cols-1 ${plans.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
                    {plans.map((plan: any, idx: number) => (
                      <div
                        key={plan.id || idx}
                        className={`p-5 rounded-3xl border flex flex-col justify-between gap-4 ${plan.highlighted ? 'ring-2 ring-amber-400 shadow-2xl' : ''}`}
                        style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: plan.highlighted ? '#F59E0B' : blk.border, color: blk.text }}
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="text-base font-black">{plan.name}</h4>
                            {plan.badge && <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black uppercase">{plan.badge}</span>}
                          </div>
                          <div className="text-2xl font-black" style={{ color: blkPrimary }}>{formatCFA(plan.price || 0)}</div>
                          <ul className="space-y-1.5 pt-1">
                            {(plan.features || []).map((f: string, fIdx: number) => (
                              <li key={fIdx} className="flex items-center gap-2 text-xs">
                                <Check className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <button
                          type="button"
                          onClick={scrollToCheckout}
                          className="w-full py-2.5 px-4 rounded-xl font-black text-xs cursor-pointer transition hover:opacity-90"
                          style={{ background: planBtn.gradient || planBtn.bg, color: planBtn.text }}
                        >
                          {plan.buttonText || 'Choisir cette offre'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }
            if (block.type === 'testimonials_grid_pro') {
              const items = Array.isArray(blockProps.items) ? blockProps.items : [];
              return (
                <section className="space-y-4">
                  {blockProps.headline && <h3 className="text-2xl font-black text-center" style={{ color: blk.text }}>{blockProps.headline}</h3>}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {items.map((item: any, idx: number) => (
                      <div key={item.id || idx} className="p-4 rounded-2xl border space-y-2" style={{ backgroundColor: blk.cardBg, borderColor: blk.border, color: blk.text }}>
                        <div className="text-amber-400 text-xs tracking-widest">★★★★★</div>
                        <p className="text-xs sm:text-sm italic opacity-90">&ldquo;{item.quote}&rdquo;</p>
                        <div className="text-xs font-bold" style={{ color: blkPrimary }}>{item.name} {item.city ? `• ${item.city}` : ''}</div>
                      </div>
                    ))}
                  </div>
                </section>
              );
            }
            if (block.type === 'stats_counters_pro') {
              return (
                <StatsCountersProBlock
                  headline={blockProps.headline}
                  stats={blockProps.stats}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                />
              );
            }
            if (block.type === 'tabs_toggle_pro') {
              return (
                <TabsToggleProBlock
                  headline={blockProps.headline}
                  tabs={blockProps.tabs}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                />
              );
            }
            if (block.type === 'popup_offer_pro') {
              return (
                <PopupOfferProBlock
                  badgeText={blockProps.badgeText}
                  headline={blockProps.headline}
                  subheadline={blockProps.subheadline}
                  promoCode={blockProps.promoCode}
                  ctaText={blockProps.ctaText}
                  triggerButtonText={blockProps.triggerButtonText}
                  triggerMode={blockProps.triggerMode}
                  delaySeconds={blockProps.delaySeconds}
                  isBuilderMode={false}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                  onCtaClick={scrollToCheckout}
                />
              );
            }
            if (block.type === 'icon_feature_box_pro') {
              return (
                <IconFeatureBoxProBlock
                  icon={blockProps.icon}
                  headline={blockProps.headline}
                  subheadline={blockProps.subheadline}
                  layout={blockProps.layout}
                  iconColor={blockProps.iconColor}
                  iconBgColor={blockProps.iconBgColor}
                  titleColor={blockProps.titleColor}
                  cardBgColor={blockProps.cardBgColor}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                />
              );
            }
            if (block.type === 'accordion_pro') {
              return (
                <AccordionProBlock
                  headline={blockProps.headline}
                  allowMultiple={blockProps.allowMultiple}
                  items={blockProps.items}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                />
              );
            }
            if (block.type === 'html_shortcode_pro') {
              return (
                <HtmlShortcodeProBlock
                  htmlCode={blockProps.htmlCode}
                  funnelTitle={normalizedFunnel.title}
                  salePrice={formatCFA(heroProps.price || (normalizedFunnel as any).salePrice || 35000)}
                  textColor={blk.text}
                />
              );
            }
            if (block.type === 'funnel_header_pro') {
              return (
                <FunnelHeaderProBlock
                  brandName={blockProps.brandName || normalizedFunnel.title}
                  logoUrl={blockProps.logoUrl}
                  links={blockProps.links}
                  ctaText={blockProps.ctaText}
                  sticky={blockProps.sticky}
                  onCtaClick={scrollToCheckout}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                />
              );
            }
            if (block.type === 'funnel_footer_pro') {
              return (
                <FunnelFooterProBlock
                  brandName={blockProps.brandName || normalizedFunnel.title}
                  description={blockProps.description}
                  links={blockProps.links}
                  contactEmail={blockProps.contactEmail}
                  whatsappNumber={blockProps.whatsappNumber}
                  copyrightText={blockProps.copyrightText}
                  textColor={blk.text}
                  accentColor={blkPrimary}
                  surfaceColor={blk.cardBg}
                  borderColor={blk.border}
                />
              );
            }

          if (isGridRow) {
            const colsCount = Number(blockProps.columnsCount) || 2;
            const gapPx = typeof blockProps.gapPx === 'number' ? blockProps.gapPx : 20;
            const cells = Array.isArray(blockProps.cells) ? blockProps.cells.slice(0, colsCount) : [];
            const gridColsClass =
              colsCount === 1
                ? 'grid-cols-1'
                : colsCount === 3
                  ? 'grid-cols-1 md:grid-cols-3'
                  : colsCount === 4
                    ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                    : 'grid-cols-1 md:grid-cols-2';
            const rowBtn = resolveBlockButton(blockProps, resolvedTheme);
            return (
              <section
                key={block.id}
                className={`p-5 sm:p-7 rounded-3xl border space-y-4 ${visClass}`}
                style={{
                  background: blk.moduleGradient,
                  backgroundColor: blk.cardBg,
                  borderColor: blk.border,
                  color: blk.text,
                  ...computedPxCss,
                }}
              >
                {blockProps.headline && (
                  <h3 className="text-xl sm:text-2xl font-black text-center">{blockProps.headline}</h3>
                )}
                <div className={`grid ${gridColsClass}`} style={{ gap: `${gapPx}px` }}>
                  {cells.map((cell: any, idx: number) => (
                    <div
                      key={cell.id || idx}
                      className="p-5 rounded-2xl border flex flex-col justify-between gap-3"
                      style={{ backgroundColor: blk.cardBg, borderColor: blk.border }}
                    >
                      {cell.imageUrl && (
                        <img src={cell.imageUrl} alt={cell.title || ''} className="w-full h-44 object-cover rounded-xl" />
                      )}
                      <div className="space-y-1.5">
                        {cell.title && <h4 className="text-base font-extrabold">{cell.title}</h4>}
                        {cell.text && <p className="text-xs leading-relaxed opacity-85">{cell.text}</p>}
                      </div>
                      {cell.buttonText && (
                        <button
                          type="button"
                          onClick={scrollToCheckout}
                          className="w-full py-2.5 px-4 rounded-xl font-bold text-xs cursor-pointer transition hover:opacity-90"
                          style={{ background: rowBtn.gradient || rowBtn.bg, color: rowBtn.text }}
                        >
                          {cell.buttonText}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          }

          if (isHero) {
            const badge = blockProps.promoBadge || blockProps.badgeText || blockProps.badge;
            const headline = blockProps.headline || blockProps.title || normalizedFunnel.title;
            const subheadline = blockProps.subheadline || blockProps.subtitle || (normalizedFunnel as any).subtitle;
            const instructorTag = blockProps.instructorName || blockProps.tag;
            const img = blockProps.image || blockProps.imageUrl || (normalizedFunnel as any).ogImageUrl || (normalizedFunnel as any).image;
            const price = Number(blockProps.price) || Number((normalizedFunnel as any).salePrice) || 35000;
            const origPrice = Number(blockProps.originalPrice) || Number((normalizedFunnel as any).originalPrice);
            const buttonText = blockProps.buttonText || blockProps.ctaText || `Rejoindre le Programme • ${formatCFA(price)} 🚀`;
            const heroBtn = resolveBlockButton(blockProps, resolvedTheme);
            const btnBg = heroBtn.bg;
            const btnText = heroBtn.text;

            return (
              <section
                key={block.id}
                className="p-5 sm:p-7 rounded-3xl border space-y-4 shadow-xl flex flex-col items-center text-center transition-all"
                style={{
                  background: blk.moduleGradient,
                  backgroundColor: blk.cardBg,
                  borderColor: blk.border,
                  color: blk.text
                }}
              >
                {badge && (
                  <div
                    style={{ backgroundColor: alpha(brandColor, 0.14), borderColor: alpha(brandColor, 0.35), color: blkPrimary }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase border"
                  >
                    <Award className="w-3.5 h-3.5" style={{ color: blkPrimary }} />
                    <span>{badge}</span>
                  </div>
                )}

                <h1 className="text-xl sm:text-3xl font-black leading-tight tracking-tight max-w-2xl" style={{ color: blk.text }}>
                  {headline}
                </h1>

                {subheadline && (
                  <p className="text-xs sm:text-sm font-medium max-w-xl leading-relaxed" style={{ color: blk.bodyText }}>
                    {subheadline}
                  </p>
                )}

                {instructorTag && (
                  <div
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-bold"
                    style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: blk.text }}
                  >
                    <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: blkPrimary }} />
                    <span>{instructorTag}</span>
                    {blockProps.instructorRole && (
                      <span className="text-[10px]" style={{ color: blk.mutedText }}>• {blockProps.instructorRole}</span>
                    )}
                  </div>
                )}

                {/* Image Showcase Standard CRO avec Animation Flottante 3D */}
                {img && (
                  <div className="my-3 relative w-full max-w-md mx-auto">
                    <motion.div
                      animate={{
                        y: [0, -8, 0],
                        rotate: [0, 0.6, -0.6, 0]
                      }}
                      transition={{
                        duration: 4,
                        repeat: Infinity,
                        ease: 'easeInOut'
                      }}
                      className="rounded-2xl overflow-hidden aspect-video border shadow-2xl flex items-center justify-center pointer-events-none"
                      style={{ backgroundColor: blk.surface, borderColor: alpha(brandColor, 0.35) }}
                    >
                      <img
                        src={img}
                        alt={headline}
                        className="w-full h-full object-cover"
                      />
                    </motion.div>
                  </div>
                )}

                <div className="flex items-baseline justify-center gap-3 pt-2">
                  <span className="text-3xl sm:text-4xl font-black font-mono" style={{ color: blkPrimary }}>
                    {formatCFA(price)}
                  </span>
                  {origPrice && origPrice > 0 && (
                    <span className="text-sm sm:text-base line-through font-mono" style={{ color: blk.mutedText }}>
                      {formatCFA(origPrice)}
                    </span>
                  )}
                  {(blockProps.discountBadge || blockProps.discount) && (
                    <span
                      style={{ backgroundColor: alpha(brandColor, 0.15), color: blkPrimary, borderColor: alpha(brandColor, 0.35) }}
                      className="px-2.5 py-0.5 rounded-md text-xs font-black border"
                    >
                      {blockProps.discountBadge || blockProps.discount}
                    </span>
                  )}
                </div>

                <div className="w-full max-w-md pt-2">
                  <a
                    href="#inline-checkout"
                    className="w-full py-4 px-6 hover:brightness-110 active:scale-98 font-black text-sm rounded-2xl shadow-xl flex items-center justify-center gap-2 cursor-pointer transition"
                    style={{
                      background: heroBtn.gradient,
                      backgroundColor: btnBg,
                      color: btnText,
                      boxShadow: `0 10px 30px -5px ${alpha(btnBg, 0.45)}`
                    }}
                  >
                    <span>{buttonText}</span>
                    <ArrowRight className="w-4 h-4" style={{ color: btnText }} />
                  </a>
                </div>
              </section>
            );
          }

          if (isCountdownTimer) {
            return (
              <div
                key={block.id}
                className="p-4 rounded-2xl border text-center max-w-md mx-auto w-full space-y-2 shadow-lg"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
              >
                <div className="text-[11px] font-black tracking-wider flex items-center justify-center gap-1.5" style={{ color: blkPrimary }}>
                  <Clock className="w-3.5 h-3.5" />
                  <span>{blockProps.title || '🚨 CETTE OFFRE SPÉCIALE PREND FIN DANS :'}</span>
                </div>
                <div className="flex items-center justify-center gap-3 font-mono font-black text-lg" style={{ color: blk.text }}>
                  <div className="border px-3 py-1.5 rounded-xl" style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: blk.text }}>
                    {String(blockProps.initialHours || 18).padStart(2, '0')}<span className="text-[10px] block font-sans" style={{ color: blk.mutedText }}>HEURES</span>
                  </div>
                  <span style={{ color: blk.text }}>:</span>
                  <div style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: blkPrimary }} className="border px-3 py-1.5 rounded-xl">
                    {String(blockProps.initialMinutes || 30).padStart(2, '0')}<span className="text-[10px] block font-sans" style={{ color: blk.mutedText }}>MINUTES</span>
                  </div>
                  <span style={{ color: blk.text }}>:</span>
                  <div className="border px-3 py-1.5 rounded-xl" style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: blkPrimary }}>
                    {String(blockProps.initialSeconds || 45).padStart(2, '0')}<span className="text-[10px] block font-sans" style={{ color: blk.mutedText }}>SECONDES</span>
                  </div>
                </div>
              </div>
            );
          }

          if (isSeatsBar) {
            return (
              <div
                key={block.id}
                className="p-3.5 rounded-2xl border max-w-md mx-auto w-full space-y-2 shadow-lg"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5" style={{ color: blkPrimary }}>
                    <Flame className="w-3.5 h-3.5" />
                    <span>{blockProps.text || 'Dernières places disponibles avant clôture définitive !'}</span>
                  </span>
                  <span className="font-mono" style={{ color: blk.mutedText }}>{blockProps.percentage || 84}% Réservé</span>
                </div>
                <div className="h-2.5 w-full rounded-full overflow-hidden p-0.5 border" style={{ backgroundColor: blk.inputBg, borderColor: blk.border }}>
                  <div className="h-full rounded-full transition-all" style={{ background: resolvedTheme.ctaGradient, width: `${blockProps.percentage || 84}%` }} />
                </div>
              </div>
            );
          }

          if (isSyllabus) {
            return (
              <div
                key={block.id}
                style={{ backgroundColor: blockBg }}
                className={`space-y-4 py-2 text-left max-w-2xl mx-auto w-full ${blockBg ? 'p-4 rounded-3xl' : ''}`}
              >
                <div className="text-center">
                  <h3 className="text-base font-black" style={{ color: blk.text }}>{blockProps.headline || 'Le Programme Structuré pour Réussir'}</h3>
                  {blockProps.subheadline && <p className="text-xs mt-1" style={{ color: blk.mutedText }}>{blockProps.subheadline}</p>}
                </div>
                <div className="space-y-2.5 max-w-2xl mx-auto">
                  {(blockProps.modules || []).map((m: any, i: number) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-2xl border flex items-center justify-between shadow-lg"
                      style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0" style={{ backgroundColor: alpha(brandColor, 0.15), color: blkPrimary }}>
                          0{i + 1}
                        </div>
                        <div>
                          <h5 className="text-xs font-bold" style={{ color: blk.text }}>{m.title}</h5>
                          <span className="text-[10px]" style={{ color: blk.mutedText }}>{m.lessons}</span>
                        </div>
                      </div>
                      {m.duration && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded-md shrink-0 font-bold" style={{ color: blkAccent, backgroundColor: alpha(accentColor, 0.14) }}>
                          {m.duration}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (isInstructor) {
            return (
              <div
                key={block.id}
                className="p-5 rounded-3xl border max-w-2xl mx-auto flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left w-full shadow-lg"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
              >
                {blockProps.avatar && (
                  <img src={blockProps.avatar} alt={blockProps.name} className="w-16 h-16 rounded-2xl object-cover shrink-0 border" style={{ borderColor: alpha(brandColor, 0.4) }} />
                )}
                <div className="space-y-1">
                  <h4 className="text-sm font-black" style={{ color: blk.text }}>{blockProps.name || 'Instructeur'}</h4>
                  <p className="text-xs font-bold" style={{ color: blkPrimary }}>{blockProps.title || 'Expert Agréé • NaNa Pro'}</p>
                  <p className="text-xs leading-relaxed" style={{ color: blk.bodyText }}>{blockProps.bio}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1 justify-center sm:justify-start">
                    {(blockProps.badges || ['Note 4.9/5', 'Certifié Pro', 'Support WhatsApp']).map((b: string, idx: number) => (
                      <span
                        key={idx}
                        className="text-[10px] font-bold px-2 py-0.5 rounded-lg border"
                        style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: blk.bodyText }}
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          if (isFaq) {
            return (
              <div
                key={block.id}
                style={{ backgroundColor: blockBg }}
                className={`space-y-3 py-2 max-w-2xl mx-auto text-left w-full ${blockBg ? 'p-4 rounded-3xl' : ''}`}
              >
                <h4 className="text-sm font-black text-center mb-3" style={{ color: blk.text }}>{blockProps.headline || 'Questions Fréquentes'}</h4>
                {(blockProps.items || []).map((item: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl border space-y-1 shadow-lg"
                    style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
                  >
                    <h5 className="text-xs font-bold flex items-center gap-2" style={{ color: blk.text }}>
                      <span style={{ color: blkPrimary }} className="font-black">Q :</span> {item.q || item.question}
                    </h5>
                    <p className="text-xs pl-4" style={{ color: blk.mutedText }}>{item.a || item.answer}</p>
                  </div>
                ))}
              </div>
            );
          }

          if (isCtaButton) {
            const ctaBtn = resolveBlockButton(blockProps, resolvedTheme);
            const btnBg = ctaBtn.bg;
            const btnText = ctaBtn.text;
            return (
              <div
                key={block.id}
                style={{ backgroundColor: blockBg }}
                className={`text-center py-4 space-y-2 max-w-md mx-auto w-full ${blockBg ? 'p-4 rounded-3xl' : ''}`}
              >
                <a
                  href="#inline-checkout"
                  className="w-full py-4 px-6 rounded-2xl font-black text-xs sm:text-sm tracking-wide shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer flex items-center justify-center gap-2"
                  style={{
                    background: ctaBtn.gradient,
                    backgroundColor: btnBg,
                    color: btnText,
                    boxShadow: (blockProps.customBtnColor && blockProps.glowColor) ? `0 0 35px ${blockProps.glowColor}` : `0 0 30px ${alpha(btnBg, 0.45)}`
                  }}
                >
                  <span>{blockProps.buttonText || blockProps.primaryText || 'VALIDER MON ACCÈS EN 1-CLIC 🚀'}</span>
                  <Zap className="w-4 h-4" style={{ color: btnText }} />
                </a>
                {blockProps.subtext && <p className="text-[10.5px] font-medium" style={{ color: blk.mutedText }}>{blockProps.subtext}</p>}
              </div>
            );
          }

          if (isScarcity) {
            return (
              <ScarcityUrgencyBlock
                key={block.id}
                totalStock={blockProps.totalStock || 30}
                remainingStock={blockProps.remainingStock || blockProps.stockRemaining || 5}
                hoursLeft={blockProps.hoursLeft || 3}
                urgencyText={blockProps.urgencyText || blockProps.urgencyHeadline || 'Offre limitée'}
              />
            );
          }

          if (isFlashLive) {
            return (
              <div
                key={block.id}
                className="p-4 rounded-3xl border space-y-2.5 shadow-xl"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-rose-500 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    <span>{blockProps.badgeText || 'VENDEUR CONNECTÉ EN DIRECT'}</span>
                  </span>
                  <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    Live HD 5 min
                  </span>
                </div>
                <FlashLiveButton
                  product={{
                    id: (normalizedFunnel as any).productId || normalizedFunnel.id,
                    name: normalizedFunnel.title,
                    price: heroProps.price || (normalizedFunnel as any).salePrice || 35000,
                    image: heroProps.imageUrl || (normalizedFunnel as any).ogImageUrl || (normalizedFunnel as any).image
                  }}
                  className="w-full"
                />
                <p className="text-[10.5px] text-center" style={{ color: blk.mutedText }}>
                  Présentation vidéo privée instantanée sans engagement • Vérifiez l'article physique avant de payer
                </p>
              </div>
            );
          }

          if (isBenefits) {
            const bullets = blockProps.bullets || blockProps.items || [
              { title: 'Qualité Supérieure Certifiée', desc: 'Matériaux nobles garantis contre l\'usure.' },
              { title: 'Livraison Express Sécurisée', desc: 'Reçu en main propre avant de régler.' },
              { title: 'Garantie Totale NaNa', desc: 'Échange immédiat en cas de défaut.' }
            ];

            return (
              <div
                key={block.id}
                className="p-4 sm:p-5 rounded-3xl border space-y-3 shadow-lg"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
              >
                <h3 className="text-sm font-black" style={{ color: blk.text }}>{blockProps.headline || blockProps.sectionTitle || 'Avantages Clés :'}</h3>
                <div className="space-y-2">
                  {bullets.map((b: any, idx: number) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2.5 p-2.5 rounded-xl border"
                      style={{ backgroundColor: blk.inputBg, borderColor: blk.border }}
                    >
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs font-bold" style={{ color: blk.text }}>{b.title || b.headline || b.name}</p>
                        <p className="text-[11px]" style={{ color: blk.mutedText }}>{b.desc || b.description || b.subtitle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (isTrustBadges) {
            if (block.type === 'trust_badges_edu') {
              return (
                <div key={block.id} className="py-2 text-center space-y-2 max-w-2xl mx-auto w-full">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {(blockProps.badges || ['Cryptage SSL 256-Bit', 'Paiement Wave Direct', 'Orange Money Agréé', 'Garantie Totale']).map((badge: string, i: number) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-bold"
                        style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border, color: blk.bodyText }}
                      >
                        <ShieldCheck className="w-3 h-3 text-emerald-500" />
                        <span>{badge}</span>
                      </span>
                    ))}
                  </div>
                  {blockProps.text && <p className="text-[10px]" style={{ color: blk.mutedText }}>{blockProps.text}</p>}
                </div>
              );
            }
            return <TrustBadgesBlock key={block.id} badges={blockProps.badges} />;
          }

          if (isCheckout) {
            return (
              <div id="inline-checkout" key={block.id} className="scroll-mt-6">
                <InlineGeoCheckoutBlock
                  productName={normalizedFunnel.title}
                  price={heroProps.price || (normalizedFunnel as any).salePrice || 35000}
                  originalPrice={heroProps.originalPrice || (normalizedFunnel as any).originalPrice}
                  brandColor={brandColor}
                  onPaymentCompleted={(txData) => {
                    playValidationBeep();
                    const fakeOrder: OmniFunnelOrder = {
                      orderId: txData.transactionId || `ord_${Date.now()}`,
                      status: 'PROCESSING',
                      itemType: 'physical',
                      primaryProduct: {
                        id: (normalizedFunnel as any).productId || normalizedFunnel.id,
                        name: normalizedFunnel.title,
                        price: heroProps.price || (normalizedFunnel as any).salePrice || 35000,
                        imageUrl: heroProps.imageUrl || (normalizedFunnel as any).ogImageUrl,
                        itemType: 'physical'
                      },
                      customer: {
                        fullName: txData.customerName,
                        phoneNumber: txData.phoneNumber
                      },
                      payment: {
                        provider: txData.provider,
                        transactionId: txData.transactionId,
                        primaryAmount: heroProps.price || (normalizedFunnel as any).salePrice || 35000,
                        bumpAmount: txData.orderBumpAccepted ? 1000 : 0,
                        shippingAmount: txData.delivery?.price || 1500,
                        upsellAmount: 0,
                        downsellAmount: 0,
                        grandTotal: txData.totalAmount,
                        currency: 'FCFA',
                        paidAt: Date.now()
                      },
                      utm: {},
                      createdAt: Date.now(),
                      updatedAt: Date.now()
                    };

                    setActiveOrder(fakeOrder);
                    // Déclenchement immédiat de l'étape Post-Purchase OTO !
                    setFunnelStep('UPSELL');
                  }}
                />
              </div>
            );
          }

            return null;
          };

          const inner = renderBlockInner();
          if (!inner) return null;
          const scopedCss = compileScopedCustomCss(
            `[data-funnel-block-id="${block.id}"]`,
            pxStyle.customCss || blockProps.customCss
          );
          return (
            <div key={block.id} data-funnel-block-id={block.id} className={visClass} style={computedPxCss}>
              {scopedCss && <style>{scopedCss}</style>}
              {inner}
            </div>
          );
        })}
      </main>

      {/* FOMO Live Sale Toast connecté à Firestore (Preuve Sociale Réelle TrustPulse) */}
      <SocialProofToast
        funnelId={funnel?.id || slug}
        storeId={funnel?.storeId}
        productNameFallback={funnel?.title || 'cet article'}
      />
    </div>
  );
};

export default PublicDealPageView;

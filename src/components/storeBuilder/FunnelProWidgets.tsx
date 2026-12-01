import React, { useState } from 'react';

interface StatsCountersProProps {
  headline?: string;
  stats?: Array<{ id?: string; value?: string; label?: string; percent?: number }>;
  textColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  borderColor?: string;
}

export const StatsCountersProBlock: React.FC<StatsCountersProProps> = ({
  headline,
  stats = [],
  textColor = '#FFFFFF',
  accentColor = '#F59E0B',
  surfaceColor = 'rgba(15, 23, 42, 0.5)',
  borderColor = 'rgba(148, 163, 184, 0.25)',
}) => {
  return (
    <div className="space-y-5">
      {headline && (
        <h3 className="text-xl sm:text-2xl font-black text-center" style={{ color: textColor }}>
          {headline}
        </h3>
      )}
      <div className={`grid grid-cols-1 ${stats.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4`}>
        {stats.map((st, idx) => {
          const pct = Math.min(100, Math.max(0, Number(st.percent ?? 85)));
          return (
            <div
              key={st.id || idx}
              className="p-5 rounded-2xl border space-y-3"
              style={{ backgroundColor: surfaceColor, borderColor }}
            >
              <div className="text-3xl font-black tracking-tight" style={{ color: accentColor }}>
                {st.value || '0'}
              </div>
              <div className="text-xs font-bold opacity-90" style={{ color: textColor }}>
                {st.label || ''}
              </div>
              <div className="w-full h-2 rounded-full bg-black/25 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{ width: `${pct}%`, backgroundColor: accentColor }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface TabsToggleProProps {
  headline?: string;
  tabs?: Array<{ id?: string; label?: string; title?: string; description?: string }>;
  textColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  borderColor?: string;
}

export const TabsToggleProBlock: React.FC<TabsToggleProProps> = ({
  headline,
  tabs = [],
  textColor = '#FFFFFF',
  accentColor = '#F59E0B',
  surfaceColor = 'rgba(15, 23, 42, 0.5)',
  borderColor = 'rgba(148, 163, 184, 0.25)',
}) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const current = tabs[activeIdx] || tabs[0];

  return (
    <div className="space-y-5">
      {headline && (
        <h3 className="text-xl sm:text-2xl font-black text-center" style={{ color: textColor }}>
          {headline}
        </h3>
      )}

      {tabs.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {tabs.map((tab, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={tab.id || idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx(idx);
                }}
                className="px-4 py-2 rounded-full text-xs font-black transition cursor-pointer border"
                style={
                  isActive
                    ? { backgroundColor: accentColor, color: '#0F172A', borderColor: accentColor }
                    : { backgroundColor: surfaceColor, color: textColor, borderColor }
                }
              >
                {tab.label || `Onglet ${idx + 1}`}
              </button>
            );
          })}
        </div>
      )}

      {current && (
        <div
          className="p-6 rounded-2xl border space-y-2 text-center"
          style={{ backgroundColor: surfaceColor, borderColor }}
        >
          {current.title && (
            <h4 className="text-base sm:text-lg font-extrabold" style={{ color: textColor }}>
              {current.title}
            </h4>
          )}
          {current.description && (
            <p className="text-xs sm:text-sm leading-relaxed opacity-90 max-w-2xl mx-auto" style={{ color: textColor }}>
              {current.description}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

interface PopupOfferProProps {
  badgeText?: string;
  headline?: string;
  subheadline?: string;
  promoCode?: string;
  ctaText?: string;
  triggerButtonText?: string;
  triggerMode?: 'click' | 'exit_intent' | 'delay';
  delaySeconds?: number;
  isBuilderMode?: boolean;
  textColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  borderColor?: string;
  onCtaClick?: () => void;
}

export const PopupOfferProBlock: React.FC<PopupOfferProProps> = ({
  badgeText = '🎁 OFFRE EXCLUSIVE',
  headline = 'Attendez ! Profitez de -15% Aujourd’hui',
  subheadline = 'Utilisez ce code privilégié avant la fermeture de l’offre.',
  promoCode = 'VIP15',
  ctaText = 'Appliquer et Commander 🚀',
  triggerButtonText = '🎁 Ouvrir l’Offre Spéciale',
  triggerMode = 'click',
  delaySeconds = 5,
  isBuilderMode = false,
  textColor = '#FFFFFF',
  accentColor = '#F59E0B',
  surfaceColor = 'rgba(15, 23, 42, 0.95)',
  borderColor = 'rgba(148, 163, 184, 0.3)',
  onCtaClick,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasAutoTriggered, setHasAutoTriggered] = useState(false);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    if (isBuilderMode || hasAutoTriggered || typeof window === 'undefined') return;
    if (triggerMode === 'delay') {
      const ms = Math.max(1, Number(delaySeconds) || 5) * 1000;
      const timer = window.setTimeout(() => {
        setIsOpen(true);
        setHasAutoTriggered(true);
      }, ms);
      return () => window.clearTimeout(timer);
    }
    if (triggerMode === 'exit_intent') {
      const onLeave = (e: MouseEvent) => {
        if (e.clientY <= 5) {
          setIsOpen(true);
          setHasAutoTriggered(true);
        }
      };
      document.addEventListener('mouseleave', onLeave);
      return () => document.removeEventListener('mouseleave', onLeave);
    }
  }, [triggerMode, delaySeconds, isBuilderMode, hasAutoTriggered]);

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
        }}
        className="px-5 py-3 rounded-2xl font-black text-xs shadow-lg cursor-pointer transition hover:opacity-90"
        style={{ backgroundColor: accentColor, color: '#0F172A' }}
      >
        {triggerButtonText}
      </button>
      {isBuilderMode && (
        <span className="text-[10px] opacity-70" style={{ color: textColor }}>
          Déclencheur actif : {triggerMode === 'exit_intent' ? 'Intention de sortie' : triggerMode === 'delay' ? `Délai (${delaySeconds}s)` : 'Au clic'}
        </span>
      )}

      {isOpen && (
        <div
          className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border p-6 shadow-2xl space-y-4 text-center relative"
            style={{ backgroundColor: surfaceColor, borderColor, color: textColor }}
          >
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="absolute top-3 right-3 w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              ✕
            </button>
            {badgeText && (
              <span
                className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider"
                style={{ backgroundColor: accentColor, color: '#0F172A' }}
              >
                {badgeText}
              </span>
            )}
            <h3 className="text-xl font-black">{headline}</h3>
            <p className="text-xs opacity-85 leading-relaxed">{subheadline}</p>
            {promoCode && (
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(promoCode);
                  }
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="w-full py-2.5 rounded-xl border border-dashed font-mono font-black text-sm tracking-widest cursor-pointer"
                style={{ borderColor: accentColor, color: accentColor }}
              >
                {copied ? '✓ CODE COPIÉ !' : `CODE : ${promoCode}`}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                if (onCtaClick) onCtaClick();
              }}
              className="w-full py-3 rounded-xl font-black text-xs cursor-pointer transition hover:opacity-90"
              style={{ backgroundColor: accentColor, color: '#0F172A' }}
            >
              {ctaText}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface IconFeatureBoxProProps {
  icon?: string;
  headline?: string;
  subheadline?: string;
  layout?: 'horizontal' | 'vertical';
  textColor?: string;
  accentColor?: string;
  surfaceColor?: string;
  borderColor?: string;
}

export const IconFeatureBoxProBlock: React.FC<IconFeatureBoxProProps> = ({
  icon = '🚀',
  headline = 'Garantie Satisfaction 100%',
  subheadline = 'Testez sans risque avec notre accompagnement dédié et paiement sécurisé.',
  layout = 'horizontal',
  textColor = '#FFFFFF',
  accentColor = '#F59E0B',
  surfaceColor = 'rgba(15, 23, 42, 0.45)',
  borderColor = 'rgba(148, 163, 184, 0.25)',
}) => {
  const isVertical = layout === 'vertical';
  return (
    <div
      className={`p-5 rounded-2xl border flex ${
        isVertical ? 'flex-col items-center text-center gap-3' : 'flex-row items-start text-left gap-4'
      }`}
      style={{ backgroundColor: surfaceColor, borderColor, color: textColor }}
    >
      <div
        className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0"
        style={{ backgroundColor: `${accentColor}22`, border: `1px solid ${accentColor}55` }}
      >
        {icon}
      </div>
      <div className="space-y-1">
        <h4 className="text-base font-extrabold">{headline}</h4>
        <p className="text-xs leading-relaxed opacity-85">{subheadline}</p>
      </div>
    </div>
  );
};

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

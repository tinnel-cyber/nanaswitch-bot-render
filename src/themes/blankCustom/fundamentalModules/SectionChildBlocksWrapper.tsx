import React from 'react';
import { CustomSectionInstance, SectionChildBlock } from '../../../types';
import { MoodStyleConfig, getButtonRadiusClass } from '../moodStyles';

interface SectionChildBlocksWrapperProps {
  section: CustomSectionInstance;
  mood: MoodStyleConfig;
  buttonRadiusClass?: string;
  onCtaClick?: () => void;
  children: React.ReactNode;
}

const getVisibilityClass = (vis?: 'all' | 'mobile' | 'desktop') => {
  if (vis === 'mobile') return 'md:hidden';
  if (vis === 'desktop') return 'hidden md:block';
  return '';
};

export const SectionChildBlocksWrapper: React.FC<SectionChildBlocksWrapperProps> = ({
  section,
  mood,
  buttonRadiusClass: propRadiusClass,
  onCtaClick,
  children,
}) => {
  const blocks = section.blocks;
  if (!blocks || blocks.length === 0) {
    return <>{children}</>;
  }

  const buttonRadiusClass = propRadiusClass || getButtonRadiusClass('xl');

  const renderBlock = (blk: SectionChildBlock) => {
    if (blk.visible === false) return null;
    const visClass = getVisibilityClass(blk.visibility);

    switch (blk.type) {
      case 'module_interactive_body':
        return (
          <div key={blk.id} className={visClass}>
            {children}
          </div>
        );

      case 'section_badge': {
        const txt = blk.settings?.text || 'EXCLUSIVITÉ';
        return (
          <div key={blk.id} className={`max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-1 flex justify-center ${visClass}`}>
            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider ${mood.accentBadge}`}
            >
              {txt}
            </span>
          </div>
        );
      }

      case 'section_heading': {
        const txt = blk.settings?.text || section.title;
        if (!txt) return null;
        return (
          <div key={blk.id} className={`max-w-7xl mx-auto px-4 sm:px-6 py-2 text-center ${visClass}`}>
            <h2 className={`text-2xl sm:text-3xl font-black tracking-tight ${mood.textPrimary}`}>
              {txt}
            </h2>
          </div>
        );
      }

      case 'section_subheading': {
        const txt = blk.settings?.text || section.subtitle;
        if (!txt) return null;
        return (
          <div key={blk.id} className={`max-w-4xl mx-auto px-4 sm:px-6 pb-2 text-center ${visClass}`}>
            <p className={`text-sm sm:text-base opacity-80 ${mood.textMuted}`}>
              {txt}
            </p>
          </div>
        );
      }

      case 'custom_cta': {
        const label = blk.settings?.ctaLabel || "Profiter de l'offre";
        return (
          <div key={blk.id} className={`max-w-7xl mx-auto px-4 sm:px-6 py-3 flex justify-center ${visClass}`}>
            <button
              type="button"
              onClick={onCtaClick}
              className={`px-6 py-3 font-bold text-sm shadow-lg transition hover:opacity-90 active:scale-95 cursor-pointer ${mood.accentButton} ${buttonRadiusClass}`}
            >
              {label}
            </button>
          </div>
        );
      }

      case 'custom_audio_note': {
        const audioUrl = blk.settings?.audioUrl;
        return (
          <div key={blk.id} className={`max-w-xl mx-auto px-4 sm:px-6 py-2 ${visClass}`}>
            <div
              className={`p-3 rounded-xl border flex flex-col gap-2 ${mood.cardBg} ${mood.accentBorder}`}
            >
              <span className={`text-xs font-bold ${mood.textPrimary}`}>
                🎙️ {blk.title || 'Note Vocale'}
              </span>
              {audioUrl ? (
                <audio controls className="w-full h-8" src={audioUrl} />
              ) : (
                <span className={`text-[11px] opacity-70 ${mood.textMuted}`}>
                  Ajoutez une URL audio (.mp3/.ogg) dans les paramètres du sous-bloc.
                </span>
              )}
            </div>
          </div>
        );
      }

      case 'custom_text': {
        const txt = blk.settings?.text;
        if (!txt) return null;
        return (
          <div key={blk.id} className={`max-w-4xl mx-auto px-4 sm:px-6 py-2 text-center ${visClass}`}>
            <p className={`text-xs sm:text-sm font-medium opacity-85 ${mood.textPrimary}`}>
              {txt}
            </p>
          </div>
        );
      }

      case 'custom_divider':
        return (
          <div key={blk.id} className={`max-w-5xl mx-auto px-4 sm:px-6 py-3 ${visClass}`}>
            <hr className="border-current opacity-15" />
          </div>
        );

      default:
        return null;
    }
  };

  return <div className="w-full">{blocks.map(renderBlock)}</div>;
};

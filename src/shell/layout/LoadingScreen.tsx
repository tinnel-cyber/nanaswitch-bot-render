import React from 'react';

export interface LoadingScreenProps {
  message?: string;
  label?: string;
}

/**
 * Indicateur de chargement minimaliste & neutre (petit rond bleu qui tourne, sans logo Nanasore)
 * pour toutes les transitions entre pages, boutiques et Marketplace.
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = () => {
  return (
    <div
      className="min-h-screen w-full bg-white/95 dark:bg-slate-950/95 flex items-center justify-center p-4 select-none"
      role="status"
      aria-label="Chargement"
    >
      <div className="w-9 h-9 rounded-full border-[3px] border-[#0056D2]/20 border-t-[#0056D2] animate-spin" />
    </div>
  );
};

export default LoadingScreen;

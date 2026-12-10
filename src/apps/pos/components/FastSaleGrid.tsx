import React, { useMemo, useCallback } from 'react';
import { FastSaleProduct } from '../../../types';
import { formatCFA, playTapBeep } from '../../../utils/audio';
import { Coins } from 'lucide-react';
import { PosColorTheme } from '../theme';

interface FastSaleGridProps {
  products?: FastSaleProduct[];
  onSelectProduct?: (product: FastSaleProduct) => void;
  onSelectPresetAmount?: (amount: number) => void;
  onSelectAmount?: (amount: number) => void;
  posColorTheme?: PosColorTheme;
}

const PRESET_AMOUNTS = [50, 100, 150, 200, 500, 1000, 2000, 5000];

export const FastSaleGrid: React.FC<FastSaleGridProps> = ({
  onSelectPresetAmount,
  onSelectAmount,
  posColorTheme = 'royal-white',
}) => {
  const handleAmountClick = onSelectPresetAmount || onSelectAmount;
  const isRoyal = posColorTheme === 'royal-white';

  return (
    <div
      className={`w-full px-3 py-2 select-none shrink-0 border-b transition-colors ${
        isRoyal
          ? 'bg-[#EFF6FF] border-blue-200'
          : 'bg-[#132A57] border-blue-500/30'
      }`}
    >
      {/* 1. En-tête Coupures & Montants Rapides */}
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <div
          className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${
            isRoyal ? 'text-[#1D4ED8]' : 'text-blue-100'
          }`}
        >
          <Coins className={`w-3.5 h-3.5 ${isRoyal ? 'text-[#2563EB]' : 'text-amber-400'}`} />
          <span>Coupures &amp; Montants Rapides</span>
        </div>
        <span className={`text-[10px] font-medium ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/80'}`}>
          1-clic direct
        </span>
      </div>

      {/* 2. Boutons compacts des coupures (+50 F CFA, +100 F CFA, etc.) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
        {PRESET_AMOUNTS.map((amt) => (
          <button
            key={amt}
            id={`btn-preset-amt-${amt}`}
            type="button"
            onClick={() => {
              playTapBeep();
              if (handleAmountClick) {
                handleAmountClick(amt);
              }
            }}
            className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold transition-all active:scale-95 cursor-pointer shadow-sm ${
              isRoyal
                ? 'bg-white hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white border-blue-300 hover:border-[#1D4ED8]'
                : 'bg-[#19366E] hover:bg-[#2563EB] text-blue-50 hover:text-white border-blue-400/40 hover:border-blue-300'
            }`}
          >
            +{formatCFA(amt)}
          </button>
        ))}
      </div>
    </div>
  );
};



export default FastSaleGrid;

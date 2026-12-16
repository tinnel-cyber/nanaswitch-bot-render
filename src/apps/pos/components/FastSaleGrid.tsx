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
          ? 'bg-white border-[#E2E8F0]'
          : 'bg-[#0D1B38] border-[#1E3A6E]'
      }`}
    >
      {/* 1. En-tête Coupures & Montants Rapides */}
      <div className="flex items-center justify-between mb-1.5 px-0.5">
        <div
          className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${
            isRoyal ? 'text-[#0F172A]' : 'text-slate-100'
          }`}
        >
          <Coins className={`w-3.5 h-3.5 ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-400'}`} />
          <span>Coupures &amp; Montants Rapides</span>
        </div>
        <span className={`text-[10px] font-medium ${isRoyal ? 'text-[#475569]' : 'text-slate-400'}`}>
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
            className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold transition-all active:scale-95 cursor-pointer shadow-xs ${
              isRoyal
                ? 'bg-[#1D4ED8] hover:bg-[#1E40AF] text-white border-[#1D4ED8]'
                : 'bg-[#112347] hover:bg-[#1D4ED8] text-slate-100 hover:text-white border-[#1E3A6E] hover:border-blue-500'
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

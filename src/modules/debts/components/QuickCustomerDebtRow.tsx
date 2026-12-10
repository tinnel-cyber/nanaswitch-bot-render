import React from 'react';
import { DebtCustomer, CartItem } from '../../../types';
import { formatCFA } from '../../../utils/audio';
import { Zap, AlertCircle } from 'lucide-react';
import { PosColorTheme } from '../../../apps/pos/theme';

interface QuickCustomerDebtRowProps {
  customers: DebtCustomer[];
  cartTotal: number;
  cartItemCount: number;
  onQuickAssignDebt: (customer: DebtCustomer) => void;
  posColorTheme?: PosColorTheme;
}

export const QuickCustomerDebtRow: React.FC<QuickCustomerDebtRowProps> = ({
  customers,
  cartTotal,
  cartItemCount,
  onQuickAssignDebt,
  posColorTheme = 'royal-white',
}) => {
  // Grab the 4 regular customers (Mamadou, Fatou, Ibrahim, Oumar)
  const regularCustomers = customers.slice(0, 4);
  const isRoyal = posColorTheme === 'royal-white';

  return (
    <div
      className={`w-full border-b px-3 py-1.5 select-none transition-colors ${
        isRoyal
          ? 'bg-[#FAF8F4] border-[#E4DFD3]'
          : 'bg-[#132A57] border-blue-500/30'
      }`}
    >
      {/* Label and visual cue */}
      <div className="flex items-center justify-between mb-1">
        <div
          className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${
            isRoyal ? 'text-[#1D4ED8]' : 'text-blue-100'
          }`}
        >
          <Zap className={`w-3 h-3 ${cartTotal > 0 ? 'text-amber-500 fill-amber-400 animate-pulse' : isRoyal ? 'text-[#2563EB]' : 'text-blue-300'}`} />
          <span>Crédit 1-Clic (Clients Réguliers)</span>
        </div>
        {cartTotal > 0 ? (
          <span className={`text-[10px] font-semibold animate-pulse ${isRoyal ? 'text-[#1D4ED8]' : 'text-amber-300'}`}>
            Touchez pour imputer {formatCFA(cartTotal)}
          </span>
        ) : (
          <span className={`text-[10px] ${isRoyal ? 'text-[#3B62B8]' : 'text-blue-200/75'}`}>
            Ardoises directes
          </span>
        )}
      </div>

      {/* Horizontal row of 4 regular customer buttons */}
      <div className="grid grid-cols-4 gap-2">
        {regularCustomers.map((customer) => {
          const isOverdue = customer.status === 'OVERDUE';

          return (
            <button
              key={customer.id}
              id={`btn-1clic-${customer.shortName.toLowerCase()}`}
              type="button"
              onClick={() => onQuickAssignDebt(customer)}
              className={`relative flex flex-col items-center justify-center p-1 rounded-xl border transition-all cursor-pointer group active:scale-95 ${
                isRoyal
                  ? cartTotal > 0
                    ? 'bg-[#F4F1EA] border-[#2563EB] hover:border-[#1D4ED8] hover:bg-blue-100 shadow-sm shadow-blue-900/10'
                    : 'bg-[#FDFCFA] border-[#E4DFD3] hover:bg-[#F4F1EA] hover:border-blue-300'
                  : cartTotal > 0
                  ? 'bg-[#19366E] border-blue-400/60 hover:border-amber-400 hover:bg-[#21458A] shadow-md shadow-blue-950/30'
                  : 'bg-[#163166] border-blue-500/35 hover:bg-[#1D3E7D]'
              }`}
              title={
                cartTotal > 0
                  ? `Imputer immédiatement ${formatCFA(cartTotal)} à ${customer.name}`
                  : `${customer.name} - Dette actuelle: ${formatCFA(customer.totalDebt)}`
              }
            >
              {/* Photo / Avatar with Initials Fallback */}
              <div className="relative mb-1">
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden border-2 transition-transform group-hover:scale-105 flex items-center justify-center text-white font-black text-xs shadow-inner ${
                    isOverdue
                      ? 'border-red-500 ring-2 ring-red-500/20'
                      : 'border-emerald-400 ring-2 ring-emerald-500/20'
                  } ${customer.avatarColor || 'bg-blue-600'}`}
                >
                  {customer.avatarUrl ? (
                    <img
                      src={customer.avatarUrl}
                      alt={customer.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        // Fallback to initials if image fails
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : null}
                  <span className="absolute inset-0 flex items-center justify-center font-bold text-[11px] pointer-events-none">
                    {customer.initials}
                  </span>
                </div>

                {/* Overdue/Recent dot indicator */}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${
                    isRoyal ? 'border-white' : 'border-[#132A57]'
                  } ${
                    isOverdue ? 'bg-red-500 animate-pulse' : 'bg-emerald-400'
                  }`}
                  title={isOverdue ? 'Retard de paiement' : 'Dette récente'}
                />
              </div>

              {/* Customer Short Name */}
              <span className={`text-[11px] sm:text-xs font-bold truncate max-w-full leading-tight ${isRoyal ? 'text-[#17347A]' : 'text-white'}`}>
                {customer.shortName}
              </span>

              {/* Current Debt Badge */}
              <span
                className={`text-[9px] font-mono font-bold px-1 rounded mt-0.5 leading-tight truncate max-w-full ${
                  customer.totalDebt > 0
                    ? isOverdue
                      ? isRoyal
                        ? 'text-red-700 bg-red-100'
                        : 'text-red-200 bg-red-900/70'
                      : isRoyal
                      ? 'text-emerald-700 bg-emerald-100'
                      : 'text-emerald-200 bg-emerald-900/70'
                    : isRoyal
                    ? 'text-[#3B62B8] bg-blue-100'
                    : 'text-blue-200 bg-[#10244C]'
                }`}
              >
                {Math.round(customer.totalDebt / 1000)}k F
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default QuickCustomerDebtRow;

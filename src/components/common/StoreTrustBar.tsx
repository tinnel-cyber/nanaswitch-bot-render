import React, { useEffect, useState } from 'react';
import { ShieldCheck, Clock, Video, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface StoreTrustBarProps {
  storeId?: string;
  hasWhatsapp?: boolean;
  hasLiveDemo?: boolean;
  salesCount?: number;
  variant?: 'dark' | 'light';
  className?: string;
}

const storeOrderCountCache = new Map<string, number>();

export const StoreTrustBar: React.FC<StoreTrustBarProps> = ({
  storeId,
  hasWhatsapp = true,
  hasLiveDemo = false,
  salesCount,
  variant = 'dark',
  className = '',
}) => {
  const [verifiedOrders, setVerifiedOrders] = useState<number>(() => {
    if (storeId && storeOrderCountCache.has(storeId)) {
      return storeOrderCountCache.get(storeId) || 0;
    }
    return Number(salesCount) || 0;
  });

  useEffect(() => {
    if (!storeId) return;
    if (storeOrderCountCache.has(storeId)) {
      setVerifiedOrders(Math.max(Number(salesCount) || 0, storeOrderCountCache.get(storeId) || 0));
      return;
    }
    let active = true;
    (async () => {
      try {
        const { count } = await supabase
          .from('orders')
          .select('id', { count: 'exact', head: true })
          .eq('store_id', storeId);
        if (!active) return;
        const resolved = Math.max(Number(salesCount) || 0, Number(count) || 0);
        storeOrderCountCache.set(storeId, resolved);
        setVerifiedOrders(resolved);
      } catch {
        // Silencieux si hors ligne ou table inaccessible
      }
    })();
    return () => {
      active = false;
    };
  }, [storeId, salesCount]);

  const isLight = variant === 'light';
  const pillBase = isLight
    ? 'bg-slate-100/90 border-slate-200 text-slate-700'
    : 'bg-white/[0.04] border-white/10 text-slate-200';

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] font-bold ${className}`}
      aria-label="Garanties de confiance vendeur"
    >
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border ${pillBase}`}>
        <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
        <span>Vendeur Vérifié</span>
      </span>

      {hasWhatsapp && (
        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border ${pillBase}`}>
          <Clock className="w-3 h-3 text-emerald-500 shrink-0" />
          <span>Répond &lt; 5 min</span>
        </span>
      )}

      {hasLiveDemo && (
        <span
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border ${
            isLight
              ? 'bg-rose-50 border-rose-200 text-rose-700'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}
        >
          <Video className="w-3 h-3 text-rose-500 shrink-0" />
          <span>Anti-arnaque : Voir en direct</span>
        </span>
      )}

      {verifiedOrders > 0 && (
        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border ${pillBase}`}>
          <CheckCircle2 className="w-3 h-3 text-amber-500 shrink-0" />
          <span>
            {verifiedOrders} {verifiedOrders > 1 ? 'commandes validées' : 'commande validée'}
          </span>
        </span>
      )}
    </div>
  );
};

export default StoreTrustBar;

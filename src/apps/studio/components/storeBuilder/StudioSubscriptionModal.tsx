/**
 * Modale / Overlay "Abonnement" affichée par-dessus le Studio de thème.
 *
 * RÉUTILISATION STRICTE :
 * Importe et monte directement le composant d'abonnement existant du tableau de bord Nanasore
 * (`TabPricing` exporté depuis `src/components/dashboard/NewDashboardApp.tsx`).
 * Aucune duplication de logique de paiement/facturation, aucune iframe fragile,
 * et le state du Studio (thème, produits, brouillon en cours) reste intact derrière la modale.
 */

import React, { useEffect } from 'react';
import { X, CreditCard } from 'lucide-react';
import { TabPricing } from '../../../../components/dashboard/NewDashboardApp';

export const STUDIO_RETURN_DRAFT_KEY = 'tenant_studio_pending_return_draft_v1';

export interface StudioSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  app?: any | null;
  onUpdateApp?: (updated: any) => void;
  showToast?: (message: string, type?: any) => void;
  onSaveDraftBeforeRedirect?: () => unknown;
  subscriptionStatus?: 'trial' | 'active' | 'expired';
  trialDaysLeft?: number;
}

export const StudioSubscriptionModal: React.FC<StudioSubscriptionModalProps> = ({
  isOpen,
  onClose,
  app,
  onUpdateApp,
  showToast,
  onSaveDraftBeforeRedirect,
  subscriptionStatus = 'trial',
  trialDaysLeft = 0,
}) => {
  // Sauvegarde préventive du brouillon & de l'URL de retour Studio avant toute redirection agrégateur
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    try {
      const returnUrl = window.location.href;
      const draftSnapshot = onSaveDraftBeforeRedirect ? onSaveDraftBeforeRedirect() : null;
      sessionStorage.setItem(
        STUDIO_RETURN_DRAFT_KEY,
        JSON.stringify({
          returnUrl,
          savedAt: Date.now(),
          draft: draftSnapshot,
        })
      );
    } catch {
      // sessionStorage indisponible
    }
  }, [isOpen, onSaveDraftBeforeRedirect]);

  // Fermeture clavier (Echap)
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Gestion de l'abonnement"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-6xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header de la modale */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/90 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-4 w-4 text-blue-400" />
            <h2 className="text-sm font-bold text-white">Abonnement & Facturation</h2>
            {subscriptionStatus === 'trial' && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                Essai — {trialDaysLeft} j
              </span>
            )}
            {subscriptionStatus === 'active' && (
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                Actif
              </span>
            )}
            {subscriptionStatus === 'expired' && (
              <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
                Expiré
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Retour au Studio</span>
          </button>
        </div>

        {/* Module d'abonnement existant du tableau de bord Nanasore (sans duplication) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-950">
          <TabPricing
            app={app}
            showToast={showToast}
            onUpdateApp={onUpdateApp}
          />
        </div>
      </div>
    </div>
  );
};

export default StudioSubscriptionModal;

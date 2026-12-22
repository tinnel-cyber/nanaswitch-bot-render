/**
 * Porte d'entrée discrète montée sur les sites publics des tenants.
 *
 * - Écoute le raccourci desktop (Ctrl+Shift+L) et la route directe non listée (/studio-access).
 * - Permet d'attacher l'appui long sur le logo (1350 ms) via `useSecretStudioTrigger`.
 * - N'affiche AUCUN bouton, lien ou branding Nanasore aux visiteurs finaux.
 * - Dès validation du Master PIN côté serveur, ouvre le VRAI Studio de thème complet (`StoreStudioPage`)
 *   pré-chargé avec le siteId / tenantId / slug actif.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useSecretStudioTrigger } from '../../hooks/useSecretStudioTrigger';
import { TenantStudioPinModal, VerifiedStudioSession } from './TenantStudioPinModal';

const StoreStudioPage = React.lazy(() => import('../../apps/studio/pages/StoreStudioPage'));

export interface TenantDiscreteStudioEntryProps {
  tenantId?: string;
  siteId?: string;
  storeSlug: string;
  siteName?: string;
  children?: (triggerProps: ReturnType<typeof useSecretStudioTrigger>['logoTriggerProps']) => React.ReactNode;
}

export const TenantDiscreteStudioEntry: React.FC<TenantDiscreteStudioEntryProps> = ({
  tenantId,
  siteId,
  storeSlug,
  siteName,
  children,
}) => {
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<VerifiedStudioSession | null>(null);

  const openPinPrompt = useCallback(() => {
    setIsPinModalOpen(true);
  }, []);

  // Vérifier si une session Studio HttpOnly valide existe déjà (ex: retour après paiement agrégateur)
  useEffect(() => {
    let cancelled = false;
    fetch('/api/tenant/studio-session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.authenticated && data?.session) {
          const isDirectRoute =
            typeof window !== 'undefined' &&
            window.location.pathname.replace(/\/+$/, '').toLowerCase().endsWith('/studio-access');
          if (isDirectRoute) {
            setActiveSession(data.session as VerifiedStudioSession);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const { logoTriggerProps } = useSecretStudioTrigger({
    onTrigger: openPinPrompt,
    holdDurationMs: 1350,
    enableKeyboardShortcut: true,
    enableDirectRoute: true,
    directRoutePath: '/studio-access',
    disabled: Boolean(activeSession),
  });

  const handleVerified = useCallback((session: VerifiedStudioSession) => {
    setIsPinModalOpen(false);
    setActiveSession(session);
  }, []);

  const handleExitStudio = useCallback(async () => {
    try {
      await fetch('/api/tenant/studio-logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Silencieux
    }
    setActiveSession(null);
  }, []);

  return (
    <>
      {children ? children(logoTriggerProps) : null}

      {/* Modale sobre Master PIN */}
      <TenantStudioPinModal
        isOpen={isPinModalOpen && !activeSession}
        onClose={() => setIsPinModalOpen(false)}
        onVerified={handleVerified}
        tenantId={tenantId}
        siteId={siteId}
        slug={storeSlug}
        siteName={siteName}
      />

      {/* Ouverture directe du VRAI Studio de thème complet pré-chargé */}
      {activeSession && (
        <div className="fixed inset-0 z-[9980] overflow-auto bg-slate-950">
          <React.Suspense
            fallback={
              <div className="flex min-h-screen items-center justify-center bg-slate-950 text-xs font-semibold text-slate-300">
                Ouverture du Studio...
              </div>
            }
          >
            <StoreStudioPage
              storeId={activeSession.siteId || siteId || storeSlug}
              onBackToDashboard={handleExitStudio}
            />
          </React.Suspense>
        </div>
      )}
    </>
  );
};

export default TenantDiscreteStudioEntry;

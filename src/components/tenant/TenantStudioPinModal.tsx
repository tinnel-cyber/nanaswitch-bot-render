/**
 * Modale sobre de vérification du Master PIN côté serveur.
 * ZÉRO branding Nanasore. ZÉRO vérification ou stockage de PIN côté client.
 */

import React, { useState, useEffect, useRef } from 'react';
import { Lock, X, Loader2, ShieldAlert } from 'lucide-react';

export interface VerifiedStudioSession {
  tenantId: string;
  siteId: string;
  slug: string;
  expiresAt: number;
  subscription: {
    status: 'trial' | 'active' | 'expired';
    trialDaysLeft: number;
    planName: string;
  };
}

export interface TenantStudioPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onVerified: (session: VerifiedStudioSession) => void;
  tenantId?: string;
  siteId?: string;
  slug?: string;
  siteName?: string;
}

export const TenantStudioPinModal: React.FC<TenantStudioPinModalProps> = ({
  isOpen,
  onClose,
  onVerified,
  tenantId,
  siteId,
  slug,
  siteName,
}) => {
  const [pin, setPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [isOpen]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const t = setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [lockSeconds]);

  if (!isOpen) return null;

  const isLocked = lockSeconds > 0;
  const formatLockTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || isSubmitting) return;

    const cleanPin = pin.replace(/\D/g, '').slice(0, 6);
    if (cleanPin.length < 4) {
      setError('Veuillez saisir un code de 4 à 6 chiffres.');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/tenant/verify-master-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          pin: cleanPin,
          tenantId,
          siteId,
          slug,
        }),
      });

      const data = await res.json().catch(() => null);

      if (res.status === 429) {
        const retry = Number(data?.retryAfterSeconds) || 900;
        setLockSeconds(retry);
        setPin('');
        setError(data?.error || 'Trop de tentatives échouées. Accès temporairement verrouillé.');
        return;
      }

      if (!res.ok || !data?.success || !data?.session) {
        setPin('');
        setError(data?.error || 'Code PIN invalide.');
        inputRef.current?.focus();
        return;
      }

      setPin('');
      onVerified(data.session as VerifiedStudioSession);
    } catch {
      setError('Impossible de vérifier le code pour le moment. Vérifiez votre connexion.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="studio-pin-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-950 p-6 text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 border border-slate-800 text-slate-200">
              {isLocked ? <ShieldAlert className="h-5 w-5 text-amber-400" /> : <Lock className="h-5 w-5" />}
            </div>
            <div>
              <h2 id="studio-pin-title" className="text-base font-bold text-white">
                Accès gestionnaire
              </h2>
              <p className="text-xs text-slate-400">
                {siteName ? `${siteName} — Code PIN requis` : 'Saisissez votre code PIN secret'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-900 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="tenant-master-pin-input" className="sr-only">
              Master PIN
            </label>
            <input
              ref={inputRef}
              id="tenant-master-pin-input"
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={6}
              disabled={isLocked || isSubmitting}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••"
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-white placeholder:text-slate-600 focus:border-slate-400 focus:outline-none disabled:opacity-50"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
              {isLocked && (
                <div className="mt-1 font-mono font-bold text-amber-300">
                  Nouvelle tentative dans {formatLockTime(lockSeconds)}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-slate-800 bg-slate-900 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLocked || isSubmitting || pin.length < 4}
              className="flex-1 rounded-xl bg-white py-2.5 text-xs font-bold text-slate-950 hover:bg-slate-200 transition-colors disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              <span>Valider</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TenantStudioPinModal;

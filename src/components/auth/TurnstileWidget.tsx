import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, Loader2, RefreshCw, WifiOff } from 'lucide-react';

// Clé de site publique Turnstile (non secrète). Le secret est configuré côté Supabase
// (Authentication → Attack Protection → CAPTCHA → Turnstile), qui valide le jeton via siteverify.
export const TURNSTILE_SITE_KEY: string =
  (import.meta as any).env?.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGgMCq3Ps-no1hNN';

const SCRIPT_BASE_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const SCRIPT_LOAD_TIMEOUT_MS = 15000;
const SCRIPT_READY_POLL_MS = 150;
const SCRIPT_MAX_READY_POLLS = 20;
const WIDGET_SOLVE_TIMEOUT_MS = 30000;
const TOKEN_REFRESH_AFTER_MS = 240000;
const HIDDEN_RELOAD_AFTER_MS = 8000;
const RETRY_DELAYS_MS = [1500, 3000, 6000, 10000, 15000];
const MAX_AUTO_RETRIES = RETRY_DELAYS_MS.length;
// Erreurs de configuration/navigateur non récupérables automatiquement.
const NON_RETRYABLE_ERROR_CODES = new Set([110100, 110110, 110200, 200100, 400020, 400021, 400070]);

type Phase = 'loading' | 'rendered' | 'retrying' | 'error' | 'offline';

function getTurnstile(): any | null {
  if (typeof window === 'undefined') return null;
  const turnstile = (window as any).turnstile;
  return turnstile && typeof turnstile.render === 'function' ? turnstile : null;
}

function isRetryableErrorCode(code: unknown): boolean {
  if (code === undefined || code === null || code === '') return true;
  const numericCode = Number(code);
  if (!Number.isFinite(numericCode)) return true;
  return !NON_RETRYABLE_ERROR_CODES.has(numericCode);
}

let scriptPromise: Promise<void> | null = null;

function loadScript(forceFresh = false): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Environnement navigateur indisponible'));
  }
  if (getTurnstile()) return Promise.resolve();

  if (scriptPromise) {
    return scriptPromise.then(() => {
      if (getTurnstile()) return;
      scriptPromise = null;
      throw new Error('API Turnstile indisponible après chargement');
    });
  }

  const promise = new Promise<void>((resolve, reject) => {
    // Retire un éventuel script précédent resté bloqué (réseau mobile instable).
    document.querySelectorAll('script[data-nana-turnstile="1"]').forEach((node) => {
      try { node.remove(); } catch {}
    });

    const script = document.createElement('script');
    script.src = forceFresh
      ? `${SCRIPT_BASE_SRC}&_nana_retry=${Date.now()}`
      : SCRIPT_BASE_SRC;
    script.async = true;
    script.defer = true;
    script.dataset.nanaTurnstile = '1';

    let settled = false;
    let readyPoll: number | null = null;
    let loadTimeout: number | null = null;

    const clearTimers = () => {
      if (readyPoll !== null) {
        window.clearInterval(readyPoll);
        readyPoll = null;
      }
      if (loadTimeout !== null) {
        window.clearTimeout(loadTimeout);
        loadTimeout = null;
      }
    };

    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      clearTimers();
      script.onload = null;
      script.onerror = null;
      try { script.remove(); } catch {}
      scriptPromise = null;
      reject(new Error(message));
    };

    loadTimeout = window.setTimeout(() => {
      fail('Délai de chargement Turnstile dépassé');
    }, SCRIPT_LOAD_TIMEOUT_MS);

    script.onload = () => {
      if (settled) return;
      if (getTurnstile()) {
        settled = true;
        clearTimers();
        resolve();
        return;
      }

      // Certains réseaux mobiles/proxys déclenchent onload sans exposer immédiatement l'API.
      let checks = 0;
      readyPoll = window.setInterval(() => {
        if (settled) return;
        if (getTurnstile()) {
          settled = true;
          clearTimers();
          resolve();
        } else if (++checks >= SCRIPT_MAX_READY_POLLS) {
          fail('API Turnstile indisponible après chargement');
        }
      }, SCRIPT_READY_POLL_MS);
    };
    script.onerror = () => fail('Script Turnstile inaccessible (réseau bloqué ou instable)');

    document.head.appendChild(script);
  });

  scriptPromise = promise;
  return promise;
}

export interface TurnstileHandle {
  reset: () => void;
}

interface Props {
  action: 'login' | 'signup';
  onToken: (token: string | null) => void;
  resetSignal?: number;
}

export const TurnstileWidget: React.FC<Props> = ({ action, onToken, resetSignal = 0 }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  const [phase, setPhase] = useState<Phase>('loading');
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [errorDetail, setErrorDetail] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const tokenPresentRef = useRef(false);
  const tokenObtainedAtRef = useRef(0);
  const hiddenAtRef = useRef(0);
  const connectionTypeRef = useRef('');
  const previousResetSignalRef = useRef(resetSignal);

  const requestReload = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let disposed = false;
    let mountedWidgetId: string | null = null;
    let renderGeneration = 0;
    let attempt = 0;
    let currentToken: string | null = null;
    let retryTimer: number | null = null;
    let tokenTimer: number | null = null;
    let watchdogTimer: number | null = null;

    const clearRetryTimer = () => {
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
    };
    const clearTokenTimer = () => {
      if (tokenTimer !== null) {
        window.clearTimeout(tokenTimer);
        tokenTimer = null;
      }
    };
    const clearWatchdog = () => {
      if (watchdogTimer !== null) {
        window.clearTimeout(watchdogTimer);
        watchdogTimer = null;
      }
    };

    function emitToken(token: string | null) {
      if (currentToken === token) return;
      currentToken = token;
      tokenPresentRef.current = Boolean(token);
      tokenObtainedAtRef.current = token ? Date.now() : 0;
      cb.current(token);
    }

    function removeWidget() {
      clearWatchdog();
      renderGeneration += 1;
      if (mountedWidgetId) {
        const turnstile = getTurnstile();
        if (turnstile && typeof turnstile.remove === 'function') {
          try { turnstile.remove(mountedWidgetId); } catch {}
        }
      }
      mountedWidgetId = null;
      if (containerRef.current) {
        try { containerRef.current.innerHTML = ''; } catch {}
      }
    }

    function scheduleTokenRefresh() {
      clearTokenTimer();
      tokenTimer = window.setTimeout(() => {
        tokenTimer = null;
        if (disposed) return;
        console.info('[TURNSTILE] Renouvellement préventif du jeton avant expiration.');
        attempt = 0;
        setRetryAttempt(0);
        setPhase('retrying');
        void beginAttempt();
      }, TOKEN_REFRESH_AFTER_MS);
    }

    function scheduleRetry(reason: string, code?: unknown) {
      if (disposed) return;
      clearRetryTimer();
      clearTokenTimer();
      clearWatchdog();
      emitToken(null);
      removeWidget();

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setPhase('offline');
        return;
      }

      const codeLabel =
        code !== undefined && code !== null && code !== ''
          ? ` (code ${String(code)})`
          : '';
      const detail = `${reason}${codeLabel}`;
      console.warn('[TURNSTILE] Reprise planifiée :', {
        reason,
        code: code ?? null,
        attempt,
      });

      if (!isRetryableErrorCode(code) || attempt >= MAX_AUTO_RETRIES) {
        setErrorDetail(detail);
        setPhase('error');
        return;
      }

      attempt += 1;
      setRetryAttempt(attempt);
      setErrorDetail(detail);
      setPhase('retrying');
      const delay = RETRY_DELAYS_MS[Math.min(attempt - 1, RETRY_DELAYS_MS.length - 1)];
      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        if (disposed) return;
        void beginAttempt();
      }, delay);
    }

    async function beginAttempt(forceFreshScript = false) {
      if (disposed) return;
      clearRetryTimer();
      clearTokenTimer();
      removeWidget();
      emitToken(null);
      setErrorDetail('');
      setRetryAttempt(attempt);

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setPhase('offline');
        return;
      }

      const generation = ++renderGeneration;
      setPhase(attempt > 0 ? 'retrying' : 'loading');

      try {
        await loadScript(forceFreshScript || attempt > 0);
        if (disposed || generation !== renderGeneration) return;

        const turnstile = getTurnstile();
        if (!turnstile) throw new Error('API Turnstile indisponible');
        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const maskedKey = TURNSTILE_SITE_KEY
          ? `${TURNSTILE_SITE_KEY.slice(0, 10)}...${TURNSTILE_SITE_KEY.slice(-4)}`
          : 'MISSING';
        console.info('[TURNSTILE] Render', {
          sitekey: maskedKey,
          action,
          host: typeof window !== 'undefined' ? window.location.hostname : 'ssr',
          attempt,
        });

        const widgetId = turnstile.render(container, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          size: 'flexible',
          retry: 'never',
          'refresh-expired': 'manual',
          'refresh-timeout': 'manual',
          callback: (token: string) => {
            if (disposed || generation !== renderGeneration) return;
            clearWatchdog();
            clearRetryTimer();
            attempt = 0;
            setRetryAttempt(0);
            setErrorDetail('');
            setPhase('rendered');
            emitToken(token);
            scheduleTokenRefresh();
          },
          'expired-callback': () => {
            if (disposed || generation !== renderGeneration) return;
            clearTokenTimer();
            clearWatchdog();
            console.warn('[TURNSTILE] Jeton expiré — renouvellement automatique.');
            emitToken(null);
            attempt = 0;
            setRetryAttempt(0);
            setPhase('retrying');
            clearRetryTimer();
            retryTimer = window.setTimeout(() => {
              retryTimer = null;
              if (!disposed) void beginAttempt();
            }, 400);
          },
          'timeout-callback': () => {
            if (disposed || generation !== renderGeneration) return;
            console.warn('[TURNSTILE] Délai de vérification dépassé (timeout).');
            scheduleRetry('Le défi de sécurité a expiré (délai dépassé).');
          },
          'error-callback': (errCode: unknown) => {
            if (disposed || generation !== renderGeneration) return;
            console.error('[TURNSTILE] Erreur Cloudflare Turnstile :', errCode, {
              sitekey: maskedKey,
              host: typeof window !== 'undefined' ? window.location.hostname : 'ssr',
              attempt,
            });
            scheduleRetry('Erreur de vérification Cloudflare Turnstile.', errCode);
          },
          'unsupported-callback': () => {
            if (disposed || generation !== renderGeneration) return;
            clearWatchdog();
            clearRetryTimer();
            emitToken(null);
            console.error('[TURNSTILE] Navigateur non pris en charge par Turnstile.');
            setErrorDetail('Votre navigateur ne prend pas en charge la vérification de sécurité.');
            setPhase('error');
          },
        });

        if (!widgetId) throw new Error('Échec du rendu du widget Turnstile');
        mountedWidgetId = widgetId;
        setPhase('rendered');
        setRetryAttempt(attempt);

        clearWatchdog();
        watchdogTimer = window.setTimeout(() => {
          watchdogTimer = null;
          if (disposed || generation !== renderGeneration) return;
          if (tokenPresentRef.current) return;
          console.warn('[TURNSTILE] Aucun jeton reçu après 30 s — relance du widget.');
          scheduleRetry('La vérification de sécurité n’a pas abouti à temps.');
        }, WIDGET_SOLVE_TIMEOUT_MS);
      } catch (err: any) {
        if (disposed || generation !== renderGeneration) return;
        console.error('[TURNSTILE] Échec chargement/rendu du widget :', err);
        removeWidget();
        scheduleRetry(err?.message || 'Impossible de charger la vérification de sécurité.');
      }
    }

    void beginAttempt();

    return () => {
      disposed = true;
      clearRetryTimer();
      clearTokenTimer();
      clearWatchdog();
      removeWidget();
      emitToken(null);
    };
  }, [action, reloadKey]);

  // Le parent incrémente resetSignal après un échec d'authentification :
  // on relance immédiatement une vérification avec un jeton neuf.
  useEffect(() => {
    if (previousResetSignalRef.current === resetSignal) return;
    previousResetSignalRef.current = resetSignal;
    requestReload();
  }, [resetSignal, requestReload]);

  // Reprise automatique lors des bascules Wi-Fi ↔ données mobiles, retours au premier plan, etc.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOnline = () => {
      requestReload();
    };

    const handleOffline = () => {
      tokenPresentRef.current = false;
      setPhase('offline');
      requestReload();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAtRef.current = Date.now();
        return;
      }
      if (document.visibilityState !== 'visible') return;

      const hiddenFor = hiddenAtRef.current ? Date.now() - hiddenAtRef.current : 0;
      hiddenAtRef.current = 0;
      const tokenAge = tokenObtainedAtRef.current
        ? Date.now() - tokenObtainedAtRef.current
        : Number.POSITIVE_INFINITY;
      const hasFreshToken = tokenPresentRef.current && tokenAge < TOKEN_REFRESH_AFTER_MS;
      if (hasFreshToken) return;

      const currentPhase = phaseRef.current;
      if (
        hiddenFor >= HIDDEN_RELOAD_AFTER_MS ||
        currentPhase === 'error' ||
        currentPhase === 'offline' ||
        (hiddenFor >= 3000 && currentPhase !== 'rendered')
      ) {
        requestReload();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) requestReload();
    };

    const connection = (navigator as any).connection;
    connectionTypeRef.current = typeof connection?.type === 'string' ? connection.type : '';
    const handleConnectionChange = () => {
      const nextType = typeof connection?.type === 'string' ? connection.type : '';
      const previousType = connectionTypeRef.current;
      connectionTypeRef.current = nextType;
      if (previousType && nextType && previousType !== nextType) {
        requestReload();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (connection?.addEventListener) {
      connection.addEventListener('change', handleConnectionChange);
    } else if (connection?.addListener) {
      connection.addListener(handleConnectionChange);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (connection?.removeEventListener) {
        connection.removeEventListener('change', handleConnectionChange);
      } else if (connection?.removeListener) {
        connection.removeListener(handleConnectionChange);
      }
    };
  }, [requestReload]);

  const isError = phase === 'error';
  const isOffline = phase === 'offline';

  return (
    <div className="w-full">
      <div
        ref={containerRef}
        className={`flex w-full justify-center ${phase === 'rendered' ? 'min-h-[65px]' : 'min-h-[28px]'}`}
        data-turnstile-state={phase}
      />

      {phase === 'loading' && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-center gap-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400"
        >
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Chargement de la vérification de sécurité…</span>
        </div>
      )}

      {phase === 'retrying' && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center gap-1 py-1 text-center"
        >
          <span className="flex items-center gap-2 text-[11px] font-semibold text-amber-600 dark:text-amber-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>
              {retryAttempt > 0
                ? `Réseau instable — nouvelle tentative de vérification (${retryAttempt}/${MAX_AUTO_RETRIES})…`
                : 'Actualisation de la vérification de sécurité…'}
            </span>
          </span>
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            La vérification peut prendre quelques secondes sur les données mobiles.
          </span>
        </div>
      )}

      {isOffline && (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-center dark:border-slate-700 dark:bg-slate-800/60"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <WifiOff className="h-3.5 w-3.5 shrink-0" />
            <span>Connexion Internet interrompue.</span>
          </p>
          <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
            La vérification de sécurité reprendra automatiquement dès le retour du réseau mobile ou Wi-Fi.
          </p>
          <button
            type="button"
            onClick={requestReload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-slate-800 cursor-pointer dark:bg-slate-600 dark:hover:bg-slate-500"
          >
            <RefreshCw className="h-3 w-3" />
            Réessayer
          </button>
        </div>
      )}

      {isError && (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-center dark:border-amber-500/30 dark:bg-amber-500/10"
        >
          <p className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Impossible de finaliser la vérification de sécurité.</span>
          </p>
          <p className="text-[10px] leading-relaxed text-amber-700 dark:text-amber-300/90">
            Vérifiez votre connexion Internet (données mobiles ou Wi-Fi), désactivez un bloqueur de publicité,
            un VPN ou le Relais privé iCloud, puis réessayez.
          </p>
          {errorDetail && (
            <p className="max-w-full break-words font-mono text-[9px] text-amber-600/80 dark:text-amber-300/70">
              {errorDetail}
            </p>
          )}
          <button
            type="button"
            onClick={requestReload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-amber-700 cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            Réessayer
          </button>
        </div>
      )}
    </div>
  );
};

export default TurnstileWidget;

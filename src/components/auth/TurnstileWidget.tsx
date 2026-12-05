import React, { useEffect, useRef } from 'react';

// Clé de site publique Turnstile (non secrète). Le secret est configuré côté Supabase
// (Authentication → Attack Protection → CAPTCHA → Turnstile), qui valide le jeton via siteverify.
export const TURNSTILE_SITE_KEY: string =
  (import.meta as any).env?.VITE_TURNSTILE_SITE_KEY || '0x4AAAAAAGgMCq3Ps-no1hNN';

const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<void> | null = null;
function loadScript(): Promise<void> {
  if ((window as any).turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = SCRIPT_SRC;
      s.async = true;
      s.defer = true;
      s.onload = () => resolve();
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('Turnstile indisponible'));
      };
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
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
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const cb = useRef(onToken);
  cb.current = onToken;

  useEffect(() => {
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !ref.current) return;
        widgetId.current = (window as any).turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action,
          callback: (t: string) => cb.current(t),
          'expired-callback': () => cb.current(null),
          'error-callback': () => cb.current(null),
        });
      })
      .catch(() => cb.current(null));
    return () => {
      cancelled = true;
      cb.current(null);
      if (widgetId.current && (window as any).turnstile) {
        try { (window as any).turnstile.remove(widgetId.current); } catch {}
      }
      widgetId.current = null;
    };
  }, [action]);

  useEffect(() => {
    if (resetSignal && widgetId.current && (window as any).turnstile) {
      cb.current(null);
      try { (window as any).turnstile.reset(widgetId.current); } catch {}
    }
  }, [resetSignal]);

  return <div ref={ref} className="flex justify-center" />;
};

export default TurnstileWidget;

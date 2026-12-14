import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';

export type ThemeMode = 'dark' | 'light' | 'blue';

export interface ThemeContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  isDark: boolean;
  isLight: boolean;
  isBlue: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_STORAGE_KEY = 'nana_theme';
const THEME_COOKIE_KEY = 'nana_theme';

/**
 * Lit le thème stocké dans les cookies (idéal pour SSR)
 */
export function getThemeFromCookie(): ThemeMode | null {
  if (typeof document === 'undefined') return null;
  try {
    const match = document.cookie.match(/(?:^|;\s*)nana_theme=([^;]+)/);
    if (match) {
      const val = decodeURIComponent(match[1]);
      if (val === 'dark' || val === 'light' || val === 'blue') {
        return val as ThemeMode;
      }
    }
  } catch {}
  return null;
}

/**
 * Écrit le cookie de thème persistant (durée 1 an, SameSite=Lax)
 */
export function setThemeCookie(theme: ThemeMode) {
  if (typeof document === 'undefined') return;
  try {
    const maxAge = 60 * 60 * 24 * 365; // 365 jours
    document.cookie = `${THEME_COOKIE_KEY}=${encodeURIComponent(theme)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  } catch {}
}

let themeAnimTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Applique la classe maîtresse (.theme-dark, .theme-light, .theme-blue)
 * et l'attribut Royal Porcelain Pro (data-nr-theme="royal-light|royal-dark")
 * sur la racine du document (html et body)
 */
export function applyThemeToDOM(theme: ThemeMode, animate = false) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const body = document.body;

  if (animate) {
    root.classList.add('nr-theme-animating');
    if (themeAnimTimer) clearTimeout(themeAnimTimer);
    themeAnimTimer = setTimeout(() => {
      root.classList.remove('nr-theme-animating');
    }, 300);
  }

  const validThemes: ThemeMode[] = ['dark', 'light', 'blue'];
  validThemes.forEach((t) => {
    root.classList.remove(`theme-${t}`);
    if (body) body.classList.remove(`theme-${t}`);
  });

  const activeClass = `theme-${theme}`;
  root.classList.add(activeClass);
  if (body) body.classList.add(activeClass);

  const nrTheme = theme === 'light' ? 'royal-light' : 'royal-dark';
  root.setAttribute('data-nr-theme', nrTheme);
  root.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');

  // Synchronisation avec les classes Tailwind dark variant
  if (theme === 'dark' || theme === 'blue') {
    root.classList.add('dark');
    if (body) body.classList.add('dark');
  } else {
    root.classList.remove('dark');
    if (body) body.classList.remove('dark');
  }

  // Métadonnée thème pour navigateur mobile & PWA
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    const color = theme === 'light' ? '#1A42A8' : theme === 'blue' ? '#0a192f' : '#0F2147';
    metaThemeColor.setAttribute('content', color);
  }
}

/**
 * Détermine le thème initial (Cookie > LocalStorage > Royal Porcelain Clair par défaut)
 */
function resolveInitialTheme(): ThemeMode {
  // 1. Depuis le DOM si déjà injecté par le script anti-FOUC / SSR
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    const body = document.body;
    if (root.classList.contains('theme-light') || body?.classList.contains('theme-light')) return 'light';
    if (root.classList.contains('theme-blue') || body?.classList.contains('theme-blue')) return 'blue';
    if (root.classList.contains('theme-dark') || body?.classList.contains('theme-dark')) return 'dark';
  }

  // 2. Depuis les cookies
  const fromCookie = getThemeFromCookie();
  if (fromCookie) return fromCookie;

  // 3. Depuis le LocalStorage
  if (typeof window !== 'undefined') {
    try {
      const saved =
        localStorage.getItem(THEME_STORAGE_KEY) ||
        localStorage.getItem('nana_boutique_global_theme');
      if (saved === 'dark' || saved === 'light' || saved === 'blue') {
        return saved as ThemeMode;
      }
    } catch {}
  }

  // 4. Thème principal par défaut : Royal Porcelain Pro (Clair)
  return 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<ThemeMode>(() => resolveInitialTheme());

  const setTheme = useCallback((newTheme: ThemeMode) => {
    setThemeState(newTheme);

    // Appliquer au DOM immédiatement avec transition douce
    applyThemeToDOM(newTheme, true);

    // Sauvegarder dans le cookie pour le SSR
    setThemeCookie(newTheme);

    // Sauvegarder dans localStorage
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
        localStorage.setItem('nana_boutique_global_theme', newTheme);
      } catch {}
    }

    // Déclencher les événements personnalisés
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nana_theme_change', { detail: { theme: newTheme } }));
      window.dispatchEvent(
        new CustomEvent('nanasore:themechange', {
          detail: { theme: newTheme === 'light' ? 'royal-light' : 'royal-dark' },
        })
      );
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((current) => {
      // Basculement direct Soleil (Royal Porcelain Clair) <-> Nuit (Royal Studio Sombre)
      const next: ThemeMode = current === 'light' ? 'dark' : 'light';
      applyThemeToDOM(next, true);
      setThemeCookie(next);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
          localStorage.setItem('nana_boutique_global_theme', next);
        } catch {}
        window.dispatchEvent(new CustomEvent('nana_theme_change', { detail: { theme: next } }));
        window.dispatchEvent(
          new CustomEvent('nanasore:themechange', {
            detail: { theme: next === 'light' ? 'royal-light' : 'royal-dark' },
          })
        );
      }
      return next;
    });
  }, []);

  // Interactions fluides 60fps opt-in : Onde tactile sur .nr-btn + Reflet curseur sur .nr-card-gloss
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const prefersReduced =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('.nr-btn') as HTMLElement | null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 0.65;
      const ripple = document.createElement('span');
      ripple.className = 'nr-ripple';
      ripple.style.width = `${size}px`;
      ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      btn.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 600);
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const target = e.target as HTMLElement | null;
      const card = target?.closest('.nr-card-gloss') as HTMLElement | null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--nr-mx', `${e.clientX - rect.left}px`);
      card.style.setProperty('--nr-my', `${e.clientY - rect.top}px`);
    };

    document.addEventListener('pointerdown', handlePointerDown, { passive: true });
    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  // Synchronisation au montage initial et lors des événements inter-onglets
  useEffect(() => {
    applyThemeToDOM(theme, false);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY && e.newValue) {
        const val = e.newValue as ThemeMode;
        if (val === 'dark' || val === 'light' || val === 'blue') {
          setThemeState(val);
          applyThemeToDOM(val, true);
        }
      }
    };

    const handleCustomChange = (e: any) => {
      if (e.detail?.theme && e.detail.theme !== theme) {
        setThemeState(e.detail.theme);
        applyThemeToDOM(e.detail.theme, true);
      }
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('nana_theme_change', handleCustomChange);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('nana_theme_change', handleCustomChange);
    };
  }, [theme]);

  const value = useMemo<ThemeContextValue>(() => ({
    theme,
    setTheme,
    toggleTheme,
    isDark: theme === 'dark',
    isLight: theme === 'light',
    isBlue: theme === 'blue',
  }), [theme, setTheme, toggleTheme]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = (): ThemeContextValue => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};

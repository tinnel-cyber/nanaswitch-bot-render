// Moteur SaaS Design System & Garde-fous (Bento, Ratios asymétriques, Tokens, Spotlight, Scroll Reveal, Marquee, Tarifs, 8px, WCAG, Clamp)

export const RATIO_PRESETS: Record<string, number[]> = {
  '50/50': [1, 1],
  '60/40': [1.5, 1],
  '70/30': [2.33, 1],
  '25/50/25': [1, 2, 1],
  '33/66': [1, 2],
};

export type RatioPresetKey = keyof typeof RATIO_PRESETS;

export const SAAS_SPACING_SCALE = [0, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;

export function snapToSaasScale(pxValue: number): number {
  const num = Number.isFinite(pxValue) ? pxValue : 0;
  return SAAS_SPACING_SCALE.reduce((prev, curr) =>
    Math.abs(curr - num) < Math.abs(prev - num) ? curr : prev
  );
}

export function parseColorToRgb(colorStr: string): [number, number, number] | null {
  if (typeof colorStr !== 'string') return null;
  const c = colorStr.trim();

  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3) {
      hex = hex
        .split('')
        .map((ch) => ch + ch)
        .join('');
    }
    if (!/^[0-9a-fA-F]{6}$/.test(hex)) return null;
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }

  const rgbMatch = c.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  return null;
}

export interface WcagContrastResult {
  ratio: number;
  aaNormal: boolean;
  aaLarge: boolean;
}

export function checkContrastWCAG(colorText: string, colorBg: string): WcagContrastResult | null {
  const rgbText = parseColorToRgb(colorText);
  const rgbBg = parseColorToRgb(colorBg);
  if (!rgbText || !rgbBg) return null;

  const luminance = (rgb: [number, number, number]) => {
    const [r, g, b] = rgb.map((v) => {
      const s = Math.min(255, Math.max(0, v)) / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const l1 = luminance(rgbText);
  const l2 = luminance(rgbBg);
  const ratio = Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));

  return {
    ratio,
    aaNormal: ratio >= 4.5,
    aaLarge: ratio >= 3.0,
  };
}

export function buildFluidClamp(
  minPx: number,
  maxPx: number,
  minVw = 375,
  maxVw = 1280
): string {
  const slope = (maxPx - minPx) / (maxVw - minVw);
  const yAxisRem = (minPx - slope * minVw) / 16;
  const slopeVw = slope * 100;
  return `clamp(${minPx}px, ${yAxisRem.toFixed(3)}rem + ${slopeVw.toFixed(2)}vw, ${maxPx}px)`;
}

export function setDesignTokens({
  accent,
  radius,
  theme,
}: {
  accent?: string;
  radius?: number;
  theme?: 'dark' | 'light';
} = {}): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (accent) root.style.setProperty('--saas-accent', accent);
  if (radius !== undefined) root.style.setProperty('--saas-radius', `${radius}px`);
  if (theme) root.setAttribute('data-theme', theme);
}

export function setBentoGridConfig(gridEl: HTMLElement | null, cols = 4, gapPx = 16): void {
  if (!gridEl) return;
  gridEl.classList.add('saas-bento-grid');
  gridEl.style.setProperty('--bento-cols', String(Math.max(1, cols)));
  gridEl.style.setProperty('--bento-gap', `${Math.max(0, gapPx)}px`);
}

export function setBentoSpan(itemEl: HTMLElement | null, colSpan = 1, rowSpan = 1): void {
  if (!itemEl) return;
  itemEl.classList.add('saas-bento-item');
  itemEl.style.setProperty('--col-span', String(Math.max(1, colSpan)));
  itemEl.style.setProperty('--row-span', String(Math.max(1, rowSpan)));
}

export function applyAsymmetricRatio(
  containerEl: HTMLElement | null,
  presetKey: string,
  minChildWidth = 0
): void {
  const weights = RATIO_PRESETS[presetKey];
  if (!containerEl || !weights) return;

  containerEl.style.display = 'flex';
  containerEl.style.flexDirection = 'row';
  containerEl.style.flexWrap = 'wrap';

  Array.from(containerEl.children).forEach((child, index) => {
    if (!(child instanceof HTMLElement)) return;
    const weight = weights[index % weights.length];
    child.style.flex = `${weight} 1 0%`;
    child.style.minWidth = minChildWidth > 0 ? `${minChildWidth}px` : '0';
  });
}

export function initSpotlightHover(container: Document | HTMLElement = document): () => void {
  if (typeof document === 'undefined' || !container) return () => {};
  const onMouseMove = (e: Event) => {
    const me = e as MouseEvent;
    const target = me.target instanceof Element ? me.target : null;
    const card = target ? target.closest('.saas-spotlight') : null;
    if (!(card instanceof HTMLElement)) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', `${me.clientX - rect.left}px`);
    card.style.setProperty('--mouse-y', `${me.clientY - rect.top}px`);
  };

  container.addEventListener('mousemove', onMouseMove);
  return () => container.removeEventListener('mousemove', onMouseMove);
}

export function initScrollReveal(
  staggerMs = 70,
  root: Document | HTMLElement = document
): () => void {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return () => {};
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );

  const observeNode = (el: Element, idx = 0) => {
    if (!(el instanceof HTMLElement) || el.dataset.revealObserved) return;
    el.dataset.revealObserved = 'true';
    if (!el.style.getPropertyValue('--reveal-delay')) {
      el.style.setProperty('--reveal-delay', `${(idx % 6) * staggerMs}ms`);
    }
    io.observe(el);
  };

  root.querySelectorAll('.saas-reveal').forEach((el, idx) => observeNode(el, idx));

  const targetNode = root instanceof Document ? root.body : root;
  const mo =
    typeof MutationObserver !== 'undefined' && targetNode
      ? new MutationObserver((mutations) => {
          mutations.forEach((m) => {
            m.addedNodes.forEach((node) => {
              if (!(node instanceof Element)) return;
              if (node.classList.contains('saas-reveal')) observeNode(node, 0);
              node.querySelectorAll('.saas-reveal').forEach((child, idx) => observeNode(child, idx));
            });
          });
        })
      : null;

  if (mo && targetNode) {
    mo.observe(targetNode, { childList: true, subtree: true });
  }

  return () => {
    io.disconnect();
    mo?.disconnect();
  };
}

export const SAAS_DESIGN_CSS = `
/* BLOC 1 : MOTEUR BENTO GRID & RATIOS ASYMÉTRIQUES */
.saas-bento-grid {
  display: grid;
  grid-template-columns: repeat(var(--bento-cols, 4), minmax(0, 1fr));
  grid-auto-rows: minmax(140px, auto);
  gap: var(--bento-gap, 16px);
}
.saas-bento-item {
  grid-column: span var(--col-span, 1);
  grid-row: span var(--row-span, 1);
  min-width: 0;
}
@media (max-width: 767px) {
  .saas-bento-grid {
    grid-template-columns: 1fr;
  }
  .saas-bento-item {
    grid-column: span 1 !important;
    grid-row: span 1 !important;
  }
}

/* BLOC 2 : DESIGN TOKENS, GLASSMORPHISM & SPOTLIGHT HOVER */
:root {
  --saas-bg: #09090d;
  --saas-surface: rgba(22, 22, 30, 0.72);
  --saas-border: rgba(255, 255, 255, 0.09);
  --saas-text: #f4f4f5;
  --saas-accent: #6366f1;
  --saas-radius: 16px;
}
[data-theme="light"] {
  --saas-bg: #f8fafc;
  --saas-surface: rgba(255, 255, 255, 0.85);
  --saas-border: rgba(15, 23, 42, 0.1);
  --saas-text: #0f172a;
}
.saas-glass {
  background: var(--saas-surface);
  border: 1px solid var(--saas-border);
  border-radius: var(--saas-radius);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.saas-mesh-bg {
  background-color: var(--saas-bg);
  background-image:
    radial-gradient(at 20% 15%, color-mix(in srgb, var(--saas-accent) 22%, transparent) 0px, transparent 55%),
    radial-gradient(at 80% 80%, rgba(34, 211, 238, 0.14) 0px, transparent 50%);
}
.saas-spotlight {
  position: relative;
  overflow: hidden;
}
.saas-spotlight::before {
  content: "";
  position: absolute;
  inset: 0;
  background: radial-gradient(
    420px circle at var(--mouse-x, -999px) var(--mouse-y, -999px),
    color-mix(in srgb, var(--saas-accent) 18%, transparent),
    transparent 45%
  );
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.25s ease;
}
.saas-spotlight:hover::before {
  opacity: 1;
}

/* BLOC 3 : MARQUEE, SCROLL REVEAL & SWITCH TARIFS MENSUEL/ANNUEL */
.saas-marquee-wrap {
  overflow: hidden;
  mask-image: linear-gradient(to right, transparent, black 12%, black 88%, transparent);
  -webkit-mask-image: linear-gradient(to right, transparent, black 12%, black 88%, transparent);
}
.saas-marquee-track {
  display: flex;
  gap: 32px;
  width: max-content;
  animation: saas-marquee var(--marquee-speed, 22s) linear infinite;
}
.saas-marquee-wrap:hover .saas-marquee-track {
  animation-play-state: paused;
}
@keyframes saas-marquee {
  from { transform: translateX(0); }
  to { transform: translateX(-50%); }
}
.saas-reveal {
  opacity: 0;
  transform: translateY(18px);
  transition: opacity 0.55s cubic-bezier(0.16, 1, 0.3, 1),
              transform 0.55s cubic-bezier(0.16, 1, 0.3, 1);
  transition-delay: var(--reveal-delay, 0ms);
}
.saas-reveal.is-visible {
  opacity: 1;
  transform: translateY(0);
}
.saas-pricing-switch {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: var(--saas-surface);
  border: 1px solid var(--saas-border);
}
.saas-pricing-btn {
  padding: 6px 14px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: color-mix(in srgb, var(--saas-text) 65%, transparent);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.saas-pricing-btn:hover {
  color: var(--saas-text);
}
.saas-pricing-btn.is-active {
  background: var(--saas-accent);
  color: #ffffff;
  box-shadow: 0 2px 10px color-mix(in srgb, var(--saas-accent) 40%, transparent);
}
.saas-pricing-badge {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

/* BLOC 4 : FORMULAIRES & ÉDITEUR VISUEL APPSTATE */
.saas-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}
.saas-input, .saas-select {
  width: 100%;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--saas-surface, #14141c);
  border: 1px solid var(--saas-border, rgba(255, 255, 255, 0.12));
  color: var(--saas-text, #f4f4f5);
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}
.saas-input:focus, .saas-select:focus {
  border-color: var(--saas-accent, #6366f1);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--saas-accent, #6366f1) 20%, transparent);
}
.saas-state-panel {
  background: #111117;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 12px;
  padding: 12px;
  color: #e4e4e7;
  font-size: 12px;
}
.saas-state-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.04);
  margin-bottom: 6px;
}
`;

export const SAAS_DESIGN_RUNTIME_JS = `
(function() {
  if (typeof document === 'undefined') return;
  document.addEventListener('mousemove', function(e) {
    var target = e.target instanceof Element ? e.target : null;
    var card = target ? target.closest('.saas-spotlight') : null;
    if (!card) return;
    var rect = card.getBoundingClientRect();
    card.style.setProperty('--mouse-x', (e.clientX - rect.left) + 'px');
    card.style.setProperty('--mouse-y', (e.clientY - rect.top) + 'px');
  });

  if (typeof IntersectionObserver !== 'undefined') {
    var io = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.saas-reveal').forEach(function(el, idx) {
      if (!el.style.getPropertyValue('--reveal-delay')) {
        el.style.setProperty('--reveal-delay', ((idx % 6) * 70) + 'ms');
      }
      io.observe(el);
    });
  }

  document.querySelectorAll('.saas-marquee-track').forEach(function(trackEl) {
    if (trackEl.dataset.cloned) return;
    Array.from(trackEl.children).forEach(function(child) {
      var clone = child.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      trackEl.appendChild(clone);
    });
    trackEl.dataset.cloned = 'true';
  });

  window.togglePricingPeriod = function(isYearly, scope) {
    var root = scope || document;
    root.querySelectorAll('[data-monthly][data-yearly]').forEach(function(el) {
      el.textContent = isYearly ? el.dataset.yearly : el.dataset.monthly;
    });
    root.querySelectorAll('.saas-pricing-btn[data-period]').forEach(function(btn) {
      var active = (btn.dataset.period === 'yearly') === Boolean(isYearly);
      btn.classList.toggle('is-active', active);
    });
  };
})();
`;

/* ============================================================================
   HELPERS MOTION LÉGERS — ZÉRO DÉPENDANCE (COMPATIBLE REACT & VANILLA JS)
   ============================================================================ */

/**
 * 1. Micro-vibration tactile sur téléphone (Android / navigateurs compatibles)
 *    Usage : onClick={() => { triggerHaptic('light'); ... }}
 */
export function triggerHaptic(style: 'light' | 'medium' | 'success' = 'light'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (style === 'light') navigator.vibrate(10);
    else if (style === 'medium') navigator.vibrate(20);
    else navigator.vibrate([12, 35, 16]);
  } catch {
    // Ignore silencieusement si non autorisé
  }
}

/**
 * 2. Transition fluide native entre deux écrans / onglets (View Transitions API)
 *    Avec fallback instantané si le navigateur ne la supporte pas.
 */
export function withSmoothTransition(updateFn: () => void): void {
  if (typeof document === 'undefined') {
    updateFn();
    return;
  }
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => unknown;
  };
  if (typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(updateFn);
  } else {
    updateFn();
  }
}

/**
 * 3. Révélation douce au scroll (IntersectionObserver + MutationObserver)
 *    Retourne une fonction cleanup() pour useEffect en React.
 */
export function initSmoothReveal(selector = '.ui-reveal', staggerMs = 60): () => void {
  if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
    return () => {};
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('ui-view-enter');
          (entry.target as HTMLElement).style.opacity = '1';
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  const observeEl = (el: Element, idx = 0) => {
    const htmlEl = el as HTMLElement;
    if (htmlEl.dataset.motionObserved) return;
    htmlEl.dataset.motionObserved = 'true';
    htmlEl.style.opacity = '0';
    htmlEl.style.animationDelay = `${(idx % 8) * staggerMs}ms`;
    io.observe(htmlEl);
  };

  document.querySelectorAll(selector).forEach((el, i) => observeEl(el, i));

  const mo = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      m.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        if (node.matches(selector)) observeEl(node, 0);
        node.querySelectorAll(selector).forEach((child, i) => observeEl(child, i));
      });
    });
  });

  if (document.body) {
    mo.observe(document.body, { childList: true, subtree: true });
  }

  return () => {
    io.disconnect();
    mo.disconnect();
  };
}

/**
 * 4. Déclenche l'animation en ressort professionnel sur la page affichée
 *    (vues plein écran hors shell principal), puis retire la classe dès la fin
 *    pour garantir un scroll mobile 100% natif sans couche GPU persistante.
 */
export function playPageSpring(target?: Element | null): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return () => {};
  }

  const rootEl = target ?? document.getElementById('root')?.firstElementChild;
  if (!(rootEl instanceof HTMLElement)) {
    return () => {};
  }

  rootEl.classList.remove('ui-page-spring');
  // Force reflow pour relancer l'animation proprement sur chaque navigation
  void rootEl.offsetWidth;
  rootEl.classList.add('ui-page-spring');

  const timer = window.setTimeout(() => {
    rootEl.classList.remove('ui-page-spring');
  }, 460);

  return () => {
    window.clearTimeout(timer);
    rootEl.classList.remove('ui-page-spring');
  };
}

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

  let activeEl: HTMLElement | null = null;
  let cleanupTimer: number | null = null;
  let observer: MutationObserver | null = null;
  let observerTimer: number | null = null;
  let triggers = 0;

  const clearEl = () => {
    if (cleanupTimer !== null) {
      window.clearTimeout(cleanupTimer);
      cleanupTimer = null;
    }
    if (activeEl) {
      activeEl.removeEventListener('animationend', onAnimEnd);
      activeEl.classList.remove('ui-page-spring');
      activeEl = null;
    }
  };

  const onAnimEnd = (evt: AnimationEvent) => {
    if (evt.target === activeEl && evt.animationName === 'uiPageSpring') {
      clearEl();
    }
  };

  const runOn = (el: Element | null | undefined) => {
    if (!(el instanceof HTMLElement)) return;
    if (el.id === 'nana-splash-loader') return;
    clearEl();
    activeEl = el;
    el.classList.remove('ui-page-spring');
    void el.offsetWidth;
    el.classList.add('ui-page-spring');
    el.addEventListener('animationend', onAnimEnd);
    cleanupTimer = window.setTimeout(clearEl, 650);
    triggers += 1;
  };

  const root = document.getElementById('root');
  const initialEl = target ?? root?.firstElementChild;
  runOn(initialEl);

  // Si la route est en lazy-loading (<Suspense>), rejoue le ressort quand la vraie page remplace le loader
  if (!target && root && typeof MutationObserver !== 'undefined') {
    let lastChild: Element | null = initialEl ?? null;
    observer = new MutationObserver(() => {
      if (triggers >= 3) {
        observer?.disconnect();
        observer = null;
        return;
      }
      if (document.getElementById('app-main-scroll-zone')) {
        observer?.disconnect();
        observer = null;
        return;
      }
      const nextChild = root.firstElementChild;
      if (nextChild && nextChild !== lastChild) {
        lastChild = nextChild;
        runOn(nextChild);
      }
    });
    observer.observe(root, { childList: true });
    observerTimer = window.setTimeout(() => {
      observer?.disconnect();
      observer = null;
    }, 1800);
  }

  return () => {
    if (observerTimer !== null) window.clearTimeout(observerTimer);
    observer?.disconnect();
    clearEl();
  };
}

/**
 * Hook de déclenchement discret pour accéder au Studio de thème depuis un site public tenant.
 *
 * - Appui long sur le logo (mobile + desktop) : 1200–1500 ms (défaut 1350 ms)
 * - Annulation automatique si le doigt/curseur bouge ou se relâche avant la fin du délai
 * - Un appui court conserve normalement la navigation vers l'accueil
 * - Bloque le menu natif "Enregistrer l'image" sur iOS/Android (user-select + -webkit-touch-callout)
 * - Vibration légère (navigator.vibrate?.(30)) au déclenchement
 * - Raccourci desktop discret (Ctrl+Shift+L / Cmd+Shift+L)
 * - Route directe non listée (/studio-access)
 */

import { useEffect, useRef, useCallback } from 'react';
import type React from 'react';

export interface UseSecretStudioTriggerOptions {
  onTrigger: () => void;
  holdDurationMs?: number;
  moveTolerancePx?: number;
  enableKeyboardShortcut?: boolean;
  enableDirectRoute?: boolean;
  directRoutePath?: string;
  disabled?: boolean;
}

export interface SecretStudioLogoProps {
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchMove: (e: React.TouchEvent) => void;
  onTouchEnd: () => void;
  onTouchCancel: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onClickCapture: (e: React.MouseEvent) => void;
  style: React.CSSProperties;
}

export function useSecretStudioTrigger({
  onTrigger,
  holdDurationMs = 1350,
  moveTolerancePx = 12,
  enableKeyboardShortcut = true,
  enableDirectRoute = true,
  directRoutePath = '/studio-access',
  disabled = false,
}: UseSecretStudioTriggerOptions): {
  logoTriggerProps: SecretStudioLogoProps;
  cancelPendingHold: () => void;
} {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredRef = useRef(false);
  const onTriggerRef = useRef(onTrigger);
  onTriggerRef.current = onTrigger;

  const cancelPendingHold = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  const startHold = useCallback(
    (clientX: number, clientY: number) => {
      if (disabled) return;
      cancelPendingHold();
      triggeredRef.current = false;
      startPosRef.current = { x: clientX, y: clientY };

      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        startPosRef.current = null;
        triggeredRef.current = true;
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
            navigator.vibrate(30);
          }
        } catch {
          // Vibration non supportée
        }
        onTriggerRef.current();
      }, holdDurationMs);
    },
    [cancelPendingHold, disabled, holdDurationMs]
  );

  const checkMove = useCallback(
    (clientX: number, clientY: number) => {
      if (!startPosRef.current) return;
      const dx = Math.abs(clientX - startPosRef.current.x);
      const dy = Math.abs(clientY - startPosRef.current.y);
      if (dx > moveTolerancePx || dy > moveTolerancePx) {
        cancelPendingHold();
      }
    },
    [cancelPendingHold, moveTolerancePx]
  );

  // Nettoyage du timer au démontage
  useEffect(() => cancelPendingHold, [cancelPendingHold]);

  // Raccourci clavier discret desktop (Ctrl+Shift+L ou Cmd+Shift+L)
  useEffect(() => {
    if (disabled || !enableKeyboardShortcut || typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        e.stopPropagation();
        onTriggerRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, enableKeyboardShortcut]);

  // Route directe non listée (/studio-access)
  useEffect(() => {
    if (disabled || !enableDirectRoute || typeof window === 'undefined') return;
    const normalizedPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const target = directRoutePath.replace(/\/+$/, '').toLowerCase();
    if (normalizedPath === target || normalizedPath.endsWith(target)) {
      onTriggerRef.current();
    }
  }, [disabled, enableDirectRoute, directRoutePath]);

  const logoTriggerProps: SecretStudioLogoProps = {
    onPointerDown: (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      startHold(e.clientX, e.clientY);
    },
    onPointerMove: (e) => checkMove(e.clientX, e.clientY),
    onPointerUp: cancelPendingHold,
    onPointerCancel: cancelPendingHold,
    onTouchStart: (e) => {
      const touch = e.touches[0];
      if (touch) startHold(touch.clientX, touch.clientY);
    },
    onTouchMove: (e) => {
      const touch = e.touches[0];
      if (touch) checkMove(touch.clientX, touch.clientY);
    },
    onTouchEnd: cancelPendingHold,
    onTouchCancel: cancelPendingHold,
    onContextMenu: (e) => {
      if (timerRef.current !== null || triggeredRef.current) {
        e.preventDefault();
      }
    },
    onClickCapture: (e) => {
      // Un appui court laisse la navigation accueil intacte ; seul l'appui long bloque le clic résiduel
      if (triggeredRef.current) {
        e.preventDefault();
        e.stopPropagation();
        triggeredRef.current = false;
      }
    },
    style: {
      userSelect: 'none',
      WebkitUserSelect: 'none',
      WebkitTouchCallout: 'none',
    } as React.CSSProperties,
  };

  return { logoTriggerProps, cancelPendingHold };
}

export default useSecretStudioTrigger;

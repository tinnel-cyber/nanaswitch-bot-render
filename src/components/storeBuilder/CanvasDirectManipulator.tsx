import React, { useRef } from 'react';

interface Props {
  selected: boolean;
  /** Parent en mode Grid : active la poignée droite (Col Span) */
  parentGrid?: { cols: number; gapPx: number } | null;
  colSpan?: number;
  paddingPx?: number;
  onColSpan?: (span: number) => void;
  onPadding?: (px: number) => void;
  children: React.ReactNode;
}

const SNAP = 4;
const MAX_PAD = 96;

/** Poignées de manipulation directe : droite = Col Span (Grid), bas = Padding (pas de 4px). */
export const CanvasDirectManipulator: React.FC<Props> = ({
  selected, parentGrid, colSpan = 1, paddingPx = 0, onColSpan, onPadding, children,
}) => {
  const ref = useRef<HTMLDivElement>(null);

  const startDrag = (e: React.PointerEvent, kind: 'span' | 'pad') => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startSpan = colSpan;
    const startPad = paddingPx;
    const parentEl = ref.current?.parentElement?.parentElement || ref.current?.parentElement;
    const parentW = parentEl?.getBoundingClientRect().width || 1;
    const cols = parentGrid?.cols || 1;
    const gap = parentGrid?.gapPx || 0;
    const colStep = Math.max(1, (parentW - gap * (cols - 1)) / cols + gap);

    const move = (ev: PointerEvent) => {
      if (kind === 'span') {
        const next = Math.min(cols, Math.max(1, startSpan + Math.round((ev.clientX - startX) / colStep)));
        onColSpan?.(next);
      } else {
        const raw = startPad + (ev.clientY - startY);
        const next = Math.min(MAX_PAD, Math.max(0, Math.round(raw / SNAP) * SNAP));
        onPadding?.(next);
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  return (
    <div ref={ref} className="relative" style={{ minWidth: 0 }}>
      {children}
      {selected && parentGrid && onColSpan && (
        <div
          title={`Col Span : ${colSpan}`}
          onPointerDown={(e) => startDrag(e, 'span')}
          className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-2.5 h-8 rounded bg-cyan-400 border border-white/70 cursor-ew-resize z-20 shadow"
        />
      )}
      {selected && onPadding && (
        <div
          title={`Padding : ${paddingPx}px`}
          onPointerDown={(e) => startDrag(e, 'pad')}
          className="absolute left-1/2 -bottom-1.5 -translate-x-1/2 h-2.5 w-8 rounded bg-amber-400 border border-white/70 cursor-ns-resize z-20 shadow"
        />
      )}
    </div>
  );
};

export default CanvasDirectManipulator;

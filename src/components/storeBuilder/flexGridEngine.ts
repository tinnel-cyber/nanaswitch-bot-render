/**
 * Moteur de layout unifié Flex ↔ Grid (FlexStudio Pro).
 * Un seul arbre de nœuds (FlexStudioNode) : un conteneur est soit `flex` (défaut), soit `grid`.
 * Utilisé par l'inspecteur, le canevas (renderer) et l'export HTML/CSS.
 */
import type React from 'react';

export type FlexGridViewport = 'desktop' | 'tablet' | 'mobile';
export type LayoutMode = 'flex' | 'grid';

export interface LayoutNodeProps {
  kind: 'container' | 'widget';
  layoutMode?: LayoutMode;
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  justifyContent?: string;
  alignItems?: string;
  flexWrap?: 'wrap' | 'nowrap';
  gapPx?: number;
  // Grid (conteneur)
  gridCols?: number; // 1..12
  gridAutoFit?: boolean;
  gridMinColPx?: number;
  colGap?: number;
  rowGap?: number;
  gridDense?: boolean;
  // Grid (enfant)
  colSpan?: number;
  rowSpan?: number;
}

export const GRID_MAX_COLS = 12;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n)));

export const isGrid = (n?: Pick<LayoutNodeProps, 'layoutMode' | 'kind'> | null): boolean =>
  !!n && n.kind === 'container' && n.layoutMode === 'grid';

/** Nombre de colonnes effectif selon le viewport (mobile = 1, tablette ≤ 2). */
export function effectiveCols(node: LayoutNodeProps, viewport: FlexGridViewport): number {
  const cols = clamp(node.gridCols ?? 3, 1, GRID_MAX_COLS);
  if (viewport === 'mobile') return 1;
  if (viewport === 'tablet') return Math.min(cols, 2);
  return cols;
}

function gaps(node: LayoutNodeProps) {
  const base = typeof node.gapPx === 'number' ? node.gapPx : 16;
  return { col: node.colGap ?? base, row: node.rowGap ?? base };
}

/** Style inline (canevas React) du conteneur. */
export function getContainerLayoutStyle(
  node: LayoutNodeProps,
  viewport: FlexGridViewport = 'desktop'
): React.CSSProperties {
  if (!isGrid(node)) {
    return {
      display: 'flex',
      flexDirection: node.flexDirection || 'row',
      justifyContent: node.justifyContent || 'flex-start',
      alignItems: node.alignItems || 'stretch',
      flexWrap: node.flexWrap || 'wrap',
      gap: `${node.gapPx ?? 12}px`,
    };
  }
  const g = gaps(node);
  const cols = effectiveCols(node, viewport);
  const template =
    node.gridAutoFit && viewport !== 'mobile'
      ? `repeat(auto-fit, minmax(${Math.max(40, node.gridMinColPx ?? 180)}px, 1fr))`
      : `repeat(${cols}, minmax(0, 1fr))`;
  return {
    display: 'grid',
    gridTemplateColumns: template,
    columnGap: `${g.col}px`,
    rowGap: `${g.row}px`,
    gridAutoFlow: node.gridDense ? 'row dense' : 'row',
    alignItems: node.alignItems || 'stretch',
    justifyContent: node.justifyContent && node.justifyContent !== 'flex-start' ? node.justifyContent : undefined,
  };
}

/** Style inline (canevas React) d'un enfant selon le mode du parent. */
export function getChildItemStyle(
  child: LayoutNodeProps,
  parent: LayoutNodeProps | null | undefined,
  viewport: FlexGridViewport = 'desktop',
  flexFallback?: string
): React.CSSProperties {
  if (!parent || !isGrid(parent)) {
    return flexFallback ? { flex: flexFallback, minWidth: 0 } : { minWidth: 0 };
  }
  const cols = effectiveCols(parent, viewport);
  const cs = viewport === 'mobile' ? 1 : Math.min(clamp(child.colSpan ?? 1, 1, GRID_MAX_COLS), parent.gridAutoFit ? GRID_MAX_COLS : cols);
  const rs = viewport === 'mobile' ? 1 : clamp(child.rowSpan ?? 1, 1, 12);
  return { gridColumn: `span ${cs}`, gridRow: `span ${rs}`, minWidth: 0 };
}

/**
 * CSS d'export responsive pour un conteneur grid (et/ou un enfant de grid).
 * - Si `node` est un conteneur grid → règles du conteneur + @media tablette/mobile.
 * - Si `parent` est un grid → déclarations d'élément (span) pour `node`.
 * Retourne '' pour un conteneur flex sans parent grid (le moteur flex existant s'en charge).
 */
export function generateNodeLayoutCss(
  node: LayoutNodeProps & { id: string },
  parent: (LayoutNodeProps & { id: string }) | null | undefined,
  selector: string,
  extraDecls: string[] = []
): string {
  const out: string[] = [];
  if (isGrid(node)) {
    const g = gaps(node);
    const cols = effectiveCols(node, 'desktop');
    const template = node.gridAutoFit
      ? `repeat(auto-fit, minmax(${Math.max(40, node.gridMinColPx ?? 180)}px, 1fr))`
      : `repeat(${cols}, minmax(0, 1fr))`;
    const decls = [
      'display: grid;',
      `grid-template-columns: ${template};`,
      `column-gap: ${g.col}px;`,
      `row-gap: ${g.row}px;`,
      node.gridDense ? 'grid-auto-flow: row dense;' : '',
      `align-items: ${node.alignItems || 'stretch'};`,
    ].filter(Boolean);
    out.push(`${selector} {\n  ${[...decls, ...extraDecls].join('\n  ')}\n}`);
    if (!node.gridAutoFit && cols > 2) {
      out.push(`@media (max-width: 1023px) {\n  ${selector} { grid-template-columns: repeat(2, minmax(0, 1fr)); }\n}`);
    }
    out.push(`@media (max-width: 767px) {\n  ${selector} { grid-template-columns: 1fr; }\n}`);
  } else if (isGrid(parent) && extraDecls.length) {
    out.push(`${selector} {\n  ${extraDecls.join('\n  ')}\n}`);
  }
  if (isGrid(parent)) {
    const pc = effectiveCols(parent!, 'desktop');
    const cs = Math.min(clamp(node.colSpan ?? 1, 1, GRID_MAX_COLS), parent!.gridAutoFit ? GRID_MAX_COLS : pc);
    const rs = clamp(node.rowSpan ?? 1, 1, 12);
    out.push(`${selector} {\n  grid-column: span ${cs};\n  grid-row: span ${rs};\n  min-width: 0;\n}`);
    if (cs > 1 || rs > 1) {
      out.push(`@media (max-width: 1023px) {\n  ${selector} { grid-column: span ${Math.min(cs, 2)}; }\n}`);
      out.push(`@media (max-width: 767px) {\n  ${selector} { grid-column: span 1 !important; grid-row: span 1 !important; }\n}`);
    }
  }
  return out.join('\n');
}

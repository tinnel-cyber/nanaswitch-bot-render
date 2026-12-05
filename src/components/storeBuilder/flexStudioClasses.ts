/** Registre de classes réutilisables FlexStudio (niveau projet) + export CSS avec états :hover. */
import type React from 'react';

export interface FlexStudioClassDef {
  /** Nom CSS (sans préfixe) – slug [a-z0-9-] ; exporté en `.fs-c-<name>` */
  name: string;
  bgColor?: string;
  color?: string;
  borderRadius?: number;
  paddingPx?: number;
  fontWeight?: number;
  boxShadow?: string;
  border?: string;
  hover?: {
    bgColor?: string;
    color?: string;
    boxShadow?: string;
    translateYPx?: number;
  };
}

export type FlexStudioClassRegistry = FlexStudioClassDef[];

export const DEFAULT_CLASS_REGISTRY: FlexStudioClassRegistry = [
  {
    name: 'card-glass',
    bgColor: 'rgba(15,23,42,0.7)',
    border: '1px solid rgba(59,130,246,0.35)',
    borderRadius: 16,
    paddingPx: 16,
    hover: { boxShadow: '0 8px 24px rgba(59,130,246,0.25)', translateYPx: -2 },
  },
  {
    name: 'btn-primary',
    bgColor: '#2563eb',
    color: '#ffffff',
    borderRadius: 12,
    fontWeight: 700,
    paddingPx: 12,
    hover: { bgColor: '#1d4ed8' },
  },
];

export const slugClassName = (raw: string): string =>
  raw.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');

export const classCssName = (name: string) => `fs-c-${slugClassName(name)}`;

/** Résout une liste de noms de classes en attribut class (ignore les inconnues). */
export function resolveClassAttr(names: string[] | undefined, registry: FlexStudioClassRegistry): string {
  if (!names?.length) return '';
  const known = new Set(registry.map((c) => slugClassName(c.name)));
  return names.filter((n) => known.has(slugClassName(n))).map(classCssName).join(' ');
}

/** Aperçu inline (canevas) des styles de base des classes appliquées. */
export function classPreviewStyle(
  names: string[] | undefined,
  registry: FlexStudioClassRegistry
): React.CSSProperties {
  const style: React.CSSProperties = {};
  (names || []).forEach((n) => {
    const c = registry.find((x) => slugClassName(x.name) === slugClassName(n));
    if (!c) return;
    if (c.bgColor) style.backgroundColor = c.bgColor;
    if (c.color) style.color = c.color;
    if (c.borderRadius !== undefined) style.borderRadius = c.borderRadius;
    if (c.paddingPx !== undefined) style.padding = c.paddingPx;
    if (c.fontWeight) style.fontWeight = c.fontWeight;
    if (c.boxShadow) style.boxShadow = c.boxShadow;
    if (c.border) style.border = c.border;
  });
  return style;
}

const safeVal = (v: string) => v.replace(/[;{}<>]/g, '');

export function exportClassRegistryToCss(registry: FlexStudioClassRegistry): string {
  const out: string[] = [];
  registry.forEach((c) => {
    const slug = slugClassName(c.name);
    if (!slug) return;
    const sel = `.fs-c-${slug}`;
    const base: string[] = [];
    if (c.bgColor) base.push(`background: ${safeVal(c.bgColor)};`);
    if (c.color) base.push(`color: ${safeVal(c.color)};`);
    if (c.border) base.push(`border: ${safeVal(c.border)};`);
    if (c.borderRadius !== undefined) base.push(`border-radius: ${Number(c.borderRadius) || 0}px;`);
    if (c.paddingPx !== undefined) base.push(`padding: ${Number(c.paddingPx) || 0}px;`);
    if (c.fontWeight) base.push(`font-weight: ${Number(c.fontWeight) || 400};`);
    if (c.boxShadow) base.push(`box-shadow: ${safeVal(c.boxShadow)};`);
    if (c.hover) base.push('transition: all 0.2s ease;');
    if (base.length) out.push(`${sel} {\n  ${base.join('\n  ')}\n}`);
    const h = c.hover;
    if (h) {
      const hd: string[] = [];
      if (h.bgColor) hd.push(`background: ${safeVal(h.bgColor)};`);
      if (h.color) hd.push(`color: ${safeVal(h.color)};`);
      if (h.boxShadow) hd.push(`box-shadow: ${safeVal(h.boxShadow)};`);
      if (typeof h.translateYPx === 'number' && h.translateYPx !== 0) hd.push(`transform: translateY(${h.translateYPx}px);`);
      if (hd.length) out.push(`${sel}:hover {\n  ${hd.join('\n  ')}\n}`);
    }
  });
  return out.join('\n\n');
}

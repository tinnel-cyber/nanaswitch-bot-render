import { APP_LOGIC_RUNTIME_JS, DEFAULT_APP_STATE } from './appLogicEngine';
import { publishFunnelBundle } from './funnelThemeExporter';
import { FlexGridSwitchInspector } from './FlexGridSwitchInspector';
import { effectiveCols, generateNodeLayoutCss, getChildItemStyle, getContainerLayoutStyle, isGrid } from './flexGridEngine';
import { CanvasDirectManipulator } from './CanvasDirectManipulator';
import { InlineEditableText } from './InlineEditableText';
import { ClassManagerPanel } from './ClassManagerPanel';
import {
  DEFAULT_CLASS_REGISTRY,
  FlexStudioClassRegistry,
  classPreviewStyle,
  exportClassRegistryToCss,
  resolveClassAttr,
  slugClassName,
} from './flexStudioClasses';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Clipboard,
  Code2,
  Copy,
  CopyPlus,
  Palette,
  Layers,
  Monitor,
  Plus,
  Redo2,
  Rocket,
  ExternalLink,
  Bookmark,
  FileText,
  RefreshCw,
  Unlink,
  ShieldCheck,
  Smartphone,
  Tablet,
  Undo2,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  X,
  Activity
} from 'lucide-react';

export interface FlexStudioDataSource {
  collection: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  filterField?: string;
  filterValue?: string;
  emptyText?: string;
}

export type FlexStudioBreakpoint = 'tablet' | 'mobile';
export type FlexStudioBreakpointAll = FlexStudioBreakpoint | 'desktop';

export interface FlexStudioResponsiveOverride {
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly';
  alignItems?: 'stretch' | 'flex-start' | 'center' | 'flex-end';
  flexWrap?: 'wrap' | 'nowrap';
  gapPx?: number;
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
}

export const FLEXSTUDIO_BREAKPOINT_MAX: Record<FlexStudioBreakpointAll, string> = {
  desktop: '(min-width: 1024px)',
  tablet: '(max-width: 1023px) and (min-width: 768px)',
  mobile: '(max-width: 767px)'
};

export interface FlexStudioNode {
  id: string;
  name: string;
  kind: 'container' | 'widget';
  // Container props
  flexDirection?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  justifyContent?: 'flex-start' | 'center' | 'flex-end' | 'space-between' | 'space-around' | 'space-evenly';
  alignItems?: 'stretch' | 'flex-start' | 'center' | 'flex-end';
  flexWrap?: 'wrap' | 'nowrap';
  gapPx?: number;
  stackOnMobile?: boolean;
  /** Moteur unifié Flex ↔ Grid (voir flexGridEngine.ts) */
  layoutMode?: 'flex' | 'grid';
  gridCols?: number;
  gridAutoFit?: boolean;
  gridMinColPx?: number;
  colGap?: number;
  rowGap?: number;
  gridDense?: boolean;
  /** Enfant d'un conteneur grid (cartes Bento) */
  colSpan?: number;
  rowSpan?: number;
  /** Classes réutilisables du projet (noms du classRegistry) */
  classNames?: string[];
  /** Padding du bloc (pas de 4px, poignée basse du canevas) */
  paddingPx?: number;
  /** Surcharges par breakpoint (tablette ≤1023px, mobile ≤767px) */
  responsive?: Partial<Record<FlexStudioBreakpoint, FlexStudioResponsiveOverride>>;
  /** Liaison aux données : ce conteneur répète ses enfants pour chaque élément de la collection ({{item.champ}}) */
  dataSource?: FlexStudioDataSource;
  /** Visibilité selon la session utilisateur */
  showWhen?: 'always' | 'loggedIn' | 'loggedOut';
  /** Widget formulaire : chemin AppState lié (ex: form.title) */
  bindPath?: string;
  inputType?: 'text' | 'email' | 'password' | 'number' | 'tel';
  /** Options séparées par des virgules pour widget select */
  options?: string;
  required?: boolean;
  minLength?: number;
  errorMessage?: string;
  /** ID du composant réutilisable maître dont ce nœud est une instance */
  componentId?: string;
  /** Workflow exécuté au clic (actions baas / navigate / setState…) */
  onClickActions?: any[];
  /** Masquer ce nœud sur certains breakpoints */
  hideOn?: FlexStudioBreakpoint[] | FlexStudioBreakpointAll[];
  children?: FlexStudioNode[];
  // Widget props
  widgetType?: 'heading' | 'text' | 'button' | 'badge' | 'image' | 'video' | 'input' | 'select' | 'checkbox' | 'card' | 'list' | 'divider' | 'html';
  content?: string;
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
  color?: string;
  bgColor?: string;
  href?: string;
}

export interface FlexStudioDesignTokens {
  primaryColor: string;
  bgColor: string;
  surfaceColor: string;
  textColor: string;
  fontFamily: string;
  radiusPx: number;
}

export const DEFAULT_DESIGN_TOKENS: FlexStudioDesignTokens = {
  primaryColor: '#2563eb',
  bgColor: '#040a18',
  surfaceColor: '#071126',
  textColor: '#f8fafc',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  radiusPx: 12
};

export interface FlexStudioComponent {
  id: string;
  name: string;
  root: FlexStudioNode;
  updatedAt: string;
}

export interface FlexStudioPage {
  id: string;
  name: string;
  slug: string; // ex: '/' pour Accueil, '/tarifs' pour Tarifs, '/element/:id' pour route dynamique
  detailCollection?: string;
  tree: FlexStudioNode;
}

export interface FlexStudioProModalProps {
  isOpen: boolean;
  initialTree?: FlexStudioNode | null;
  initialPages?: FlexStudioPage[] | null;
  projectTitle?: string;
  onClose: () => void;
  onApplyToBuilder: (payload: {
    tree: FlexStudioNode;
    exportedCode: string;
    columnsCount: number;
    gapPx: number;
    pages?: FlexStudioPage[];
  }) => void;
}

const uid = (prefix = 'node') =>
  `${prefix}_${Math.random().toString(36).slice(2, 7)}_${Date.now().toString(36).slice(-3)}`;

export function createDefaultFlexStudioTree(): FlexStudioNode {
  return {
    id: 'root_1',
    name: 'Section Héro (Multi-Colonnes)',
    kind: 'container',
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'stretch',
    flexWrap: 'wrap',
    gapPx: 16,
    stackOnMobile: true,
    children: [
      {
        id: 'col_101',
        name: 'Colonne 1 — Offre Starter',
        kind: 'container',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'stretch',
        flexWrap: 'nowrap',
        gapPx: 12,
        stackOnMobile: false,
        children: [
          {
            id: 'w_102',
            name: 'Titre : Starter',
            kind: 'widget',
            widgetType: 'heading',
            content: 'Starter',
            fontSize: 20,
            color: '#ffffff'
          },
          {
            id: 'w_103',
            name: 'Description courte',
            kind: 'widget',
            widgetType: 'text',
            content: 'Lancez votre première boutique et encaissez en Mobile Money.',
            fontSize: 13,
            color: '#94a3b8'
          },
          {
            id: 'w_104',
            name: 'Bouton Action',
            kind: 'widget',
            widgetType: 'button',
            content: 'Démarrer',
            color: '#ffffff',
            bgColor: '#2563eb'
          }
        ]
      },
      {
        id: 'col_105',
        name: 'Colonne 2 — Offre Pro',
        kind: 'container',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'stretch',
        flexWrap: 'nowrap',
        gapPx: 12,
        stackOnMobile: false,
        children: [
          {
            id: 'w_106',
            name: 'Titre : Pro Studio',
            kind: 'widget',
            widgetType: 'heading',
            content: 'Pro Studio',
            fontSize: 20,
            color: '#ffffff'
          },
          {
            id: 'sub_107',
            name: 'Ligne Badges',
            kind: 'container',
            flexDirection: 'row',
            justifyContent: 'flex-start',
            alignItems: 'center',
            flexWrap: 'wrap',
            gapPx: 8,
            stackOnMobile: false,
            children: [
              {
                id: 'w_108',
                name: 'Badge Populaire',
                kind: 'widget',
                widgetType: 'badge',
                content: 'Populaire',
                color: '#93c5fd',
                bgColor: '#1e3a8a'
              },
              {
                id: 'w_109',
                name: 'Prix 29€/m',
                kind: 'widget',
                widgetType: 'text',
                content: '29 € / mois',
                fontSize: 14,
                color: '#e2e8f0'
              }
            ]
          },
          {
            id: 'w_110',
            name: 'Bouton Choisir',
            kind: 'widget',
            widgetType: 'button',
            content: 'Choisir Pro',
            color: '#ffffff',
            bgColor: '#1d4ed8'
          }
        ]
      }
    ]
  };
}

function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildResponsiveRules(node: FlexStudioNode, selector: string): string {
  const out: string[] = [];
  const hide = (node.hideOn || []) as FlexStudioBreakpointAll[];
  (['tablet', 'mobile'] as FlexStudioBreakpoint[]).forEach((bp) => {
    const ov = node.responsive?.[bp];
    const decls: string[] = [];
    const textDecls: string[] = [];
    if (ov) {
      if (ov.flexDirection) decls.push(`flex-direction: ${ov.flexDirection};`);
      if (ov.justifyContent) decls.push(`justify-content: ${ov.justifyContent};`);
      if (ov.alignItems) decls.push(`align-items: ${ov.alignItems};`);
      if (ov.flexWrap) decls.push(`flex-wrap: ${ov.flexWrap};`);
      if (typeof ov.gapPx === 'number') decls.push(`gap: ${ov.gapPx}px;`);
      if (typeof ov.fontSize === 'number') textDecls.push(`font-size: ${ov.fontSize}px !important;`);
      if (ov.textAlign) textDecls.push(`text-align: ${ov.textAlign} !important;`);
    }
    if (hide.includes(bp)) decls.push('display: none !important;');
    if (decls.length || textDecls.length) {
      const body: string[] = [];
      if (decls.length) body.push(`  ${selector} { ${decls.join(' ')} }`);
      if (textDecls.length) body.push(`  ${selector}, ${selector} * { ${textDecls.join(' ')} }`);
      out.push(`@media ${FLEXSTUDIO_BREAKPOINT_MAX[bp]} {\n${body.join('\n')}\n}`);
    }
  });
  if (hide.includes('desktop')) {
    out.push(`@media ${FLEXSTUDIO_BREAKPOINT_MAX.desktop} {\n  ${selector} { display: none !important; }\n}`);
  }
  return out.join('\n');
}

const collKey = (c: string) => String(c || '').replace(/[^a-zA-Z0-9_-]/g, '');

function nodeUsesData(node: FlexStudioNode): boolean {
  if (node.dataSource?.collection || (node.showWhen && node.showWhen !== 'always')) return true;
  if (node.bindPath || node.required || (node.onClickActions && node.onClickActions.length)) return true;
  if (node.kind === 'widget' && typeof node.content === 'string' && node.content.includes('{{')) return true;
  return (node.children || []).some(nodeUsesData);
}

function dataAttrs(node: FlexStudioNode): string {
  let a = '';
  if (node.showWhen === 'loggedIn') a += ` data-visible-if="${escapeHtml('{"path":"auth.token"}')}"`;
  if (node.showWhen === 'loggedOut') a += ` data-visible-if="${escapeHtml('{"path":"auth.token","not":true}')}"`;
  if (node.onClickActions && node.onClickActions.length) {
    a += ` data-on-click="${escapeHtml(JSON.stringify(node.onClickActions))}" style="cursor:pointer;"`;
  }
  return a;
}

export function generateFlexStudioHtmlCss(
  root: FlexStudioNode,
  options: { projectId?: string; tokens?: FlexStudioDesignTokens; classRegistry?: FlexStudioClassRegistry } = {}
): {
  html: string;
  css: string;
  fullCode: string;
} {
  const cssRules: string[] = [];
  const parentOf = new Map<string, FlexStudioNode>();
  const registry = options.classRegistry || [];

  const renderNode = (
    node: FlexStudioNode,
    depth: number,
    parentCols: number,
    parentGap: number
  ): string => {
    let raw = renderNodeRaw(node, depth, parentCols, parentGap);
    if (node.kind !== 'widget') return raw;
    // Templates {{...}} : mis à jour par le runtime (AppState) ; {{item.x}} résolu dans les répétitions
    if (typeof node.content === 'string' && node.content.includes('{{')) {
      raw = raw.replace(
        /class="(widget-(?:heading|text|button|badge))"/,
        `class="$1" data-bind-template="${escapeHtml(node.content)}"`
      );
    }

    const rules = buildResponsiveRules(node, `.rsp-${node.id}`);
    if (rules) cssRules.push(rules);
    const attrs = dataAttrs(node);
    const gridParent = parentOf.get(node.id);
    const inGrid = isGrid(gridParent);
    if (inGrid) cssRules.push(generateNodeLayoutCss(node as any, gridParent as any, `.gs-${node.id}`));
    const userCls = resolveClassAttr(node.classNames, registry);
    const hasPad = typeof node.paddingPx === 'number' && node.paddingPx > 0;
    if (hasPad) cssRules.push(`.pd-${node.id} {\n  padding: ${Math.round(node.paddingPx as number)}px;\n}`);
    if (!rules && !attrs && !inGrid && !userCls && !hasPad) return raw;
    const clsNames = [rules ? `rsp-${node.id}` : '', inGrid ? `gs-${node.id}` : '', userCls, hasPad ? `pd-${node.id}` : ''].filter(Boolean).join(' ');
    const cls = clsNames ? ` class="${clsNames}"` : '';
    return `${'  '.repeat(depth)}<div${cls}${attrs}>\n${raw}\n${'  '.repeat(depth)}</div>`;
  };

  const renderNodeRaw = (
    node: FlexStudioNode,
    depth: number,
    parentCols: number,
    parentGap: number
  ): string => {
    const indent = '  '.repeat(depth);
    if (node.kind === 'widget') {
      const wt = node.widgetType || 'text';
      const content = escapeHtml(node.content || node.name);
      const align = node.textAlign || 'left';
      if (wt === 'heading') {
        return `${indent}<div class="widget-heading" style="font-size:${node.fontSize || 20}px;font-weight:800;text-align:${align};color:${node.color || '#ffffff'};">${content}</div>`;
      }
      if (wt === 'button') {
        return `${indent}<div style="text-align:${align};"><a href="${escapeHtml(node.href || '#')}" class="widget-button" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 16px;border-radius:10px;font-weight:700;font-size:13px;text-decoration:none;background:${node.bgColor || '#2563eb'};color:${node.color || '#ffffff'};">${content}</a></div>`;
      }
      if (wt === 'badge') {
        return `${indent}<div style="text-align:${align};"><span class="widget-badge" style="display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;background:${node.bgColor || '#1e3a8a'};color:${node.color || '#93c5fd'};">${content}</span></div>`;
      }
      if (wt === 'image') {
        return `${indent}<img src="${escapeHtml(node.content || 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=700&q=80')}" alt="${escapeHtml(node.name)}" style="width:100%;max-height:240px;object-fit:cover;border-radius:12px;" />`;
      }
      if (wt === 'video') {
        return `${indent}<video src="${escapeHtml(node.content || '')}" controls style="width:100%;max-height:260px;border-radius:12px;background:#02040a;"></video>`;
      }
      if (wt === 'input') {
        const itype = node.inputType || 'text';
        const reqAttr = node.required ? ' required' : '';
        const minAttr = node.minLength ? ` minlength="${node.minLength}"` : '';
        const errAttr = node.errorMessage ? ` data-error-msg="${escapeHtml(node.errorMessage)}"` : '';
        const bindAttr = node.bindPath ? ` data-bind-path="${escapeHtml(node.bindPath)}"` : '';
        return `${indent}<div data-fs-field style="width:100%;"><input type="${itype}" placeholder="${content}"${bindAttr}${reqAttr}${minAttr}${errAttr} style="width:100%;padding:10px 14px;border-radius:10px;border:1px solid rgba(59,130,246,0.4);background:#071126;color:#ffffff;font-size:13px;" /><div class="fs-field-error" style="display:none;color:#fb7185;font-size:11px;margin-top:4px;font-weight:600;"></div></div>`;
      }
      if (wt === 'select') {
        const opts = String(node.options || 'Option 1, Option 2, Option 3')
          .split(',')
          .map((o) => o.trim())
          .filter(Boolean);
        const reqAttr = node.required ? ' required' : '';
        const errAttr = node.errorMessage ? ` data-error-msg="${escapeHtml(node.errorMessage)}"` : '';
        const bindAttr = node.bindPath ? ` data-bind-path="${escapeHtml(node.bindPath)}"` : '';
        const optTags = [
          `<option value="">${content || 'Choisir...'}</option>`,
          ...opts.map((o) => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`)
        ].join('');
        return `${indent}<div data-fs-field style="width:100%;"><select${bindAttr}${reqAttr}${errAttr} style="width:100%;padding:10px 14px;border-radius:10px;border:1px solid rgba(59,130,246,0.4);background:#071126;color:#ffffff;font-size:13px;">${optTags}</select><div class="fs-field-error" style="display:none;color:#fb7185;font-size:11px;margin-top:4px;font-weight:600;"></div></div>`;
      }
      if (wt === 'checkbox') {
        const reqAttr = node.required ? ' required' : '';
        const errAttr = node.errorMessage ? ` data-error-msg="${escapeHtml(node.errorMessage)}"` : '';
        const bindAttr = node.bindPath ? ` data-bind-path="${escapeHtml(node.bindPath)}"` : '';
        return `${indent}<div data-fs-field style="width:100%;"><label style="display:flex;align-items:center;gap:8px;font-size:13px;color:${node.color || '#e2e8f0'};cursor:pointer;"><input type="checkbox"${bindAttr}${reqAttr}${errAttr} style="width:16px;height:16px;accent-color:#2563eb;" /><span>${content}</span></label><div class="fs-field-error" style="display:none;color:#fb7185;font-size:11px;margin-top:4px;font-weight:600;"></div></div>`;
      }
      if (wt === 'card') {
        return `${indent}<div class="widget-card" style="padding:16px;border-radius:14px;background:${node.bgColor || '#071126'};border:1px solid rgba(59,130,246,0.35);text-align:${align};color:${node.color || '#ffffff'};font-size:${node.fontSize || 14}px;">${content}</div>`;
      }
      if (wt === 'list') {
        const items = String(node.content || '').split(',').map((s) => s.trim()).filter(Boolean);
        return `${indent}<ul class="widget-list" style="margin:0;padding-left:18px;text-align:${align};color:${node.color || '#cbd5e1'};font-size:${node.fontSize || 13}px;line-height:1.7;">${items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}</ul>`;
      }
      if (wt === 'divider') {
        return `${indent}<hr style="border:none;border-top:1px solid rgba(59,130,246,0.35);margin:8px 0;width:100%;" />`;
      }
      if (wt === 'html') {
        return `${indent}<div class="widget-html">${node.content || ''}</div>`;
      }
      return `${indent}<div class="widget-text" style="font-size:${node.fontSize || 13}px;line-height:1.5;text-align:${align};color:${node.color || '#cbd5e1'};">${content}</div>`;
    }

    const cls = depth === 0 ? `flex-box-${node.id}` : `flex-box-${node.id}`;
    const dir = node.flexDirection || 'row';
    const justify = node.justifyContent || 'flex-start';
    const align = node.alignItems || 'stretch';
    const wrap = node.flexWrap || 'wrap';
    const gap = typeof node.gapPx === 'number' ? node.gapPx : 16;
    const children = Array.isArray(node.children) ? node.children : [];
    children.forEach((c) => parentOf.set(c.id, node));
    const parentNode = parentOf.get(node.id);

    let flexBasisRule = '';
    if (isGrid(parentNode)) {
      flexBasisRule = '';
    } else if (depth > 0 && parentCols > 1) {
      const totalGap = parentGap * (parentCols - 1);
      flexBasisRule = `\n  flex: 1 1 calc((100% - ${totalGap}px) / ${parentCols});\n  min-width: 0;`;
    } else if (depth > 0) {
      flexBasisRule = `\n  flex: 1 1 100%;\n  min-width: 0;`;
    }

    let rule = isGrid(node)
      ? generateNodeLayoutCss(node as any, parentNode as any, `.${cls}`)
      : `.${cls} {
  display: flex;
  flex-direction: ${dir};
  justify-content: ${justify};
  align-items: ${align};
  flex-wrap: ${wrap};
  gap: ${gap}px;${flexBasisRule}
}`;
    if (!isGrid(node) && isGrid(parentNode)) {
      rule += `\n${generateNodeLayoutCss(node as any, parentNode as any, `.${cls}`)}`;
    }
    if (!isGrid(node) && node.stackOnMobile && dir.startsWith('row')) {
      rule += `\n@media (max-width: 767px) {\n  .${cls} { flex-direction: column; }\n}`;
    }
    cssRules.push(rule);
    const rsp = buildResponsiveRules(node, `.${cls}`);
    if (rsp) cssRules.push(rsp);

    const containerChildCount = children.filter((c) => c.kind === 'container').length;
    const childHtml = children
      .map((ch) =>
        renderNode(
          ch,
          depth + 1,
          dir.startsWith('row') ? Math.max(containerChildCount, children.length) : 1,
          gap
        )
      )
      .join('\n');

    let extra = dataAttrs(node);
    const ds = node.dataSource;
    if (ds?.collection) {
      const c = collKey(ds.collection);
      const query: Record<string, string | number> = {};
      if (ds.sortBy) { query._sort = ds.sortBy; query._order = ds.sortOrder || 'asc'; }
      if (ds.limit) query._limit = ds.limit;
      if (ds.filterField && ds.filterValue !== undefined && ds.filterValue !== '') query[ds.filterField] = ds.filterValue;
      const mount = [{ type: 'baas', op: 'list', collection: c, saveTo: c, ...(Object.keys(query).length ? { query } : {}) }];
      extra += ` data-fs-repeat="${escapeHtml(c)}" data-on-mount="${escapeHtml(JSON.stringify(mount))}"`;
      if (ds.emptyText) extra += ` data-fs-empty="${escapeHtml(escapeHtml(ds.emptyText))}"`;
    }
    const containerUserCls = resolveClassAttr(node.classNames, registry);
    return `${indent}<div class="${cls}${containerUserCls ? ' ' + containerUserCls : ''}"${extra}>\n${childHtml}\n${indent}</div>`;
  };

  const html = renderNode(root, 0, 1, 0);
  const tk = options.tokens || DEFAULT_DESIGN_TOKENS;
  const rootVars = `:root { --fs-primary: ${tk.primaryColor}; --fs-bg: ${tk.bgColor}; --fs-surface: ${tk.surfaceColor}; --fs-text: ${tk.textColor}; --fs-font: ${tk.fontFamily}; --fs-radius: ${tk.radiusPx}px; }`;
  const registryCss = exportClassRegistryToCss(registry);
  const css = `${rootVars}\n\n${registryCss ? registryCss + '\n\n' : ''}${cssRules.join('\n\n')}`;
  let fullCode = `<!-- HTML Structure -->\n${html}\n\n<style>\n${css}\n</style>`;
  if (nodeUsesData(root)) {
    const initial = { ...DEFAULT_APP_STATE, baas: { projectId: options.projectId || 'default' } };
    const safeJson = JSON.stringify(initial).replace(/</g, '\\u003c');
    const runtime = APP_LOGIC_RUNTIME_JS.replace(/<\/script/gi, '<\\/script');
    fullCode += `\n\n<!-- Runtime données (AppState, collections BaaS, comptes) -->\n<script>window.__NF_INITIAL_APP_STATE__ = ${safeJson};</script>\n<script>${runtime}</script>`;
  }
  return { html, css, fullCode };
}

const slugToFile = (slug: string, index: number): string => {
  const clean = String(slug || '').replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9_-]/g, '-');
  if (!clean || index === 0 && slug === '/') return 'index.html';
  return `${clean}.html`;
};

const buildStandaloneHtmlDoc = (title: string, bodyHtml: string, css: string, extraScripts = '', tokens: FlexStudioDesignTokens = DEFAULT_DESIGN_TOKENS): string => `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: ${tokens.fontFamily}; background: ${tokens.bgColor}; color: ${tokens.textColor}; padding: 16px; }
${css}
  </style>
</head>
<body>
${bodyHtml}
${extraScripts}
</body>
</html>`;

const extractParamName = (slug: string): string => {
  const m = String(slug || '').match(/:([a-zA-Z0-9_]+)/);
  return m ? m[1] : 'id';
};

export function generateFlexStudioMultiPageBundle(
  pages: FlexStudioPage[],
  options: { projectId?: string; projectTitle?: string; tokens?: FlexStudioDesignTokens; classRegistry?: FlexStudioClassRegistry } = {}
): Record<string, string> {
  const files: Record<string, string> = {};
  const list: FlexStudioPage[] = pages.length
    ? pages
    : [{ id: 'p_home', name: 'Accueil', slug: '/', tree: createDefaultFlexStudioTree() }];
  const staticPages = list.filter((pg) => !pg.slug.includes(':'));
  const dynamicPages = list.filter((pg) => pg.slug.includes(':'));
  const routePatterns = list.map((pg) => pg.slug || '/');

  const dynRendered = dynamicPages.map((pg) => {
    const { html, css } = generateFlexStudioHtmlCss(pg.tree, options);
    const colAttr = pg.detailCollection ? ` data-fs-detail-col="${escapeHtml(collKey(pg.detailCollection))}"` : '';
    const paramAttr = ` data-fs-detail-param="${escapeHtml(extractParamName(pg.slug))}"`;
    return {
      css,
      wrappedHtml: `<div data-fs-route="${escapeHtml(pg.slug)}"${colAttr}${paramAttr} hidden>\n${html}\n</div>`
    };
  });

  const buildRuntime = (baseExtra: string, forceRuntime: boolean) => {
    if (!forceRuntime && !baseExtra) return '';
    const patScript = `<script>window.__NF_ROUTE_PATTERNS__ = ${JSON.stringify(routePatterns)};</script>`;
    if (baseExtra) return `${patScript}\n${baseExtra}`;
    const initial = { ...DEFAULT_APP_STATE, baas: { projectId: options.projectId || 'default' } };
    const safeJson = JSON.stringify(initial).replace(/</g, '\\u003c');
    const runtime = APP_LOGIC_RUNTIME_JS.replace(/<\/script/gi, '<\\/script');
    return `${patScript}\n<script>window.__NF_INITIAL_APP_STATE__ = ${safeJson};</script>\n<script>${runtime}</script>`;
  };

  staticPages.forEach((pg, idx) => {
    const fileName = slugToFile(pg.slug, idx);
    const { html, css, fullCode } = generateFlexStudioHtmlCss(pg.tree, options);
    const scriptMarker = '<!-- Runtime données';
    const scriptIdx = fullCode.indexOf(scriptMarker);
    const baseExtra = scriptIdx >= 0 ? fullCode.slice(scriptIdx) : '';
    const isIndex = fileName === 'index.html';
    const combinedHtml =
      isIndex && dynRendered.length > 0
        ? `<div data-fs-route="/">\n${html}\n</div>\n${dynRendered.map((d) => d.wrappedHtml).join('\n')}`
        : html;
    const combinedCss =
      isIndex && dynRendered.length > 0
        ? `${css}\n\n${dynRendered.map((d) => d.css).join('\n\n')}`
        : css;
    const extraScripts = buildRuntime(baseExtra, isIndex && dynRendered.length > 0);
    const title = options.projectTitle ? `${pg.name} — ${options.projectTitle}` : pg.name;
    files[fileName] = buildStandaloneHtmlDoc(
      title,
      combinedHtml,
      combinedCss,
      extraScripts,
      options.tokens || DEFAULT_DESIGN_TOKENS
    );
  });

  if (!files['index.html']) {
    const fallbackHtml = dynRendered.map((d) => d.wrappedHtml).join('\n');
    const fallbackCss = dynRendered.map((d) => d.css).join('\n\n');
    files['index.html'] = buildStandaloneHtmlDoc(
      options.projectTitle || 'Application',
      fallbackHtml,
      fallbackCss,
      buildRuntime('', true),
      options.tokens || DEFAULT_DESIGN_TOKENS
    );
  }
  return files;
}

function cloneNodeWithFreshIds(node: FlexStudioNode, componentId?: string): FlexStudioNode {
  const cloned: FlexStudioNode = {
    ...JSON.parse(JSON.stringify(node)),
    id: uid(node.kind === 'container' ? 'box' : 'w')
  };
  if (componentId) cloned.componentId = componentId;
  if (Array.isArray(cloned.children)) {
    cloned.children = cloned.children.map((ch) => cloneNodeWithFreshIds(ch));
  }
  return cloned;
}

function syncComponentInstancesInTree(
  node: FlexStudioNode,
  componentId: string,
  masterRoot: FlexStudioNode
): FlexStudioNode {
  if (node.componentId === componentId) {
    const fresh = cloneNodeWithFreshIds(masterRoot, componentId);
    fresh.id = node.id;
    return fresh;
  }
  if (!Array.isArray(node.children)) return node;
  return {
    ...node,
    children: node.children.map((ch) => syncComponentInstancesInTree(ch, componentId, masterRoot))
  };
}

function findNodeById(node: FlexStudioNode, id: string): FlexStudioNode | null {
  if (node.id === id) return node;
  for (const child of node.children || []) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return null;
}

function updateNodeInTree(
  node: FlexStudioNode,
  targetId: string,
  updater: (n: FlexStudioNode) => FlexStudioNode
): FlexStudioNode {
  if (node.id === targetId) return updater(node);
  if (!node.children) return node;
  return {
    ...node,
    children: node.children.map((ch) => updateNodeInTree(ch, targetId, updater))
  };
}

function deleteNodeInTree(node: FlexStudioNode, targetId: string): FlexStudioNode {
  if (!node.children) return node;
  return {
    ...node,
    children: node.children
      .filter((ch) => ch.id !== targetId)
      .map((ch) => deleteNodeInTree(ch, targetId))
  };
}

export type FlexStudioPreviewDevice = 'desktop' | 'tablet' | 'mobile';

/** Résout un nœud pour l'aperçu d'un appareil (surcharges responsive + empilement mobile). */
function resolveForDevice(node: FlexStudioNode, device: FlexStudioPreviewDevice): FlexStudioNode {
  if (device === 'desktop') return node;
  const ov = node.responsive?.[device];
  let out: FlexStudioNode = ov ? { ...node, ...ov } : node;
  if (
    device === 'mobile' &&
    node.kind === 'container' &&
    node.stackOnMobile &&
    !ov?.flexDirection &&
    (out.flexDirection || 'row').startsWith('row')
  ) {
    out = { ...out, flexDirection: 'column' };
  }
  return out;
}

function isHiddenOn(node: FlexStudioNode, device: FlexStudioPreviewDevice): boolean {
  return ((node.hideOn || []) as FlexStudioBreakpointAll[]).includes(device);
}

function containsNode(node: FlexStudioNode, id: string): boolean {
  if (node.id === id) return true;
  return (node.children || []).some((c) => containsNode(c, id));
}

function findParentId(root: FlexStudioNode, id: string): string | null {
  for (const c of root.children || []) {
    if (c.id === id) return root.id;
    const r = findParentId(c, id);
    if (r) return r;
  }
  return null;
}

/** Déplace un nœud : avant / après la cible, ou à l'intérieur (fin) d'un conteneur. */
function moveNodeInTree(
  root: FlexStudioNode,
  dragId: string,
  targetId: string,
  pos: 'before' | 'after' | 'inside'
): FlexStudioNode {
  if (dragId === root.id || dragId === targetId) return root;
  const dragged = findNodeById(root, dragId);
  if (!dragged || containsNode(dragged, targetId)) return root; // interdit : dans soi-même
  if (pos !== 'inside' && targetId === root.id) return root;
  const without = deleteNodeInTree(root, dragId);
  if (pos === 'inside') {
    return updateNodeInTree(without, targetId, (n) =>
      n.kind === 'container' ? { ...n, children: [...(n.children || []), dragged] } : n
    );
  }
  const parentId = findParentId(without, targetId);
  if (!parentId) return root;
  return updateNodeInTree(without, parentId, (p) => {
    const kids = [...(p.children || [])];
    const idx = kids.findIndex((k) => k.id === targetId);
    kids.splice(pos === 'before' ? idx : idx + 1, 0, dragged);
    return { ...p, children: kids };
  });
}

function computeSurveillance(root: FlexStudioNode): {
  issues: Array<{ id: string; nodeId: string; msg: string; severity: 'warn' | 'err' }>;
  score: number;
  totalNodes: number;
} {
  const issues: Array<{ id: string; nodeId: string; msg: string; severity: 'warn' | 'err' }> = [];
  let totalNodes = 0;

  let headingCount = 0;
  const walk = (n: FlexStudioNode, depth: number) => {
    totalNodes += 1;
    if (n.kind === 'widget') {
      const wt = n.widgetType || 'text';
      if (wt === 'heading') headingCount += 1;
      if (wt === 'image' && (!n.name || n.name === 'Nouvelle Image')) {
        issues.push({ id: `alt_${n.id}`, nodeId: n.id, msg: `Accessibilité : "${n.name || 'Image'}" a un texte alternatif générique.`, severity: 'warn' });
      }
      if (wt === 'button' && !String(n.content || '').trim()) {
        issues.push({ id: `btn_${n.id}`, nodeId: n.id, msg: `Accessibilité : le bouton "${n.name}" n'a pas de libellé.`, severity: 'err' });
      }
      if ((wt === 'input' || wt === 'select' || wt === 'checkbox') && !String(n.content || '').trim()) {
        issues.push({ id: `lbl_${n.id}`, nodeId: n.id, msg: `Accessibilité : le champ "${n.name}" n'a ni placeholder ni libellé.`, severity: 'warn' });
      }
      if ((wt === 'text' || wt === 'heading') && typeof n.fontSize === 'number' && n.fontSize < 12) {
        issues.push({ id: `fs_${n.id}`, nodeId: n.id, msg: `Lisibilité : "${n.name}" a une taille < 12px (${n.fontSize}px).`, severity: 'warn' });
      }
    }
    if (n.kind === 'container') {
      const ch = n.children || [];
      if (ch.length === 0) {
        issues.push({
          id: `empty_${n.id}`,
          nodeId: n.id,
          msg: `"${n.name}" est vide (ajoutez un bloc ou un conteneur).`,
          severity: 'warn'
        });
      }
      if ((n.flexDirection || 'row').startsWith('row') && ch.length > 1) {
        if (n.flexWrap === 'nowrap') {
          issues.push({
            id: `wrap_${n.id}`,
            nodeId: n.id,
            msg: `"${n.name}" en ligne a wrap=nowrap (risque de débordement).`,
            severity: 'err'
          });
        }
        if (!n.stackOnMobile) {
          issues.push({
            id: `mob_${n.id}`,
            nodeId: n.id,
            msg: `"${n.name}" n'empile pas ses colonnes sur mobile.`,
            severity: 'warn'
          });
        }
      }
      if (depth >= 4) {
        issues.push({
          id: `depth_${n.id}`,
          nodeId: n.id,
          msg: `"${n.name}" dépasse 4 niveaux d'imbrication (Niv.${depth + 1}).`,
          severity: 'warn'
        });
      }
      ch.forEach((c) => walk(c, depth + 1));
    }
  };

  walk(root, 0);
  const penalty = issues.reduce((acc, it) => acc + (it.severity === 'err' ? 20 : 10), 0);
  return {
    issues,
    score: Math.max(0, 100 - penalty),
    totalNodes
  };
}

const DEPTH_COLORS = ['#22d3ee', '#6366f1', '#10b981', '#f59e0b', '#ec4899'];

export const FlexStudioProModal: React.FC<FlexStudioProModalProps> = ({
  isOpen,
  initialTree,
  initialPages,
  projectTitle = 'Mon Projet',
  onClose,
  onApplyToBuilder
}) => {
  const [pages, setPages] = useState<FlexStudioPage[]>(() => {
    if (initialPages && initialPages.length > 0) {
      return JSON.parse(JSON.stringify(initialPages));
    }
    const baseTree = initialTree ? JSON.parse(JSON.stringify(initialTree)) : createDefaultFlexStudioTree();
    return [{ id: 'page_home', name: 'Accueil', slug: '/', tree: baseTree }];
  });
  const [activePageId, setActivePageId] = useState<string>(() =>
    initialPages && initialPages.length > 0 ? initialPages[0].id : 'page_home'
  );
  const activePage = useMemo(
    () => pages.find((pg) => pg.id === activePageId) || pages[0],
    [pages, activePageId]
  );

  const [isPublishOpen, setIsPublishOpen] = useState(false);
  const [publishSubdomain, setPublishSubdomain] = useState(() =>
    String(projectTitle || 'mon-app')
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mon-app'
  );
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishResult, setPublishResult] = useState<{ publicUrl: string; fileCount?: number } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [tree, setTreeRaw] = useState<FlexStudioNode>(() =>
    initialTree ? JSON.parse(JSON.stringify(initialTree)) : createDefaultFlexStudioTree()
  );
  const treeRef = useRef(tree);
  treeRef.current = tree;
  const pastRef = useRef<FlexStudioNode[]>([]);
  const futureRef = useRef<FlexStudioNode[]>([]);
  const [, setHistoryTick] = useState(0);

  /** setTree avec historique annuler/rétablir (100 niveaux). */
  const setTree = useCallback(
    (updater: FlexStudioNode | ((prev: FlexStudioNode) => FlexStudioNode)) => {
      const prev = treeRef.current;
      const next = typeof updater === 'function' ? (updater as any)(prev) : updater;
      if (next === prev) return;
      pastRef.current.push(prev);
      if (pastRef.current.length > 100) pastRef.current.shift();
      futureRef.current = [];
      treeRef.current = next;
      setTreeRaw(next);
      setPages((ps) => ps.map((pg) => (pg.id === activePageId ? { ...pg, tree: next } : pg)));
      setHistoryTick((t) => t + 1);
    },
    []
  );

  const undo = useCallback(() => {
    const prev = pastRef.current.pop();
    if (!prev) return;
    futureRef.current.push(treeRef.current);
    treeRef.current = prev;
    setTreeRaw(prev);
    setHistoryTick((t) => t + 1);
  }, []);

  const redo = useCallback(() => {
    const nxt = futureRef.current.pop();
    if (!nxt) return;
    pastRef.current.push(treeRef.current);
    treeRef.current = nxt;
    setTreeRaw(nxt);
    setHistoryTick((t) => t + 1);
  }, []);

  const [clickCollection, setClickCollection] = useState('');
  const [designTokens, setDesignTokens] = useState<FlexStudioDesignTokens>(() => {
    try {
      const saved = localStorage.getItem('flexstudio_design_tokens_v1');
      return saved ? { ...DEFAULT_DESIGN_TOKENS, ...JSON.parse(saved) } : DEFAULT_DESIGN_TOKENS;
    } catch {
      return DEFAULT_DESIGN_TOKENS;
    }
  });
  const updateDesignTokens = (patch: Partial<FlexStudioDesignTokens>) => {
    setDesignTokens((prev) => {
      const next = { ...prev, ...patch };
      try { localStorage.setItem('flexstudio_design_tokens_v1', JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const [classRegistry, setClassRegistry] = useState<FlexStudioClassRegistry>(() => {
    try {
      const saved = localStorage.getItem('flexstudio_class_registry_v1');
      return saved ? JSON.parse(saved) : DEFAULT_CLASS_REGISTRY;
    } catch {
      return DEFAULT_CLASS_REGISTRY;
    }
  });
  const updateClassRegistry = (next: FlexStudioClassRegistry) => {
    setClassRegistry(next);
    try { localStorage.setItem('flexstudio_class_registry_v1', JSON.stringify(next)); } catch {}
  };
  const [clipboardNode, setClipboardNode] = useState<FlexStudioNode | null>(null);
  const [previewDevice, setPreviewDevice] = useState<FlexStudioPreviewDevice>('desktop');
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropHint, setDropHint] = useState<{ id: string; pos: 'before' | 'after' | 'inside' } | null>(null);
  const [activeTab, setActiveTab] = useState<'editor' | 'controls' | 'surveillance'>('editor');
  const [selectedId, setSelectedId] = useState<string>(() => (initialTree || createDefaultFlexStudioTree()).id);

  const duplicateSelected = useCallback(() => {
    const target = findNodeById(treeRef.current, selectedId);
    if (!target || target.id === treeRef.current.id) return;
    const copy = cloneNodeWithFreshIds(target);
    copy.name = `${target.name} (copie)`;
    const parentId = findParentId(treeRef.current, target.id) || treeRef.current.id;
    setTree((prev) =>
      updateNodeInTree(prev, parentId, (p) => {
        const kids = [...(p.children || [])];
        const idx = kids.findIndex((k) => k.id === target.id);
        kids.splice(idx >= 0 ? idx + 1 : kids.length, 0, copy);
        return { ...p, children: kids };
      })
    );
    setSelectedId(copy.id);
  }, [selectedId, setTree]);

  const copySelected = useCallback(() => {
    const target = findNodeById(treeRef.current, selectedId);
    if (!target || target.id === treeRef.current.id) return;
    setClipboardNode(JSON.parse(JSON.stringify(target)));
  }, [selectedId]);

  const pasteClipboard = useCallback(() => {
    if (!clipboardNode) return;
    const pasted = cloneNodeWithFreshIds(clipboardNode);
    const sel = findNodeById(treeRef.current, selectedId);
    const targetContainerId = sel?.kind === 'container' ? sel.id : findParentId(treeRef.current, selectedId) || treeRef.current.id;
    setTree((prev) =>
      updateNodeInTree(prev, targetContainerId, (c) => ({
        ...c,
        children: [...(c.children || []), pasted]
      }))
    );
    setSelectedId(pasted.id);
  }, [clipboardNode, selectedId, setTree]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); redo(); }
      else if (k === 'd') { e.preventDefault(); duplicateSelected(); }
      else if (k === 'c') { e.preventDefault(); copySelected(); }
      else if (k === 'v') { e.preventDefault(); pasteClipboard(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, undo, redo, duplicateSelected, copySelected, pasteClipboard]);

  const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
  const [isComponentsOpen, setIsComponentsOpen] = useState(false);
  const [components, setComponents] = useState<FlexStudioComponent[]>(() => {
    try {
      const saved = localStorage.getItem('flexstudio_components_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const persistComponents = (next: FlexStudioComponent[]) => {
    setComponents(next);
    try { localStorage.setItem('flexstudio_components_v1', JSON.stringify(next)); } catch {}
  };

  const saveNodeAsComponent = (node: FlexStudioNode) => {
    const compId = uid('comp');
    const masterRoot = cloneNodeWithFreshIds(node);
    delete masterRoot.componentId;
    const newComp: FlexStudioComponent = {
      id: compId,
      name: node.name || 'Composant',
      root: masterRoot,
      updatedAt: new Date().toISOString()
    };
    persistComponents([...components, newComp]);
    patchNode(node.id, { componentId: compId });
  };

  const updateMasterComponentFromInstance = (node: FlexStudioNode) => {
    if (!node.componentId) return;
    const compId = node.componentId;
    const masterRoot = cloneNodeWithFreshIds(node);
    delete masterRoot.componentId;
    persistComponents(
      components.map((c) =>
        c.id === compId ? { ...c, name: node.name || c.name, root: masterRoot, updatedAt: new Date().toISOString() } : c
      )
    );
    // Synchronise toutes les instances sur toutes les pages
    const syncedAll = pages.map((pg) => {
      const currentTree = pg.id === activePageId ? treeRef.current : pg.tree;
      return { ...pg, tree: syncComponentInstancesInTree(currentTree, compId, masterRoot) };
    });
    setPages(syncedAll);
    const activeSynced = syncedAll.find((pg) => pg.id === activePageId);
    if (activeSynced) {
      treeRef.current = activeSynced.tree;
      setTreeRaw(activeSynced.tree);
    }
  };

  const insertComponentInstance = (comp: FlexStudioComponent) => {
    const instance = cloneNodeWithFreshIds(comp.root, comp.id);
    setTree((prev) =>
      updateNodeInTree(prev, selectedContainer.id, (c) => ({
        ...c,
        children: [...(c.children || []), instance]
      }))
    );
    setSelectedId(instance.id);
    setIsComponentsOpen(false);
  };


  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isRulesOpen, setIsRulesOpen] = useState(false);
  const [baasToken, setBaasToken] = useState<string>(() => {
    try { return localStorage.getItem('flexstudio_baas_token_default') || ''; } catch { return ''; }
  });
  const [baasUser, setBaasUser] = useState<{ id: string; email: string; name?: string; role?: string } | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [rulesCollections, setRulesCollections] = useState<Array<{ name: string; count: number; rules: any }>>([]);
  const [rulesColName, setRulesColName] = useState('items');
  const [colRules, setColRules] = useState<{ read: string; create: string; update: string; delete: string }>({
    read: 'public',
    create: 'public',
    update: 'owner',
    delete: 'owner'
  });
  const [rulesBusy, setRulesBusy] = useState(false);
  const [rulesMsg, setRulesMsg] = useState<string | null>(null);

  const loadRulesAdmin = async (tok = baasToken, pid = backendProjectId, preserveMsg = false) => {
    if (!tok) return;
    setRulesBusy(true);
    if (!preserveMsg) setRulesMsg(null);
    try {
      const meRes = await fetch('/api/baas/auth/me', {
        headers: { 'X-Project-Id': pid, Authorization: `Bearer ${tok}` }
      });
      if (!meRes.ok) {
        setBaasToken('');
        setBaasUser(null);
        return;
      }
      const meJson = await meRes.json();
      setBaasUser(meJson.user);
      const colsRes = await fetch('/api/baas/collections', {
        headers: { 'X-Project-Id': pid, Authorization: `Bearer ${tok}` }
      });
      if (colsRes.ok) {
        const list = await colsRes.json();
        setRulesCollections(Array.isArray(list) ? list : []);
      }
    } catch {
      setRulesMsg('Impossible de charger les collections.');
    } finally {
      setRulesBusy(false);
    }
  };

  const loadSingleColRules = async (col: string, tok = baasToken, pid = backendProjectId) => {
    const c = collKey(col);
    if (!c || !tok) return;
    setRulesBusy(true);
    setRulesMsg(null);
    try {
      const res = await fetch(`/api/baas/collections/${encodeURIComponent(c)}/_rules`, {
        headers: { 'X-Project-Id': pid, Authorization: `Bearer ${tok}` }
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
      setColRules(json);
    } catch (e: any) {
      setRulesMsg(e?.message || 'Erreur chargement des règles.');
    } finally {
      setRulesBusy(false);
    }
  };

  const saveSingleColRules = async () => {
    const c = collKey(rulesColName);
    if (!c || !baasToken) return;
    setRulesBusy(true);
    setRulesMsg(null);
    try {
      const res = await fetch(`/api/baas/collections/${encodeURIComponent(c)}/_rules`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-Project-Id': backendProjectId,
          Authorization: `Bearer ${baasToken}`
        },
        body: JSON.stringify(colRules)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
      setColRules(json);
      await loadRulesAdmin(baasToken, backendProjectId, true);
      setRulesMsg(`Règles enregistrées pour "${c}".`);
    } catch (e: any) {
      setRulesMsg(e?.message || 'Erreur sauvegarde.');
    } finally {
      setRulesBusy(false);
    }
  };

  const submitBaasAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await fetch(`/api/baas/auth/${authMode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Project-Id': backendProjectId },
        body: JSON.stringify(
          authMode === 'register'
            ? { email: authEmail, password: authPassword, name: authName }
            : { email: authEmail, password: authPassword }
        )
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || `HTTP ${res.status}`);
      setBaasToken(json.token);
      setBaasUser(json.user);
      try { localStorage.setItem(`flexstudio_baas_token_${backendProjectId}`, json.token); } catch {}
      await loadRulesAdmin(json.token, backendProjectId);
    } catch (err: any) {
      setAuthError(err?.message || 'Erreur authentification.');
    } finally {
      setAuthBusy(false);
    }
  };
  const [copiedCode, setCopiedCode] = useState(false);

  const [editBp, setEditBp] = useState<FlexStudioBreakpoint>('mobile');
  const selectedNode = useMemo(() => findNodeById(tree, selectedId) || tree, [tree, selectedId]);
  const selectedContainer = useMemo(() => {
    if (selectedNode.kind === 'container') return selectedNode;
    return tree;
  }, [selectedNode, tree]);

  const setBpOverride = (
    id: string,
    bp: FlexStudioBreakpoint,
    patch: Partial<FlexStudioResponsiveOverride>
  ) => {
    setTree((prev) =>
      updateNodeInTree(prev, id, (n) => {
        const merged: any = { ...(n.responsive?.[bp] || {}), ...patch };
        Object.keys(merged).forEach((k) => merged[k] === undefined && delete merged[k]);
        const responsive: any = { ...(n.responsive || {}) };
        if (Object.keys(merged).length) responsive[bp] = merged;
        else delete responsive[bp];
        return { ...n, responsive };
      })
    );
  };

  const toggleHideOn = (id: string, bp: FlexStudioBreakpointAll) => {
    setTree((prev) =>
      updateNodeInTree(prev, id, (n) => {
        const cur = ((n.hideOn || []) as FlexStudioBreakpointAll[]);
        const next = cur.includes(bp) ? cur.filter((b) => b !== bp) : [...cur, bp];
        return { ...n, hideOn: next as any };
      })
    );
  };

  const patchNode = (id: string, patch: Partial<FlexStudioNode>) => {
    setTree((prev) =>
      updateNodeInTree(prev, id, (n) => {
        const merged: any = { ...n, ...patch };
        Object.keys(merged).forEach((k) => merged[k] === undefined && delete merged[k]);
        return merged;
      })
    );
  };

  const patchDataSource = (id: string, patch: Partial<FlexStudioDataSource> | null) => {
    setTree((prev) =>
      updateNodeInTree(prev, id, (n) => {
        const next: any = { ...n };
        if (patch === null) delete next.dataSource;
        else {
          const ds: any = { ...(n.dataSource || { collection: '' }), ...patch };
          Object.keys(ds).forEach((k) => (ds[k] === undefined || ds[k] === '') && k !== 'collection' && delete ds[k]);
          next.dataSource = ds;
        }
        return next;
      })
    );
  };

  /** Action au clic : preset (insertion, suppression, login…) → workflow JSON */
  const setClickPreset = (
    id: string,
    preset: 'none' | 'insert' | 'update' | 'delete' | 'login' | 'register' | 'logout',
    collection = '',
    dataPath = 'form'
  ) => {
    let actions: any[] | undefined;
    const c = collKey(collection);
    if (preset === 'insert' && c) {
      actions = [{ type: 'baas', op: 'insert', collection: c, dataFromPath: dataPath, onSuccess: [{ type: 'setState', path: dataPath, value: {} }] }];
    } else if (preset === 'update' && c) {
      actions = [{ type: 'baas', op: 'update', collection: c, id: '{{item.id}}', dataFromPath: dataPath }];
    } else if (preset === 'delete' && c) {
      actions = [{ type: 'baas', op: 'delete', collection: c, id: '{{item.id}}' }];
    } else if (preset === 'login') {
      actions = [{ type: 'baas', op: 'login', dataFromPath: dataPath }];
    } else if (preset === 'register') {
      actions = [{ type: 'baas', op: 'register', dataFromPath: dataPath }];
    } else if (preset === 'logout') {
      actions = [{ type: 'baas', op: 'logout' }];
    }
    patchNode(id, { onClickActions: actions });
  };

  const switchToPage = (targetId: string) => {
    if (targetId === activePageId) return;
    const synced = pages.map((pg) => (pg.id === activePageId ? { ...pg, tree: treeRef.current } : pg));
    const target = synced.find((pg) => pg.id === targetId);
    if (!target) return;
    setPages(synced);
    setActivePageId(target.id);
    pastRef.current = [];
    futureRef.current = [];
    treeRef.current = target.tree;
    setTreeRaw(target.tree);
    setSelectedId(target.tree.id);
  };

  const addNewPage = () => {
    const idx = pages.length + 1;
    const newTree: FlexStudioNode = {
      id: uid('root'),
      name: `Page ${idx}`,
      kind: 'container',
      flexDirection: 'column',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      flexWrap: 'wrap',
      gapPx: 16,
      stackOnMobile: true,
      children: [
        {
          id: uid('w'),
          name: `Titre Page ${idx}`,
          kind: 'widget',
          widgetType: 'heading',
          content: `Page ${idx}`,
          fontSize: 24,
          color: '#ffffff'
        }
      ]
    };
    const newPage: FlexStudioPage = {
      id: uid('page'),
      name: `Page ${idx}`,
      slug: `/page-${idx}`,
      tree: newTree
    };
    const synced = pages.map((pg) => (pg.id === activePageId ? { ...pg, tree: treeRef.current } : pg));
    setPages([...synced, newPage]);
    setActivePageId(newPage.id);
    pastRef.current = [];
    futureRef.current = [];
    treeRef.current = newTree;
    setTreeRaw(newTree);
    setSelectedId(newTree.id);
  };

  const addDynamicPage = () => {
    const idx = pages.length + 1;
    const newTree: FlexStudioNode = {
      id: uid('root'),
      name: `Page dynamique ${idx}`,
      kind: 'container',
      flexDirection: 'column',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      flexWrap: 'wrap',
      gapPx: 14,
      stackOnMobile: true,
      children: [
        {
          id: uid('w'),
          name: 'Bouton Retour',
          kind: 'widget',
          widgetType: 'button',
          content: '← Retour',
          href: '/',
          color: '#ffffff',
          bgColor: '#1e293b'
        },
        {
          id: uid('w'),
          name: 'Titre Détail',
          kind: 'widget',
          widgetType: 'heading',
          content: '{{item.title}}',
          fontSize: 26,
          color: '#ffffff'
        },
        {
          id: uid('w'),
          name: 'Description Détail',
          kind: 'widget',
          widgetType: 'text',
          content: '{{item.description}}',
          fontSize: 14,
          color: '#cbd5e1'
        }
      ]
    };
    const newPage: FlexStudioPage = {
      id: uid('page'),
      name: `Détail ${idx}`,
      slug: `/detail-${idx}/:id`,
      detailCollection: '',
      tree: newTree
    };
    const synced = pages.map((pg) => (pg.id === activePageId ? { ...pg, tree: treeRef.current } : pg));
    setPages([...synced, newPage]);
    setActivePageId(newPage.id);
    pastRef.current = [];
    futureRef.current = [];
    treeRef.current = newTree;
    setTreeRaw(newTree);
    setSelectedId(newTree.id);
  };

  const deletePage = (targetId: string) => {
    if (pages.length <= 1) return;
    const remaining = pages.filter((pg) => pg.id !== targetId);
    setPages(remaining);
    if (activePageId === targetId) {
      const next = remaining[0];
      setActivePageId(next.id);
      pastRef.current = [];
      futureRef.current = [];
      treeRef.current = next.tree;
      setTreeRaw(next.tree);
      setSelectedId(next.tree.id);
    }
  };

  const updateActivePageMeta = (patch: Partial<Pick<FlexStudioPage, 'name' | 'slug' | 'detailCollection'>>) => {
    setPages((ps) => ps.map((pg) => (pg.id === activePageId ? { ...pg, ...patch } : pg)));
  };

  const surveillance = useMemo(() => computeSurveillance(tree), [tree]);
  const [backendProjectId, setBackendProjectId] = useState('default');
  const syncedPages = useMemo(
    () => pages.map((pg) => (pg.id === activePageId ? { ...pg, tree } : pg)),
    [pages, activePageId, tree]
  );
  const multiPageBundle = useMemo(
    () => generateFlexStudioMultiPageBundle(syncedPages, { projectId: backendProjectId, projectTitle, tokens: designTokens, classRegistry }),
    [syncedPages, backendProjectId, projectTitle, designTokens, classRegistry]
  );
  const exported = useMemo(
    () => generateFlexStudioHtmlCss(tree, { projectId: backendProjectId, tokens: designTokens, classRegistry }),
    [tree, backendProjectId, designTokens, classRegistry]
  );

  if (!isOpen) return null;

  const setColumnsOnContainer = (containerId: string, cols: number) => {
    setTree((prev) =>
      updateNodeInTree(prev, containerId, (c) => {
        const current = [...(c.children || [])];
        const nextChildren: FlexStudioNode[] = [];
        for (let i = 0; i < cols; i++) {
          if (current[i]) {
            nextChildren.push(current[i]);
          } else {
            nextChildren.push({
              id: uid('col'),
              name: `Colonne ${i + 1}`,
              kind: 'container',
              flexDirection: 'column',
              justifyContent: 'flex-start',
              alignItems: 'stretch',
              flexWrap: 'nowrap',
              gapPx: 10,
              stackOnMobile: false,
              children: [
                {
                  id: uid('txt'),
                  name: `Bloc ${i + 1}`,
                  kind: 'widget',
                  widgetType: 'text',
                  content: `Bloc ${i + 1}`,
                  fontSize: 13,
                  color: '#cbd5e1'
                }
              ]
            });
          }
        }
        return {
          ...c,
          flexDirection: cols > 1 ? 'row' : 'column',
          flexWrap: 'wrap',
          stackOnMobile: cols > 1,
          children: nextChildren
        };
      })
    );
  };

  const handleAddSubContainer = () => {
    const newCont: FlexStudioNode = {
      id: uid('col'),
      name: `Sous-Conteneur ${(selectedContainer.children || []).length + 1}`,
      kind: 'container',
      flexDirection: 'column',
      justifyContent: 'flex-start',
      alignItems: 'stretch',
      flexWrap: 'nowrap',
      gapPx: 10,
      stackOnMobile: false,
      children: [
        {
          id: uid('txt'),
          name: 'Nouveau Texte',
          kind: 'widget',
          widgetType: 'text',
          content: 'Contenu du sous-conteneur',
          fontSize: 13,
          color: '#cbd5e1'
        }
      ]
    };
    setTree((prev) =>
      updateNodeInTree(prev, selectedContainer.id, (c) => ({
        ...c,
        children: [...(c.children || []), newCont]
      }))
    );
    setSelectedId(newCont.id);
  };

  const handleAddWidget = (
    widgetType: 'heading' | 'text' | 'button' | 'badge' | 'image' | 'video' | 'input' | 'select' | 'checkbox' | 'card' | 'list' | 'divider' | 'html'
  ) => {
    const defaults: Record<string, Partial<FlexStudioNode>> = {
      heading: { name: 'Nouveau Titre', content: 'Titre accrocheur', fontSize: 20, textAlign: 'left', color: '#ffffff' },
      text: { name: 'Nouveau Texte', content: 'Paragraphe descriptif clair et persuasif.', fontSize: 13, textAlign: 'left', color: '#cbd5e1' },
      button: { name: 'Nouveau Bouton', content: 'Passer à l’action', textAlign: 'left', color: '#ffffff', bgColor: '#2563eb' },
      badge: { name: 'Nouveau Badge', content: 'Nouveau', textAlign: 'left', color: '#93c5fd', bgColor: '#1e3a8a' },
      image: { name: 'Nouvelle Image', content: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=700&q=80' },
      video: { name: 'Nouvelle Vidéo', content: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' },
      input: { name: 'Champ Formulaire', content: 'Votre adresse e-mail...', inputType: 'text', bindPath: 'form.champ' },
      select: { name: 'Liste Déroulante', content: 'Choisir une option...', options: 'Starter, Pro, Enterprise', bindPath: 'form.option' },
      checkbox: { name: 'Case à cocher', content: "J'accepte les conditions", bindPath: 'form.accept' },
      card: { name: 'Carte KPI / Info', content: '98% Satisfaction • Livraison Express 24h', fontSize: 14, textAlign: 'left', color: '#ffffff', bgColor: '#071126' },
      list: { name: 'Liste Avantages', content: 'Paiement Mobile Money, Support 7j/7, Accès immédiat', fontSize: 13, textAlign: 'left', color: '#cbd5e1' },
      divider: { name: 'Séparateur', content: '---' },
      html: { name: 'Bloc HTML Custom', content: '<div style="padding:10px;color:#93c5fd;font-weight:700;">Bloc HTML Libre</div>' }
    };
    const wNode: FlexStudioNode = {
      id: uid('w'),
      kind: 'widget',
      widgetType,
      name: defaults[widgetType]?.name || 'Bloc',
      ...(defaults[widgetType] || {})
    };
    setTree((prev) =>
      updateNodeInTree(prev, selectedContainer.id, (c) => ({
        ...c,
        children: [...(c.children || []), wNode]
      }))
    );
    setSelectedId(wNode.id);
    setIsAddBlockOpen(false);
  };

  const handleAutoFixAll = () => {
    const fixWalk = (n: FlexStudioNode): FlexStudioNode => {
      if (n.kind !== 'container') return n;
      const ch = (n.children || []).map(fixWalk);
      const isRow = (n.flexDirection || 'row').startsWith('row');
      return {
        ...n,
        flexWrap: isRow && ch.length > 1 ? 'wrap' : n.flexWrap,
        stackOnMobile: isRow && ch.length > 1 ? true : n.stackOnMobile,
        children: ch
      };
    };
    setTree((prev) => fixWalk(prev));
  };

  const dndProps = (node: FlexStudioNode) => {
    const isRoot = node.id === tree.id;
    return {
      draggable: !isRoot,
      onDragStart: (e: React.DragEvent) => {
        if (isRoot) return;
        e.stopPropagation();
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', node.id); } catch {}
        setDragId(node.id);
      },
      onDragEnd: () => { setDragId(null); setDropHint(null); },
      onDragOver: (e: React.DragEvent) => {
        if (!dragId) return;
        e.preventDefault();
        e.stopPropagation();
        const dragged = findNodeById(tree, dragId);
        if (!dragged || containsNode(dragged, node.id)) { setDropHint(null); return; }
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
        let pos: 'before' | 'after' | 'inside';
        if (node.kind === 'container') pos = y < 0.2 && !isRoot ? 'before' : y > 0.8 && !isRoot ? 'after' : 'inside';
        else pos = y < 0.5 ? 'before' : 'after';
        setDropHint((h) => (h && h.id === node.id && h.pos === pos ? h : { id: node.id, pos }));
      },
      onDrop: (e: React.DragEvent) => {
        if (!dragId) return;
        e.preventDefault();
        e.stopPropagation();
        const hint = dropHint && dropHint.id === node.id ? dropHint : null;
        if (hint) setTree((prev) => moveNodeInTree(prev, dragId, node.id, hint.pos));
        setDragId(null);
        setDropHint(null);
      }
    };
  };

  const dropOutline = (id: string): React.CSSProperties => {
    if (!dropHint || dropHint.id !== id) return {};
    if (dropHint.pos === 'before') return { boxShadow: '0 -3px 0 0 #22d3ee' };
    if (dropHint.pos === 'after') return { boxShadow: '0 3px 0 0 #22d3ee' };
    return { outline: '2px solid #22d3ee', outlineOffset: '-2px' };
  };

  const renderCanvasNode = (origNode: FlexStudioNode, depth = 0): React.ReactNode => {
    const inner = renderCanvasNodeInner(origNode, depth);
    if (origNode.id === tree.id) return inner;
    const pid = findParentId(tree, origNode.id);
    const parent = pid ? findNodeById(tree, pid) : null;
    const pg = parent && isGrid(parent)
      ? { cols: effectiveCols(parent, 'desktop'), gapPx: parent.colGap ?? parent.gapPx ?? 16 }
      : null;
    return (
      <CanvasDirectManipulator
        key={origNode.id}
        selected={selectedId === origNode.id}
        parentGrid={pg}
        colSpan={origNode.colSpan ?? 1}
        paddingPx={origNode.paddingPx ?? 0}
        onColSpan={(v) => setTree((prev) => updateNodeInTree(prev, origNode.id, (n) => ({ ...n, colSpan: v })))}
        onPadding={
          origNode.kind === 'widget'
            ? (v) => setTree((prev) => updateNodeInTree(prev, origNode.id, (n) => ({ ...n, paddingPx: v })))
            : undefined
        }
      >
        {inner}
      </CanvasDirectManipulator>
    );
  };

  const commitText = (id: string, v: string) =>
    setTree((prev) => updateNodeInTree(prev, id, (n) => ({ ...n, content: v })));

  const renderCanvasNodeInner = (origNode: FlexStudioNode, depth = 0): React.ReactNode => {
    const node = resolveForDevice(origNode, previewDevice);
    const hiddenHere = isHiddenOn(origNode, previewDevice);
    const isSelected = selectedId === node.id;
    const depthColor = DEPTH_COLORS[depth % DEPTH_COLORS.length];

    if (node.kind === 'widget') {
      const wt = node.widgetType || 'text';
      const align = node.textAlign || 'left';
      return (
        <div
          key={node.id}
          {...dndProps(origNode)}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedId(node.id);
          }}
          style={{
            ...dropOutline(node.id),
            ...classPreviewStyle(node.classNames, classRegistry),
            ...(typeof node.paddingPx === 'number' && node.paddingPx > 0 ? { padding: node.paddingPx } : {}),
            opacity: hiddenHere ? 0.3 : dragId === node.id ? 0.4 : 1
          }}
          className={`px-3 py-2 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
            isSelected
              ? 'bg-blue-950/70 border-blue-400 shadow-[0_0_12px_rgba(59,130,246,0.4)]'
              : 'bg-[#071126]/90 border-blue-900/50 hover:border-blue-500/60'
          }`}
        >
          <div className="min-w-0 flex-1" style={{ textAlign: align }}>
            {wt === 'heading' && (
              <div className="font-black truncate" style={{ fontSize: Math.min(node.fontSize || 18, 22), color: node.color || '#fff' }}>
                <InlineEditableText value={String(node.content ?? '')} onCommit={(v) => commitText(origNode.id, v)} />
              </div>
            )}
            {wt === 'text' && (
              <div className="line-clamp-2" style={{ fontSize: node.fontSize || 12, color: node.color || '#cbd5e1' }}>
                <InlineEditableText value={String(node.content ?? '')} onCommit={(v) => commitText(origNode.id, v)} />
              </div>
            )}
            {wt === 'button' && (
              <span
                className="inline-block px-3 py-1 rounded-lg font-bold text-[11px]"
                style={{ backgroundColor: node.bgColor || '#2563eb', color: node.color || '#fff' }}
              >
                <InlineEditableText value={String(node.content ?? '')} onCommit={(v) => commitText(origNode.id, v)} />
              </span>
            )}
            {wt === 'badge' && (
              <span
                className="inline-block px-2 py-0.5 rounded-full font-bold text-[10px]"
                style={{ backgroundColor: node.bgColor || '#1e3a8a', color: node.color || '#93c5fd' }}
              >
                <InlineEditableText value={String(node.content ?? '')} onCommit={(v) => commitText(origNode.id, v)} />
              </span>
            )}
            {wt === 'image' && (
              <img src={node.content} alt={node.name} className="w-full h-16 object-cover rounded-lg" />
            )}
            {wt === 'video' && (
              <div className="text-[11px] text-cyan-300 font-semibold truncate">▶ Vidéo : {node.content}</div>
            )}
            {wt === 'input' && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#040a18] border border-blue-800/60 text-[11px] text-slate-400 truncate">
                {node.content} {node.required ? '*' : ''}
              </div>
            )}
            {wt === 'select' && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[#040a18] border border-blue-800/60 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                <span className="truncate">{node.content || 'Choisir...'} {node.required ? '*' : ''}</span>
                <span className="text-cyan-400">▾</span>
              </div>
            )}
            {wt === 'checkbox' && (
              <div className="flex items-center gap-2 text-[11px] text-slate-200">
                <span className="w-3.5 h-3.5 rounded border border-blue-500 bg-blue-600/20 inline-flex items-center justify-center text-[9px]">✓</span>
                <span className="truncate">{node.content} {node.required ? '*' : ''}</span>
              </div>
            )}
            {wt === 'card' && (
              <div
                className="p-2 rounded-lg border border-blue-800/50 text-xs font-semibold"
                style={{ backgroundColor: node.bgColor || '#071126', color: node.color || '#fff' }}
              >
                <InlineEditableText value={String(node.content ?? '')} onCommit={(v) => commitText(origNode.id, v)} />
              </div>
            )}
            {wt === 'list' && (
              <div className="text-[11px] truncate" style={{ color: node.color || '#cbd5e1' }}>
                • {String(node.content || '').split(',').join(' • ')}
              </div>
            )}
            {wt === 'divider' && <hr className="border-blue-800/60 my-1" />}
            {wt === 'html' && (
              <div className="text-[10.5px] font-mono text-cyan-300 truncate">{node.content}</div>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {origNode.componentId && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200">
                ◆ Comp
              </span>
            )}
            <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/40 text-blue-300">
              {wt}
            </span>
          </div>
        </div>
      );
    }

    const dir = node.flexDirection || 'row';
    const isRow = dir.startsWith('row');
    const children = node.children || [];
    const dirLabel =
      dir === 'row'
        ? 'Ligne →'
        : dir === 'column'
        ? 'Colonne ↓'
        : dir === 'row-reverse'
        ? '← Inv. L'
        : '↑ Inv. C';

    return (
      <div
        key={node.id}
        {...dndProps(origNode)}
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(node.id);
        }}
        className="rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer relative"
        style={{
          ...dropOutline(node.id),
          opacity: hiddenHere ? 0.3 : dragId === node.id ? 0.4 : 1,
          border: `1.5px dashed ${depthColor}`,
          backgroundColor: isSelected ? `${depthColor}14` : '#040a18',
          boxShadow: isSelected ? `0 0 20px -4px ${depthColor}66` : undefined
        }}
      >
        {/* Guide lumineux supérieur */}
        <div className="flex items-center justify-between gap-1.5 flex-wrap mb-2.5 text-[10px] font-mono">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-bold bg-[#071126] border"
              style={{ borderColor: `${depthColor}88`, color: depthColor }}
            >
              <span className="w-1.5 h-1.5 rounded-full animate-ping" style={{ backgroundColor: depthColor }} />
              {dirLabel}
            </span>
            {children.length > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-blue-600/25 border border-blue-500/40 text-blue-200 font-bold">
                {children.length} cols
              </span>
            )}
            {origNode.dataSource?.collection && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 text-cyan-200 font-bold">
                ⛁ {origNode.dataSource.collection}
              </span>
            )}
            {origNode.componentId && (
              <span className="px-1.5 py-0.5 rounded bg-purple-500/20 border border-purple-400/40 text-purple-200 font-bold">
                ◆ Composant
              </span>
            )}
            {origNode.showWhen && origNode.showWhen !== 'always' && (
              <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-200 font-bold">
                {origNode.showWhen === 'loggedIn' ? '🔒 connecté' : '🔓 déconnecté'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span className="px-1.5 py-0.5 rounded bg-[#071126] border border-white/15 text-slate-300">
              Niv.{depth + 1}
            </span>
            {depth > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTree((prev) => deleteNodeInTree(prev, node.id));
                  setSelectedId(tree.id);
                }}
                className="p-0.5 rounded text-rose-400 hover:bg-rose-500/20"
                title="Supprimer ce sous-conteneur"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Enfants + Flèches de flux directionnelles */}
        <div
          className={isGrid(node) ? undefined : 'flex flex-wrap'}
          style={
            isGrid(node)
              ? getContainerLayoutStyle(node, 'desktop')
              : {
                  flexDirection: dir,
                  justifyContent: node.justifyContent || 'flex-start',
                  alignItems: node.alignItems || 'stretch',
                  flexWrap: node.flexWrap || 'wrap',
                  gap: `${Math.min(node.gapPx ?? 12, 24)}px`
                }
          }
        >
          {children.length === 0 ? (
            <div className="w-full py-4 text-center text-[11px] text-slate-500 border border-dashed border-slate-700 rounded-xl">
              Conteneur vide — utilisez + Conteneur ou + Bloc
            </div>
          ) : (
            children.map((ch, idx) => (
              <React.Fragment key={ch.id}>
                <div
                  className="min-w-0"
                  style={getChildItemStyle(
                    ch,
                    node,
                    'desktop',
                    isRow && children.length > 1 ? '1 1 160px' : '1 1 100%'
                  )}
                >
                  {renderCanvasNode(ch, depth + 1)}
                </div>
                {!isGrid(node) && idx < children.length - 1 && (
                  <div
                    className="flex items-center justify-center text-cyan-400/80 font-bold select-none pointer-events-none shrink-0"
                    style={{ fontSize: 12 }}
                  >
                    {isRow ? '→' : '↓'}
                  </div>
                )}
              </React.Fragment>
            ))
          )}
        </div>
      </div>
    );
  };

  const renderTreeItem = (node: FlexStudioNode, depth = 0): React.ReactNode => {
    const isSelected = selectedId === node.id;
    const childCount = (node.children || []).length;
    return (
      <div key={node.id} className="space-y-1">
        <button
          type="button"
          onClick={() => setSelectedId(node.id)}
          className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 transition cursor-pointer ${
            isSelected
              ? 'bg-blue-600/25 border border-blue-500/60 text-white'
              : 'hover:bg-[#0d1b38] text-slate-300 border border-transparent'
          }`}
          style={{ paddingLeft: `${10 + depth * 14}px` }}
        >
          <span className="flex items-center gap-2 min-w-0">
            <span
              className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                node.kind === 'container'
                  ? 'border-cyan-400 text-cyan-300'
                  : 'border-indigo-400 text-indigo-300'
              }`}
            >
              {node.kind === 'container' ? <Layers className="w-2.5 h-2.5" /> : <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />}
            </span>
            <span className="text-xs font-semibold truncate">{node.name}</span>
          </span>
          {node.kind === 'container' && childCount > 0 && (
            <span className="text-[10px] font-mono text-slate-400 shrink-0">{childCount}c</span>
          )}
        </button>
        {(node.children || []).map((ch) => renderTreeItem(ch, depth + 1))}
      </div>
    );
  };

  const currentCols = (selectedContainer.children || []).length;

  return (
    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl h-[93vh] sm:h-[88vh] bg-[#040a18] border border-blue-900/70 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100">
        {/* Barre supérieure FlexStudio Pro */}
        <div className="px-3.5 py-2.5 bg-[#071126] border-b border-blue-900/60 flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white font-black text-xs shadow">
              FS
            </div>
            <span className="font-black text-sm sm:text-base text-white tracking-tight">FlexStudio Pro</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('surveillance')}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                surveillance.score >= 80
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
              }`}
              title="Voir la surveillance & guides"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{surveillance.score}/100</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setPublishError(null);
                setIsPublishOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-900/40"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>Publier</span>
            </button>

            <button
              type="button"
              onClick={() => setIsExportOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-700/60 text-blue-100 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-blue-400" />
              <span>Exporter Code</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onApplyToBuilder({
                  tree,
                  exportedCode: exported.fullCode,
                  columnsCount: Math.max(1, (tree.children || []).length),
                  gapPx: tree.gapPx ?? 16,
                  pages: syncedPages
                });
                onClose();
              }}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-blue-900/40"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Appliquer</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-[#0d1b38] hover:bg-blue-900/50 text-blue-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 3 Onglets fidèles : Éditeur & Canvas | Contrôles Flex | Surveillance */}
        <div className="grid grid-cols-3 bg-[#071126]/80 border-b border-blue-900/60 text-xs font-bold">
          {[
            { id: 'editor', label: 'Éditeur & Canvas' },
            { id: 'controls', label: 'Contrôles Flex' },
            { id: 'surveillance', label: `Surveillance (${surveillance.totalNodes})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-2.5 px-2 text-center border-b-2 transition cursor-pointer ${
                activeTab === tab.id
                  ? 'border-blue-500 text-white bg-blue-600/10'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Barre des pages multiples */}
        <div className="px-3 py-1.5 bg-[#050d20] border-b border-blue-900/50 flex items-center gap-1.5 overflow-x-auto text-[11px]">
          <span className="text-slate-400 font-bold uppercase tracking-wider shrink-0 mr-1 flex items-center gap-1">
            <FileText className="w-3 h-3 text-cyan-400" />
            Pages :
          </span>
          {pages.map((pg, idx) => {
            const isAct = pg.id === activePageId;
            return (
              <div
                key={pg.id}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 shrink-0 ${
                  isAct
                    ? 'bg-blue-600/25 border-blue-500 text-white font-bold'
                    : 'bg-[#071126] border-blue-900/50 text-slate-300 hover:border-blue-600/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => switchToPage(pg.id)}
                  className="cursor-pointer inline-flex items-center gap-1"
                >
                  <span>{pg.name}</span>
                  <span className="text-[10px] font-mono text-cyan-300/80">{pg.slug}</span>
                </button>
                {pages.length > 1 && idx > 0 && (
                  <button
                    type="button"
                    onClick={() => deletePage(pg.id)}
                    title="Supprimer cette page"
                    className="ml-0.5 text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={addNewPage}
            className="px-2 py-1 rounded-lg bg-[#0d1b38] hover:bg-blue-600/30 border border-blue-800/60 text-cyan-300 font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Page</span>
          </button>
          <button
            type="button"
            onClick={addDynamicPage}
            title="Ajouter une page à route dynamique (ex: /article/:id)"
            className="px-2 py-1 rounded-lg bg-[#0d1b38] hover:bg-purple-600/30 border border-purple-700/60 text-purple-300 font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>Route /:id</span>
          </button>
          {activePage && (
            <div className="ml-auto flex items-center gap-1 shrink-0">
              <input
                value={activePage.name}
                onChange={(e) => updateActivePageMeta({ name: e.target.value })}
                title="Nom de la page active"
                className="w-24 px-1.5 py-0.5 rounded bg-[#071126] border border-blue-900/60 text-white text-[10.5px]"
              />
              <input
                value={activePage.slug}
                onChange={(e) => {
                  const v = '/' + e.target.value.replace(/^\/+/, '').replace(/[^a-zA-Z0-9_:/-]/g, '-');
                  updateActivePageMeta({ slug: v === '/' ? '/' : v });
                }}
                title="Route / slug de la page (ex: /tarifs ou /article/:id)"
                className="w-28 px-1.5 py-0.5 rounded bg-[#071126] border border-blue-900/60 text-cyan-300 font-mono text-[10.5px]"
              />
              {activePage.slug.includes(':') && (
                <input
                  value={activePage.detailCollection || ''}
                  onChange={(e) => updateActivePageMeta({ detailCollection: collKey(e.target.value) })}
                  placeholder="collection"
                  title="Collection BaaS source pour {{item.*}}"
                  className="w-24 px-1.5 py-0.5 rounded bg-[#071126] border border-purple-700/60 text-purple-200 font-mono text-[10.5px]"
                />
              )}
            </div>
          )}
        </div>


        {/* Contenu de l'onglet actif */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-4">
          {activeTab === 'editor' && (
            <>
              {/* Barre Colonnes rapides 1..6 + + Conteneur + + Bloc */}
              <div className="p-3 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-300">
                    Colonnes rapides ({selectedContainer.name}) :
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setColumnsOnContainer(selectedContainer.id, n)}
                        className={`w-8 h-8 rounded-lg font-bold text-xs border transition cursor-pointer ${
                          currentCols === n
                            ? 'bg-blue-600 border-blue-400 text-white shadow'
                            : 'bg-[#040a18] border-blue-900/60 text-slate-300 hover:border-blue-500'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap relative">
                  <button
                    type="button"
                    onClick={handleAddSubContainer}
                    className="px-3 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-cyan-500/40 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Conteneur
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsAddBlockOpen((v) => !v)}
                      className="px-3 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/40 text-blue-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Bloc
                    </button>
                    {isAddBlockOpen && (
                      <div className="absolute left-0 top-full mt-1.5 w-56 max-h-64 overflow-y-auto rounded-xl bg-[#071126] border border-blue-700/70 shadow-2xl p-1.5 z-30 space-y-1">
                        {[
                          { id: 'heading', label: 'Titre (Heading)' },
                          { id: 'text', label: 'Texte (Paragraphe)' },
                          { id: 'button', label: 'Bouton CTA' },
                          { id: 'badge', label: 'Badge' },
                          { id: 'image', label: 'Image' },
                          { id: 'video', label: 'Vidéo (MP4)' },
                          { id: 'input', label: 'Champ Formulaire' },
                          { id: 'select', label: 'Liste Déroulante (Select)' },
                          { id: 'checkbox', label: 'Case à cocher (Checkbox)' },
                          { id: 'card', label: 'Carte KPI / Info' },
                          { id: 'list', label: 'Liste à puces' },
                          { id: 'divider', label: 'Séparateur' },
                          { id: 'html', label: 'Code HTML Libre' }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleAddWidget(opt.id as any)}
                            className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-blue-600 hover:text-white cursor-pointer"
                          >
                            + {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsComponentsOpen((v) => !v)}
                      className="px-3 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-purple-500/40 text-purple-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-purple-300" />
                      <span>Composants ({components.length})</span>
                    </button>
                    {isComponentsOpen && (
                      <div className="absolute left-0 top-full mt-1.5 w-64 max-h-64 overflow-y-auto rounded-xl bg-[#071126] border border-purple-700/70 shadow-2xl p-2 z-30 space-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            saveNodeAsComponent(selectedNode);
                            setIsComponentsOpen(false);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold bg-purple-600/25 hover:bg-purple-600 text-purple-100 cursor-pointer"
                        >
                          + Enregistrer « {selectedNode.name} »
                        </button>
                        {components.length === 0 ? (
                          <div className="text-[11px] text-slate-400 px-2 py-1">
                            Aucun composant enregistré.
                          </div>
                        ) : (
                          components.map((c) => (
                            <div key={c.id} className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => insertComponentInstance(c)}
                                className="flex-1 text-left px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-200 hover:bg-blue-600 hover:text-white truncate cursor-pointer"
                              >
                                ◆ {c.name}
                              </button>
                              <button
                                type="button"
                                onClick={() => persistComponents(components.filter((x) => x.id !== c.id))}
                                title="Supprimer de la bibliothèque"
                                className="p-1 rounded text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Barre : Annuler/Rétablir + Aperçu appareil */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={undo}
                    disabled={pastRef.current.length === 0}
                    title="Annuler (Ctrl+Z)"
                    className="p-1.5 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-200 disabled:opacity-30 cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={redo}
                    disabled={futureRef.current.length === 0}
                    title="Rétablir (Ctrl+Y)"
                    className="p-1.5 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-200 disabled:opacity-30 cursor-pointer"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    disabled={selectedId === tree.id}
                    title="Dupliquer la sélection (Ctrl+D)"
                    className="p-1.5 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-200 disabled:opacity-30 cursor-pointer"
                  >
                    <CopyPlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={copySelected}
                    disabled={selectedId === tree.id}
                    title="Copier (Ctrl+C)"
                    className="p-1.5 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-200 disabled:opacity-30 cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={pasteClipboard}
                    disabled={!clipboardNode}
                    title="Coller (Ctrl+V)"
                    className="p-1.5 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-200 disabled:opacity-30 cursor-pointer"
                  >
                    <Clipboard className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-1">
                  {([
                    { id: 'desktop', Icon: Monitor, label: 'Bureau' },
                    { id: 'tablet', Icon: Tablet, label: 'Tablette' },
                    { id: 'mobile', Icon: Smartphone, label: 'Mobile' }
                  ] as const).map(({ id, Icon, label }) => (
                    <button
                      key={id}
                      type="button"
                      title={`Aperçu ${label}`}
                      onClick={() => {
                        setPreviewDevice(id);
                        if (id !== 'desktop') setEditBp(id);
                      }}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                        previewDevice === id
                          ? 'bg-blue-600/25 border-blue-500 text-white'
                          : 'bg-[#0d1b38] border-blue-800/60 text-slate-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Canvas Visuel Récursif */}
              <div
                className="mx-auto transition-all duration-300"
                style={{
                  maxWidth: previewDevice === 'mobile' ? 375 : previewDevice === 'tablet' ? 768 : '100%',
                  ...(previewDevice !== 'desktop'
                    ? { border: '1px solid rgba(59,130,246,0.35)', borderRadius: 18, padding: 6 }
                    : {})
                }}
              >
                {renderCanvasNode(tree, 0)}
              </div>

              {/* Éditeur rapide du Widget sélectionné */}
              {selectedNode.kind === 'widget' && (
                <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-600/50 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-blue-300 uppercase">
                      Éditer : {selectedNode.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTree((prev) => deleteNodeInTree(prev, selectedNode.id));
                        setSelectedId(tree.id);
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-500/15 text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" /> Supprimer
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-400 mb-1">Contenu / Texte</label>
                      <input
                        type="text"
                        value={selectedNode.content || ''}
                        onChange={(e) =>
                          setTree((prev) =>
                            updateNodeInTree(prev, selectedNode.id, (n) => ({ ...n, content: e.target.value }))
                          )
                        }
                        className="w-full px-3 py-1.5 rounded-xl bg-[#040a18] border border-blue-900/60 text-xs text-white"
                      />
                    </div>
                    {selectedNode.widgetType === 'button' && (
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-400 mb-1">
                          Lien / Route (href)
                        </label>
                        <input
                          type="text"
                          value={selectedNode.href || ''}
                          placeholder="/route/{{item.id}} ou page.html"
                          onChange={(e) =>
                            setTree((prev) =>
                              updateNodeInTree(prev, selectedNode.id, (n) => ({ ...n, href: e.target.value || undefined }))
                            )
                          }
                          className="w-full px-3 py-1.5 rounded-xl bg-[#040a18] border border-blue-900/60 text-xs text-cyan-200 font-mono"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-400 mb-1">
                        Taille ({selectedNode.fontSize || 14}px)
                      </label>
                      <input
                        type="range"
                        min={11}
                        max={48}
                        value={selectedNode.fontSize || 14}
                        onChange={(e) =>
                          setTree((prev) =>
                            updateNodeInTree(prev, selectedNode.id, (n) => ({ ...n, fontSize: Number(e.target.value) }))
                          )
                        }
                        className="w-full accent-blue-600 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-[10.5px] font-bold text-slate-400 mb-1">Alignement (Centrer)</label>
                      <div className="grid grid-cols-3 gap-1">
                        {[
                          { id: 'left', label: 'Gauche' },
                          { id: 'center', label: 'Centre' },
                          { id: 'right', label: 'Droite' }
                        ].map((al) => (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() =>
                              setTree((prev) =>
                                updateNodeInTree(prev, selectedNode.id, (n) => ({ ...n, textAlign: al.id as any }))
                              )
                            }
                            className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              (selectedNode.textAlign || 'left') === al.id
                                ? 'bg-blue-600 border-blue-400 text-white'
                                : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                            }`}
                          >
                            {al.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div>
                        <label className="block text-[10.5px] font-bold text-slate-400 mb-1">Couleur texte</label>
                        <input
                          type="color"
                          value={selectedNode.color || '#ffffff'}
                          onChange={(e) =>
                            setTree((prev) =>
                              updateNodeInTree(prev, selectedNode.id, (n) => ({ ...n, color: e.target.value }))
                            )
                          }
                          className="w-9 h-8 rounded bg-transparent border border-blue-900/60 cursor-pointer"
                        />
                      </div>
                      {(selectedNode.widgetType === 'button' || selectedNode.widgetType === 'badge' || selectedNode.widgetType === 'card') && (
                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-400 mb-1">Couleur fond</label>
                          <input
                            type="color"
                            value={selectedNode.bgColor || '#2563eb'}
                            onChange={(e) =>
                              setTree((prev) =>
                                updateNodeInTree(prev, selectedNode.id, (n) => ({ ...n, bgColor: e.target.value }))
                              )
                            }
                            className="w-9 h-8 rounded bg-transparent border border-blue-900/60 cursor-pointer"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === 'controls' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-[#071126] border border-blue-900/60 flex items-center justify-between text-xs">
                <span className="text-slate-400">Conteneur ciblé :</span>
                <span className="font-black text-blue-300">{selectedContainer.name}</span>
              </div>

              <ClassManagerPanel
                registry={classRegistry}
                onChange={updateClassRegistry}
                appliedNames={selectedNode.classNames || []}
                onToggleApply={(name) =>
                  setTree((prev) =>
                    updateNodeInTree(prev, selectedNode.id, (n) => {
                      const slug = slugClassName(name);
                      const cur = n.classNames || [];
                      const has = cur.some((x) => slugClassName(x) === slug);
                      return { ...n, classNames: has ? cur.filter((x) => slugClassName(x) !== slug) : [...cur, slug] };
                    })
                  )
                }
              />

              <FlexGridSwitchInspector
                node={selectedContainer as any}
                selectedChild={selectedNode.id !== selectedContainer.id ? (selectedNode as any) : null}
                selectedChildParent={(() => {
                  const pid = findParentId(tree, selectedNode.id);
                  return pid ? (findNodeById(tree, pid) as any) : null;
                })()}
                onChangeNode={(id, patch) => setTree((prev) => updateNodeInTree(prev, id, (n) => ({ ...n, ...(patch as Partial<FlexStudioNode>) })))}
              />

              {/* Direction du flux (Flex) */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Direction du flux (Flex)</span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                    {selectedContainer.flexDirection || 'row'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'row', label: 'Ligne', icon: ArrowRight },
                    { id: 'column', label: 'Colonne', icon: ArrowDown },
                    { id: 'row-reverse', label: 'Inv. L', icon: ArrowLeft },
                    { id: 'column-reverse', label: 'Inv. C', icon: ArrowUp }
                  ].map((d) => {
                    const Icon = d.icon;
                    const active = (selectedContainer.flexDirection || 'row') === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setTree((prev) =>
                            updateNodeInTree(prev, selectedContainer.id, (n) => ({
                              ...n,
                              flexDirection: d.id as any
                            }))
                          )
                        }
                        className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-blue-600/25 border-blue-500 text-white'
                            : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{d.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Structure Multi-Colonnes */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white">Structure Multi-Colonnes</span>
                  <span className="px-2 py-0.5 rounded bg-blue-600/20 text-blue-300 font-mono text-[10px]">
                    {currentCols} col{currentCols > 1 ? 's' : ''}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-2">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setColumnsOnContainer(selectedContainer.id, n)}
                      className={`py-2 rounded-xl border font-bold text-xs cursor-pointer ${
                        currentCols === n
                          ? 'bg-blue-600 border-blue-400 text-white'
                          : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400">
                  Cliquez sur un chiffre pour convertir instantanément ce conteneur en 1 à 6 colonnes réactives.
                </p>
              </div>

              {/* Justifier (Axe principal) */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
                <span className="text-xs font-bold text-white block">Justifier (Axe principal)</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'flex-start', label: 'Début' },
                    { id: 'center', label: 'Centre' },
                    { id: 'flex-end', label: 'Fin' },
                    { id: 'space-between', label: 'Espacé' },
                    { id: 'space-around', label: 'Autour' },
                    { id: 'space-evenly', label: 'Égal' }
                  ].map((j) => (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() =>
                        setTree((prev) =>
                          updateNodeInTree(prev, selectedContainer.id, (n) => ({
                            ...n,
                            justifyContent: j.id as any
                          }))
                        )
                      }
                      className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        (selectedContainer.justifyContent || 'flex-start') === j.id
                          ? 'bg-blue-600/25 border-blue-500 text-white'
                          : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                      }`}
                    >
                      {j.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Aligner (Axe croisé) */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
                <span className="text-xs font-bold text-white block">Aligner (Axe croisé)</span>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'stretch', label: 'Étirer' },
                    { id: 'flex-start', label: 'Haut' },
                    { id: 'center', label: 'Centre' },
                    { id: 'flex-end', label: 'Bas' }
                  ].map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() =>
                        setTree((prev) =>
                          updateNodeInTree(prev, selectedContainer.id, (n) => ({
                            ...n,
                            alignItems: a.id as any
                          }))
                        )
                      }
                      className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                        (selectedContainer.alignItems || 'stretch') === a.id
                          ? 'bg-blue-600/25 border-blue-500 text-white'
                          : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Variables de design globales */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black uppercase tracking-wider text-slate-300 inline-flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-cyan-300" />
                    Variables de design
                  </span>
                  <button
                    type="button"
                    onClick={() => updateDesignTokens(DEFAULT_DESIGN_TOKENS)}
                    className="text-[10.5px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    Réinitialiser
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { k: 'primaryColor', label: 'Primaire' },
                    { k: 'bgColor', label: 'Fond' },
                    { k: 'surfaceColor', label: 'Surface' },
                    { k: 'textColor', label: 'Texte' }
                  ].map(({ k, label }) => (
                    <label key={k} className="flex items-center gap-1.5 bg-[#040a18] border border-blue-900/60 rounded-lg px-2 py-1">
                      <input
                        type="color"
                        value={(designTokens as any)[k]}
                        onChange={(e) => updateDesignTokens({ [k]: e.target.value } as any)}
                        className="w-5 h-5 bg-transparent cursor-pointer"
                      />
                      <span className="text-[11px] text-slate-300">{label}</span>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">Police</span>
                    <select
                      value={designTokens.fontFamily}
                      onChange={(e) => updateDesignTokens({ fontFamily: e.target.value })}
                      className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white text-[11px]"
                    >
                      <option value="system-ui, -apple-system, sans-serif">System UI</option>
                      <option value="'Inter', sans-serif">Inter</option>
                      <option value="'Poppins', sans-serif">Poppins</option>
                      <option value="Georgia, serif">Georgia Serif</option>
                      <option value="'JetBrains Mono', monospace">Monospace</option>
                    </select>
                  </label>
                  <label className="flex items-center gap-2">
                    <span className="text-slate-400 font-bold">Arrondi</span>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      value={designTokens.radiusPx}
                      onChange={(e) => updateDesignTokens({ radiusPx: Number(e.target.value) })}
                      className="flex-1 accent-blue-600"
                    />
                    <span className="font-mono text-cyan-300 w-8 text-right">{designTokens.radiusPx}px</span>
                  </label>
                </div>
              </div>

              {/* Responsive : surcharges Tablette / Mobile + masquage */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300">Responsive</span>
                  <div className="flex gap-1">
                    {(['tablet', 'mobile'] as FlexStudioBreakpoint[]).map((bp) => (
                      <button
                        key={bp}
                        type="button"
                        onClick={() => setEditBp(bp)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          editBp === bp
                            ? 'bg-blue-600/25 border-blue-500 text-white'
                            : 'bg-[#040a18] border-blue-900/60 text-slate-400'
                        }`}
                      >
                        {bp === 'tablet' ? 'Tablette ≤1023' : 'Mobile ≤767'}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedNode.kind === 'container' ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: undefined, label: 'Hérité' },
                        { id: 'row', label: 'Ligne' },
                        { id: 'column', label: 'Colonne' },
                        { id: 'column-reverse', label: 'Col. inv.' }
                      ].map((d) => (
                        <button
                          key={d.label}
                          type="button"
                          onClick={() => setBpOverride(selectedNode.id, editBp, { flexDirection: d.id as any })}
                          className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            selectedNode.responsive?.[editBp]?.flexDirection === d.id
                              ? 'bg-blue-600/25 border-blue-500 text-white'
                              : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-white w-16">Gap</span>
                      <input
                        type="range"
                        min={0}
                        max={48}
                        step={2}
                        value={selectedNode.responsive?.[editBp]?.gapPx ?? selectedNode.gapPx ?? 16}
                        onChange={(e) => setBpOverride(selectedNode.id, editBp, { gapPx: Number(e.target.value) })}
                        className="flex-1 accent-blue-600 cursor-pointer"
                      />
                      <span className="text-blue-400 font-mono w-10 text-right">
                        {selectedNode.responsive?.[editBp]?.gapPx ?? selectedNode.gapPx ?? 16}px
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-bold text-white w-16">Taille</span>
                      <input
                        type="range"
                        min={10}
                        max={72}
                        value={selectedNode.responsive?.[editBp]?.fontSize ?? selectedNode.fontSize ?? 14}
                        onChange={(e) => setBpOverride(selectedNode.id, editBp, { fontSize: Number(e.target.value) })}
                        className="flex-1 accent-blue-600 cursor-pointer"
                      />
                      <span className="text-blue-400 font-mono w-10 text-right">
                        {selectedNode.responsive?.[editBp]?.fontSize ?? selectedNode.fontSize ?? 14}px
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: undefined, label: 'Hérité' },
                        { id: 'left', label: 'Gauche' },
                        { id: 'center', label: 'Centre' },
                        { id: 'right', label: 'Droite' }
                      ].map((a) => (
                        <button
                          key={a.label}
                          type="button"
                          onClick={() => setBpOverride(selectedNode.id, editBp, { textAlign: a.id as any })}
                          className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            selectedNode.responsive?.[editBp]?.textAlign === a.id
                              ? 'bg-blue-600/25 border-blue-500 text-white'
                              : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                          }`}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 border-t border-blue-900/40 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">Masquer sur</span>
                  <div className="flex gap-1">
                    {(['desktop', 'tablet', 'mobile'] as FlexStudioBreakpointAll[]).map((bp) => {
                      const hidden = ((selectedNode.hideOn || []) as FlexStudioBreakpointAll[]).includes(bp);
                      return (
                        <button
                          key={bp}
                          type="button"
                          onClick={() => toggleHideOn(selectedNode.id, bp)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                            hidden
                              ? 'bg-rose-600/25 border-rose-500 text-rose-200'
                              : 'bg-[#040a18] border-blue-900/60 text-slate-400'
                          }`}
                        >
                          {bp === 'desktop' ? 'Bureau' : bp === 'tablet' ? 'Tablette' : 'Mobile'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Composant réutilisable */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-purple-800/50 flex items-center justify-between gap-2 flex-wrap text-xs">
                <div className="flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5 text-purple-300" />
                  <span className="font-bold text-white">
                    {selectedNode.componentId ? 'Instance de composant' : 'Composant réutilisable'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {selectedNode.componentId ? (
                    <>
                      <button
                        type="button"
                        onClick={() => updateMasterComponentFromInstance(selectedNode)}
                        className="px-2.5 py-1 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 border border-purple-400/50 text-purple-100 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Mettre à jour partout</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => patchNode(selectedNode.id, { componentId: undefined })}
                        className="px-2.5 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-slate-300 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Unlink className="w-3 h-3" />
                        <span>Détacher</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => saveNodeAsComponent(selectedNode)}
                      className="px-2.5 py-1 rounded-lg bg-purple-600/25 hover:bg-purple-600/40 border border-purple-500/50 text-purple-100 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Bookmark className="w-3 h-3" />
                      <span>Enregistrer comme composant</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Données : liaison aux collections BaaS, comptes, actions */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300">Données &amp; Actions</span>
                  <span className="text-[10px] font-mono text-slate-500">{'{{item.champ}}'} · {'{{auth.user.name}}'}</span>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-white w-24 shrink-0">ID projet API</span>
                  <input
                    value={backendProjectId}
                    onChange={(e) => {
                      const nextPid = e.target.value.replace(/[^a-zA-Z0-9_-]/g, '');
                      setBackendProjectId(nextPid);
                      try {
                        setBaasToken(localStorage.getItem(`flexstudio_baas_token_${nextPid || 'default'}`) || '');
                      } catch {}
                    }}
                    className="flex-1 min-w-0 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono text-[11px]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsRulesOpen(true);
                      loadRulesAdmin(baasToken, backendProjectId);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-500/60 text-blue-100 font-bold text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Règles d&apos;accès</span>
                  </button>
                </div>

                {selectedNode.kind === 'container' && (
                  <div className="space-y-2 pt-2 border-t border-blue-900/40">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">Répéter pour chaque élément d'une collection</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedNode.dataSource)}
                        onChange={(e) =>
                          patchDataSource(selectedNode.id, e.target.checked ? { collection: 'items' } : null)
                        }
                        className="w-4 h-4 accent-blue-600 cursor-pointer"
                      />
                    </div>
                    {selectedNode.dataSource && (
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        {[
                          { k: 'collection', label: 'Collection', ph: 'produits' },
                          { k: 'sortBy', label: 'Trier par', ph: 'createdAt' },
                          { k: 'filterField', label: 'Filtre : champ', ph: 'categorie' },
                          { k: 'filterValue', label: 'Filtre : valeur', ph: 'promo' },
                          { k: 'emptyText', label: 'Si vide', ph: 'Aucun élément' }
                        ].map((f) => (
                          <label key={f.k} className="space-y-0.5">
                            <span className="text-slate-400 font-bold">{f.label}</span>
                            <input
                              value={String((selectedNode.dataSource as any)[f.k] ?? '')}
                              placeholder={f.ph}
                              onChange={(e) =>
                                patchDataSource(selectedNode.id, {
                                  [f.k]: f.k === 'collection' ? collKey(e.target.value) : e.target.value
                                } as any)
                              }
                              className="w-full px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono"
                            />
                          </label>
                        ))}
                        <label className="space-y-0.5">
                          <span className="text-slate-400 font-bold">Ordre / Limite</span>
                          <div className="flex gap-1">
                            <select
                              value={selectedNode.dataSource.sortOrder || 'asc'}
                              onChange={(e) => patchDataSource(selectedNode.id, { sortOrder: e.target.value as any })}
                              className="px-1 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white"
                            >
                              <option value="asc">↑ asc</option>
                              <option value="desc">↓ desc</option>
                            </select>
                            <input
                              type="number"
                              min={1}
                              max={1000}
                              value={selectedNode.dataSource.limit ?? ''}
                              placeholder="∞"
                              onChange={(e) =>
                                patchDataSource(selectedNode.id, {
                                  limit: e.target.value ? Math.min(1000, Math.max(1, Number(e.target.value))) : undefined
                                })
                              }
                              className="w-full px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono"
                            />
                          </div>
                        </label>
                        <p className="col-span-2 text-[10.5px] text-slate-400">
                          Utilisez <code className="text-cyan-300">{'{{item.titre}}'}</code> dans les textes des widgets enfants.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs pt-2 border-t border-blue-900/40">
                  <span className="font-bold text-white w-24 shrink-0">Afficher si</span>
                  <select
                    value={selectedNode.showWhen || 'always'}
                    onChange={(e) =>
                      patchNode(selectedNode.id, {
                        showWhen: e.target.value === 'always' ? undefined : (e.target.value as any)
                      })
                    }
                    className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white"
                  >
                    <option value="always">Toujours</option>
                    <option value="loggedIn">Utilisateur connecté</option>
                    <option value="loggedOut">Utilisateur déconnecté</option>
                  </select>
                </label>

                {selectedNode.kind === 'widget' &&
                  (selectedNode.widgetType === 'input' ||
                    selectedNode.widgetType === 'select' ||
                    selectedNode.widgetType === 'checkbox') && (
                    <div className="space-y-2 pt-2 border-t border-blue-900/40 text-xs">
                      <label className="flex items-center gap-2">
                        <span className="font-bold text-white w-24 shrink-0">Lié à (AppState)</span>
                        <input
                          value={selectedNode.bindPath || ''}
                          placeholder="form.titre"
                          onChange={(e) =>
                            patchNode(selectedNode.id, {
                              bindPath: e.target.value.replace(/[^a-zA-Z0-9_.]/g, '') || undefined
                            })
                          }
                          className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono text-[11px]"
                        />
                      </label>
                      {selectedNode.widgetType === 'input' && (
                        <div className="grid grid-cols-2 gap-2">
                          <label className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-bold">Type</span>
                            <select
                              value={selectedNode.inputType || 'text'}
                              onChange={(e) => patchNode(selectedNode.id, { inputType: e.target.value as any })}
                              className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white text-[11px]"
                            >
                              <option value="text">Texte</option>
                              <option value="email">Email</option>
                              <option value="password">Mot de passe</option>
                              <option value="number">Nombre</option>
                              <option value="tel">Téléphone</option>
                            </select>
                          </label>
                          <label className="flex items-center gap-1.5">
                            <span className="text-slate-400 font-bold">Min. car.</span>
                            <input
                              type="number"
                              min={0}
                              max={200}
                              value={selectedNode.minLength ?? ''}
                              placeholder="0"
                              onChange={(e) =>
                                patchNode(selectedNode.id, {
                                  minLength: e.target.value ? Number(e.target.value) : undefined
                                })
                              }
                              className="w-full px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono text-[11px]"
                            />
                          </label>
                        </div>
                      )}
                      {selectedNode.widgetType === 'select' && (
                        <label className="block space-y-1">
                          <span className="text-slate-400 font-bold block">Options (séparées par des virgules)</span>
                          <input
                            value={selectedNode.options || ''}
                            placeholder="Starter, Pro, Enterprise"
                            onChange={(e) => patchNode(selectedNode.id, { options: e.target.value })}
                            className="w-full px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white text-[11px]"
                          />
                        </label>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedNode.required)}
                            onChange={(e) => patchNode(selectedNode.id, { required: e.target.checked })}
                            className="w-4 h-4 accent-blue-600"
                          />
                          <span className="font-bold text-white">Obligatoire</span>
                        </label>
                        <input
                          value={selectedNode.errorMessage || ''}
                          placeholder="Message d'erreur personnalisé"
                          onChange={(e) =>
                            patchNode(selectedNode.id, { errorMessage: e.target.value || undefined })
                          }
                          className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white text-[11px]"
                        />
                      </div>
                    </div>
                  )}

                {selectedNode.kind === 'widget' && (
                  <div className="space-y-1.5 pt-2 border-t border-blue-900/40">
                    <span className="text-xs font-bold text-white block">Action au clic</span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { id: 'none', label: 'Aucune' },
                        { id: 'insert', label: 'Insérer' },
                        { id: 'update', label: 'Modifier' },
                        { id: 'delete', label: 'Supprimer' },
                        { id: 'login', label: 'Connexion' },
                        { id: 'register', label: 'Inscription' },
                        { id: 'logout', label: 'Déconnexion' }
                      ].map((a) => {
                        const cur = selectedNode.onClickActions?.[0];
                        const active = a.id === 'none' ? !cur : cur?.op === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() =>
                              setClickPreset(
                                selectedNode.id,
                                a.id as any,
                                cur?.collection || selectedNode.dataSource?.collection || clickCollection || 'items',
                                cur?.dataFromPath || 'form'
                              )
                            }
                            className={`py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                              active
                                ? 'bg-blue-600/25 border-blue-500 text-white'
                                : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                            }`}
                          >
                            {a.label}
                          </button>
                        );
                      })}
                    </div>
                    {selectedNode.onClickActions?.[0]?.collection !== undefined && (
                      <label className="flex items-center gap-2 text-[11px]">
                        <span className="text-slate-400 font-bold w-20 shrink-0">Collection</span>
                        <input
                          value={selectedNode.onClickActions[0].collection}
                          onChange={(e) => {
                            const c = collKey(e.target.value);
                            setClickCollection(c);
                            patchNode(selectedNode.id, {
                              onClickActions: [{ ...selectedNode.onClickActions![0], collection: c }]
                            });
                          }}
                          className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono"
                        />
                      </label>
                    )}
                    {selectedNode.onClickActions?.[0]?.dataFromPath !== undefined && (
                      <label className="flex items-center gap-2 text-[11px]">
                        <span className="text-slate-400 font-bold w-20 shrink-0">Données (path)</span>
                        <input
                          value={selectedNode.onClickActions[0].dataFromPath}
                          onChange={(e) =>
                            patchNode(selectedNode.id, {
                              onClickActions: [
                                { ...selectedNode.onClickActions![0], dataFromPath: e.target.value.replace(/[^a-zA-Z0-9_.]/g, '') }
                              ]
                            })
                          }
                          className="flex-1 px-2 py-1 rounded-lg bg-[#040a18] border border-blue-900/60 text-white font-mono"
                        />
                      </label>
                    )}
                    <p className="text-[10.5px] text-slate-400">
                      Connexion/Inscription lisent <code className="text-cyan-300">email</code>, <code className="text-cyan-300">password</code>
                      {' '}(et <code className="text-cyan-300">name</code>) depuis le chemin indiqué : liez vos champs à <code className="text-cyan-300">form.email</code>, <code className="text-cyan-300">form.password</code>…
                    </p>
                  </div>
                )}
              </div>

              {/* Espacement (Gap) + Wrap + Empiler sur Mobile */}
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-3">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1">
                    <span>Espacement (Gap)</span>
                    <span className="text-blue-400 font-mono">{selectedContainer.gapPx ?? 16}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={48}
                    step={2}
                    value={selectedContainer.gapPx ?? 16}
                    onChange={(e) =>
                      setTree((prev) =>
                        updateNodeInTree(prev, selectedContainer.id, (n) => ({
                          ...n,
                          gapPx: Number(e.target.value)
                        }))
                      )
                    }
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-blue-900/40">
                  <div>
                    <div className="text-xs font-bold text-white">Retour à la ligne (Wrap)</div>
                    <div className="text-[10.5px] text-slate-400">Indispensable pour le multi-colonnes</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setTree((prev) =>
                        updateNodeInTree(prev, selectedContainer.id, (n) => ({
                          ...n,
                          flexWrap: n.flexWrap === 'nowrap' ? 'wrap' : 'nowrap'
                        }))
                      )
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                      (selectedContainer.flexWrap || 'wrap') === 'wrap'
                        ? 'bg-blue-600/25 border-blue-500 text-blue-200'
                        : 'bg-[#040a18] border-blue-900/60 text-slate-400'
                    }`}
                  >
                    {selectedContainer.flexWrap || 'wrap'}
                  </button>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-blue-900/40">
                  <span className="text-xs font-bold text-white">Empiler sur Mobile</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selectedContainer.stackOnMobile)}
                    onChange={(e) =>
                      setTree((prev) =>
                        updateNodeInTree(prev, selectedContainer.id, (n) => ({
                          ...n,
                          stackOnMobile: e.target.checked
                        }))
                      )
                    }
                    className="w-4 h-4 accent-blue-600 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'surveillance' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-slate-300">
                    Arborescence
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const def = createDefaultFlexStudioTree();
                      setTree(def);
                      setSelectedId(def.id);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#0d1b38] hover:bg-[#13264d] border border-blue-800/60 text-xs font-bold text-blue-200 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> Réinitialiser
                  </button>
                </div>
                <div className="max-h-[320px] overflow-y-auto space-y-1 pr-1">
                  {renderTreeItem(tree, 0)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        surveillance.score >= 80 ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    />
                    <span className="text-xs font-black uppercase tracking-wider text-white">
                      Surveillance &amp; Guides
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-black border ${
                      surveillance.score >= 80
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {surveillance.score}/100
                  </span>
                </div>

                {surveillance.issues.length === 0 ? (
                  <div className="text-xs text-emerald-300 font-semibold">
                    Structure Flexbox saine, responsive et prête pour la production.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {surveillance.issues.map((iss) => (
                      <div
                        key={iss.id}
                        onClick={() => {
                          setSelectedId(iss.nodeId);
                          setActiveTab('controls');
                        }}
                        className="p-2 rounded-xl bg-[#040a18] border border-rose-500/30 text-xs text-rose-200 cursor-pointer hover:border-rose-400"
                      >
                        {iss.msg}
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={handleAutoFixAll}
                      className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs cursor-pointer"
                    >
                      Corriger automatiquement (Wrap + Mobile)
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Modale Règles d'accès BaaS (Admin du projet) */}
        {isRulesOpen && (
          <div
            className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setIsRulesOpen(false)}
          >
            <div
              className="w-full max-w-2xl max-h-[85vh] bg-[#071126] border border-blue-700/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-blue-900/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-300" />
                  <span className="font-black text-sm text-white">
                    Règles d&apos;accès des collections ({backendProjectId || 'default'})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRulesOpen(false)}
                  className="p-1.5 rounded-xl bg-[#0d1b38] text-blue-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-4 space-y-4 text-xs">
                {!baasUser ? (
                  <form onSubmit={submitBaasAuth} className="p-3.5 rounded-2xl bg-[#040a18] border border-blue-900/60 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-white">Connexion Admin du projet</span>
                      <div className="flex gap-1">
                        {(['login', 'register'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => { setAuthMode(m); setAuthError(null); }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                              authMode === m
                                ? 'bg-blue-600/25 border-blue-500 text-white'
                                : 'bg-[#071126] border-blue-900/60 text-slate-400'
                            }`}
                          >
                            {m === 'login' ? 'Connexion' : 'Créer un compte'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Le premier compte créé sur un projet devient automatiquement <code className="text-cyan-300">admin</code>.
                    </p>
                    {authMode === 'register' && (
                      <input
                        value={authName}
                        onChange={(e) => setAuthName(e.target.value)}
                        placeholder="Nom"
                        className="w-full px-3 py-2 rounded-xl bg-[#071126] border border-blue-900/60 text-white"
                      />
                    )}
                    <input
                      type="email"
                      required
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Email"
                      className="w-full px-3 py-2 rounded-xl bg-[#071126] border border-blue-900/60 text-white"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Mot de passe (8 caractères min.)"
                      className="w-full px-3 py-2 rounded-xl bg-[#071126] border border-blue-900/60 text-white"
                    />
                    {authError && <div className="text-rose-400 font-semibold">{authError}</div>}
                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50"
                    >
                      {authBusy ? 'En cours...' : authMode === 'login' ? 'Se connecter' : 'Créer le compte'}
                    </button>
                  </form>
                ) : (
                  <>
                    <div className="p-3 rounded-xl bg-[#040a18] border border-blue-900/60 flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <span className="text-slate-400">Connecté : </span>
                        <span className="font-bold text-white">{baasUser.email}</span>
                        <span className={`ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          baasUser.role === 'admin'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        }`}>
                          {baasUser.role || 'user'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBaasToken('');
                          setBaasUser(null);
                          setRulesCollections([]);
                          try { localStorage.removeItem(`flexstudio_baas_token_${backendProjectId}`); } catch {}
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#0d1b38] hover:bg-rose-900/40 border border-blue-800/60 text-slate-300 font-bold cursor-pointer"
                      >
                        Déconnexion
                      </button>
                    </div>

                    {baasUser.role !== 'admin' ? (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200">
                        Seul un compte <strong>admin</strong> peut consulter ou modifier les règles d&apos;accès des collections.
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-300">Collections du projet</span>
                            <button
                              type="button"
                              onClick={() => loadRulesAdmin()}
                              className="text-[11px] text-cyan-300 hover:underline cursor-pointer"
                            >
                              Actualiser
                            </button>
                          </div>
                          {rulesCollections.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {rulesCollections.map((c) => (
                                <button
                                  key={c.name}
                                  type="button"
                                  onClick={() => {
                                    setRulesColName(c.name);
                                    setColRules(c.rules);
                                    setRulesMsg(null);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
                                    rulesColName === c.name
                                      ? 'bg-blue-600/25 border-blue-500 text-white'
                                      : 'bg-[#040a18] border-blue-900/60 text-slate-300'
                                  }`}
                                >
                                  {c.name} ({c.count})
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="p-3.5 rounded-2xl bg-[#040a18] border border-blue-900/60 space-y-3">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white w-24 shrink-0">Collection</span>
                            <input
                              value={rulesColName}
                              onChange={(e) => setRulesColName(collKey(e.target.value))}
                              placeholder="produits"
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#071126] border border-blue-900/60 text-white font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => loadSingleColRules(rulesColName)}
                              disabled={rulesBusy}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0d1b38] border border-blue-800/60 text-blue-200 font-bold cursor-pointer"
                            >
                              Charger
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5">
                            {([
                              { k: 'read', label: 'Lecture (read)' },
                              { k: 'create', label: 'Création (create)' },
                              { k: 'update', label: 'Modification (update)' },
                              { k: 'delete', label: 'Suppression (delete)' }
                            ] as const).map(({ k, label }) => (
                              <label key={k} className="space-y-1">
                                <span className="text-slate-400 font-bold block">{label}</span>
                                <select
                                  value={(colRules as any)[k] || 'public'}
                                  onChange={(e) => setColRules((prev) => ({ ...prev, [k]: e.target.value }))}
                                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#071126] border border-blue-900/60 text-white"
                                >
                                  <option value="public">public — Tout le monde</option>
                                  <option value="auth">auth — Connectés</option>
                                  <option value="owner">owner — Propriétaire</option>
                                  <option value="admin">admin — Admin uniquement</option>
                                </select>
                              </label>
                            ))}
                          </div>

                          {rulesMsg && <div className="text-cyan-300 font-semibold">{rulesMsg}</div>}

                          <button
                            type="button"
                            disabled={rulesBusy || !rulesColName}
                            onClick={saveSingleColRules}
                            className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer disabled:opacity-50"
                          >
                            {rulesBusy ? 'Enregistrement...' : 'Enregistrer les règles'}
                          </button>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modale Publier en ligne (/api/deploy multi-fichiers) */}
        {isPublishOpen && (
          <div
            className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setIsPublishOpen(false)}
          >
            <div
              className="w-full max-w-lg bg-[#071126] border border-emerald-600/50 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-blue-900/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Rocket className="w-4 h-4 text-emerald-400" />
                  <span className="font-black text-sm text-white">Publier l&apos;application en ligne</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPublishOpen(false)}
                  className="p-1.5 rounded-xl bg-[#0d1b38] text-blue-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-3 text-xs">
                <label className="space-y-1 block">
                  <span className="font-bold text-slate-300 block">Sous-domaine</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-400 font-mono">/app/</span>
                    <input
                      value={publishSubdomain}
                      onChange={(e) =>
                        setPublishSubdomain(
                          e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')
                        )
                      }
                      placeholder="mon-app"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#040a18] border border-blue-900/60 text-white font-mono"
                    />
                  </div>
                </label>

                <div className="p-3 rounded-xl bg-[#040a18] border border-blue-900/60 space-y-1.5">
                  <span className="font-bold text-slate-300 block">
                    Fichiers générés ({Object.keys(multiPageBundle).length} page{Object.keys(multiPageBundle).length > 1 ? 's' : ''})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {Object.keys(multiPageBundle).map((fname) => (
                      <span
                        key={fname}
                        className="px-2 py-0.5 rounded bg-blue-600/20 border border-blue-500/40 text-cyan-200 font-mono text-[10.5px]"
                      >
                        {fname}
                      </span>
                    ))}
                  </div>
                </div>

                {publishError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 font-semibold">
                    {publishError}
                  </div>
                )}

                {publishResult && (
                  <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 space-y-2">
                    <div className="font-bold text-emerald-300">
                      Déployé ({publishResult.fileCount || Object.keys(multiPageBundle).length} fichiers) !
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={publishResult.publicUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 truncate text-cyan-300 underline font-mono inline-flex items-center gap-1"
                      >
                        <span>{publishResult.publicUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(publishResult.publicUrl).catch(() => {});
                          setCopiedUrl(true);
                          setTimeout(() => setCopiedUrl(false), 1800);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer shrink-0"
                      >
                        {copiedUrl ? 'Copié !' : 'Copier'}
                      </button>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={publishBusy || !publishSubdomain}
                  onClick={async () => {
                    setPublishBusy(true);
                    setPublishError(null);
                    try {
                      const res = await publishFunnelBundle(multiPageBundle, publishSubdomain);
                      setPublishResult(res as any);
                    } catch (err: any) {
                      setPublishError(err?.message || 'Erreur lors de la publication.');
                    } finally {
                      setPublishBusy(false);
                    }
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {publishBusy ? 'Déploiement en cours...' : 'Déployer en ligne'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modale Exporter Code HTML + CSS */}
        {isExportOpen && (
          <div
            className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
            onClick={() => setIsExportOpen(false)}
          >
            <div
              className="w-full max-w-3xl max-h-[85vh] bg-[#071126] border border-blue-700/60 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-blue-900/60 flex items-center justify-between">
                <span className="font-black text-sm text-white">Code HTML + CSS Flexbox Généré</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(exported.fullCode).catch(() => {});
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 1800);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode ? 'Copié !' : 'Copier tout'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsExportOpen(false)}
                    className="p-1.5 rounded-xl bg-[#0d1b38] text-blue-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <pre className="flex-1 overflow-auto p-4 text-[11px] font-mono text-cyan-200 bg-[#040a18] whitespace-pre-wrap">
                {exported.fullCode}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FlexStudioProModal;

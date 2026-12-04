import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Layers,
  Plus,
  RotateCcw,
  Sliders,
  Sparkles,
  Trash2,
  X,
  Activity
} from 'lucide-react';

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
  children?: FlexStudioNode[];
  // Widget props
  widgetType?: 'heading' | 'text' | 'button' | 'badge' | 'image' | 'video' | 'input' | 'card' | 'list' | 'divider' | 'html';
  content?: string;
  fontSize?: number;
  textAlign?: 'left' | 'center' | 'right';
  color?: string;
  bgColor?: string;
  href?: string;
}

export interface FlexStudioProModalProps {
  isOpen: boolean;
  initialTree?: FlexStudioNode | null;
  projectTitle?: string;
  onClose: () => void;
  onApplyToBuilder: (payload: {
    tree: FlexStudioNode;
    exportedCode: string;
    columnsCount: number;
    gapPx: number;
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

export function generateFlexStudioHtmlCss(root: FlexStudioNode): {
  html: string;
  css: string;
  fullCode: string;
} {
  const cssRules: string[] = [];

  const renderNode = (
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
        return `${indent}<input type="text" placeholder="${content}" style="width:100%;padding:10px 14px;border-radius:10px;border:1px solid rgba(59,130,246,0.4);background:#071126;color:#ffffff;font-size:13px;" />`;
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

    let flexBasisRule = '';
    if (depth > 0 && parentCols > 1) {
      const totalGap = parentGap * (parentCols - 1);
      flexBasisRule = `\n  flex: 1 1 calc((100% - ${totalGap}px) / ${parentCols});\n  min-width: 0;`;
    } else if (depth > 0) {
      flexBasisRule = `\n  flex: 1 1 100%;\n  min-width: 0;`;
    }

    let rule = `.${cls} {
  display: flex;
  flex-direction: ${dir};
  justify-content: ${justify};
  align-items: ${align};
  flex-wrap: ${wrap};
  gap: ${gap}px;${flexBasisRule}
}`;
    if (node.stackOnMobile && dir.startsWith('row')) {
      rule += `\n@media (max-width: 767px) {\n  .${cls} { flex-direction: column; }\n}`;
    }
    cssRules.push(rule);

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

    return `${indent}<div class="${cls}">\n${childHtml}\n${indent}</div>`;
  };

  const html = renderNode(root, 0, 1, 0);
  const css = cssRules.join('\n\n');
  const fullCode = `<!-- HTML Structure -->\n${html}\n\n<style>\n${css}\n</style>`;
  return { html, css, fullCode };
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

function computeSurveillance(root: FlexStudioNode): {
  issues: Array<{ id: string; nodeId: string; msg: string; severity: 'warn' | 'err' }>;
  score: number;
  totalNodes: number;
} {
  const issues: Array<{ id: string; nodeId: string; msg: string; severity: 'warn' | 'err' }> = [];
  let totalNodes = 0;

  const walk = (n: FlexStudioNode, depth: number) => {
    totalNodes += 1;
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
  onClose,
  onApplyToBuilder
}) => {
  const [tree, setTree] = useState<FlexStudioNode>(() =>
    initialTree ? JSON.parse(JSON.stringify(initialTree)) : createDefaultFlexStudioTree()
  );
  const [activeTab, setActiveTab] = useState<'editor' | 'controls' | 'surveillance'>('editor');
  const [selectedId, setSelectedId] = useState<string>(() => (initialTree || createDefaultFlexStudioTree()).id);
  const [isAddBlockOpen, setIsAddBlockOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const selectedNode = useMemo(() => findNodeById(tree, selectedId) || tree, [tree, selectedId]);
  const selectedContainer = useMemo(() => {
    if (selectedNode.kind === 'container') return selectedNode;
    return tree;
  }, [selectedNode, tree]);

  const surveillance = useMemo(() => computeSurveillance(tree), [tree]);
  const exported = useMemo(() => generateFlexStudioHtmlCss(tree), [tree]);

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
    widgetType: 'heading' | 'text' | 'button' | 'badge' | 'image' | 'video' | 'input' | 'card' | 'list' | 'divider' | 'html'
  ) => {
    const defaults: Record<string, Partial<FlexStudioNode>> = {
      heading: { name: 'Nouveau Titre', content: 'Titre accrocheur', fontSize: 20, textAlign: 'left', color: '#ffffff' },
      text: { name: 'Nouveau Texte', content: 'Paragraphe descriptif clair et persuasif.', fontSize: 13, textAlign: 'left', color: '#cbd5e1' },
      button: { name: 'Nouveau Bouton', content: 'Passer à l’action', textAlign: 'left', color: '#ffffff', bgColor: '#2563eb' },
      badge: { name: 'Nouveau Badge', content: 'Nouveau', textAlign: 'left', color: '#93c5fd', bgColor: '#1e3a8a' },
      image: { name: 'Nouvelle Image', content: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=700&q=80' },
      video: { name: 'Nouvelle Vidéo', content: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' },
      input: { name: 'Champ Formulaire', content: 'Votre adresse e-mail ou téléphone...' },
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

  const renderCanvasNode = (node: FlexStudioNode, depth = 0): React.ReactNode => {
    const isSelected = selectedId === node.id;
    const depthColor = DEPTH_COLORS[depth % DEPTH_COLORS.length];

    if (node.kind === 'widget') {
      const wt = node.widgetType || 'text';
      const align = node.textAlign || 'left';
      return (
        <div
          key={node.id}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedId(node.id);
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
                {node.content}
              </div>
            )}
            {wt === 'text' && (
              <div className="line-clamp-2" style={{ fontSize: node.fontSize || 12, color: node.color || '#cbd5e1' }}>
                {node.content}
              </div>
            )}
            {wt === 'button' && (
              <span
                className="inline-block px-3 py-1 rounded-lg font-bold text-[11px]"
                style={{ backgroundColor: node.bgColor || '#2563eb', color: node.color || '#fff' }}
              >
                {node.content}
              </span>
            )}
            {wt === 'badge' && (
              <span
                className="inline-block px-2 py-0.5 rounded-full font-bold text-[10px]"
                style={{ backgroundColor: node.bgColor || '#1e3a8a', color: node.color || '#93c5fd' }}
              >
                {node.content}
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
                {node.content}
              </div>
            )}
            {wt === 'card' && (
              <div
                className="p-2 rounded-lg border border-blue-800/50 text-xs font-semibold"
                style={{ backgroundColor: node.bgColor || '#071126', color: node.color || '#fff' }}
              >
                {node.content}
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
          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-black/40 text-blue-300 shrink-0">
            {wt}
          </span>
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
        onClick={(e) => {
          e.stopPropagation();
          setSelectedId(node.id);
        }}
        className="rounded-2xl p-2.5 sm:p-3 transition-all cursor-pointer relative"
        style={{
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
          className="flex flex-wrap"
          style={{
            flexDirection: dir,
            justifyContent: node.justifyContent || 'flex-start',
            alignItems: node.alignItems || 'stretch',
            flexWrap: node.flexWrap || 'wrap',
            gap: `${Math.min(node.gapPx ?? 12, 24)}px`
          }}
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
                  style={{
                    flex: isRow && children.length > 1 ? '1 1 160px' : '1 1 100%'
                  }}
                >
                  {renderCanvasNode(ch, depth + 1)}
                </div>
                {idx < children.length - 1 && (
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
                  gapPx: tree.gapPx ?? 16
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
                </div>
              </div>

              {/* Canvas Visuel Récursif */}
              {renderCanvasNode(tree, 0)}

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

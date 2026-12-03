import React, { useState } from 'react';
import { MODULAR_PRO_BLOCK_TYPES, MODULAR_PRO_BLOCKS } from './FunnelModularProCatalog';
import {
  RATIO_PRESETS,
  SAAS_SPACING_SCALE,
  snapToSaasScale,
  checkContrastWCAG,
} from './saasDesignEngine';
import type { AppStore } from './appLogicEngine';

interface Props {
  block: any;
  updateField: (field: string, value: any) => void;
  depth?: number;
  appStore?: AppStore;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-amber-500';
const LABEL_CLASS = 'block text-[10px] font-bold text-slate-400 uppercase mb-1';

export const FunnelModularProInspector: React.FC<Props> = ({ block, updateField, depth = 0, appStore }) => {
  const [expandedChildKey, setExpandedChildKey] = useState<string | null>(null);
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarType, setNewVarType] = useState<'string' | 'number' | 'boolean' | 'json'>('string');
  const [newVarVal, setNewVarVal] = useState('');
  const [workflowTab, setWorkflowTab] = useState<'onClickWorkflow' | 'onMountWorkflow'>('onClickWorkflow');
  if (!block || !MODULAR_PRO_BLOCK_TYPES.has(block.type)) return null;
  const d = block.data || {};

  const renderTextField = (field: string, label: string, multiline = false) => {
    if (d[field] === undefined) return null;
    return (
      <div key={field}>
        <label className={LABEL_CLASS}>{label}</label>
        {multiline ? (
          <textarea
            rows={3}
            value={d[field] || ''}
            onChange={(e) => updateField(field, e.target.value)}
            className={INPUT_CLASS}
          />
        ) : (
          <input
            type="text"
            value={d[field] || ''}
            onChange={(e) => updateField(field, e.target.value)}
            className={INPUT_CLASS}
          />
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 font-semibold">
        ✨ Module Pro : personnalisez le contenu ci-dessous, puis ajustez marges, couleurs et responsive dans les onglets <strong>Style</strong> et <strong>Appareils</strong>.
      </div>

      {renderTextField('badge', 'Badge / Étiquette')}
      {renderTextField('title', 'Titre principal')}

      {block.type === 'flex_container' && (() => {
        const items = Array.isArray(d.flexItems) ? d.flexItems : [];
        const gapVal = typeof d.gapPx === 'number' ? d.gapPx : 16;
        const activeCols = d.columnsCount || items.length || 2;
        const dir = d.flexDirection || 'row';
        const wrap = d.flexWrap || 'wrap';
        const mobDir = d.mobileFlexDirection || 'column';

        const watchdogAlerts: Array<{ id: string; severity: 'danger' | 'warn' | 'info'; title: string; fixLabel?: string; onFix?: () => void }> = [];
        let healthScore = 100;
        if (depth >= 4) {
          healthScore -= 15;
          watchdogAlerts.push({ id: 'depth', severity: 'warn', title: `Profondeur élevée (Niveau ${depth + 1})` });
        }
        if (items.length >= 2 && wrap === 'nowrap' && dir.startsWith('row')) {
          healthScore -= 12;
          watchdogAlerts.push({
            id: 'nowrap',
            severity: 'warn',
            title: 'Multi-colonnes sans retour à la ligne (Wrap)',
            fixLabel: 'Activer Wrap',
            onFix: () => updateField('flexWrap', 'wrap'),
          });
        }
        if (items.length >= 3 && dir.startsWith('row') && mobDir !== 'column' && mobDir !== 'column-reverse') {
          healthScore -= 15;
          watchdogAlerts.push({
            id: 'mob',
            severity: 'danger',
            title: `${items.length} colonnes en ligne sans empilement Mobile`,
            fixLabel: 'Empiler Mobile',
            onFix: () => updateField('mobileFlexDirection', 'column'),
          });
        }
        if (items.length > 1 && gapVal === 0) {
          healthScore -= 5;
          watchdogAlerts.push({
            id: 'gap',
            severity: 'info',
            title: 'Espacement (Gap) à 0px',
            fixLabel: 'Gap 16px',
            onFix: () => updateField('gapPx', 16),
          });
        }
        if (items.length === 0) {
          healthScore -= 10;
          watchdogAlerts.push({ id: 'empty', severity: 'info', title: 'Conteneur vide' });
        }

        const ps = block.pixelStyle || {};
        const textHex = d.textColor || ps.textColor || '#f4f4f5';
        const bgHex = d.bgColor || ps.bgColor || '#09090d';
        const wcag = checkContrastWCAG(textHex, bgHex);
        if (wcag && !wcag.aaNormal) {
          healthScore -= 18;
          const bgCheckLight = checkContrastWCAG('#0f172a', bgHex);
          const suggestedText = bgCheckLight && bgCheckLight.ratio >= 4.5 ? '#0f172a' : '#ffffff';
          watchdogAlerts.push({
            id: 'wcag',
            severity: 'danger',
            title: `Contraste WCAG faible (${wcag.ratio}:1 < 4.5:1)`,
            fixLabel: 'Corriger WCAG',
            onFix: () => updateField('textColor', suggestedText),
          });
        }
        healthScore = Math.max(0, healthScore);

        const applyColumnCount = (cnt: number) => {
          const basisMap: Record<number, string> = {
            1: '100%',
            2: '48%',
            3: '31.5%',
            4: '23%',
            5: '18%',
            6: '14.8%',
          };
          const targetBasis = basisMap[cnt] || 'auto';
          const nextItems = Array.from({ length: cnt }, (_, idx) => {
            const existing = items[idx];
            if (existing) {
              return { ...existing, basisPercent: targetBasis };
            }
            return {
              id: `fx_${Date.now()}_${idx}`,
              title: `Colonne ${idx + 1}`,
              text: 'Contenu flexible...',
              imageUrl: '',
              buttonText: '',
              basisPercent: targetBasis,
              flexGrow: 1,
              flexShrink: 1,
              order: idx + 1,
              mobileOrder: idx + 1,
              alignSelf: 'auto',
              colSpan: 1,
              rowSpan: 1,
              subPills: [],
              children: [],
            };
          });
          updateField('bentoMode', false);
          updateField('ratioPreset', '');
          updateField('columnsCount', cnt);
          updateField('flexDirection', cnt === 1 ? 'column' : 'row');
          updateField('flexWrap', cnt > 1 ? 'wrap' : 'nowrap');
          updateField('flexItems', nextItems);
        };

        const applyAsymmetricPreset = (presetKey: string) => {
          const weights = RATIO_PRESETS[presetKey];
          if (!weights) return;
          const nextItems = Array.from({ length: weights.length }, (_, idx) => {
            const weight = weights[idx];
            const existing = items[idx];
            const base = existing || {
              id: `fx_${Date.now()}_${idx}`,
              title: `Colonne ${idx + 1}`,
              text: 'Contenu flexible...',
              imageUrl: '',
              buttonText: '',
              order: idx + 1,
              mobileOrder: idx + 1,
              alignSelf: 'auto',
              colSpan: 1,
              rowSpan: 1,
              subPills: [],
              children: [],
            };
            return {
              ...base,
              flexGrow: weight,
              flexShrink: 1,
              basisPercent: '0%',
            };
          });
          updateField('bentoMode', false);
          updateField('ratioPreset', presetKey);
          updateField('columnsCount', weights.length);
          updateField('flexDirection', 'row');
          updateField('flexWrap', 'wrap');
          updateField('flexItems', nextItems);
        };

        return (
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10.5px] font-black uppercase text-amber-400">
              📐 FlexStudio Pro
            </div>
            <button
              type="button"
              onClick={() => updateField('showGuides', !d.showGuides)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer transition ${
                d.showGuides
                  ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-700'
              }`}
            >
              {d.showGuides ? '✓ Guides & Flèches' : 'Guides & Flèches'}
            </button>
          </div>

          {/* Sélecteur Multi-Colonnes 1 à 6 en 1 clic */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={LABEL_CLASS + ' mb-0'}>Colonnes Rapides (1 à 6)</label>
              <span className="text-[9.5px] font-mono text-indigo-300">{activeCols} col{activeCols > 1 ? 's' : ''}</span>
            </div>
            <div className="grid grid-cols-6 gap-1">
              {[1, 2, 3, 4, 5, 6].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => applyColumnCount(cnt)}
                  className={`py-1.5 rounded text-[10.5px] font-black border cursor-pointer transition ${
                    activeCols === cnt && !d.ratioPreset && !d.bentoMode
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          {/* Ratios Asymétriques en 1 clic */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className={LABEL_CLASS + ' mb-0'}>Ratios Asymétriques</label>
              {d.ratioPreset && (
                <span className="text-[9.5px] font-mono text-cyan-300">{d.ratioPreset}</span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1">
              {Object.keys(RATIO_PRESETS).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => applyAsymmetricPreset(key)}
                  className={`py-1 rounded text-[9.5px] font-bold border cursor-pointer transition ${
                    d.ratioPreset === key && !d.bentoMode
                      ? 'bg-cyan-600 text-white border-cyan-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          {/* Effets SaaS & Mode Bento */}
          <div className="grid grid-cols-2 gap-1.5">
            {[
              { key: 'bentoMode', label: 'Grille Bento' },
              { key: 'saasSpotlight', label: 'Spotlight Souris' },
              { key: 'saasGlass', label: 'Glass SaaS' },
              { key: 'saasReveal', label: 'Scroll Reveal' },
            ].map((fx) => (
              <button
                key={fx.key}
                type="button"
                onClick={() => updateField(fx.key, !d[fx.key])}
                className={`py-1 px-2 rounded text-[9.5px] font-bold border cursor-pointer transition text-left ${
                  d[fx.key]
                    ? 'bg-indigo-500/20 text-indigo-200 border-indigo-400/50'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-600'
                }`}
              >
                {d[fx.key] ? '✓ ' : '+ '}
                {fx.label}
              </button>
            ))}
          </div>

          {/* Surveillance & Score Flexbox Pur Code */}
          <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-black uppercase text-slate-300">Surveillance Structure</span>
              <span className={`text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded-full ${
                healthScore >= 85
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : healthScore >= 65
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}>
                {healthScore}/100
              </span>
            </div>
            {watchdogAlerts.length === 0 ? (
              <div className="text-[10px] text-emerald-400">✓ Structure Flexbox saine & responsive.</div>
            ) : (
              <div className="space-y-1">
                {watchdogAlerts.map((al) => (
                  <div key={al.id} className="flex items-center justify-between gap-1.5 text-[10px] text-amber-200 bg-black/30 px-2 py-1 rounded">
                    <span className="truncate">{al.title}</span>
                    {al.fixLabel && al.onFix && (
                      <button
                        type="button"
                        onClick={al.onFix}
                        className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[9px] cursor-pointer"
                      >
                        {al.fixLabel}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className={LABEL_CLASS}>Direction (Desktop)</label>
            <div className="grid grid-cols-4 gap-1">
              {[
                { id: 'row', label: 'Row →' },
                { id: 'column', label: 'Col ↓' },
                { id: 'row-reverse', label: 'Row ←' },
                { id: 'column-reverse', label: 'Col ↑' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('flexDirection', opt.id)}
                  className={`py-1 rounded text-[10px] font-bold border cursor-pointer ${
                    (d.flexDirection || 'row') === opt.id
                      ? 'bg-amber-500 text-slate-950 border-amber-400'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Direction sur Mobile</label>
            <select
              value={d.mobileFlexDirection || 'column'}
              onChange={(e) => updateField('mobileFlexDirection', e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="column">Colonne ↓ (Empilé)</option>
              <option value="column-reverse">Colonne ↑ (Inversé)</option>
              <option value="row">Ligne →</option>
              <option value="inherit">Identique au Desktop</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={LABEL_CLASS}>Justify Content</label>
              <select
                value={d.justifyContent || 'space-between'}
                onChange={(e) => updateField('justifyContent', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="flex-start">Début (Start)</option>
                <option value="center">Centré (Center)</option>
                <option value="flex-end">Fin (End)</option>
                <option value="space-between">Space-Between</option>
                <option value="space-around">Space-Around</option>
                <option value="space-evenly">Space-Evenly</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Align Items</label>
              <select
                value={d.alignItems || 'stretch'}
                onChange={(e) => updateField('alignItems', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="stretch">Étiré (Stretch)</option>
                <option value="flex-start">Haut (Start)</option>
                <option value="center">Centré (Center)</option>
                <option value="flex-end">Bas (End)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 items-center">
            <div>
              <label className={LABEL_CLASS}>Retour à la ligne</label>
              <select
                value={d.flexWrap || 'wrap'}
                onChange={(e) => updateField('flexWrap', e.target.value)}
                className={INPUT_CLASS}
              >
                <option value="wrap">Wrap (Auto)</option>
                <option value="nowrap">No-Wrap (1 ligne)</option>
              </select>
            </div>
            <div>
              <label className={LABEL_CLASS}>Gap ({d.gapPx ?? 16}px • 8px)</label>
              <input
                type="range"
                min={0}
                max={SAAS_SPACING_SCALE[SAAS_SPACING_SCALE.length - 1]}
                step={4}
                value={d.gapPx ?? 16}
                onChange={(e) => updateField('gapPx', snapToSaasScale(Number(e.target.value)))}
                className="w-full accent-amber-500"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-indigo-400">
                Éléments Flex ({(d.flexItems || []).length})
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = [
                    ...(d.flexItems || []),
                    {
                      id: `fx_${Date.now()}`,
                      title: `Bloc ${(d.flexItems || []).length + 1}`,
                      text: 'Nouveau contenu flexible...',
                      imageUrl: '',
                      buttonText: '',
                      basisPercent: '30%',
                      flexGrow: 1,
                      order: (d.flexItems || []).length + 1,
                      mobileOrder: (d.flexItems || []).length + 1,
                      alignSelf: 'auto',
                      subPills: [],
                    },
                  ];
                  updateField('flexItems', next);
                }}
                className="px-2 py-1 rounded bg-indigo-600/25 text-indigo-300 border border-indigo-500/40 text-[10px] font-bold cursor-pointer"
              >
                + Ajouter un bloc
              </button>
            </div>

            {(d.flexItems || []).map((item: any, idx: number) => (
              <div key={item.id || idx} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-amber-300">Élément #{idx + 1}</span>
                  {(d.flexItems || []).length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateField(
                          'flexItems',
                          (d.flexItems || []).filter((_: any, i: number) => i !== idx)
                        )
                      }
                      className="text-[10px] text-rose-400 hover:text-rose-300 cursor-pointer"
                    >
                      Supprimer
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={item.title || ''}
                  onChange={(e) => {
                    const next = (d.flexItems || []).map((it: any, i: number) =>
                      i === idx ? { ...it, title: e.target.value } : it
                    );
                    updateField('flexItems', next);
                  }}
                  placeholder="Titre..."
                  className={INPUT_CLASS}
                />
                <textarea
                  rows={2}
                  value={item.text || ''}
                  onChange={(e) => {
                    const next = (d.flexItems || []).map((it: any, i: number) =>
                      i === idx ? { ...it, text: e.target.value } : it
                    );
                    updateField('flexItems', next);
                  }}
                  placeholder="Texte..."
                  className={INPUT_CLASS}
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[9px] text-slate-400">Largeur (%/px)</label>
                      <div className="flex gap-0.5">
                        {['%', 'px', 'auto'].map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => {
                              const raw = String(item.basisPercent || '50');
                              const num = parseInt(raw, 10) || (u === 'px' ? 280 : 48);
                              const nextVal = u === 'auto' ? 'auto' : `${num}${u}`;
                              const next = (d.flexItems || []).map((it: any, i: number) =>
                                i === idx ? { ...it, basisPercent: nextVal } : it
                              );
                              updateField('flexItems', next);
                            }}
                            className="text-[8px] px-1 rounded bg-slate-800 text-cyan-300 hover:bg-slate-700 cursor-pointer"
                          >
                            {u}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={item.basisPercent || 'auto'}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, basisPercent: e.target.value } : it
                        );
                        updateField('flexItems', next);
                      }}
                      placeholder="50% / 300px / auto"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400">Flex-Grow</label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={typeof item.flexGrow === 'number' ? item.flexGrow : 1}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, flexGrow: Math.max(0, Number(e.target.value)) } : it
                        );
                        updateField('flexItems', next);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400">Flex-Shrink</label>
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={typeof item.flexShrink === 'number' ? item.flexShrink : 1}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, flexShrink: Math.max(0, Number(e.target.value)) } : it
                        );
                        updateField('flexItems', next);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <div>
                    <label className="text-[9px] text-slate-400">Ordre Desktop</label>
                    <input
                      type="number"
                      value={item.order ?? idx + 1}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, order: Number(e.target.value) } : it
                        );
                        updateField('flexItems', next);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400">Ordre Mobile</label>
                    <input
                      type="number"
                      value={item.mobileOrder ?? idx + 1}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, mobileOrder: Number(e.target.value) } : it
                        );
                        updateField('flexItems', next);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="text-[9px] text-slate-400">Align-Self</label>
                    <select
                      value={item.alignSelf || 'auto'}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, alignSelf: e.target.value } : it
                        );
                        updateField('flexItems', next);
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="auto">Auto</option>
                      <option value="flex-start">Haut</option>
                      <option value="center">Centre</option>
                      <option value="flex-end">Bas</option>
                      <option value="stretch">Étirer</option>
                    </select>
                  </div>
                </div>
                {d.bentoMode && (
                  <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800/70">
                    <div>
                      <label className="text-[9px] text-cyan-300">Bento Col-Span (1-4)</label>
                      <input
                        type="number"
                        min={1}
                        max={4}
                        value={item.colSpan ?? 1}
                        onChange={(e) => {
                          const next = (d.flexItems || []).map((it: any, i: number) =>
                            i === idx ? { ...it, colSpan: Math.min(4, Math.max(1, Number(e.target.value) || 1)) } : it
                          );
                          updateField('flexItems', next);
                        }}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="text-[9px] text-cyan-300">Bento Row-Span (1-3)</label>
                      <input
                        type="number"
                        min={1}
                        max={3}
                        value={item.rowSpan ?? 1}
                        onChange={(e) => {
                          const next = (d.flexItems || []).map((it: any, i: number) =>
                            i === idx ? { ...it, rowSpan: Math.min(3, Math.max(1, Number(e.target.value) || 1)) } : it
                          );
                          updateField('flexItems', next);
                        }}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={item.imageUrl || ''}
                    onChange={(e) => {
                      const next = (d.flexItems || []).map((it: any, i: number) =>
                        i === idx ? { ...it, imageUrl: e.target.value } : it
                      );
                      updateField('flexItems', next);
                    }}
                    placeholder="URL image (optionnel)"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={item.buttonText || ''}
                    onChange={(e) => {
                      const next = (d.flexItems || []).map((it: any, i: number) =>
                        i === idx ? { ...it, buttonText: e.target.value } : it
                      );
                      updateField('flexItems', next);
                    }}
                    placeholder="Texte bouton (optionnel)"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={item.bindPath || ''}
                    onChange={(e) => {
                      const next = (d.flexItems || []).map((it: any, i: number) =>
                        i === idx ? { ...it, bindPath: e.target.value.trim() } : it
                      );
                      updateField('flexItems', next);
                    }}
                    placeholder="Champ AppState (ex: searchQuery)"
                    className={INPUT_CLASS}
                  />
                  <select
                    value={item.inputType || 'text'}
                    onChange={(e) => {
                      const next = (d.flexItems || []).map((it: any, i: number) =>
                        i === idx ? { ...it, inputType: e.target.value } : it
                      );
                      updateField('flexItems', next);
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="text">Input Text</option>
                    <option value="email">Input Email</option>
                    <option value="number">Input Number</option>
                    <option value="select">Select</option>
                  </select>
                  <input
                    type="text"
                    value={item.placeholder || ''}
                    onChange={(e) => {
                      const next = (d.flexItems || []).map((it: any, i: number) =>
                        i === idx ? { ...it, placeholder: e.target.value } : it
                      );
                      updateField('flexItems', next);
                    }}
                    placeholder="Placeholder"
                    className={INPUT_CLASS}
                  />
                </div>

                {depth < 10 && (
                  <div className="pt-2 mt-1 border-t border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[9.5px] font-black uppercase text-emerald-400">
                        ↳ Blocs imbriqués ({Array.isArray(item.children) ? item.children.length : 0})
                      </span>
                      <select
                        value=""
                        onChange={(e) => {
                          const chosenType = e.target.value;
                          if (!chosenType) return;
                          const tpl = MODULAR_PRO_BLOCKS.find((b) => b.type === chosenType);
                          if (!tpl) return;
                          const newChild = {
                            id: `nest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            type: tpl.type,
                            name: tpl.name,
                            data: JSON.parse(JSON.stringify(tpl.defaultData || {})),
                          };
                          const next = (d.flexItems || []).map((it: any, i: number) =>
                            i === idx ? { ...it, children: [...(it.children || []), newChild] } : it
                          );
                          updateField('flexItems', next);
                          setExpandedChildKey(newChild.id);
                        }}
                        className="px-2 py-1 rounded bg-slate-950 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold outline-none cursor-pointer max-w-[165px]"
                      >
                        <option value="">+ Imbriquer un bloc...</option>
                        {MODULAR_PRO_BLOCKS.map((tpl) => (
                          <option key={tpl.type} value={tpl.type}>
                            {tpl.type === 'flex_container' ? '📐 ' : ''}
                            {tpl.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {(item.children || []).map((child: any, cIdx: number) => {
                      const cKey = child.id || `${idx}_${cIdx}`;
                      const isExpanded = expandedChildKey === cKey;
                      return (
                        <div key={cKey} className="rounded-lg border border-slate-700/80 bg-slate-950/90 p-2 space-y-2">
                          <div className="flex items-center justify-between gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandedChildKey(isExpanded ? null : cKey)}
                              className="text-left text-[10px] font-bold text-slate-200 hover:text-amber-400 truncate flex-1 cursor-pointer"
                            >
                              {isExpanded ? '▼' : '▶'} {child.name || child.type}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = (d.flexItems || []).map((it: any, i: number) =>
                                  i === idx
                                    ? { ...it, children: (it.children || []).filter((_: any, j: number) => j !== cIdx) }
                                    : it
                                );
                                updateField('flexItems', next);
                              }}
                              className="text-[9.5px] text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
                            >
                              Retirer
                            </button>
                          </div>
                          {isExpanded && (
                            <div className="pl-2 border-l border-amber-500/40">
                              <FunnelModularProInspector
                                block={child}
                                depth={depth + 1}
                                updateField={(field, value) => {
                                  const next = (d.flexItems || []).map((it: any, i: number) => {
                                    if (i !== idx) return it;
                                    const nextChildren = (it.children || []).map((ch: any, j: number) =>
                                      j === cIdx ? { ...ch, data: { ...(ch.data || {}), [field]: value } } : ch
                                    );
                                    return { ...it, children: nextChildren };
                                  });
                                  updateField('flexItems', next);
                                }}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        );
      })()}
      {renderTextField('subtitle', 'Sous-titre', true)}
      {renderTextField('description', 'Description', true)}
      {renderTextField('letter', 'Texte / Lettre', true)}
      {renderTextField('productTitle', 'Nom du produit')}
      {renderTextField('productName', 'Nom du produit')}
      {renderTextField('founderName', 'Nom du fondateur')}
      {renderTextField('founderRole', 'Rôle / Titre')}
      {renderTextField('buyerName', 'Nom acheteur (FOMO)')}
      {renderTextField('city', 'Ville')}
      {renderTextField('actionText', 'Action affichée')}
      {renderTextField('timeAgo', 'Délai affiché')}
      {renderTextField('verifiedLabel', 'Label de vérification')}
      {renderTextField('price', 'Prix')}
      {renderTextField('oldPrice', 'Ancien prix barré')}
      {renderTextField('amount', 'Montant')}
      {renderTextField('promoCode', 'Code Promo')}
      {renderTextField('remainingText', 'Texte de rareté')}
      {renderTextField('ratingText', 'Note / Preuve sociale')}
      {renderTextField('membersCount', 'Nombre de membres')}
      {renderTextField('modulesCount', 'Nombre de modules')}
      {renderTextField('schedule', 'Horaire / Date')}
      {renderTextField('classCode', 'Code de classe')}
      {renderTextField('provider', 'Fournisseur Tracking')}
      {renderTextField('trackingId', 'ID de suivi')}
      {renderTextField('label', 'Libellé du bouton')}
      {renderTextField('ctaText', 'Texte du bouton CTA')}
      {renderTextField('placeholder', 'Placeholder du champ')}
      {renderTextField('videoUrl', 'URL Vidéo (YouTube)')}
      {renderTextField('embedUrl', 'URL Embed / Réseau')}
      {renderTextField('streamUrl', 'URL du Stream Live')}
      {renderTextField('imageUrl', 'URL de l’image')}
      {renderTextField('avatarUrl', 'URL de la photo')}
      {renderTextField('url', 'Lien de destination (URL)')}

      {typeof d.minutes === 'number' && (
        <div>
          <label className={LABEL_CLASS}>Durée du minuteur (minutes)</label>
          <input
            type="number"
            min={1}
            max={1440}
            value={d.minutes}
            onChange={(e) => updateField('minutes', Number(e.target.value) || 1)}
            className={INPUT_CLASS}
          />
        </div>
      )}

      {typeof d.percentSold === 'number' && (
        <div>
          <label className={LABEL_CLASS}>Pourcentage vendu ({d.percentSold}%)</label>
          <input
            type="range"
            min={5}
            max={100}
            value={d.percentSold}
            onChange={(e) => updateField('percentSold', Number(e.target.value))}
            className="w-full accent-amber-500"
          />
        </div>
      )}

      {d.accentColor !== undefined && (
        <div>
          <label className={LABEL_CLASS}>Couleur du bouton</label>
          <input
            type="color"
            value={d.accentColor || '#25D366'}
            onChange={(e) => updateField('accentColor', e.target.value)}
            className="w-full h-9 rounded-lg bg-slate-950 border border-slate-700 cursor-pointer"
          />
        </div>
      )}

      {Array.isArray(d.items) && (
        <div>
          <label className={LABEL_CLASS}>Éléments (1 par ligne)</label>
          <textarea
            rows={4}
            value={d.items.join('\n')}
            onChange={(e) => updateField('items', e.target.value.split('\n').filter(Boolean))}
            className={INPUT_CLASS}
          />
        </div>
      )}

      {Array.isArray(d.bullets) && (
        <div>
          <label className={LABEL_CLASS}>Points clés (1 par ligne)</label>
          <textarea
            rows={4}
            value={d.bullets.join('\n')}
            onChange={(e) => updateField('bullets', e.target.value.split('\n').filter(Boolean))}
            className={INPUT_CLASS}
          />
        </div>
      )}

      {Array.isArray(d.providers) && (
        <div>
          <label className={LABEL_CLASS}>Opérateurs Mobile Money (séparés par virgule)</label>
          <input
            type="text"
            value={d.providers.join(', ')}
            onChange={(e) =>
              updateField(
                'providers',
                e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              )
            }
            className={INPUT_CLASS}
          />
        </div>
      )}

      {Array.isArray(d.images) && (
        <div>
          <label className={LABEL_CLASS}>URLs des images (1 par ligne)</label>
          <textarea
            rows={4}
            value={d.images.join('\n')}
            onChange={(e) => updateField('images', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))}
            className={INPUT_CLASS}
          />
        </div>
      )}

      {/* ⚡ Moteur Web App : Boucles, Conditions & Workflows */}
      <div className="p-3 rounded-xl bg-slate-950 border border-indigo-500/30 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-indigo-300">
            ⚡ Logique App & Workflows
          </span>
          <span className="text-[9px] font-mono text-slate-400">AppState</span>
        </div>

        {block.type === 'flex_container' && (
          <div>
            <label className={LABEL_CLASS}>Boucle Conteneur (repeatOn)</label>
            <input
              type="text"
              value={d.repeatOn || ''}
              onChange={(e) => updateField('repeatOn', e.target.value.trim())}
              placeholder="ex: products (puis {{$item.title}})"
              className={INPUT_CLASS}
            />
          </div>
        )}

        <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
          <label className={LABEL_CLASS}>Condition d&apos;affichage (visibleIf)</label>
          <div className="grid grid-cols-3 gap-1">
            <input
              type="text"
              value={d.visibleIf?.path || ''}
              onChange={(e) => {
                const path = e.target.value.trim();
                updateField('visibleIf', path ? { ...(d.visibleIf || {}), path } : undefined);
              }}
              placeholder="path (ex: isModalOpen)"
              className={INPUT_CLASS}
            />
            <select
              value={
                d.visibleIf && 'equals' in d.visibleIf
                  ? 'equals'
                  : d.visibleIf && 'notEquals' in d.visibleIf
                  ? 'notEquals'
                  : d.visibleIf && 'gt' in d.visibleIf
                  ? 'gt'
                  : d.visibleIf && 'lt' in d.visibleIf
                  ? 'lt'
                  : 'truthy'
              }
              onChange={(e) => {
                const op = e.target.value;
                const path = d.visibleIf?.path || '';
                if (!path) return;
                if (op === 'truthy') {
                  updateField('visibleIf', { path });
                } else {
                  updateField('visibleIf', { path, [op]: op === 'gt' || op === 'lt' ? 0 : true });
                }
              }}
              className={INPUT_CLASS}
            >
              <option value="truthy">Est vrai</option>
              <option value="equals">Égal à</option>
              <option value="notEquals">Différent</option>
              <option value="gt">&gt; (Sup.)</option>
              <option value="lt">&lt; (Inf.)</option>
            </select>
            <input
              type="text"
              value={
                d.visibleIf?.equals !== undefined
                  ? String(d.visibleIf.equals)
                  : d.visibleIf?.notEquals !== undefined
                  ? String(d.visibleIf.notEquals)
                  : d.visibleIf?.gt !== undefined
                  ? String(d.visibleIf.gt)
                  : d.visibleIf?.lt !== undefined
                  ? String(d.visibleIf.lt)
                  : ''
              }
              onChange={(e) => {
                if (!d.visibleIf?.path) return;
                const raw = e.target.value;
                const parsed =
                  raw === 'true' ? true : raw === 'false' ? false : raw !== '' && !Number.isNaN(Number(raw)) ? Number(raw) : raw;
                const op =
                  'equals' in d.visibleIf
                    ? 'equals'
                    : 'notEquals' in d.visibleIf
                    ? 'notEquals'
                    : 'gt' in d.visibleIf
                    ? 'gt'
                    : 'lt' in d.visibleIf
                    ? 'lt'
                    : 'equals';
                updateField('visibleIf', { path: d.visibleIf.path, [op]: parsed });
              }}
              placeholder="valeur (true/10)"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
          <div className="flex items-center justify-between gap-1">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setWorkflowTab('onClickWorkflow')}
                className={`px-2 py-0.5 rounded text-[9.5px] font-bold cursor-pointer ${
                  workflowTab === 'onClickWorkflow'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                Au clic ({Array.isArray(d.onClickWorkflow) ? d.onClickWorkflow.length : 0})
              </button>
              <button
                type="button"
                onClick={() => setWorkflowTab('onMountWorkflow')}
                className={`px-2 py-0.5 rounded text-[9.5px] font-bold cursor-pointer ${
                  workflowTab === 'onMountWorkflow'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                Au chargement ({Array.isArray(d.onMountWorkflow) ? d.onMountWorkflow.length : 0})
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const cur = Array.isArray(d[workflowTab]) ? d[workflowTab] : [];
                const defAction =
                  workflowTab === 'onMountWorkflow'
                    ? { type: 'fetchApi', method: 'GET', url: '/api/baas/collections/products', saveTo: 'products' }
                    : { type: 'toggleState', path: 'isModalOpen' };
                updateField(workflowTab, [...cur, defAction]);
              }}
              className="px-2 py-0.5 rounded bg-indigo-600/30 text-indigo-200 border border-indigo-500/40 text-[9.5px] font-bold cursor-pointer"
            >
              + Action
            </button>
          </div>
          {(Array.isArray(d[workflowTab]) ? d[workflowTab] : []).map((act: any, aIdx: number) => (
            <div key={aIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div className="flex items-center gap-1">
                <select
                  value={act.type || 'toggleState'}
                  onChange={(e) => {
                    const next = [...(d[workflowTab] || [])];
                    next[aIdx] = { ...act, type: e.target.value };
                    updateField(workflowTab, next);
                  }}
                  className={INPUT_CLASS}
                >
                  <option value="toggleState">toggleState</option>
                  <option value="setState">setState</option>
                  <option value="navigate">navigate</option>
                  <option value="fetchApi">fetchApi</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const next = (d[workflowTab] || []).filter((_: any, i: number) => i !== aIdx);
                    updateField(workflowTab, next);
                  }}
                  className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
              {act.type === 'navigate' ? (
                <input
                  type="text"
                  value={act.to || ''}
                  onChange={(e) => {
                    const next = [...(d[workflowTab] || [])];
                    next[aIdx] = { ...act, to: e.target.value };
                    updateField(workflowTab, next);
                  }}
                  placeholder="Route (ex: /checkout)"
                  className={INPUT_CLASS}
                />
              ) : act.type === 'fetchApi' ? (
                <div className="space-y-1">
                  <div className="grid grid-cols-3 gap-1">
                    <select
                      value={act.method || 'GET'}
                      onChange={(e) => {
                        const next = [...(d[workflowTab] || [])];
                        next[aIdx] = { ...act, method: e.target.value };
                        updateField(workflowTab, next);
                      }}
                      className={INPUT_CLASS}
                    >
                      <option value="GET">GET</option>
                      <option value="POST">POST</option>
                      <option value="PUT">PUT</option>
                      <option value="DELETE">DELETE</option>
                    </select>
                    <input
                      type="text"
                      value={act.url || ''}
                      onChange={(e) => {
                        const next = [...(d[workflowTab] || [])];
                        next[aIdx] = { ...act, url: e.target.value };
                        updateField(workflowTab, next);
                      }}
                      placeholder="URL API"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={act.saveTo || ''}
                      onChange={(e) => {
                        const next = [...(d[workflowTab] || [])];
                        next[aIdx] = { ...act, saveTo: e.target.value };
                        updateField(workflowTab, next);
                      }}
                      placeholder="saveTo (ex: products)"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="text"
                      value={act.headers?.Authorization || ''}
                      onChange={(e) => {
                        const next = [...(d[workflowTab] || [])];
                        const val = e.target.value;
                        next[aIdx] = {
                          ...act,
                          headers: val ? { ...(act.headers || {}), Authorization: val } : undefined,
                        };
                        updateField(workflowTab, next);
                      }}
                      placeholder="Bearer {{auth.token}}"
                      className={INPUT_CLASS}
                    />
                    <input
                      type="text"
                      value={act.bodyFromPath || ''}
                      onChange={(e) => {
                        const next = [...(d[workflowTab] || [])];
                        next[aIdx] = { ...act, bodyFromPath: e.target.value.trim() };
                        updateField(workflowTab, next);
                      }}
                      placeholder="bodyFromPath (ex: form)"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-1">
                  <input
                    type="text"
                    value={act.path || ''}
                    onChange={(e) => {
                      const next = [...(d[workflowTab] || [])];
                      next[aIdx] = { ...act, path: e.target.value };
                      updateField(workflowTab, next);
                    }}
                    placeholder="path (ex: isModalOpen)"
                    className={INPUT_CLASS}
                  />
                  {act.type === 'setState' && (
                    <input
                      type="text"
                      value={act.value !== undefined ? String(act.value) : ''}
                      onChange={(e) => {
                        const next = [...(d[workflowTab] || [])];
                        next[aIdx] = { ...act, value: e.target.value };
                        updateField(workflowTab, next);
                      }}
                      placeholder="Valeur ({{$item.title}})"
                      className={INPUT_CLASS}
                    />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {appStore && (
          <div className="saas-state-panel space-y-2 pt-2 border-t border-slate-800/80">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-indigo-300">Variables AppState</span>
              <button
                type="button"
                onClick={() => appStore.reset()}
                className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[9.5px] font-bold cursor-pointer hover:bg-slate-700"
              >
                Reset
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1">
              {Object.entries(appStore.getAll()).map(([k, v]) => (
                <div key={k} className="saas-state-row">
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-bold text-indigo-300 truncate">{k}</div>
                    <div className="text-[9.5px] text-slate-400 truncate font-mono">
                      {typeof v === 'object' ? JSON.stringify(v) : String(v)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => appStore.deleteKey(k)}
                    className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold cursor-pointer shrink-0"
                  >
                    Suppr.
                  </button>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-1">
              <input
                type="text"
                value={newVarKey}
                onChange={(e) => setNewVarKey(e.target.value)}
                placeholder="Nom (ex: searchQuery)"
                className={INPUT_CLASS}
              />
              <select
                value={newVarType}
                onChange={(e) => setNewVarType(e.target.value as any)}
                className={INPUT_CLASS}
              >
                <option value="string">Texte</option>
                <option value="number">Nombre</option>
                <option value="boolean">Booléen</option>
                <option value="json">JSON</option>
              </select>
              <input
                type="text"
                value={newVarVal}
                onChange={(e) => setNewVarVal(e.target.value)}
                placeholder="Valeur"
                className={INPUT_CLASS}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const k = newVarKey.trim();
                if (!k) return;
                let parsed: any = newVarVal;
                if (newVarType === 'number') parsed = Number(newVarVal) || 0;
                else if (newVarType === 'boolean') parsed = newVarVal.trim().toLowerCase() === 'true';
                else if (newVarType === 'json') {
                  try {
                    parsed = JSON.parse(newVarVal || '[]');
                  } catch (_) {
                    parsed = [];
                  }
                }
                appStore.set(k, parsed);
                setNewVarKey('');
                setNewVarVal('');
              }}
              className="w-full py-1.5 rounded-lg bg-indigo-600 text-white text-[10px] font-black cursor-pointer hover:bg-indigo-500"
            >
              + Ajouter Variable
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

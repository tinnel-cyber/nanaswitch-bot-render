import React, { useState } from 'react';
import { FlexStudioClassDef, FlexStudioClassRegistry, slugClassName } from './flexStudioClasses';

interface Props {
  registry: FlexStudioClassRegistry;
  onChange: (next: FlexStudioClassRegistry) => void;
  /** Classes appliquées au nœud sélectionné */
  appliedNames: string[];
  onToggleApply: (name: string) => void;
}

const field = 'w-full px-2 py-1 rounded bg-[#040a18] border border-blue-800/60 text-[11px] text-white';

export const ClassManagerPanel: React.FC<Props> = ({ registry, onChange, appliedNames, onToggleApply }) => {
  const [newName, setNewName] = useState('');
  const [openName, setOpenName] = useState<string | null>(null);
  const applied = new Set(appliedNames.map(slugClassName));

  const update = (name: string, patch: Partial<FlexStudioClassDef>) =>
    onChange(registry.map((c) => (c.name === name ? { ...c, ...patch } : c)));
  const updateHover = (name: string, patch: NonNullable<FlexStudioClassDef['hover']>) =>
    onChange(registry.map((c) => (c.name === name ? { ...c, hover: { ...(c.hover || {}), ...patch } } : c)));

  const add = () => {
    const slug = slugClassName(newName);
    if (!slug || registry.some((c) => slugClassName(c.name) === slug)) return;
    onChange([...registry, { name: slug, hover: {} }]);
    setNewName('');
    setOpenName(slug);
  };

  return (
    <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-2.5">
      <div className="text-xs font-bold text-white">Classes réutilisables</div>
      <div className="flex gap-2">
        <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="nouvelle-classe" className={field} />
        <button type="button" onClick={add} className="px-3 rounded bg-blue-600 text-white text-[11px] font-black cursor-pointer">+</button>
      </div>
      {registry.map((c) => {
        const slug = slugClassName(c.name);
        const open = openName === c.name;
        return (
          <div key={c.name} className="rounded-xl border border-blue-900/60 bg-[#0b1a38]">
            <div className="flex items-center gap-2 px-2.5 py-1.5">
              <input type="checkbox" checked={applied.has(slug)} onChange={() => onToggleApply(c.name)} title="Appliquer au bloc sélectionné" />
              <button type="button" onClick={() => setOpenName(open ? null : c.name)} className="flex-1 text-left text-[11px] font-mono text-cyan-300 cursor-pointer">
                .fs-c-{slug}
              </button>
              <button type="button" onClick={() => onChange(registry.filter((x) => x.name !== c.name))} className="text-rose-400 text-[11px] cursor-pointer" title="Supprimer">✕</button>
            </div>
            {open && (
              <div className="grid grid-cols-2 gap-2 p-2.5 border-t border-blue-900/60 text-[10px] text-slate-400">
                <label>Fond<input type="color" value={/^#[0-9a-f]{6}$/i.test(c.bgColor || '') ? c.bgColor : '#071126'} onChange={(e) => update(c.name, { bgColor: e.target.value })} className="w-full h-7 bg-transparent" /></label>
                <label>Texte<input type="color" value={/^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : '#ffffff'} onChange={(e) => update(c.name, { color: e.target.value })} className="w-full h-7 bg-transparent" /></label>
                <label>Rayon (px)<input type="number" min={0} value={c.borderRadius ?? 0} onChange={(e) => update(c.name, { borderRadius: Number(e.target.value) })} className={field} /></label>
                <label>Padding (px)<input type="number" min={0} step={4} value={c.paddingPx ?? 0} onChange={(e) => update(c.name, { paddingPx: Number(e.target.value) })} className={field} /></label>
                <label className="col-span-2">Ombre<input value={c.boxShadow || ''} onChange={(e) => update(c.name, { boxShadow: e.target.value })} placeholder="0 4px 12px rgba(0,0,0,.3)" className={field} /></label>
                <div className="col-span-2 font-bold text-white">État :hover</div>
                <label>Fond<input type="color" value={/^#[0-9a-f]{6}$/i.test(c.hover?.bgColor || '') ? c.hover!.bgColor : '#1d4ed8'} onChange={(e) => updateHover(c.name, { bgColor: e.target.value })} className="w-full h-7 bg-transparent" /></label>
                <label>Texte<input type="color" value={/^#[0-9a-f]{6}$/i.test(c.hover?.color || '') ? c.hover!.color : '#ffffff'} onChange={(e) => updateHover(c.name, { color: e.target.value })} className="w-full h-7 bg-transparent" /></label>
                <label>Ombre<input value={c.hover?.boxShadow || ''} onChange={(e) => updateHover(c.name, { boxShadow: e.target.value })} className={field} /></label>
                <label>Décalage Y (px)<input type="number" value={c.hover?.translateYPx ?? 0} onChange={(e) => updateHover(c.name, { translateYPx: Number(e.target.value) })} className={field} /></label>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

export default ClassManagerPanel;

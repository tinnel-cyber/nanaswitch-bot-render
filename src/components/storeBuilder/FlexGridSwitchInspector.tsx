import React from 'react';
import { GRID_MAX_COLS, LayoutNodeProps, isGrid } from './flexGridEngine';

interface Props {
  /** Conteneur sélectionné */
  node: LayoutNodeProps & { id: string; name?: string };
  /** Nœud enfant sélectionné (widget ou conteneur) et son parent, pour Col/Row Span */
  selectedChild?: (LayoutNodeProps & { id: string }) | null;
  selectedChildParent?: (LayoutNodeProps & { id: string }) | null;
  onChangeNode: (id: string, patch: Partial<LayoutNodeProps>) => void;
}

const Slider: React.FC<{ label: string; value: number; min: number; max: number; onChange: (v: number) => void }> = ({
  label, value, min, max, onChange,
}) => (
  <label className="block text-[10.5px] font-bold text-slate-400">
    <span className="flex justify-between mb-1">
      <span>{label}</span>
      <span className="font-mono text-cyan-300">{value}</span>
    </span>
    <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full" />
  </label>
);

export const FlexGridSwitchInspector: React.FC<Props> = ({ node, selectedChild, selectedChildParent, onChangeNode }) => {
  const grid = isGrid(node);
  const set = (patch: Partial<LayoutNodeProps>) => onChangeNode(node.id, patch);
  const childInGrid = selectedChild && selectedChildParent && isGrid(selectedChildParent) && selectedChild.id !== node.id;

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-white">Mode de mise en page</span>
          <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">{grid ? 'grid' : 'flex'}</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {([
            { id: 'flex', label: 'Flexbox' },
            { id: 'grid', label: 'Grid Box Pro' },
          ] as const).map((m) => {
            const active = (grid ? 'grid' : 'flex') === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => set({ layoutMode: m.id })}
                className={`py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                  active ? 'bg-blue-600 border-blue-400 text-white' : 'bg-[#0b1a38] border-blue-900/60 text-slate-300 hover:border-blue-500/60'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {grid && (
          <div className="space-y-3 pt-1">
            <Slider
              label="Colonnes (1–12)"
              value={node.gridCols ?? 3}
              min={1}
              max={GRID_MAX_COLS}
              onChange={(v) => set({ gridCols: v })}
            />
            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-300 cursor-pointer">
              <input type="checkbox" checked={!!node.gridAutoFit} onChange={(e) => set({ gridAutoFit: e.target.checked })} />
              Auto-fit (colonnes adaptatives)
            </label>
            {node.gridAutoFit && (
              <Slider
                label="Largeur min. colonne (px)"
                value={node.gridMinColPx ?? 180}
                min={80}
                max={480}
                onChange={(v) => set({ gridMinColPx: v })}
              />
            )}
            <Slider label="Col Gap (px)" value={node.colGap ?? node.gapPx ?? 16} min={0} max={64} onChange={(v) => set({ colGap: v })} />
            <Slider label="Row Gap (px)" value={node.rowGap ?? node.gapPx ?? 16} min={0} max={64} onChange={(v) => set({ rowGap: v })} />
            <label className="flex items-center gap-2 text-[11px] font-bold text-slate-300 cursor-pointer">
              <input type="checkbox" checked={!!node.gridDense} onChange={(e) => set({ gridDense: e.target.checked })} />
              Dense (remplit les trous)
            </label>
          </div>
        )}
      </div>

      {childInGrid && selectedChild && (
        <div className="p-3.5 rounded-2xl bg-[#071126] border border-blue-900/60 space-y-3">
          <span className="text-xs font-bold text-white">Carte Bento sélectionnée</span>
          <Slider
            label="Col Span"
            value={selectedChild.colSpan ?? 1}
            min={1}
            max={Math.max(1, selectedChildParent!.gridAutoFit ? GRID_MAX_COLS : selectedChildParent!.gridCols ?? 3)}
            onChange={(v) => onChangeNode(selectedChild.id, { colSpan: v })}
          />
          <Slider
            label="Row Span"
            value={selectedChild.rowSpan ?? 1}
            min={1}
            max={6}
            onChange={(v) => onChangeNode(selectedChild.id, { rowSpan: v })}
          />
        </div>
      )}
    </div>
  );
};

export default FlexGridSwitchInspector;

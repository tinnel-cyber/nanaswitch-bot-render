import React from 'react';
import { FunnelDeviceMode, FunnelPixelStyle, mergeDevicePixelStyle } from './funnelPixelEngine';

interface FunnelPixelStyleTabProps {
  pixelStyle: FunnelPixelStyle;
  device: FunnelDeviceMode;
  onChange: (nextPixelStyle: FunnelPixelStyle) => void;
  onReset: () => void;
}

const GRADIENT_PRESETS = [
  { label: 'Or Royal', value: 'linear-gradient(135deg, #F59E0B 0%, #EA580C 100%)' },
  { label: 'Indigo Nuit', value: 'linear-gradient(135deg, #312E81 0%, #0F172A 100%)' },
  { label: 'Émeraude', value: 'linear-gradient(135deg, #059669 0%, #0F766E 100%)' },
  { label: 'Rose Néon', value: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)' },
];

export const FunnelPixelStyleTab: React.FC<FunnelPixelStyleTabProps> = ({
  pixelStyle,
  device,
  onChange,
  onReset,
}) => {
  const effective = mergeDevicePixelStyle(pixelStyle, device);

  const updateKey = <K extends keyof FunnelPixelStyle>(key: K, value: FunnelPixelStyle[K]) => {
    if (device === 'desktop') {
      onChange({ ...pixelStyle, [key]: value });
      return;
    }
    const prevOverrides = pixelStyle.responsiveOverrides || {};
    const prevDevice = prevOverrides[device] || {};
    onChange({
      ...pixelStyle,
      responsiveOverrides: {
        ...prevOverrides,
        [device]: { ...prevDevice, [key]: value },
      },
    });
  };

  return (
    <div className="space-y-4 text-xs animate-in fade-in duration-150">
      <div className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2">
        <span className="text-[10.5px] font-black uppercase tracking-wider text-amber-400">
          Édition : {device === 'desktop' ? '💻 Desktop' : device === 'tablet' ? '📱 Tablette' : '📲 Mobile'}
        </span>
        <button
          type="button"
          onClick={onReset}
          className="text-[10px] font-bold text-slate-400 hover:text-rose-400 cursor-pointer"
        >
          ↺ Réinitialiser
        </button>
      </div>

      {/* 1. Dimensions & Conteneur */}
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
          📐 Dimensions & Largeur
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">Largeur Max</label>
            <select
              value={effective.maxWidth || '100%'}
              onChange={(e) => updateKey('maxWidth', e.target.value)}
              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
            >
              <option value="100%">100% Pleine</option>
              <option value="1440px">1440px</option>
              <option value="1200px">1200px</option>
              <option value="960px">960px</option>
              <option value="720px">720px</option>
              <option value="480px">480px</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-1">
              Hauteur Min ({effective.minHeightPx || 0}px)
            </label>
            <input
              type="range"
              min={0}
              max={700}
              step={10}
              value={effective.minHeightPx || 0}
              onChange={(e) => updateKey('minHeightPx', Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer mt-1.5"
            />
          </div>
        </div>
      </div>

      {/* 2. Box Model 4 Côtés (Padding & Margin en px) */}
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
          📦 Box Model (px)
        </span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'paddingTop' as const, label: 'Padding Haut' },
            { key: 'paddingBottom' as const, label: 'Padding Bas' },
            { key: 'paddingLeft' as const, label: 'Padding Gauche' },
            { key: 'paddingRight' as const, label: 'Padding Droite' },
            { key: 'marginTop' as const, label: 'Marge Haut' },
            { key: 'marginBottom' as const, label: 'Marge Bas' },
          ].map((item) => (
            <div key={item.key}>
              <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                <span>{item.label}</span>
                <span className="text-amber-400 font-mono">{effective[item.key] ?? 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={160}
                step={4}
                value={effective[item.key] ?? 0}
                onChange={(e) => updateKey(item.key, Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          ))}
        </div>
      </div>

      {/* 3. Typographie Précise */}
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
          🔤 Typographie
        </span>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Taille</span>
              <span className="text-amber-400 font-mono">{effective.fontSizePx || 'Auto'}</span>
            </div>
            <input
              type="range"
              min={12}
              max={64}
              step={1}
              value={effective.fontSizePx || 16}
              onChange={(e) => updateKey('fontSizePx', Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Épaisseur</label>
            <select
              value={effective.fontWeight || ''}
              onChange={(e) => updateKey('fontWeight', e.target.value)}
              className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
            >
              <option value="">Auto</option>
              <option value="400">Normal (400)</option>
              <option value="600">Semi-Gras (600)</option>
              <option value="700">Gras (700)</option>
              <option value="900">Ultra (900)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(['left', 'center', 'right'] as const).map((al) => (
            <button
              key={al}
              type="button"
              onClick={() => updateKey('textAlign', al)}
              className={`py-1 rounded-lg text-[10.5px] font-bold border cursor-pointer ${
                effective.textAlign === al
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {al === 'left' ? '⬅ Gauche' : al === 'center' ? '⬌ Centré' : '➡ Droite'}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[10.5px] text-slate-300">Couleur texte</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              value={effective.textColor || '#ffffff'}
              onChange={(e) => updateKey('textColor', e.target.value)}
              className="w-7 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
            />
            {effective.textColor && (
              <button
                type="button"
                onClick={() => updateKey('textColor', '')}
                className="text-[10px] text-slate-400 hover:text-white cursor-pointer"
              >
                Auto
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. Fond, Bordures & Ombres */}
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
          🎨 Fond, Bordures & Effets
        </span>
        <div className="grid grid-cols-4 gap-1">
          {(['inherit', 'solid', 'gradient', 'image'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateKey('bgType', mode)}
              className={`py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                (effective.bgType || 'inherit') === mode
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {mode === 'inherit' ? 'Auto' : mode === 'solid' ? 'Uni' : mode === 'gradient' ? 'Dégradé' : 'Image'}
            </button>
          ))}
        </div>

        {effective.bgType === 'solid' && (
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] text-slate-300">Couleur de fond</span>
            <input
              type="color"
              value={effective.bgColor || '#0f172a'}
              onChange={(e) => updateKey('bgColor', e.target.value)}
              className="w-8 h-7 rounded border border-slate-700 bg-transparent cursor-pointer"
            />
          </div>
        )}

        {effective.bgType === 'gradient' && (
          <div className="grid grid-cols-2 gap-1.5">
            {GRADIENT_PRESETS.map((g) => (
              <button
                key={g.label}
                type="button"
                onClick={() => updateKey('bgGradient', g.value)}
                className="py-1.5 px-2 rounded-lg text-[10px] font-bold text-white border border-white/15 cursor-pointer"
                style={{ backgroundImage: g.value }}
              >
                {g.label}
              </button>
            ))}
          </div>
        )}

        {effective.bgType === 'image' && (
          <input
            type="url"
            value={effective.bgImageUrl || ''}
            onChange={(e) => updateKey('bgImageUrl', e.target.value)}
            placeholder="URL image de fond (https://...)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
          />
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Bordure</span>
              <span className="text-amber-400 font-mono">{effective.borderWidthPx ?? 0}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={12}
              step={1}
              value={effective.borderWidthPx ?? 0}
              onChange={(e) => updateKey('borderWidthPx', Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Arrondi</span>
              <span className="text-amber-400 font-mono">{effective.borderRadiusPx ?? 0}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={64}
              step={2}
              value={effective.borderRadiusPx ?? 0}
              onChange={(e) => updateKey('borderRadiusPx', Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10px] text-slate-400 block mb-0.5">Ombre</label>
            <select
              value={effective.shadow || 'none'}
              onChange={(e) => updateKey('shadow', e.target.value as any)}
              className="w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
            >
              <option value="none">Aucune</option>
              <option value="sm">Douce</option>
              <option value="md">Moyenne</option>
              <option value="xl">Forte</option>
              <option value="glow">Néon / Glow</option>
            </select>
          </div>
          <div>
            <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
              <span>Opacité</span>
              <span className="text-amber-400 font-mono">{effective.opacity ?? 100}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={100}
              step={5}
              value={effective.opacity ?? 100}
              onChange={(e) => updateKey('opacity', Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer mt-1.5"
            />
          </div>
        </div>
      </div>

      {/* 5. CSS Additionnel (Elementor Pro : selector { ... }) */}
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
            🧑‍💻 CSS Additionnel
          </span>
          <span className="text-[9.5px] font-mono text-slate-400">selector &#123; ... &#125;</span>
        </div>
        <textarea
          rows={4}
          value={pixelStyle.customCss || ''}
          onChange={(e) => onChange({ ...pixelStyle, customCss: e.target.value })}
          placeholder={`selector {\n  backdrop-filter: blur(12px);\n}`}
          className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300 font-mono text-[10.5px] outline-none resize-y"
        />
      </div>
    </div>
  );
};

interface FunnelResponsiveTabProps {
  pixelStyle: FunnelPixelStyle;
  onChange: (nextPixelStyle: FunnelPixelStyle) => void;
}

export const FunnelResponsiveTab: React.FC<FunnelResponsiveTabProps> = ({ pixelStyle, onChange }) => {
  return (
    <div className="space-y-4 text-xs animate-in fade-in duration-150">
      <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
          👁️ Visibilité par Appareil
        </span>
        {[
          { key: 'hideOnDesktop' as const, label: '💻 Masquer sur Desktop' },
          { key: 'hideOnTablet' as const, label: '📱 Masquer sur Tablette' },
          { key: 'hideOnMobile' as const, label: '📲 Masquer sur Mobile' },
        ].map((item) => (
          <label
            key={item.key}
            className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-800 cursor-pointer"
          >
            <span className="text-[11px] font-semibold text-slate-200">{item.label}</span>
            <input
              type="checkbox"
              checked={Boolean(pixelStyle[item.key])}
              onChange={(e) => onChange({ ...pixelStyle, [item.key]: e.target.checked })}
              className="w-4 h-4 rounded text-amber-500"
            />
          </label>
        ))}
      </div>
    </div>
  );
};

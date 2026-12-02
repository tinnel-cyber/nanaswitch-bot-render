import React, { useState } from 'react';
import { MODULAR_PRO_BLOCK_TYPES, MODULAR_PRO_BLOCKS } from './FunnelModularProCatalog';

interface Props {
  block: any;
  updateField: (field: string, value: any) => void;
  depth?: number;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-amber-500';
const LABEL_CLASS = 'block text-[10px] font-bold text-slate-400 uppercase mb-1';

export const FunnelModularProInspector: React.FC<Props> = ({ block, updateField, depth = 0 }) => {
  const [expandedChildKey, setExpandedChildKey] = useState<string | null>(null);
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

      {block.type === 'flex_container' && (
        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
          <div className="text-[10.5px] font-black uppercase text-amber-400">
            📐 Paramètres Flexbox Pro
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
              <label className={LABEL_CLASS}>Gap ({d.gapPx ?? 16}px)</label>
              <input
                type="range"
                min={0}
                max={64}
                step={4}
                value={d.gapPx ?? 16}
                onChange={(e) => updateField('gapPx', Number(e.target.value))}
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
                    <label className="text-[9px] text-slate-400">Largeur (Basis)</label>
                    <input
                      type="text"
                      value={item.basisPercent || 'auto'}
                      onChange={(e) => {
                        const next = (d.flexItems || []).map((it: any, i: number) =>
                          i === idx ? { ...it, basisPercent: e.target.value } : it
                        );
                        updateField('flexItems', next);
                      }}
                      placeholder="50% / auto"
                      className={INPUT_CLASS}
                    />
                  </div>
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
                </div>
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
      )}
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
    </div>
  );
};

import React from 'react';
import { MODULAR_PRO_BLOCK_TYPES } from './FunnelModularProCatalog';

interface Props {
  block: any;
  updateField: (field: string, value: any) => void;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white text-xs outline-none focus:border-amber-500';
const LABEL_CLASS = 'block text-[10px] font-bold text-slate-400 uppercase mb-1';

export const FunnelModularProInspector: React.FC<Props> = ({ block, updateField }) => {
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

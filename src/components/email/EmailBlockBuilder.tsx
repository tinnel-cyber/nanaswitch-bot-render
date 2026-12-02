import React, { useState, useEffect, useCallback } from 'react';
import {
  Type,
  Heading,
  Image as ImageIcon,
  MousePointerClick,
  Columns,
  Tag,
  AlertCircle,
  Minus,
  MoveVertical,
  LayoutTemplate,
  Sparkles,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  GripVertical,
  Monitor,
  Smartphone,
  Plus,
  ShoppingBag
} from 'lucide-react';
import { playTapBeep } from '../../utils/audio';

export type EmailBlockType =
  | 'header'
  | 'heading'
  | 'text'
  | 'image'
  | 'button'
  | 'coupon'
  | 'product'
  | 'columns2'
  | 'callout'
  | 'divider'
  | 'spacer'
  | 'footer';

export interface CatalogProductItem {
  id: string;
  name: string;
  price: number | string;
  oldPrice?: number | string;
  image?: string;
  description?: string;
  url?: string;
}

export const EMAIL_PERSONALIZATION_VARS: { token: string; label: string; sample: string }[] = [
  { token: '{{first_name}}', label: 'Prénom', sample: 'Amina' },
  { token: '{{last_name}}', label: 'Nom', sample: 'Koné' },
  { token: '{{full_name}}', label: 'Nom complet', sample: 'Amina Koné' },
  { token: '{{client_email}}', label: 'E-mail client', sample: 'amina@client.com' },
  { token: '{{client_phone}}', label: 'Téléphone', sample: '+225 07 00 00 00' },
  { token: '{{vip_tier}}', label: 'Statut VIP', sample: 'VIP Gold' },
  { token: '{{store_name}}', label: 'Nom boutique', sample: 'Nanasore Boutique' },
  { token: '{{order_id}}', label: 'N° Commande', sample: 'CMD-8492' },
  { token: '{{order_total}}', label: 'Montant commande', sample: '25 000 FCFA' },
  { token: '{{debt_balance}}', label: 'Solde dû', sample: '12 500 FCFA' },
  { token: '{{product_name}}', label: 'Produit', sample: 'Pack Ultra Pro' },
  { token: '{{promo_code}}', label: 'Code promo', sample: 'FLASH30' },
  { token: '{{discount_pct}}', label: 'Remise %', sample: '-30%' },
  { token: '{{loyalty_points}}', label: 'Points fidélité', sample: '450 pts' },
  { token: '{{cart_url}}', label: 'Lien panier', sample: 'https://nanasore.com/panier' },
  { token: '{{payment_url}}', label: 'Lien paiement', sample: 'https://nanasore.com/payer' },
];

export function resolveEmailPersonalization(
  raw: string,
  ctx: Record<string, string> = {}
): string {
  let out = String(raw || '');
  for (const item of EMAIL_PERSONALIZATION_VARS) {
    const key = item.token.replace(/\{\{|\}\}/g, '');
    const val = ctx[key] !== undefined && ctx[key] !== '' ? ctx[key] : item.sample;
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, 'gi');
    out = out.replace(regex, val);
  }
  return out;
}

export interface EmailBlock {
  id: string;
  type: EmailBlockType;
  data: Record<string, any>;
}

interface PaletteItem {
  type: EmailBlockType;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultData: Record<string, any>;
}

export const EMAIL_BLOCK_PALETTE: PaletteItem[] = [
  {
    type: 'header',
    label: 'Bannière En-tête',
    description: 'Logo, nom boutique & sous-titre',
    icon: LayoutTemplate,
    defaultData: {
      title: 'Nanasore & Commerce',
      subtitle: 'OFFRE EXCLUSIVE • BOUTIQUE OFFICIELLE',
      bgFrom: '#0B1E48',
      bgTo: '#1E3A8A',
      textColor: '#FFFFFF',
    },
  },
  {
    type: 'heading',
    label: 'Titre / Accroche',
    description: 'Titre principal H1/H2',
    icon: Heading,
    defaultData: {
      text: 'Découvrez nos nouveautés exceptionnelles',
      align: 'left',
      color: '#0F172A',
      size: 22,
    },
  },
  {
    type: 'text',
    label: 'Paragraphe',
    description: 'Texte riche + variables {{...}}',
    icon: Type,
    defaultData: {
      text: 'Bonjour {{first_name}},\nNous sommes ravis de vous présenter notre nouvelle sélection disponible dès aujourd’hui dans votre boutique {{store_name}}.',
      align: 'left',
      color: '#334155',
      fontSize: 15,
    },
  },
  {
    type: 'image',
    label: 'Image / Visuel',
    description: 'Bannière ou photo produit cliquable',
    icon: ImageIcon,
    defaultData: {
      src: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=900&q=80',
      alt: 'Visuel promotionnel',
      linkUrl: 'https://nanasore.com',
      borderRadius: 12,
    },
  },
  {
    type: 'button',
    label: 'Bouton CTA',
    description: 'Bouton d’action haute conversion',
    icon: MousePointerClick,
    defaultData: {
      label: 'Commander maintenant',
      url: 'https://nanasore.com',
      bgColor: '#2563EB',
      textColor: '#FFFFFF',
      align: 'center',
      borderRadius: 10,
    },
  },
  {
    type: 'coupon',
    label: 'Code Promo',
    description: 'Carte coupon & urgence',
    icon: Tag,
    defaultData: {
      badge: 'OFFRE LIMITÉE 48H',
      code: 'FLASH30',
      note: 'Utilisez ce code lors du paiement Mobile Money pour profiter de -30%.',
      accentColor: '#059669',
    },
  },
  {
    type: 'product',
    label: 'Produit E-commerce',
    description: 'Fiche produit catalogue + prix + CTA',
    icon: ShoppingBag,
    defaultData: {
      badge: 'MEILLEURE VENTE',
      title: 'Montre Connectée Ultra Pro',
      description: 'Autonomie 7 jours, étanche IP68 et livraison express 24h avec paiement Mobile Money.',
      price: '25 000 FCFA',
      oldPrice: '35 000 FCFA',
      image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
      ctaLabel: 'Commander en 1 clic',
      ctaUrl: 'https://nanasore.com',
      accentColor: '#2563EB',
    },
  },
  {
    type: 'columns2',
    label: 'Grille 2 Produits',
    description: '2 cartes produits côte à côte',
    icon: Columns,
    defaultData: {
      leftTitle: 'Pack Premium Pro',
      leftPrice: '25 000 FCFA',
      leftImage: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=500&q=80',
      leftBtn: 'Acheter',
      leftUrl: 'https://nanasore.com',
      rightTitle: 'Coffret Découverte',
      rightPrice: '15 000 FCFA',
      rightImage: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=500&q=80',
      rightBtn: 'Voir l’offre',
      rightUrl: 'https://nanasore.com',
    },
  },
  {
    type: 'callout',
    label: 'Encadré Info',
    description: 'Note importante ou rappel',
    icon: AlertCircle,
    defaultData: {
      title: 'Information importante',
      text: 'Livraison express disponible sous 24h et paiement sécurisé Wave / Orange Money / MTN.',
      bgColor: '#EFF6FF',
      borderColor: '#3B82F6',
      textColor: '#1E3A8A',
    },
  },
  {
    type: 'divider',
    label: 'Séparateur',
    description: 'Ligne horizontale fine',
    icon: Minus,
    defaultData: {
      color: '#E2E8F0',
      thickness: 1,
    },
  },
  {
    type: 'spacer',
    label: 'Espaceur',
    description: 'Marge verticale réglable',
    icon: MoveVertical,
    defaultData: {
      height: 24,
    },
  },
  {
    type: 'footer',
    label: 'Pied de page',
    description: 'Mentions & désinscription',
    icon: Sparkles,
    defaultData: {
      brandLine: '© 2026 {{store_name}} • Propulsé par Nanasore',
      supportLine: 'Support : contact@nanasore.com',
      unsubscribeLabel: 'Se désinscrire de ces e-mails',
      unsubscribeUrl: '{{unsubscribe_url}}',
    },
  },
];

const PRESET_TEMPLATES: Record<string, { label: string; blocks: Omit<EmailBlock, 'id'>[] }> = {
  promo: {
    label: '🔥 Vente Flash 2 Colonnes',
    blocks: [
      { type: 'header', data: { ...EMAIL_BLOCK_PALETTE[0].defaultData, title: 'VENTE FLASH 48H 🔥', subtitle: 'OFFRE EXCLUSIVE POUR NOS CLIENTS' } },
      { type: 'heading', data: { ...EMAIL_BLOCK_PALETTE[1].defaultData, text: 'Jusqu’à -30% sur notre sélection', align: 'center', size: 24 } },
      { type: 'text', data: { ...EMAIL_BLOCK_PALETTE[2].defaultData, text: 'Bonjour {{first_name}},\nProfitez de nos offres exceptionnelles avant la fin du compte à rebours.', align: 'center' } },
      { type: 'coupon', data: { ...EMAIL_BLOCK_PALETTE[5].defaultData } },
      { type: 'columns2', data: { ...EMAIL_BLOCK_PALETTE[6].defaultData } },
      { type: 'button', data: { ...EMAIL_BLOCK_PALETTE[4].defaultData, label: 'Voir toute la boutique' } },
      { type: 'footer', data: { ...EMAIL_BLOCK_PALETTE[10].defaultData } },
    ],
  },
  newsletter: {
    label: '📰 Newsletter Éditoriale',
    blocks: [
      { type: 'header', data: { ...EMAIL_BLOCK_PALETTE[0].defaultData } },
      { type: 'image', data: { ...EMAIL_BLOCK_PALETTE[3].defaultData } },
      { type: 'heading', data: { ...EMAIL_BLOCK_PALETTE[1].defaultData } },
      { type: 'text', data: { ...EMAIL_BLOCK_PALETTE[2].defaultData } },
      { type: 'callout', data: { ...EMAIL_BLOCK_PALETTE[7].defaultData } },
      { type: 'button', data: { ...EMAIL_BLOCK_PALETTE[4].defaultData } },
      { type: 'footer', data: { ...EMAIL_BLOCK_PALETTE[10].defaultData } },
    ],
  },
  debt: {
    label: '💳 Relance Paiement',
    blocks: [
      { type: 'header', data: { ...EMAIL_BLOCK_PALETTE[0].defaultData, title: 'Suivi de Commande & Solde', subtitle: 'RÈGLEMENT SÉCURISÉ MOBILE MONEY' } },
      { type: 'heading', data: { ...EMAIL_BLOCK_PALETTE[1].defaultData, text: 'Finalisez votre règlement en 1 clic' } },
      { type: 'text', data: { ...EMAIL_BLOCK_PALETTE[2].defaultData, text: 'Bonjour {{first_name}},\nVotre commande de {{order_total}} reste en attente de validation. Vous pouvez la régler instantanément par Wave, Orange Money ou MTN.' } },
      { type: 'callout', data: { ...EMAIL_BLOCK_PALETTE[7].defaultData, title: 'Paiement instantané', text: 'Cliquez ci-dessous pour accéder à votre lien de paiement sécurisé.' } },
      { type: 'button', data: { ...EMAIL_BLOCK_PALETTE[4].defaultData, label: 'Régler maintenant par Mobile Money', bgColor: '#059669' } },
      { type: 'footer', data: { ...EMAIL_BLOCK_PALETTE[10].defaultData } },
    ],
  },
};

function escHtml(str: any): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function makeBlockId(): string {
  return `eb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Compile la liste de blocs en HTML email-safe (tables 600px compatibles Gmail/Outlook/Apple Mail).
 */
export function compileEmailBlocksToHtml(blocks: EmailBlock[]): string {
  const rows = blocks
    .map((block) => {
      const d = block.data || {};
      switch (block.type) {
        case 'header':
          return `
<tr>
  <td style="background:linear-gradient(135deg,${escHtml(d.bgFrom || '#0B1E48')} 0%,${escHtml(d.bgTo || '#1E3A8A')} 100%);padding:28px 24px;text-align:center;color:${escHtml(d.textColor || '#FFFFFF')};">
    <h1 style="margin:0;font-size:22px;font-weight:900;letter-spacing:-0.4px;">${escHtml(d.title)}</h1>
    ${d.subtitle ? `<p style="margin:6px 0 0 0;font-size:11px;opacity:0.85;text-transform:uppercase;letter-spacing:1.2px;font-weight:bold;">${escHtml(d.subtitle)}</p>` : ''}
  </td>
</tr>`;
        case 'heading':
          return `
<tr>
  <td style="padding:18px 28px 6px 28px;text-align:${escHtml(d.align || 'left')};">
    <h2 style="margin:0;color:${escHtml(d.color || '#0F172A')};font-size:${Number(d.size) || 22}px;font-weight:800;line-height:1.3;">${escHtml(d.text)}</h2>
  </td>
</tr>`;
        case 'text': {
          const formatted = escHtml(d.text).replace(/\n/g, '<br/>');
          return `
<tr>
  <td style="padding:8px 28px 14px 28px;text-align:${escHtml(d.align || 'left')};color:${escHtml(d.color || '#334155')};font-size:${Number(d.fontSize) || 15}px;line-height:1.65;">
    ${formatted}
  </td>
</tr>`;
        }
        case 'image':
          return `
<tr>
  <td style="padding:10px 28px;text-align:center;">
    <a href="${escHtml(d.linkUrl || '#')}" target="_blank" style="text-decoration:none;">
      <img src="${escHtml(d.src)}" alt="${escHtml(d.alt || 'Image')}" style="max-width:100%;width:100%;height:auto;display:block;border-radius:${Number(d.borderRadius) || 12}px;border:0;" />
    </a>
  </td>
</tr>`;
        case 'button':
          return `
<tr>
  <td style="padding:14px 28px;text-align:${escHtml(d.align || 'center')};">
    <a href="${escHtml(d.url || '#')}" target="_blank" style="display:inline-block;background-color:${escHtml(d.bgColor || '#2563EB')};color:${escHtml(d.textColor || '#FFFFFF')};padding:13px 26px;text-decoration:none;border-radius:${Number(d.borderRadius) || 10}px;font-weight:bold;font-size:14px;">${escHtml(d.label || 'Découvrir')}</a>
  </td>
</tr>`;
        case 'coupon':
          return `
<tr>
  <td style="padding:12px 28px;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#F0FDF4;border:2px dashed ${escHtml(d.accentColor || '#059669')};border-radius:12px;">
      <tr>
        <td style="padding:18px;text-align:center;">
          <div style="font-size:11px;font-weight:bold;color:${escHtml(d.accentColor || '#059669')};letter-spacing:1px;text-transform:uppercase;">${escHtml(d.badge)}</div>
          <div style="margin:8px 0;font-family:monospace;font-size:22px;font-weight:900;color:#0F172A;letter-spacing:2px;">${escHtml(d.code)}</div>
          <div style="font-size:12px;color:#475569;">${escHtml(d.note)}</div>
        </td>
      </tr>
    </table>
  </td>
</tr>`;
        case 'product':
          return `
<tr>
  <td style="padding:12px 24px;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:14px;overflow:hidden;">
      <tr>
        <td width="42%" valign="top" style="padding:14px;">
          <a href="${escHtml(d.ctaUrl || '#')}" target="_blank" style="text-decoration:none;">
            <img src="${escHtml(d.image)}" alt="${escHtml(d.title)}" style="width:100%;height:auto;max-height:175px;object-fit:cover;border-radius:10px;display:block;border:0;" />
          </a>
        </td>
        <td width="58%" valign="top" style="padding:16px 16px 16px 4px;">
          ${d.badge ? `<span style="display:inline-block;background-color:${escHtml(d.accentColor || '#2563EB')};color:#FFFFFF;font-size:10px;font-weight:bold;padding:3px 8px;border-radius:999px;letter-spacing:0.6px;text-transform:uppercase;margin-bottom:6px;">${escHtml(d.badge)}</span>` : ''}
          <div style="font-size:16px;font-weight:900;color:#0F172A;line-height:1.25;margin-bottom:6px;">${escHtml(d.title)}</div>
          ${d.description ? `<div style="font-size:12px;color:#475569;line-height:1.5;margin-bottom:10px;">${escHtml(d.description)}</div>` : ''}
          <div style="margin-bottom:12px;">
            <span style="font-size:18px;font-weight:900;color:${escHtml(d.accentColor || '#2563EB')};">${escHtml(d.price)}</span>
            ${d.oldPrice ? `<span style="font-size:12px;color:#94A3B8;text-decoration:line-through;margin-left:8px;">${escHtml(d.oldPrice)}</span>` : ''}
          </div>
          <a href="${escHtml(d.ctaUrl || '#')}" target="_blank" style="display:inline-block;background-color:${escHtml(d.accentColor || '#2563EB')};color:#FFFFFF;padding:10px 18px;border-radius:9px;font-size:12px;font-weight:bold;text-decoration:none;">${escHtml(d.ctaLabel || 'Commander')}</a>
        </td>
      </tr>
    </table>
  </td>
</tr>`;
        case 'columns2':
          return `
<tr>
  <td style="padding:12px 24px;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td width="48%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px;text-align:center;">
          <img src="${escHtml(d.leftImage)}" alt="${escHtml(d.leftTitle)}" style="width:100%;max-height:140px;object-fit:cover;border-radius:8px;display:block;margin-bottom:10px;" />
          <div style="font-size:14px;font-weight:bold;color:#0F172A;">${escHtml(d.leftTitle)}</div>
          <div style="font-size:14px;font-weight:900;color:#2563EB;margin:4px 0 10px 0;">${escHtml(d.leftPrice)}</div>
          <a href="${escHtml(d.leftUrl || '#')}" style="display:inline-block;background-color:#0F172A;color:#FFFFFF;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:bold;text-decoration:none;">${escHtml(d.leftBtn || 'Acheter')}</a>
        </td>
        <td width="4%">&nbsp;</td>
        <td width="48%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;padding:12px;text-align:center;">
          <img src="${escHtml(d.rightImage)}" alt="${escHtml(d.rightTitle)}" style="width:100%;max-height:140px;object-fit:cover;border-radius:8px;display:block;margin-bottom:10px;" />
          <div style="font-size:14px;font-weight:bold;color:#0F172A;">${escHtml(d.rightTitle)}</div>
          <div style="font-size:14px;font-weight:900;color:#2563EB;margin:4px 0 10px 0;">${escHtml(d.rightPrice)}</div>
          <a href="${escHtml(d.rightUrl || '#')}" style="display:inline-block;background-color:#0F172A;color:#FFFFFF;padding:8px 14px;border-radius:8px;font-size:12px;font-weight:bold;text-decoration:none;">${escHtml(d.rightBtn || 'Voir')}</a>
        </td>
      </tr>
    </table>
  </td>
</tr>`;
        case 'callout':
          return `
<tr>
  <td style="padding:10px 28px;">
    <div style="background-color:${escHtml(d.bgColor || '#EFF6FF')};border-left:4px solid ${escHtml(d.borderColor || '#3B82F6')};padding:14px 16px;border-radius:8px;color:${escHtml(d.textColor || '#1E3A8A')};font-size:13px;line-height:1.5;">
      <strong>${escHtml(d.title)} :</strong> ${escHtml(d.text)}
    </div>
  </td>
</tr>`;
        case 'divider':
          return `
<tr>
  <td style="padding:10px 28px;">
    <hr style="border:none;border-top:${Number(d.thickness) || 1}px solid ${escHtml(d.color || '#E2E8F0')};margin:0;" />
  </td>
</tr>`;
        case 'spacer':
          return `
<tr>
  <td style="height:${Number(d.height) || 24}px;line-height:${Number(d.height) || 24}px;font-size:1px;">&nbsp;</td>
</tr>`;
        case 'footer':
          return `
<tr>
  <td style="background-color:#F1F5F9;padding:20px 28px;text-align:center;font-size:11px;color:#64748B;border-top:1px solid #E2E8F0;">
    <div style="font-weight:bold;color:#334155;">${escHtml(d.brandLine)}</div>
    <div style="margin-top:4px;">${escHtml(d.supportLine)}</div>
    <div style="margin-top:8px;">
      <a href="${escHtml(d.unsubscribeUrl || '{{unsubscribe_url}}')}" style="color:#64748B;text-decoration:underline;">${escHtml(d.unsubscribeLabel || 'Se désinscrire')}</a>
    </div>
  </td>
</tr>`;
        default:
          return '';
      }
    })
    .join('\n');

  return `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;margin:0 auto;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
${rows}
</table>`;
}

export interface EmailBlockBuilderProps {
  onChangeHtml: (compiledHtml: string) => void;
  products?: CatalogProductItem[];
}

const DEFAULT_CATALOG_DEMO: CatalogProductItem[] = [
  {
    id: 'demo_watch',
    name: 'Montre Connectée Ultra Pro',
    price: 25000,
    oldPrice: 35000,
    image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
    description: 'Autonomie 7 jours, étanche IP68 et livraison express 24h.',
    url: 'https://nanasore.com',
  },
  {
    id: 'demo_audio',
    name: 'Casque Audio Studio ANC',
    price: 18500,
    oldPrice: 24000,
    image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
    description: 'Réduction de bruit active et son haute fidélité.',
    url: 'https://nanasore.com',
  },
  {
    id: 'demo_course',
    name: 'Pack Formation E-Commerce Pro',
    price: 15000,
    oldPrice: 30000,
    image: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&q=80',
    description: 'Accès illimité + modèles de tunnels + coaching vidéo.',
    url: 'https://nanasore.com',
  },
];

export const EmailBlockBuilder: React.FC<EmailBlockBuilderProps> = ({ onChangeHtml, products }) => {
  const catalogProducts = React.useMemo<CatalogProductItem[]>(() => {
    if (Array.isArray(products) && products.length > 0) return products;
    try {
      const raw = localStorage.getItem('nana_store_products') || localStorage.getItem('nana_products_cache');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, 20).map((p: any, i: number) => ({
            id: String(p.id || `p_${i}`),
            name: String(p.name || p.title || 'Produit Boutique'),
            price: p.price ?? 10000,
            oldPrice: p.originalPrice || p.compareAtPrice,
            image: p.image || p.imageUrl || p.images?.[0] || DEFAULT_CATALOG_DEMO[0].image,
            description: String(p.description || '').slice(0, 120),
            url: p.url || 'https://nanasore.com',
          }));
        }
      }
    } catch {}
    return DEFAULT_CATALOG_DEMO;
  }, [products]);
  const [blocks, setBlocks] = useState<EmailBlock[]>(() =>
    PRESET_TEMPLATES.newsletter.blocks.map((b) => ({ ...b, id: makeBlockId(), data: { ...b.data } }))
  );
  const [selectedBlockId, setSelectedBlockId] = useState<string>(() => blocks[2]?.id || blocks[0]?.id || '');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewPersonalized, setPreviewPersonalized] = useState<boolean>(false);
  const [emailFont, setEmailFont] = useState<string>("-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif");
  const [draggedPaletteType, setDraggedPaletteType] = useState<EmailBlockType | null>(null);
  const [draggedBlockId, setDraggedBlockId] = useState<string | null>(null);
  const [dropTargetIndex, setDropTargetIndex] = useState<number | null>(null);

  useEffect(() => {
    onChangeHtml(compileEmailBlocksToHtml(blocks));
  }, [blocks, onChangeHtml]);

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) || null;

  const insertNewBlockAt = useCallback((type: EmailBlockType, index: number) => {
    const template = EMAIL_BLOCK_PALETTE.find((p) => p.type === type);
    if (!template) return;
    const newBlock: EmailBlock = {
      id: makeBlockId(),
      type,
      data: { ...template.defaultData },
    };
    playTapBeep();
    setBlocks((prev) => {
      const clamped = Math.max(0, Math.min(prev.length, index));
      return [...prev.slice(0, clamped), newBlock, ...prev.slice(clamped)];
    });
    setSelectedBlockId(newBlock.id);
  }, []);

  const moveExistingBlockTo = useCallback((blockId: string, targetIdx: number) => {
    setBlocks((prev) => {
      const fromIdx = prev.findIndex((b) => b.id === blockId);
      if (fromIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      const adjustedIdx = fromIdx < targetIdx ? Math.max(0, targetIdx - 1) : targetIdx;
      next.splice(Math.max(0, Math.min(next.length, adjustedIdx)), 0, moved);
      return next;
    });
  }, []);

  const handleDropAtIndex = (index: number) => {
    if (draggedPaletteType) {
      insertNewBlockAt(draggedPaletteType, index);
    } else if (draggedBlockId) {
      moveExistingBlockTo(draggedBlockId, index);
    }
    setDraggedPaletteType(null);
    setDraggedBlockId(null);
    setDropTargetIndex(null);
  };

  const updateSelectedData = (patch: Record<string, any>) => {
    if (!selectedBlock) return;
    setBlocks((prev) =>
      prev.map((b) => (b.id === selectedBlock.id ? { ...b, data: { ...b.data, ...patch } } : b))
    );
  };

  const handleDuplicate = (id: string) => {
    const idx = blocks.findIndex((b) => b.id === id);
    if (idx === -1) return;
    playTapBeep();
    const clone: EmailBlock = { id: makeBlockId(), type: blocks[idx].type, data: { ...blocks[idx].data } };
    setBlocks((prev) => [...prev.slice(0, idx + 1), clone, ...prev.slice(idx + 1)]);
    setSelectedBlockId(clone.id);
  };

  const handleDelete = (id: string) => {
    playTapBeep();
    setBlocks((prev) => {
      const filtered = prev.filter((b) => b.id !== id);
      if (selectedBlockId === id) setSelectedBlockId(filtered[0]?.id || '');
      return filtered;
    });
  };

  const handleStepMove = (id: string, dir: -1 | 1) => {
    const idx = blocks.findIndex((b) => b.id === id);
    const nextIdx = idx + dir;
    if (idx === -1 || nextIdx < 0 || nextIdx >= blocks.length) return;
    playTapBeep();
    setBlocks((prev) => {
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const applyPreset = (key: string) => {
    const preset = PRESET_TEMPLATES[key];
    if (!preset) return;
    playTapBeep();
    const built = preset.blocks.map((b) => ({ ...b, id: makeBlockId(), data: { ...b.data } }));
    setBlocks(built);
    setSelectedBlockId(built[0]?.id || '');
  };

  return (
    <div className="space-y-3">
      {/* Barre supérieure : Modèles rapides + Vue Desktop/Mobile */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-bold text-slate-400 px-1.5">Modèles :</span>
          {Object.entries(PRESET_TEMPLATES).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-blue-600/30 border border-slate-700 hover:border-blue-500/50 text-[11px] font-bold text-slate-200 transition cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={emailFont}
            onChange={(e) => setEmailFont(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-xl px-2 py-1 text-[11px] font-bold text-slate-300"
            title="Typographie globale de l'e-mail"
          >
            <option value="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">Police Moderne</option>
            <option value="Georgia,'Times New Roman',serif">Police Éditoriale (Serif)</option>
            <option value="'Courier New',monospace">Police Promo / Mono</option>
          </select>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setPreviewPersonalized((p) => !p);
            }}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              previewPersonalized
                ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-300'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
            }`}
            title="Simuler le remplacement réel des variables {{...}} par un profil client"
          >
            {previewPersonalized ? '✅ Aperçu Client Réel' : '👤 Simuler {{...}}'}
          </button>
          <div className="flex items-center bg-slate-950 rounded-xl p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                previewDevice === 'desktop' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>600px</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                previewDevice === 'mobile' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile</span>
            </button>
          </div>
        </div>
      </div>

      {/* Espace de travail 3 colonnes (Palette | Canevas Drag & Drop | Inspecteur) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* 1. PALETTE DE BLOCS (GLISSER OU CLIQUER) */}
        <div className="lg:col-span-3 bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-2 max-h-[470px] overflow-y-auto">
          <div className="text-[11px] font-black uppercase tracking-wider text-blue-300 flex items-center justify-between">
            <span>Blocs à glisser</span>
            <span className="text-[10px] font-normal text-slate-400">Drag &amp; Drop</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5">
            {EMAIL_BLOCK_PALETTE.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.type}
                  draggable
                  onDragStart={() => {
                    setDraggedPaletteType(item.type);
                    setDraggedBlockId(null);
                  }}
                  onDragEnd={() => {
                    setDraggedPaletteType(null);
                    setDropTargetIndex(null);
                  }}
                  onClick={() => insertNewBlockAt(item.type, blocks.length)}
                  className="group flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/70 hover:bg-slate-800 border border-slate-800 hover:border-blue-500/50 cursor-grab active:cursor-grabbing transition"
                  title="Glisser sur le canevas ou cliquer pour ajouter"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-600/20 border border-blue-500/30 flex items-center justify-center shrink-0 text-blue-400">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-100 truncate">{item.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">{item.description}</div>
                  </div>
                  <Plus className="w-3.5 h-3.5 text-slate-500 group-hover:text-blue-400 shrink-0" />
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. CANEVAS CENTRAL INTERACTIF */}
        <div
          className="lg:col-span-5 bg-slate-950/80 border border-slate-800 rounded-2xl p-3 max-h-[470px] overflow-y-auto flex justify-center"
          onDragOver={(e) => e.preventDefault()}
        >
          <div
            className={`w-full transition-all duration-200 ${
              previewDevice === 'mobile' ? 'max-w-[340px]' : 'max-w-[560px]'
            }`}
          >
            {blocks.length === 0 ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDropTargetIndex(0);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropAtIndex(0);
                }}
                className="border-2 border-dashed border-blue-500/40 rounded-2xl p-10 text-center text-xs text-slate-400"
              >
                Glissez un bloc ici pour commencer votre e-mail
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200">
                {blocks.map((block, index) => {
                  const isSelected = block.id === selectedBlockId;
                  const meta = EMAIL_BLOCK_PALETTE.find((p) => p.type === block.type);
                  return (
                    <React.Fragment key={block.id}>
                      {/* Zone de dépôt avant le bloc */}
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDropTargetIndex(index);
                        }}
                        onDragLeave={() => setDropTargetIndex(null)}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDropAtIndex(index);
                        }}
                        className={`transition-all ${
                          dropTargetIndex === index
                            ? 'h-8 bg-blue-500/20 border-y-2 border-dashed border-blue-500 flex items-center justify-center text-[10px] font-bold text-blue-700'
                            : draggedPaletteType || draggedBlockId
                              ? 'h-3 bg-blue-50/40'
                              : 'h-0'
                        }`}
                      >
                        {dropTargetIndex === index && 'Déposer le bloc ici'}
                      </div>

                      {/* Bloc rendu sur le canevas */}
                      <div
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDraggedBlockId(block.id);
                          setDraggedPaletteType(null);
                        }}
                        onDragEnd={() => {
                          setDraggedBlockId(null);
                          setDropTargetIndex(null);
                        }}
                        onClick={() => setSelectedBlockId(block.id)}
                        className={`relative group cursor-pointer transition-all ${
                          isSelected ? 'ring-2 ring-blue-500 ring-inset z-10' : 'hover:ring-1 hover:ring-blue-400/60'
                        }`}
                      >
                        {/* Barre flottante du bloc sélectionné / survolé */}
                        <div
                          className={`absolute top-1 right-1 z-20 flex items-center gap-0.5 bg-slate-900/95 text-white px-1.5 py-0.5 rounded-lg shadow-lg border border-slate-700 transition-opacity ${
                            isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <GripVertical className="w-3 h-3 text-slate-400 cursor-grab mr-0.5" />
                          <span className="text-[9px] font-bold text-blue-300 mr-1">{meta?.label}</span>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleStepMove(block.id, -1); }} className="p-0.5 hover:text-blue-300" title="Monter"><ArrowUp className="w-3 h-3" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleStepMove(block.id, 1); }} className="p-0.5 hover:text-blue-300" title="Descendre"><ArrowDown className="w-3 h-3" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleDuplicate(block.id); }} className="p-0.5 hover:text-emerald-300" title="Dupliquer"><Copy className="w-3 h-3" /></button>
                          <button type="button" onClick={(e) => { e.stopPropagation(); handleDelete(block.id); }} className="p-0.5 hover:text-rose-400" title="Supprimer"><Trash2 className="w-3 h-3" /></button>
                        </div>

                        <div
                          dangerouslySetInnerHTML={{
                            __html: (() => {
                              const raw = `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="font-family:${emailFont};">${compileEmailBlocksToHtml([block]).replace(/^<table[^>]*>|<\/table>$/g, '')}</table>`;
                              return previewPersonalized ? resolveEmailPersonalization(raw) : raw;
                            })(),
                          }}
                        />
                      </div>
                    </React.Fragment>
                  );
                })}

                {/* Zone de dépôt en fin de canevas */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropTargetIndex(blocks.length);
                  }}
                  onDragLeave={() => setDropTargetIndex(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropAtIndex(blocks.length);
                  }}
                  className={`transition-all ${
                    dropTargetIndex === blocks.length
                      ? 'h-10 bg-blue-500/20 border-t-2 border-dashed border-blue-500 flex items-center justify-center text-[10px] font-bold text-blue-700'
                      : draggedPaletteType || draggedBlockId
                        ? 'h-6 bg-slate-100/80 border-t border-dashed border-slate-300 flex items-center justify-center text-[10px] text-slate-400'
                        : 'h-2'
                  }`}
                >
                  {(dropTargetIndex === blocks.length || draggedPaletteType || draggedBlockId) && 'Déposer en bas'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. INSPECTEUR DE PROPRIÉTÉS DU BLOC */}
        <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-3 max-h-[470px] overflow-y-auto">
          <div className="text-[11px] font-black uppercase tracking-wider text-emerald-300">
            Propriétés du bloc
          </div>

          {!selectedBlock ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              Cliquez sur un bloc du canevas pour le personnaliser.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {selectedBlock.type === 'header' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Titre principal</label>
                    <input type="text" value={selectedBlock.data.title || ''} onChange={(e) => updateSelectedData({ title: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Sous-titre</label>
                    <input type="text" value={selectedBlock.data.subtitle || ''} onChange={(e) => updateSelectedData({ subtitle: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Dégradé début</label>
                      <input type="color" value={selectedBlock.data.bgFrom || '#0B1E48'} onChange={(e) => updateSelectedData({ bgFrom: e.target.value })} className="w-full h-8 rounded bg-slate-950 border border-slate-700" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Dégradé fin</label>
                      <input type="color" value={selectedBlock.data.bgTo || '#1E3A8A'} onChange={(e) => updateSelectedData({ bgTo: e.target.value })} className="w-full h-8 rounded bg-slate-950 border border-slate-700" />
                    </div>
                  </div>
                </>
              )}

              {selectedBlock.type === 'heading' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Texte du titre</label>
                    <input type="text" value={selectedBlock.data.text || ''} onChange={(e) => updateSelectedData({ text: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Alignement</label>
                      <select value={selectedBlock.data.align || 'left'} onChange={(e) => updateSelectedData({ align: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white">
                        <option value="left">Gauche</option>
                        <option value="center">Centré</option>
                        <option value="right">Droite</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Taille (px)</label>
                      <input type="number" min={14} max={36} value={selectedBlock.data.size || 22} onChange={(e) => updateSelectedData({ size: Number(e.target.value) })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Couleur</label>
                      <input type="color" value={selectedBlock.data.color || '#0F172A'} onChange={(e) => updateSelectedData({ color: e.target.value })} className="w-full h-8 rounded bg-slate-950 border border-slate-700" />
                    </div>
                  </div>
                </>
              )}

              {selectedBlock.type === 'text' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Contenu du paragraphe</label>
                    <textarea rows={4} value={selectedBlock.data.text || ''} onChange={(e) => updateSelectedData({ text: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-400 mb-1">Variables dynamiques (16 champs client &amp; boutique) :</span>
                    <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto pr-1">
                      {EMAIL_PERSONALIZATION_VARS.map((item) => (
                        <button
                          key={item.token}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            updateSelectedData({ text: `${selectedBlock.data.text || ''} ${item.token}` });
                          }}
                          className="px-2 py-0.5 rounded bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 border border-blue-500/30 text-[10px] cursor-pointer"
                          title={`Insérer ${item.token} (ex: ${item.sample})`}
                        >
                          + {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {selectedBlock.type === 'image' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">URL de l’image</label>
                    <input type="text" value={selectedBlock.data.src || ''} onChange={(e) => updateSelectedData({ src: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px]" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Lien au clic</label>
                    <input type="text" value={selectedBlock.data.linkUrl || ''} onChange={(e) => updateSelectedData({ linkUrl: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px]" />
                  </div>
                </>
              )}

              {selectedBlock.type === 'button' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Texte du bouton</label>
                    <input type="text" value={selectedBlock.data.label || ''} onChange={(e) => updateSelectedData({ label: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">URL de destination</label>
                    <input type="text" value={selectedBlock.data.url || ''} onChange={(e) => updateSelectedData({ url: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-[11px]" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Couleur bouton</label>
                      <input type="color" value={selectedBlock.data.bgColor || '#2563EB'} onChange={(e) => updateSelectedData({ bgColor: e.target.value })} className="w-full h-8 rounded bg-slate-950 border border-slate-700" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Alignement</label>
                      <select value={selectedBlock.data.align || 'center'} onChange={(e) => updateSelectedData({ align: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white">
                        <option value="left">Gauche</option>
                        <option value="center">Centré</option>
                        <option value="right">Droite</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {selectedBlock.type === 'coupon' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Badge</label>
                    <input type="text" value={selectedBlock.data.badge || ''} onChange={(e) => updateSelectedData({ badge: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Code promo</label>
                    <input type="text" value={selectedBlock.data.code || ''} onChange={(e) => updateSelectedData({ code: e.target.value.toUpperCase() })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono font-bold" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Note</label>
                    <input type="text" value={selectedBlock.data.note || ''} onChange={(e) => updateSelectedData({ note: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                </>
              )}

              {selectedBlock.type === 'product' && (
                <>
                  <div className="p-2 rounded-xl bg-blue-950/30 border border-blue-500/30 space-y-1.5">
                    <label className="block text-[10px] font-bold text-blue-300 uppercase">
                      Importer depuis le catalogue 1-clic
                    </label>
                    <select
                      value=""
                      onChange={(e) => {
                        const chosen = catalogProducts.find((p) => p.id === e.target.value);
                        if (!chosen) return;
                        playTapBeep();
                        const fmtPrice = typeof chosen.price === 'number' ? `${chosen.price.toLocaleString('fr-FR')} FCFA` : String(chosen.price);
                        const fmtOld = chosen.oldPrice
                          ? (typeof chosen.oldPrice === 'number' ? `${chosen.oldPrice.toLocaleString('fr-FR')} FCFA` : String(chosen.oldPrice))
                          : '';
                        updateSelectedData({
                          title: chosen.name,
                          price: fmtPrice,
                          oldPrice: fmtOld,
                          image: chosen.image || selectedBlock.data.image,
                          description: chosen.description || selectedBlock.data.description,
                          ctaUrl: chosen.url || selectedBlock.data.ctaUrl,
                        });
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white text-xs"
                    >
                      <option value="">-- Choisir un produit du catalogue --</option>
                      {catalogProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({typeof p.price === 'number' ? `${p.price.toLocaleString('fr-FR')} F` : p.price})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Badge</label>
                    <input type="text" value={selectedBlock.data.badge || ''} onChange={(e) => updateSelectedData({ badge: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Nom du produit</label>
                    <input type="text" value={selectedBlock.data.title || ''} onChange={(e) => updateSelectedData({ title: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Prix promo</label>
                      <input type="text" value={selectedBlock.data.price || ''} onChange={(e) => updateSelectedData({ price: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white font-bold" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Ancien prix</label>
                      <input type="text" value={selectedBlock.data.oldPrice || ''} onChange={(e) => updateSelectedData({ oldPrice: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Description courte</label>
                    <textarea rows={2} value={selectedBlock.data.description || ''} onChange={(e) => updateSelectedData({ description: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">URL Photo</label>
                    <input type="text" value={selectedBlock.data.image || ''} onChange={(e) => updateSelectedData({ image: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-[10px]" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Texte bouton</label>
                      <input type="text" value={selectedBlock.data.ctaLabel || ''} onChange={(e) => updateSelectedData({ ctaLabel: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Couleur accent</label>
                      <input type="color" value={selectedBlock.data.accentColor || '#2563EB'} onChange={(e) => updateSelectedData({ accentColor: e.target.value })} className="w-full h-8 rounded bg-slate-950 border border-slate-700" />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Lien commande</label>
                    <input type="text" value={selectedBlock.data.ctaUrl || ''} onChange={(e) => updateSelectedData({ ctaUrl: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-[10px]" />
                  </div>
                </>
              )}

              {selectedBlock.type === 'columns2' && (
                <div className="space-y-2">
                  <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <div className="text-[10px] font-bold text-blue-300">Colonne Gauche</div>
                    <input type="text" placeholder="Titre" value={selectedBlock.data.leftTitle || ''} onChange={(e) => updateSelectedData({ leftTitle: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white" />
                    <input type="text" placeholder="Prix" value={selectedBlock.data.leftPrice || ''} onChange={(e) => updateSelectedData({ leftPrice: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white" />
                    <input type="text" placeholder="URL image" value={selectedBlock.data.leftImage || ''} onChange={(e) => updateSelectedData({ leftImage: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[10px]" />
                  </div>
                  <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <div className="text-[10px] font-bold text-blue-300">Colonne Droite</div>
                    <input type="text" placeholder="Titre" value={selectedBlock.data.rightTitle || ''} onChange={(e) => updateSelectedData({ rightTitle: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white" />
                    <input type="text" placeholder="Prix" value={selectedBlock.data.rightPrice || ''} onChange={(e) => updateSelectedData({ rightPrice: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white" />
                    <input type="text" placeholder="URL image" value={selectedBlock.data.rightImage || ''} onChange={(e) => updateSelectedData({ rightImage: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-white text-[10px]" />
                  </div>
                </div>
              )}

              {selectedBlock.type === 'callout' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Titre</label>
                    <input type="text" value={selectedBlock.data.title || ''} onChange={(e) => updateSelectedData({ title: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Message</label>
                    <textarea rows={3} value={selectedBlock.data.text || ''} onChange={(e) => updateSelectedData({ text: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                </>
              )}

              {selectedBlock.type === 'spacer' && (
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Hauteur ({selectedBlock.data.height || 24} px)</label>
                  <input type="range" min={8} max={80} value={selectedBlock.data.height || 24} onChange={(e) => updateSelectedData({ height: Number(e.target.value) })} className="w-full" />
                </div>
              )}

              {selectedBlock.type === 'footer' && (
                <>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Ligne marque</label>
                    <input type="text" value={selectedBlock.data.brandLine || ''} onChange={(e) => updateSelectedData({ brandLine: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Support</label>
                    <input type="text" value={selectedBlock.data.supportLine || ''} onChange={(e) => updateSelectedData({ supportLine: e.target.value })} className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white" />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

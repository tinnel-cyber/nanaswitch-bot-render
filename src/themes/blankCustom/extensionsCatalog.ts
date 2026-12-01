import { StoreExtensionPricingTier } from '../../types';

export interface StoreExtensionDefinition {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'Conversion' | 'Confiance' | 'UX' | 'Sécurité';
  pricingTier: StoreExtensionPricingTier;
  priceFcfa?: number;
  defaultSettings: Record<string, any>;
  settingFields?: Array<{
    key: string;
    label: string;
    placeholder: string;
    type?: 'text' | 'number';
  }>;
}

export const STORE_EXTENSIONS_CATALOG: StoreExtensionDefinition[] = [
  {
    id: 'whatsapp_floating_bubble',
    name: 'Bouton WhatsApp Flottant',
    description: 'Affiche une bulle WhatsApp discrète en bas à droite pour répondre aux questions clients en 1 clic.',
    icon: '💬',
    category: 'Conversion',
    pricingTier: 'free',
    defaultSettings: {
      prefillText: 'Bonjour, je suis sur votre boutique et j’ai une question sur un produit.',
    },
    settingFields: [
      { key: 'prefillText', label: 'Message pré-rempli', placeholder: 'Bonjour...' },
    ],
  },
  {
    id: 'delivery_countdown_bar',
    name: 'Chrono Expédition du Jour',
    description: 'Bandeau d’urgence en haut de boutique indiquant le délai pour une expédition le jour même.',
    icon: '⏱️',
    category: 'Conversion',
    pricingTier: 'free',
    defaultSettings: {
      cutoffHour: 17,
      text: 'Commandez avant 17h00 pour une expédition dès aujourd’hui !',
    },
    settingFields: [
      { key: 'text', label: 'Texte affiché', placeholder: 'Commandez avant 17h00...' },
    ],
  },
  {
    id: 'scroll_progress_bar',
    name: 'Barre de Progression Lecture',
    description: 'Fine jauge animée tout en haut de l’écran qui suit le défilement aux couleurs de votre marque.',
    icon: '📏',
    category: 'UX',
    pricingTier: 'free',
    defaultSettings: {},
  },
  {
    id: 'live_social_proof_toast',
    name: 'Preuve Sociale en Direct',
    description: 'Affiche de petites notifications d’achats récents en bas d’écran pour rassurer les nouveaux visiteurs.',
    icon: '🔔',
    category: 'Confiance',
    pricingTier: 'pro',
    defaultSettings: {
      cityLabel: 'Abidjan',
    },
    settingFields: [
      { key: 'cityLabel', label: 'Ville principale affichée', placeholder: 'Abidjan, Dakar...' },
    ],
  },
  {
    id: 'anti_copy_shield',
    name: 'Bouclier Anti-Copie Boutique',
    description: 'Protège vos fiches produits contre le clic droit et la copie rapide de textes par des concurrents.',
    icon: '🛡️',
    category: 'Sécurité',
    pricingTier: 'paid_addon',
    priceFcfa: 5000,
    defaultSettings: {},
  },
  {
    id: 'exit_intent_promo_banner',
    name: 'Bandeau Promo Rétention',
    description: 'Affiche un code promo exclusif avec bouton de copie en bas d’écran pour convertir les visiteurs hésitants.',
    icon: '🎁',
    category: 'Conversion',
    pricingTier: 'paid_addon',
    priceFcfa: 7500,
    defaultSettings: {
      promoCode: 'BIENVENUE10',
      promoText: '🎁 -10% immédiats avec le code :',
    },
    settingFields: [
      { key: 'promoText', label: 'Accroche promo', placeholder: '🎁 -10% immédiats...' },
      { key: 'promoCode', label: 'Code promo', placeholder: 'BIENVENUE10' },
    ],
  },
];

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
  {
    id: 'sticky_atc_bar',
    name: 'Barre Achat Rapide Sticky (Shopify)',
    description: 'Barre flottante persistante en bas d’écran avec bouton d’action rapide pour ne jamais perdre la conversion au scroll.',
    icon: '🛒',
    category: 'Conversion',
    pricingTier: 'free',
    defaultSettings: {
      ctaText: 'Commander maintenant 🚀',
      badgeText: 'Offre Spéciale',
    },
    settingFields: [
      { key: 'badgeText', label: 'Accroche courte', placeholder: 'Offre Spéciale' },
      { key: 'ctaText', label: 'Texte du bouton', placeholder: 'Commander maintenant 🚀' },
    ],
  },
  {
    id: 'announcement_marquee',
    name: 'Bandeau Annonce Défilant (Shopify)',
    description: 'Ruban promotionnel défilant en continu tout en haut du site (livraison offerte, soldes, nouveautés).',
    icon: '📣',
    category: 'Conversion',
    pricingTier: 'free',
    defaultSettings: {
      text: '🔥 LIVRAISON EXPRESS 24H • PAIEMENT WAVE, ORANGE MONEY & CARTE • GARANTIE SATISFAIT OU REMBOURSÉ',
    },
    settingFields: [
      { key: 'text', label: 'Message défilant', placeholder: '🔥 Livraison offerte dès...' },
    ],
  },
  {
    id: 'trust_payment_strip',
    name: 'Badges Paiement & Sécurité (Shopify)',
    description: 'Bandeau de réassurance affichant Wave, Orange Money, MTN MoMo, Visa et Cryptage SSL 256-bit.',
    icon: '🔒',
    category: 'Confiance',
    pricingTier: 'free',
    defaultSettings: {
      label: 'Paiements 100% sécurisés : Wave • Orange Money • MTN MoMo • Visa • SSL',
    },
    settingFields: [
      { key: 'label', label: 'Texte des badges', placeholder: 'Wave • Orange Money • Visa...' },
    ],
  },
  {
    id: 'cookie_consent_gdpr',
    name: 'Bannière Cookies & RGPD (WordPress)',
    description: 'Consentement RGPD conforme pour l’Europe et l’international avec bouton Accepter en 1 clic.',
    icon: '🍪',
    category: 'Sécurité',
    pricingTier: 'free',
    defaultSettings: {
      message: 'Nous utilisons des cookies essentiels pour améliorer votre expérience et mesurer nos campagnes.',
      acceptText: 'Accepter',
    },
    settingFields: [
      { key: 'message', label: 'Message RGPD', placeholder: 'Nous utilisons des cookies...' },
      { key: 'acceptText', label: 'Bouton Accepter', placeholder: 'Accepter' },
    ],
  },
  {
    id: 'back_to_top_button',
    name: 'Bouton Retour en Haut (WordPress)',
    description: 'Bouton flottant fluide pour remonter instantanément en haut de la page après un long défilement.',
    icon: '⬆️',
    category: 'UX',
    pricingTier: 'free',
    defaultSettings: {},
  },
  {
    id: 'spin_wheel_popup',
    name: 'Roue Cadeau & Code Surprise (Wheelio)',
    description: 'Widget ludique façon Shopify Wheelio permettant aux visiteurs de débloquer un code promo exclusif.',
    icon: '🎡',
    category: 'Conversion',
    pricingTier: 'paid_addon',
    priceFcfa: 7500,
    defaultSettings: {
      buttonLabel: '🎁 Gagner -15%',
      rewardCode: 'CHANCE15',
    },
    settingFields: [
      { key: 'buttonLabel', label: 'Libellé du bouton', placeholder: '🎁 Gagner -15%' },
      { key: 'rewardCode', label: 'Code gagnant', placeholder: 'CHANCE15' },
    ],
  },
  {
    id: 'faq_floating_helpdesk',
    name: 'Bulle Aide & FAQ Rapide (HelpScout)',
    description: 'Bouton d’assistance instantanée avec réponses aux questions fréquentes avant achat.',
    icon: '❓',
    category: 'Confiance',
    pricingTier: 'pro',
    defaultSettings: {
      title: 'Besoin d’aide ?',
      answer: 'Livraison express sous 24h-48h. Paiement sécurisé Wave, Orange Money ou à la livraison.',
    },
    settingFields: [
      { key: 'title', label: 'Titre de la bulle', placeholder: 'Besoin d’aide ?' },
      { key: 'answer', label: 'Réponse rapide affichée', placeholder: 'Livraison sous 24h...' },
    ],
  },
  {
    id: 'seo_schema_opengraph',
    name: 'Booster SEO & Schema.org (Yoast / RankMath)',
    description: 'Injecte automatiquement les données structurées JSON-LD Google Rich Snippets dans vos pages publiées et exportées.',
    icon: '🔍',
    category: 'UX',
    pricingTier: 'paid_addon',
    priceFcfa: 6000,
    defaultSettings: {
      schemaType: 'Product',
    },
  },
];

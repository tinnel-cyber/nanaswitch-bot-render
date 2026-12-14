import React from 'react';
import { ThemeDefinition, ThemeId } from '../types/theme';
import { ThemeDefault } from './default/ThemeDefault';
import { ThemeDigitalPro } from './digitalPro/ThemeDigitalPro';
import { ThemeElectroTech } from './electroTech/ThemeElectroTech';
import { ThemeMegaStorePro } from './megaStorePro/ThemeMegaStorePro';
import { ThemeElectroOrange } from './electroOrange/ThemeElectroOrange';
import { ThemeBeautyEmerald } from './beautyEmerald/ThemeBeautyEmerald';
import { ThemeLiveStreamPro } from './liveStreamPro/ThemeLiveStreamPro';
import { ThemeBlankCustom } from './blankCustom/ThemeBlankCustom';
import { ThemeServicePortfolio } from './servicePortfolio/ThemeServicePortfolio';
import { ThemeMinimalRoyal } from './minimalRoyal/ThemeMinimalRoyal';
import { ThemeEditorialLuxe } from './editorialLuxe/ThemeEditorialLuxe';
import { ThemeAcademyCinema } from './academyCinema/ThemeAcademyCinema';
import { ThemeAgriElevage } from './agriElevage/ThemeAgriElevage';

export const DEFAULT_THEME_ID: ThemeId = 'theme-minimal-royal';

export const AVAILABLE_THEMES: ThemeDefinition[] = [
  {
    id: 'theme-agri-elevage',
    name: 'Terre & Récolte Pro (Agri & Élevage)',
    subtitle: 'Agriculteurs, Éleveurs & Coopératives • Devis Escrow & Voir Direct',
    description: 'Thème dédié aux agriculteurs, éleveurs, coopératives et producteurs locaux. Palette Vert Forêt (#0B2E22) & Or Récolte (#C88A2E), fiches lots gros/détail, demande de Devis Escrow (séquestre pesée/livraison), commande WhatsApp et inspection vidéo Voir Direct activable à la demande.',
    badge: 'NOUVEAU • AGRI & ÉLEVAGE',
    version: '1.0.0',
    previewMockup: 'agri-elevage',
    features: [
      'Identité visuelle dédiée Vert Forêt & Or Récolte (Terre & Récolte Pro)',
      'Devis Escrow (Séquestre gros & bétail) intégré sur chaque lot',
      'Inspection vidéo « Voir Direct » activable/désactivable par le producteur',
      'Injection automatique dans NaNa Market (catégorie Agriculture & Élevage)'
    ],
    isAvailable: true,
    component: ThemeAgriElevage
  },
  {
    id: 'theme-minimal-royal',
    name: 'Boutique Directe Pro (Bleu Royal)',
    subtitle: 'Simple, Rapide & Pro • Produits dès le 1er écran • Photos plein cadre',
    description: 'Le thème e-commerce simple et premium par défaut. Fond blanc cassé #F4F6F9, accents Bleu Royal #0056D2, en-tête 1 ligne, produits visibles immédiatement sans bannières superflues, cadre photo foncé #121722 pour sublimer les photos prises au téléphone, et commande directe WhatsApp + Achat + Appel.',
    badge: 'RECOMMANDÉ • SIMPLE & PRO',
    version: '1.0.0',
    previewMockup: 'minimal-royal',
    features: [
      'Produits affichés immédiatement dès l’ouverture (zéro friction)',
      'Cadre photo foncé (#121722) plein bord object-cover pour photos téléphone',
      'Cartes alignées haut & bas avec bouton Commander toujours visible sur mobile',
      'Fiche produit fluide avec Commander sur WhatsApp, Acheter et Appeler'
    ],
    isAvailable: true,
    component: ThemeMinimalRoyal
  },
  {
    id: 'theme-editorial-luxe',
    name: 'Atelier Prestige (Mode & Lifestyle)',
    subtitle: 'Épuré, Grands Portraits 4:5 & Expérience Créateur',
    description: 'Conçu pour les boutiques de mode, cosmétiques, bijoux, accessoires et créateurs. Esthétique ivoire & encre ultra-lisible, grandes photos portrait 4:5 plein cadre, zéro popup intrusive et tunnel de commande directe WhatsApp + Achat.',
    badge: 'NOUVEAU • SIMPLE & PREMIUM',
    version: '1.0.0',
    previewMockup: 'editorial-luxe',
    features: [
      'Direction artistique sobre Ivoire (#FAF9F7) & Encre (#111827)',
      'Grands visuels portrait 4:5 plein cadre sur fond anthracite',
      'Navigation ultra-simple : recherche dépliable, catégories & panier direct',
      'Fiche produit épurée avec WhatsApp Express, Achat et Appel vendeur'
    ],
    isAvailable: true,
    component: ThemeEditorialLuxe
  },
  {
    id: 'theme-academy-cinema',
    name: 'Cinéma & Académie Vidéo Pro',
    subtitle: 'Cours Vidéo Structurés, Masterclasses & Films Complets en Streaming HD',
    description: 'Plateforme streaming & formation pro (style MasterClass / Netflix) dédiée aux formateurs, créateurs et réalisateurs. Programme vedette 16:9, filtres Cours / Films / Direct, salle de lecture intégrée avec chapitres structurés (épisode 1 gratuit + accès complet débloqué après achat).',
    badge: 'NOUVEAU • COURS & FILMS HD',
    version: '1.0.0',
    previewMockup: 'academy-cinema',
    features: [
      'Design Streaming Cinéma sombre (#0B0F19) ultra-professionnel',
      'Lecteur vidéo intégré (MP4/R2, YouTube, Vimeo) & programme vedette 16:9',
      'Chapitres & modules structurés (Aperçu gratuit + verrouillage des cours payants)',
      'Vente en 1 clic de cours complets ou de films/documentaires complets HD'
    ],
    isAvailable: true,
    component: ThemeAcademyCinema
  },
  {
    id: 'theme-service-portfolio',
    name: 'Prestige Services & Portfolio (Prestataires)',
    subtitle: 'Design Haute Couture • Affiches Larges • Portfolio Vidéo/Figma • Coaching 1-to-1 & Escrow',
    description: 'Conçu exclusivement pour les Prestataires de Services, Agences, Consultants et Freelances. Hero carrousel infini de 3 bannières, affiches de services larges en mini-bannières, page Réalisations (Vidéos, Figma, Liens & Diaporamas), prise de rendez-vous 1-to-1, appel vidéo Voir Direct et paiement sécurisé Escrow.',
    badge: 'NOUVEAU • PRESTATAIRES',
    version: '1.0.0',
    previewMockup: 'service-portfolio',
    features: [
      'Hero Carrousel infini de 3 bannières d’annonces',
      'Affiches de services larges (mini-bannières) avec photo & description riche',
      'Page Réalisations & Portfolio (Vidéos, Maquettes Figma, Liens & Diaporamas par liens)',
      'Boutons Prendre Rendez-vous 1-to-1 (notification Toast) & Voir Direct (Appel Vidéo)',
      'Protection anti-paiement hors site & Séquestre Escrow intégré'
    ],
    isAvailable: true,
    component: ThemeServicePortfolio
  },
  {
    id: 'theme-blank-custom',
    name: 'Nanasore Architect (Constructeur Libre A à Z)',
    subtitle: 'Drag & Drop Total • 15 Modules E-Commerce Exclusifs au Monde',
    description: 'Le constructeur nouvelle génération de Nanasore : partez d\'une page blanche ou d\'un des 4 Blueprints en 1 clic. Composez votre vitrine avec 15 modules ultra-rapides (Bento Hero, Rail Hits Spotify, Note Vocale WhatsApp, Négociateur Flash IA, Quiz 3 Clics, Comparateur Avant/Après, etc.).',
    badge: 'ARCHITECT OS • 15 MODULES',
    version: '2.0.0',
    previewMockup: 'blank-custom',
    features: [
      'Arborescence fluide en Glisser-Déposer (Drag & Drop natif HTML5)',
      '8 Modules Fondamentaux E-Commerce Réinventés (Bento Hero, Spotify Shelf...)',
      '7 Exclusivités Mondiales Nanasore (Note Vocale, Négociateur IA, Box sur-mesure...)',
      '4 Blueprints pré-assemblés en 1 clic & Déclenchement 0ms du Tunnel 12 Blocs'
    ],
    isAvailable: true,
    component: ThemeBlankCustom
  },
  {
    id: 'theme-livestream-pro',
    name: 'Studio Live & Webinaire Pro',
    subtitle: 'Ventes Flash en Direct, Multistreaming Réseaux Sociaux & Masterclass',
    description: 'Conçu pour la Vente Flash en Direct (Live Shopping), le Multistreaming sur les réseaux sociaux et les Webinaires Haut de Gamme. Hybride ultra-moderne entre Apple Keynote, Twitch et TikTok Shop. Design System Cinema Dark & Glassmorphism, Scène Live 70/30, Mini-Player PiP au scroll, Drop Zone Ventes Flash, Fiche Produit High-Ticket avec Stack de Valeur et Tunnel Dépliable 1-clic sans interruption vidéo.',
    badge: 'NOUVEAU • LIVE COMMERCE',
    version: '1.0.0',
    previewMockup: 'livestream-pro',
    features: [
      'Design System "Cinema Dark & Glassmorphism" (#090A0F & Verre Dépoli)',
      'Header Broadcast 75px avec badge animé pulsant ● LIVE STUDIO',
      'Indicateurs Multistreaming (Facebook, TikTok, YouTube, Instagram) & 1,420 spectateurs',
      'Scène Live 70/30 avec HUD Offre Épinglée & Activation Sonore 1-clic',
      'Chat en Direct avec Preuves Sociales Dorées, Réactions CSS & Tunnel Dépliable sans coupure',
      'Mini-Player Picture-in-Picture flottant au scroll & sticky mobile avec continuité vidéo 100%',
      'Drop Zone Ventes Flash avec Barre d\'urgence & Chrono HEURES : MINS : SECS',
      'Fiche Produit High-Ticket avec Stack de Valeur décomposée & Support WhatsApp direct',
      'Sessions Masterclass & Replays VIP (Intervenants, 3 Clés & Accès Tunnel direct)'
    ],
    isAvailable: true,
    component: ThemeLiveStreamPro
  },
  {
    id: 'theme-beauty-emerald',
    name: 'Émeraude Prestige (Beauté & Soins)',
    subtitle: 'Cosmétiques, Skincare & Parfumerie Haute Couture',
    description: 'Conçu pour les boutiques de Cosmétiques, Soins de la peau (Skincare), Parfumerie et Santé/Bien-être. Direction artistique exclusive "Émeraude Botanique & Or Champagne", trio typographique Bodoni Moda, Syne et Outfit, Header à micro-badges, Fiche Produit avec Loupe Zoom & Boosters, Avis Immersifs et Footer Marbre Noir & Or.',
    badge: 'Nouveau',
    version: '1.0.0',
    previewMockup: 'beauty-emerald',
    features: [
      'Palette Signature Vert Émeraude Impérial (#0F4C3A) & Or Champagne (#C59B27)',
      'Trio Typographique Haute Couture (Bodoni Moda 600, Syne 800, Outfit)',
      'Header 85px à micro-badges flottants [NEW], [SALE], [HOT]',
      'Fiche Produit (PDP) Loupe Zoom, Jauge d\'Urgence & 3 Boosters de Vente',
      'Carrousel d\'Avis Immersifs 50/50, Live Sales Popup & Footer Marbre Noir'
    ],
    isAvailable: true,
    component: ThemeBeautyEmerald
  },
  {
    id: 'theme-electro-orange',
    name: 'Electro Orange (Grand Commerce)',
    subtitle: 'Propre Marketplace High-Tech, Électronique & Grandes Enseignes',
    description: 'Réservé aux grandes boîtes de commerce, magasins high-tech et catalogues multi-rayons. Header 3 niveaux, Mega-Menu 270px, Fiche Produit PDP complète avec Pack Bundle Accessoires, Page Catalogue avec filtres latéraux et Footer multi-niveaux.',
    badge: 'GRAND COMMERCE • MARKETPLACE',
    version: '1.2.0',
    previewMockup: 'electro-orange',
    features: [
      'Conçu pour les grandes enseignes & catalogues multi-rayons',
      'Header 3 niveaux + Mega-Menu de catégories complet',
      'Vente groupée "Bundle Accessoires" avec recalcul dynamique du total',
      'Page Catalogue avec filtres latéraux 270px & carrousel Recommandés',
      'Footer complet avec marques, mini-listes & bandeau newsletter'
    ],
    isAvailable: true,
    component: ThemeElectroOrange
  },
  {
    id: 'theme-default',
    name: 'Standard Élite',
    subtitle: 'Vitrine Complète & Rayons Défilants',
    description: 'La structure standard tout-en-un avec carrousel héroïque, bandeau d\'annonces défilant (ticker), rayon nouveautés sous le pouce et grille produits multi-colonnes responsive.',
    badge: 'Standard',
    version: '1.0.0',
    previewMockup: 'default',
    features: [
      'Carrousel d\'affiches héroïques (Snap-X)',
      'Bandeau d\'urgence & paiement défilant',
      'Rayon Nouveautés sous le pouce (double rangée)',
      'Grille adaptative 2 à 4 colonnes',
      'Cartes de réassurance & preuves de confiance'
    ],
    isAvailable: true,
    component: ThemeDefault
  },
  {
    id: 'theme-mega-store-pro',
    name: 'Mega-Store Pro (Propre Marketplace)',
    subtitle: 'Grand Commerce Haute Densité (Type Amazon / Jumia & Gros Catalogues)',
    description: 'Réservé aux grandes entreprises commerciales voulant leur propre mini-marketplace. Header 3 niveaux avec recherche par catégorie, navigation verticale avec Mega-Menu, Hero 70/30 et espace Ventes Flash.',
    badge: 'GRAND COMMERCE • MARKETPLACE',
    version: '1.0.0',
    previewMockup: 'mega-store-pro',
    features: [
      'Header à 3 niveaux (Top Bar, Search géante, Menu)',
      'Recherche avec sélecteur de catégorie interne',
      'Navigation latérale verticale avec Mega-Menu déroulant',
      'Hero asymétrique 70/30 avec bannières empilées',
      'Design System retail à bordures fines 1px'
    ],
    isAvailable: true,
    component: ThemeMegaStorePro
  },
  {
    id: 'theme-electro-tech',
    name: 'Premium Électronique Tech',
    subtitle: 'High-Tech, Gaming & Équipements',
    description: 'Design System contraint anti-erreur (style Apple/Samsung). Cartes ratio 4:3 avec fond #F9F9FB, badges orange pastel superposés, Hero 50/50 avec visuel 3D et fiche produit PDP complète.',
    badge: 'Nouveau',
    version: '1.0.0',
    previewMockup: 'electro-tech',
    features: [
      'Design System Anti-Erreur (format 4:3 & object-fit contain)',
      'Hero Header 50/50 avec dégradé radial et recherche',
      'Badges orange pastel superposés (Livraison 24h, Garantie)',
      'Fiche produit PDP avec galerie multi-angles et onglets',
      'Barre de réassurance universelle (Mobile Money & SAV)'
    ],
    isAvailable: true,
    component: ThemeElectroTech
  },
  {
    id: 'theme-digital-pro',
    name: 'Premium Digital Pro',
    subtitle: 'E-learning, E-books & Logiciels',
    description: 'Design System contraint anti-erreur (style Apple/Stripe). Cartes carrées 1:1 (format Facebook/Instagram Ads 1080x1080), titres bridés à 2 lignes, Hero 50/50 et tunnel de conversion 60/40 sans friction.',
    badge: 'Recommandé',
    version: '1.0.0',
    previewMockup: 'digital-pro',
    features: [
      'Design System Anti-Erreur (format carré 1:1 Facebook Ads)',
      'Hero Header 50/50 avec dégradé radial et recherche',
      'Cartes indestructibles avec visuel dominant à 60%',
      'Tunnel de vente 60/40 sans friction & achat Sebpay',
      'Barre de réassurance universelle (Mobile Money & WhatsApp)'
    ],
    isAvailable: true,
    component: ThemeDigitalPro
  },
  {
    id: 'theme-minimal',
    name: 'Minimaliste Studio',
    subtitle: 'Écrin Épuré & Focus Typographique',
    description: 'Une esthétique pure et aérée inspirée des boutiques de mode et de créateurs. Visuels grand format, espacements généreux et tunnel d\'achat direct sans friction.',
    badge: 'Prochainement',
    version: '1.0.0',
    previewMockup: 'minimal',
    features: [
      'Hero plein écran immersif avec typographie fine',
      'Grille épurée ultra-aérée avec focus visuel',
      'Fiches produits épurées avec ajout direct',
      'Navigation minimaliste fluide'
    ],
    isAvailable: true,
    // Prêt pour accueillir <ThemeMinimal /> dès les instructions du vendeur
    component: ThemeDefault
  },
  {
    id: 'theme-grid',
    name: 'Catalogue Grand Angle',
    subtitle: 'Grille Immersive Haute Densité',
    description: 'Inspiré des plus grandes marketplaces internationales (ASOS, Zara). Navigation fluide à facettes, fiches produits maximisées et filtres instantanés.',
    badge: 'Nouveau',
    version: '1.0.0',
    previewMockup: 'grid',
    features: [
      'Affichage haute densité pour catalogues volumineux',
      'Barre de filtres latérale et facettes rapides',
      'Badges promotionnels visuels impactants',
      'Aperçu rapide interactif'
    ],
    isAvailable: true,
    // Prêt pour accueillir <ThemeGrid /> dès les instructions du vendeur
    component: ThemeDefault
  }
];

export const normalizeThemeId = (themeId?: string | null): ThemeId => {
  if (!themeId) return DEFAULT_THEME_ID;
  const clean = themeId.trim().toLowerCase();

  const ALIAS_MAP: Record<string, ThemeId> = {
    'theme-minimal-royal': 'theme-minimal-royal',
    'minimal-royal': 'theme-minimal-royal',
    'boutique-directe': 'theme-minimal-royal',

    'theme-editorial-luxe': 'theme-editorial-luxe',
    'editorial-luxe': 'theme-editorial-luxe',
    'atelier-prestige': 'theme-editorial-luxe',

    'theme-agri-elevage': 'theme-agri-elevage',
    'agri-elevage': 'theme-agri-elevage',
    'agri': 'theme-agri-elevage',
    'elevage': 'theme-agri-elevage',
    'terre-recolte': 'theme-agri-elevage',
    'ferme': 'theme-agri-elevage',

    'theme-academy-cinema': 'theme-academy-cinema',
    'academy-cinema': 'theme-academy-cinema',
    'cinema': 'theme-academy-cinema',
    'masterclass': 'theme-academy-cinema',

    'theme-blank-custom': 'theme-blank-custom',
    'blank-custom': 'theme-blank-custom',
    'blank': 'theme-blank-custom',
    'architect': 'theme-blank-custom',
    'theme-architect': 'theme-blank-custom',

    'theme-livestream-pro': 'theme-livestream-pro',
    'livestream-pro': 'theme-livestream-pro',
    'livestream': 'theme-livestream-pro',
    'live': 'theme-livestream-pro',

    'theme-service-portfolio': 'theme-service-portfolio',
    'service-portfolio': 'theme-service-portfolio',
    'services': 'theme-service-portfolio',
    'portfolio': 'theme-service-portfolio',
    'prestataire': 'theme-service-portfolio',

    'theme-beauty-emerald': 'theme-beauty-emerald',
    'beauty-emerald': 'theme-beauty-emerald',
    'beauty': 'theme-beauty-emerald',
    'emeraude': 'theme-beauty-emerald',

    'theme-electro-orange': 'theme-electro-orange',
    'electro-orange': 'theme-electro-orange',
    'orange': 'theme-electro-orange',

    'theme-mega-store-pro': 'theme-mega-store-pro',
    'theme-megastore-pro': 'theme-mega-store-pro',
    'mega-store-pro': 'theme-mega-store-pro',
    'megastore-pro': 'theme-mega-store-pro',
    'mega-store': 'theme-mega-store-pro',
    'megastore': 'theme-mega-store-pro',

    'theme-electro-tech': 'theme-electro-tech',
    'electro-tech': 'theme-electro-tech',
    'tech': 'theme-electro-tech',

    'theme-digital-pro': 'theme-digital-pro',
    'digital-pro': 'theme-digital-pro',
    'digital': 'theme-digital-pro',

    'theme-default': 'theme-default',
    'theme-standard-elite': 'theme-default',
    'standard-elite': 'theme-default',
    'default': 'theme-default',
    'standard': 'theme-default',

    'theme-minimal': 'theme-minimal',
    'minimal': 'theme-minimal',

    'theme-grid': 'theme-grid',
    'grid': 'theme-grid'
  };

  if (ALIAS_MAP[clean]) return ALIAS_MAP[clean];
  const found = AVAILABLE_THEMES.find(t => t.id.toLowerCase() === clean);
  if (found) return found.id;
  return DEFAULT_THEME_ID;
};

export const isValidTheme = (themeId?: string | null): boolean => {
  if (!themeId) return false;
  const normalized = normalizeThemeId(themeId);
  return AVAILABLE_THEMES.some(t => t.id === normalized);
};

export const getThemeDefinition = (themeId?: string): ThemeDefinition => {
  const normalizedId = normalizeThemeId(themeId);
  const found = AVAILABLE_THEMES.find(t => t.id === normalizedId);
  if (found) return found;
  const def = AVAILABLE_THEMES.find(t => t.id === DEFAULT_THEME_ID);
  return def || AVAILABLE_THEMES[0];
};

/**
 * Cartographie des licences contextuelles pour les thèmes Nanasore
 */
export const THEMES_BY_PRICING_MODEL = {
  pay_per_use: ['theme-default', 'theme-electro-tech', 'theme-agri-elevage'],
  free: ['theme-default', 'theme-electro-tech', 'theme-agri-elevage'],
  commission: ['theme-digital-pro', 'theme-livestream-pro', 'theme-service-portfolio'],
  subscription_training: ['theme-digital-pro', 'theme-livestream-pro', 'theme-service-portfolio'],
  subscription_caisse_vitrine: [
    'theme-default',
    'theme-agri-elevage',
    'theme-electro-tech',
    'theme-electro-orange',
    'theme-beauty-emerald',
    'theme-mega-store-pro',
    'theme-blank-custom',
    'theme-livestream-pro',
    'theme-service-portfolio'
  ],
  subscription_all: [
    'theme-default',
    'theme-agri-elevage',
    'theme-digital-pro',
    'theme-livestream-pro',
    'theme-service-portfolio',
    'theme-electro-tech',
    'theme-electro-orange',
    'theme-beauty-emerald',
    'theme-mega-store-pro',
    'theme-blank-custom'
  ]
} as const;

export const isThemeAllowedByLicense = (
  themeId: string,
  enabledThemes?: string[] | null
): boolean => {
  const normalized = normalizeThemeId(themeId);
  if (!enabledThemes || enabledThemes.length === 0) {
    return normalized === 'theme-default';
  }
  return enabledThemes.includes(normalized);
};



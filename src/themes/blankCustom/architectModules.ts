import { 
  CustomSectionType, 
  CustomSectionInstance, 
  HeaderStyleType, 
  FooterStyleType,
  SectionChildBlock,
  SectionChildBlockType
} from '../../types';

// Définition exhaustive des Modules Architect OS (En-têtes, Fondamentaux, Exclusivités & Pieds de Page)
export interface ModuleDefinition {
  id?: string;
  type: CustomSectionType;
  category: 'header' | 'footer' | 'fundamental' | 'nanasore_original';
  title: string;
  badge: string;
  icon: string;
  desc: string;
  defaultTitle: string;
  defaultSubtitle?: string;
  defaultSettings: Record<string, any>;
}

// Définition des 9 En-Têtes Premium Nanasore (6 Standards + 3 Ultra-Premium)
export const HEADER_STYLES_LIST: { id: HeaderStyleType; title: string; badge: string; icon: string; desc: string }[] = [
  { id: 'mega_hub_marketplace', title: '🏪 Mega-Hub Marketplace', badge: 'Marketplace Pro', icon: '🏪', desc: 'Style You&Me Shop : Ruban défilant, Sélecteur de ville, Hotline WhatsApp & Mega-menu' },
  { id: 'editorial_glowing_luxe', title: '💎 Editorial Glowing Luxe', badge: 'Beauté & Santé', icon: '💎', desc: 'Design épuré haut de gamme, navigation centrée, loupe et univers cosmétique' },
  { id: 'stories_rings_viral', title: '📱 Stories Rings Viral', badge: 'TikTok & Insta', icon: '📱', desc: 'Pastilles et anneaux de stories cliquables animés façon réseaux sociaux' },
  { id: 'dynamic_island_glass', title: '🍏 Dynamic Island Glass', badge: 'Apple Minimal', icon: '🍏', desc: 'Pilule flottante ultra-moderne, effet verre dépoli et transitions fluides' },
  { id: 'live_radar_vocal', title: '🎙️ Live Radar & Note Vocale', badge: 'Direct & Vocal', icon: '🎙️', desc: 'Pulsation radar en direct et déclencheur audio instantané' },
  { id: 'smart_reward_bar', title: '🎁 Smart Reward Bar', badge: 'Conversion Pure', icon: '🎁', desc: 'Jauge de cadeaux et paliers de livraison offerte pour maximiser le panier moyen' },
  { id: 'aurora_luxury_concierge', title: '👑 Aurora Luxury Concierge', badge: 'Ultra-Premium VIP', icon: '👑', desc: 'Glassmorphism Noir & Or, conciergerie WhatsApp 1-clic, ticker VIP et recherche instantanée' },
  { id: 'cyber_command_omni', title: '⚡ Cyber Command Omnibar', badge: 'Ultra-Premium ⌘K', icon: '⚡', desc: 'Barre de commande style Linear/Stripe avec raccourci ⌘K, statut stock live et panier néon' },
  { id: 'neo_african_prestige', title: '🌍 Neo-African Prestige', badge: 'Ultra-Premium Afrique', icon: '🌍', desc: 'En-tête identitaire avec badges Wave / Orange Money / MTN, livraison express locale et multi-devises' },
];

// Définition des 3 Footers Premium Nanasore
export const FOOTER_STYLES_LIST: { id: FooterStyleType; title: string; badge: string; icon: string; desc: string }[] = [
  { id: 'bento_map_trust_footer', title: '🗺️ Bento Map & Trust Hub', badge: 'Apple / Linear', icon: '🗺️', desc: 'Architecture en cartes Bento, E-mailing VIP Bleu & Blanc, Mini-Map interactive avec zoom et réassurance' },
  { id: 'editorial_prestige_footer', title: '🏛️ Éditorial Prestige & Brand Story', badge: 'Luxe & Storytelling', icon: '🏛️', desc: 'Pied de page éditorial épuré, histoire du fondateur, signatures et garanties d\'authenticité' },
  { id: 'conversion_command_footer', title: '⚡ Conversion Command & Fast Dock', badge: 'Ultra-Conversion', icon: '⚡', desc: 'Dock flottant de conversion, commande en 1 clic, réassurance express et assistance WhatsApp' },
];

export const HEADER_ARCHITECT_MODULES: ModuleDefinition[] = HEADER_STYLES_LIST.map((h) => ({
  id: `hdr_${h.id}`,
  type: 'header_block',
  category: 'header',
  title: h.title,
  badge: `EN-TÊTE • ${h.badge}`,
  icon: h.icon,
  desc: h.desc,
  defaultTitle: h.title,
  defaultSubtitle: h.badge,
  defaultSettings: { headerStyle: h.id },
}));

export const FOOTER_ARCHITECT_MODULES: ModuleDefinition[] = FOOTER_STYLES_LIST.map((f) => ({
  id: `ftr_${f.id}`,
  type: 'footer_block',
  category: 'footer',
  title: f.title,
  badge: `PIED DE PAGE • ${f.badge}`,
  icon: f.icon,
  desc: f.desc,
  defaultTitle: f.title,
  defaultSubtitle: f.badge,
  defaultSettings: { footerStyle: f.id },
}));

export const ARCHITECT_MODULES: ModuleDefinition[] = [
  ...HEADER_ARCHITECT_MODULES,
  ...FOOTER_ARCHITECT_MODULES,
  // 1. Les 8 Modules Fondamentaux E-Commerce Réinventés (Partie 5B)
  {
    type: 'bento_hero',
    category: 'fundamental',
    title: 'Bento Grid Hero (Apple Style)',
    badge: 'ACCUEIL • CONVERSION',
    icon: '🍱',
    desc: 'Grand bloc asymétrique bento avec produit phare dominant, micro-badges réactifs et CTA direct vers le tunnel à 12 blocs.',
    defaultTitle: 'La Révolution de Votre Quotidien',
    defaultSubtitle: 'ÉDITION LIMITÉE • DISPONIBLE EN 24H',
    defaultSettings: {
      layout: 'bento_asymmetric',
      ctaText: 'Commander maintenant',
      priceHighlight: 'À partir de 15 000 FCFA'
    }
  },
  {
    type: 'spotify_shelf',
    category: 'fundamental',
    title: 'Rail Produits "Hits Spotify"',
    badge: 'PLAYLIST SOUS LE POUCE',
    icon: '🎧',
    desc: 'Carrousel horizontal ultra-fluide façon playlist musicale avec défilement tactile fluide et boutons de commande rapide.',
    defaultTitle: '🎧 Les Hits de la Semaine',
    defaultSubtitle: 'Nos meilleures ventes sous le pouce façon playlist Spotify',
    defaultSettings: {
      category: 'Tous les produits',
      showPlayPill: true
    }
  },
  {
    type: 'smart_masonry_grid',
    category: 'fundamental',
    title: 'Grille Catalogue Intelligente',
    badge: 'CATALOGUE FLUIDE',
    icon: '📦',
    desc: 'Grille 2, 3 ou 4 colonnes auto-adaptative avec barre de recherche instantanée et filtres par catégories sans rechargement.',
    defaultTitle: '📦 Tout Notre Catalogue',
    defaultSubtitle: 'Parcourez l\'ensemble de nos pépites et commandez en 1 clic',
    defaultSettings: {
      columns: 3,
      showSearch: true,
      showCategories: true
    }
  },
  {
    type: 'glowing_cosmetics_grid',
    category: 'fundamental',
    title: '🌿 Grille Cosmétique & Santé (Vue Large Glowing)',
    badge: 'SANTÉ & BEAUTÉ',
    icon: '🌿',
    desc: 'Grille 4 colonnes épurée style Vitrine Éditoriale Glowing avec permutation d\'image au survol, 4 boutons ronds flottants avec tooltips et grande vue produit.',
    defaultTitle: 'Our Featured Products',
    defaultSubtitle: 'Get the skin you want to feel',
    defaultSettings: {
      columns: 4,
      showBadges: true,
      category: 'Tous les produits',
      showColorSwatches: true
    }
  },
  {
    type: 'digital_square_grid',
    category: 'fundamental',
    title: '🎓 Grille Produits Numériques, Formations & Webinaires (1080×1080 + Vue Vidéo)',
    badge: 'DIGITAL & FORMATIONS',
    icon: '🎓',
    desc: 'Affiches carrées 1080×1080, badge bleu & blanc, aperçu vidéo, double carrousel infini et grande vue arrière avec compte à rebours et lecteur vidéo immersif.',
    defaultTitle: 'Nos Formations & Programmes Exclusifs',
    defaultSubtitle: 'Accédez instantanément à nos masterclasses, lives et e-books certifiés',
    defaultSettings: {
      columns: 3,
      countdownHours: 24,
      countdownTitle: '⏳ Offre & Accès Prioritaire expirent dans :',
      enableCounterCarousel: true,
      carouselRowsCount: 2,
      carouselSpeed: 'normal'
    }
  },
  {
    type: 'omni_live_studio',
    category: 'fundamental',
    title: '🔴 Studio Live Multi-Streaming, Webinaire, Quiz, Devoir PDF & Coaching 1-to-1',
    badge: 'LIVE OS & CLASSE',
    icon: '🔴',
    desc: 'Lecteur Caméléon (16:9 / 9:16 / 1:1), WebRTC ou YouTube/FB/TikTok, Chat élèves, Quiz en direct, devoirs & PDF et Coaching 1-to-1.',
    defaultTitle: '🔴 Session en Direct : Live Shopping & Masterclass',
    defaultSubtitle: 'Suivez le direct et profitez des offres exclusives en temps réel sans interruption',
    defaultSettings: {
      sessionMode: 'live_shopping',
      aspectRatio: '16:9',
      streamUrl: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
      countdownTitle: '⏳ Tarif Flash du Direct garanti pendant :'
    }
  },
  {
    type: 'flash_deal_vault',
    category: 'fundamental',
    title: 'Coffre-Fort Offre Flash & Chrono',
    badge: 'URGENCE & CHRONO',
    icon: '⚡',
    desc: 'Met en vedette 1 produit avec un compte à rebours dynamique en direct, une jauge de stock brûlante et 3 arguments de réassurance.',
    defaultTitle: '⚡ Vente Flash Exclusive du Jour',
    defaultSubtitle: 'Stock ultra-limité : Tarif garanti jusqu\'à épuisement',
    defaultSettings: {
      countdownHours: 12,
      stockLeft: 7
    }
  },
  {
    type: 'video_story_carousel',
    category: 'fundamental',
    title: 'Carrousel Vidéos Reels / TikTok',
    badge: 'FORMAT 9:16 UGC',
    icon: '🎬',
    desc: '3 vidéos verticales immersives avec lecture automatique et bouton d\'achat instantané directement sous la vidéo.',
    defaultTitle: '🎬 Démonstrations & Routines Vidéo',
    defaultSubtitle: 'Regardez nos produits en action avant de passer commande',
    defaultSettings: {
      mode: 'vertical_trio'
    }
  },
  {
    type: 'parallax_brand_story',
    category: 'fundamental',
    title: 'Histoire de Marque & Chiffres Clés',
    badge: 'BRAND STORY',
    icon: '📖',
    desc: 'Racontez l\'origine de votre boutique, valorisez votre savoir-faire et affichez vos chiffres de satisfaction client.',
    defaultTitle: 'Notre Histoire & Nos Valeurs',
    defaultSubtitle: 'L\'AUTHENTICITÉ & LA PASSION DU SERVICE',
    defaultSettings: {
      imagePosition: 'right'
    }
  },
  {
    type: 'interactive_trust_bar',
    category: 'fundamental',
    title: 'Barre de Réassurance 4 Piliers',
    badge: 'GARANTIES CLIENTES',
    icon: '🛡️',
    desc: 'Les 4 piliers indispensables pour rassurer l\'acheteur : Livraison 24h, Paiement Mobile Money à la réception, WhatsApp 24/7 et Garantie.',
    defaultTitle: 'Pourquoi Commander Chez Nous ?',
    defaultSubtitle: 'Votre satisfaction garantie à 100%',
    defaultSettings: {}
  },
  {
    type: 'smart_faq_concierge',
    category: 'fundamental',
    title: 'FAQ Concierge Interactive',
    badge: 'LEVÉE DES FREINS',
    icon: '❓',
    desc: '4 à 5 questions/réponses dépliables pour lever les dernières objections avant même l\'ouverture du tunnel.',
    defaultTitle: 'Questions Fréquentes',
    defaultSubtitle: 'Tout ce que vous devez savoir avant de passer commande',
    defaultSettings: {}
  },

  // 2. Les 7 Modules Exclusifs au Monde "Nanasore Originals" (Partie 5C)
  {
    type: 'voice_note_pitch',
    category: 'nanasore_original',
    title: 'Note Vocale Vendeur (Style WhatsApp)',
    badge: 'EXCLUSIVITÉ MONDIALE',
    icon: '🎙️',
    desc: 'Un lecteur de message vocal authentique avec onde sonore pulsante pour créer un lien humain ultra-puissant et rassurer en 15 secondes.',
    defaultTitle: '🎙️ Écoutez le message personnel du fondateur',
    defaultSubtitle: 'Une minute pour tout vous expliquer en toute transparence',
    defaultSettings: {
      durationSeconds: 38,
      audioUrl: ''
    }
  },
  {
    type: 'interactive_bundle_lab',
    category: 'nanasore_original',
    title: 'Laboratoire de Packs & Cross-Sell',
    badge: 'BOOSTER PANIER MOYEN',
    icon: '🧪',
    desc: 'Calculateur interactif où le client coche 2 ou 3 articles et voit sa remise immédiate grimper en temps réel.',
    defaultTitle: '🧪 Composez Votre Pack & Économisez',
    defaultSubtitle: 'Cochez 2 articles pour -10%, 3 articles pour -20% immédiats',
    defaultSettings: {
      discountTier1: 10,
      discountTier2: 20
    }
  },
  {
    type: 'live_haggle_offer',
    category: 'nanasore_original',
    title: 'Négociateur Éclair IA / Flash',
    badge: 'CONVERSION IMMÉDIATE',
    icon: '🤝',
    desc: 'Un bouton interactif permettant au client de faire une proposition de prix acceptée automatiquement selon vos marges configurées.',
    defaultTitle: '🤝 Négocier une Offre Spéciale en Direct',
    defaultSubtitle: 'Entrez votre code postal ou faites une offre pour débloquer un cadeau',
    defaultSettings: {
      minDiscount: 5,
      maxDiscount: 15
    }
  },
  {
    type: 'product_finder_quiz',
    category: 'nanasore_original',
    title: 'Quiz Diagnostic Express en 3 Clics',
    badge: 'RECOMMANDATION SUR-MESURE',
    icon: '🎯',
    desc: 'Un questionnaire visuel interactif en 3 étapes qui oriente automatiquement le visiteur vers le produit idéal pour lui.',
    defaultTitle: '🎯 Quel Produit Est Fait Pour Vous ?',
    defaultSubtitle: 'Répondez à 3 questions rapides pour trouver la formule parfaite',
    defaultSettings: {
      stepCount: 3
    }
  },
  {
    type: 'before_after_slider',
    category: 'nanasore_original',
    title: 'Curseur Visuel Avant / Après',
    badge: 'PREUVE VISUELLE',
    icon: '💎',
    desc: 'Un comparateur interactif à glissière montrant la transformation ou l\'efficacité du produit avec une précision chirurgicale.',
    defaultTitle: 'Les Résultats en Images',
    defaultSubtitle: 'Faites glisser le curseur pour observer la transformation',
    defaultSettings: {
      beforeLabel: 'Avant utilisation',
      afterLabel: 'Après 14 jours'
    }
  },
  {
    type: 'social_wall_whatsapp',
    category: 'nanasore_original',
    title: 'Mur de Preuves Sociales WhatsApp',
    badge: 'CONFIANCE AFRICAINE',
    icon: '💬',
    desc: 'Affichage authentique de captures d\'écran de retours clients WhatsApp et avis vérifiés avec pastilles vertes.',
    defaultTitle: '💬 Ce Que Disent Nos Clients sur WhatsApp',
    defaultSubtitle: 'Des centaines de messages reçus chaque semaine partout en Afrique de l\'Ouest',
    defaultSettings: {
      displayCount: 6
    }
  },
  {
    type: 'vip_mystery_scratch',
    category: 'nanasore_original',
    title: 'Carte à Gratter VIP & Cadeau Surprise',
    badge: 'GAMIFICATION VIRALE',
    icon: '🎟️',
    desc: 'Une carte virtuelle à gratter avec le doigt ou la souris qui débloque une remise secrète ou un cadeau pour commander immédiatement.',
    defaultTitle: '🎟️ Grattez Votre Cadeau Mystère',
    defaultSubtitle: 'Passez votre doigt pour révéler votre surprise du jour',
    defaultSettings: {
      rewardText: '🎁 Livraison Express Offerte aujourd\'hui !'
    }
  }
];

// Template recommandé de départ en 1 clic
export const ARCHITECT_RECOMMENDED_SECTIONS: CustomSectionInstance[] = [
  {
    id: 'sec_bento_hero_default',
    type: 'bento_hero',
    title: 'La Révolution de Votre Quotidien',
    subtitle: 'ÉDITION LIMITÉE • DISPONIBLE EN 24H',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: {
      ctaText: 'Commander maintenant',
      priceHighlight: 'À partir de 15.000 FCFA'
    }
  },
  {
    id: 'sec_spotify_shelf_default',
    type: 'spotify_shelf',
    title: '🎧 Les Hits de la Semaine',
    subtitle: 'Nos meilleures ventes sous le pouce façon playlist Spotify',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: {
      category: 'Tous les produits'
    }
  },
  {
    id: 'sec_flash_deal_default',
    type: 'flash_deal_vault',
    title: '⚡ Vente Flash Exclusive du Jour',
    subtitle: 'Stock ultra-limité : Tarif garanti jusqu\'à épuisement',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'surface',
    settings: {
      countdownHours: 12,
      stockLeft: 7
    }
  },
  {
    id: 'sec_grid_default',
    type: 'smart_masonry_grid',
    title: '📦 Tout Notre Catalogue',
    subtitle: 'Parcourez l\'ensemble de nos pépites et commandez en 1 clic',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: {
      columns: 3,
      showSearch: true,
      showCategories: true
    }
  },
  {
    id: 'sec_trust_default',
    type: 'interactive_trust_bar',
    title: 'Pourquoi Commander Chez Nous ?',
    subtitle: 'Votre satisfaction garantie à 100%',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'surface',
    settings: {}
  },
  {
    id: 'sec_faq_default',
    type: 'smart_faq_concierge',
    title: 'Questions Fréquentes',
    subtitle: 'Tout ce que vous devez savoir avant de passer commande',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: {}
  }
];

export const RECOMMENDED_DEFAULT_SECTIONS = ARCHITECT_RECOMMENDED_SECTIONS;

export const AVAILABLE_PDP_CHILD_BLOCKS: Array<{
  type: SectionChildBlockType;
  title: string;
  icon: string;
  desc: string;
  defaultSettings?: Record<string, any>;
}> = [
  { type: 'pdp_rating', title: 'Note & Avis Étoiles', icon: '⭐', desc: 'Affiche la note moyenne et le nombre d\'avis vérifiés' },
  { type: 'pdp_title', title: 'Titre du Produit', icon: '🏷️', desc: 'Grand titre H1 du produit' },
  { type: 'pdp_price', title: 'Prix & Remise', icon: '💰', desc: 'Prix dynamique (synchronisé avec la variante) et ancien prix barré' },
  { type: 'pdp_short_desc', title: 'Accroche Courte', icon: '📝', desc: 'Description courte persuasive sous le titre ou le prix' },
  { type: 'pdp_variants', title: 'Variantes (Prix/Stock/Photo)', icon: '🎨', desc: 'Sélecteur de variantes, couleurs et tailles' },
  { type: 'pdp_stock_urgency', title: 'Jauge de Stock & Urgence', icon: '🔥', desc: 'Indique les unités restantes en stock réel' },
  { type: 'pdp_buy_buttons', title: 'Quantité & Boutons d\'Achat', icon: '🛒', desc: 'Boutons Commander, Ajouter au panier et WhatsApp' },
  { type: 'pdp_vendor_audio', title: 'Note Vocale Vendeur (Audio)', icon: '🎙️', desc: 'Lecteur audio bleuâtre style WhatsApp personnalisable', defaultSettings: { label: "Écoutez l'audio", audioUrl: '' } },
  { type: 'pdp_trust_badges', title: 'Garanties & Livraison', icon: '🛡️', desc: 'Piliers de confiance (Livraison, Mobile Money, Authenticité)' },
  { type: 'pdp_rich_description', title: 'Description Détaillée', icon: '📄', desc: 'Description longue complète du produit' },
  { type: 'custom_text', title: 'Texte / Promo Libre', icon: '✍️', desc: 'Bloc texte ou bannière d\'information personnalisée', defaultSettings: { text: 'Livraison offerte dès 2 articles achetés !' } },
  { type: 'custom_divider', title: 'Séparateur Visuel', icon: '➖', desc: 'Ligne de séparation épurée entre deux blocs' }
];

export const DEFAULT_PDP_CHILD_BLOCKS: SectionChildBlock[] = [
  { id: 'blk_pdp_rating', type: 'pdp_rating', title: 'Note & Avis Étoiles', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_title', type: 'pdp_title', title: 'Titre du Produit', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_price', type: 'pdp_price', title: 'Prix & Remise', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_short', type: 'pdp_short_desc', title: 'Accroche Courte', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_variants', type: 'pdp_variants', title: 'Variantes (Prix/Stock/Photo)', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_stock', type: 'pdp_stock_urgency', title: 'Jauge de Stock & Urgence', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_cta', type: 'pdp_buy_buttons', title: 'Quantité & Boutons d\'Achat', visible: true, visibility: 'all', settings: { ctaLabel: 'Commander Maintenant' } },
  { id: 'blk_pdp_trust', type: 'pdp_trust_badges', title: 'Garanties & Livraison', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_pdp_rich', type: 'pdp_rich_description', title: 'Description Détaillée', visible: true, visibility: 'all', settings: {} }
];

export const DEFAULT_PRODUCT_TEMPLATE_SECTIONS: CustomSectionInstance[] = [
  {
    id: 'sec_pdp_main_default',
    type: 'pdp_main_showcase',
    title: 'Fiche Produit Modulaire (Sous-Blocs)',
    subtitle: 'Galerie & Colonne d\'Achat Réorganisable',
    visible: true,
    spacingTop: 'sm',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: { galleryAspect: 'square' },
    blocks: DEFAULT_PDP_CHILD_BLOCKS
  },
  {
    id: 'sec_pdp_faq_default',
    type: 'smart_faq_concierge',
    title: 'Questions Fréquentes sur ce Produit',
    subtitle: 'Réponses rapides avant commande',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'surface',
    settings: {}
  },
  {
    id: 'sec_pdp_related_default',
    type: 'smart_masonry_grid',
    title: 'Vous aimerez aussi',
    subtitle: 'Articles complémentaires de la boutique',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: { columns: 4, showSearch: false, showCategories: false }
  }
];

export const DEFAULT_COLLECTION_TEMPLATE_SECTIONS: CustomSectionInstance[] = [
  {
    id: 'sec_col_grid_default',
    type: 'smart_masonry_grid',
    title: 'Catalogue de la Collection',
    subtitle: 'Filtrez et commandez en 1 clic',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: { columns: 4, showSearch: true, showCategories: true }
  },
  {
    id: 'sec_col_trust_default',
    type: 'interactive_trust_bar',
    title: 'Garanties Boutique',
    subtitle: 'Paiement sécurisé & livraison rapide',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'surface',
    settings: {}
  }
];

export const AVAILABLE_HERO_CHILD_BLOCKS: Array<{
  type: SectionChildBlockType;
  title: string;
  icon: string;
  desc: string;
  defaultSettings?: Record<string, any>;
}> = [
  { type: 'hero_badge', title: 'Badge Hero Animé', icon: '🔥', desc: 'Badge promotionnel en haut du Hero' },
  { type: 'hero_heading', title: 'Grand Titre H1', icon: '🏷️', desc: 'Titre principal de la bannière Hero' },
  { type: 'hero_subheading', title: 'Texte d\'Accroche', icon: '📝', desc: 'Description courte sous le titre' },
  { type: 'hero_cta', title: 'Bouton d\'Action (CTA)', icon: '🚀', desc: 'Bouton principal Commander / Découvrir' },
  { type: 'hero_price_pill', title: 'Pastille Prix / Offre', icon: '💰', desc: 'Badge tarifaire à côté du bouton' },
  { type: 'custom_text', title: 'Texte / Info Libre', icon: '✍️', desc: 'Message promotionnel supplémentaire', defaultSettings: { text: 'Livraison express disponible aujourd\'hui' } },
  { type: 'custom_divider', title: 'Séparateur Visuel', icon: '➖', desc: 'Ligne de séparation épurée' }
];

export const DEFAULT_HERO_CHILD_BLOCKS: SectionChildBlock[] = [
  { id: 'blk_hero_heading', type: 'hero_heading', title: 'Grand Titre H1', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_hero_sub', type: 'hero_subheading', title: 'Texte d\'Accroche', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_hero_cta', type: 'hero_cta', title: 'Bouton d\'Action (CTA)', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_hero_price', type: 'hero_price_pill', title: 'Pastille Prix / Offre', visible: true, visibility: 'all', settings: {} }
];

export const AVAILABLE_CART_CHILD_BLOCKS: Array<{
  type: SectionChildBlockType;
  title: string;
  icon: string;
  desc: string;
  defaultSettings?: Record<string, any>;
}> = [
  { type: 'cart_items_list', title: 'Liste des Articles du Panier', icon: '🛍️', desc: 'Articles, quantités (+/-) et sous-total en direct' },
  { type: 'cart_promo_note', title: 'Bandeau Livraison / Promo', icon: '🎁', desc: 'Message incitatif (ex: Livraison offerte)', defaultSettings: { text: '🚚 Livraison express 24h • Paiement à la réception ou Mobile Money' } },
  { type: 'cart_checkout_cta', title: 'Bouton Valider la Commande', icon: '✅', desc: 'Bouton principal vers la caisse', defaultSettings: { ctaLabel: 'Valider ma Commande' } },
  { type: 'cart_trust_badges', title: 'Garanties Panier', icon: '🛡️', desc: 'Icônes de réassurance sous le panier' },
  { type: 'custom_text', title: 'Texte Libre', icon: '✍️', desc: 'Information personnalisée', defaultSettings: { text: 'Besoin d\'aide ? Assistance WhatsApp 7j/7.' } },
  { type: 'custom_divider', title: 'Séparateur Visuel', icon: '➖', desc: 'Ligne de séparation' }
];

export const DEFAULT_CART_CHILD_BLOCKS: SectionChildBlock[] = [
  { id: 'blk_cart_promo', type: 'cart_promo_note', title: 'Bandeau Livraison / Promo', visible: true, visibility: 'all', settings: { text: '🚚 Livraison express 24h • Paiement à la réception ou Mobile Money' } },
  { id: 'blk_cart_items', type: 'cart_items_list', title: 'Liste des Articles du Panier', visible: true, visibility: 'all', settings: {} },
  { id: 'blk_cart_cta', type: 'cart_checkout_cta', title: 'Bouton Valider la Commande', visible: true, visibility: 'all', settings: { ctaLabel: 'Valider ma Commande' } },
  { id: 'blk_cart_trust', type: 'cart_trust_badges', title: 'Garanties Panier', visible: true, visibility: 'all', settings: {} }
];

export const DEFAULT_CART_TEMPLATE_SECTIONS: CustomSectionInstance[] = [
  {
    id: 'sec_cart_main_default',
    type: 'cart_main_showcase',
    title: 'Panier Modulaire (Sous-Blocs)',
    subtitle: 'Articles, Récapitulatif & Validation',
    visible: true,
    spacingTop: 'sm',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: {},
    blocks: DEFAULT_CART_CHILD_BLOCKS
  },
  {
    id: 'sec_cart_shelf_default',
    type: 'spotify_shelf',
    title: 'Complétez votre panier',
    subtitle: 'Ajouts rapides avant validation',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'default',
    settings: { category: 'Tous les produits', showPlayPill: true }
  },
  {
    id: 'sec_cart_trust_default',
    type: 'interactive_trust_bar',
    title: 'Paiement 100% Sécurisé',
    subtitle: 'Wave, Orange Money, MTN, Moov & Paiement à la livraison',
    visible: true,
    spacingTop: 'md',
    spacingBottom: 'md',
    backgroundStyle: 'surface',
    settings: {}
  }
];

export const AVAILABLE_GENERIC_CHILD_BLOCKS: Array<{
  type: SectionChildBlockType;
  title: string;
  icon: string;
  defaultSettings?: Record<string, any>;
}> = [
  { type: 'section_badge', title: 'Badge / Étiquette Haut', icon: '🏷️', defaultSettings: { text: 'EXCLUSIVITÉ' } },
  { type: 'section_heading', title: 'Titre du Module', icon: '🔤', defaultSettings: { text: '' } },
  { type: 'section_subheading', title: 'Sous-titre du Module', icon: '📝', defaultSettings: { text: '' } },
  { type: 'module_interactive_body', title: 'Corps Interactif du Module', icon: '⚡', defaultSettings: {} },
  { type: 'custom_cta', title: 'Bouton Action Personnalisé', icon: '🔘', defaultSettings: { ctaLabel: 'Profiter de l\'offre' } },
  { type: 'custom_audio_note', title: 'Note Vocale / Audio', icon: '🎙️', defaultSettings: { audioUrl: '' } },
  { type: 'custom_text', title: 'Bloc Texte / Note Libre', icon: '💬', defaultSettings: { text: '✅ Livraison express 24h • Paiement à la réception' } },
  { type: 'custom_divider', title: 'Séparateur Visuel', icon: '➖', defaultSettings: {} }
];

export const DEFAULT_GENERIC_CHILD_BLOCKS: SectionChildBlock[] = [
  { id: 'blk_mod_body', type: 'module_interactive_body', title: 'Corps Interactif du Module', visible: true, visibility: 'all', settings: {} }
];

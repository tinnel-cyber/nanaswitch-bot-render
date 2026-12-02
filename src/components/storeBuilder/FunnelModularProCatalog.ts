import {
  Target,
  Flame,
  Rocket,
  CreditCard,
  GraduationCap,
  Video,
  Share2,
  Sparkles,
  Clock,
  Award,
  ShieldCheck,
  Users,
  TrendingUp,
  Layers,
  MessageSquare,
  Globe,
  Smartphone,
  Mail,
  Activity,
  ShoppingBag,
  Radio,
  Image as ImageIcon,
  Sliders,
  CheckCircle2,
  Zap,
  Crown,
} from 'lucide-react';
import { DEFAULT_QUIZ_FUNNEL_DATA } from '../cro/QuizFunnelBlock';
import { DEFAULT_DYNAMIC_HEADING_DATA } from '../cro/DynamicHeadingBlock';
import { DEFAULT_SCROLLYTELLING_DATA } from '../cro/ScrollytellingBlock';

export const MODULAR_PRO_CATEGORIES = [
  { id: 'cro_pro', label: 'CRO & Conversion', icon: Target },
  { id: 'urgency_banners', label: 'Urgence & Bannières', icon: Flame },
  { id: 'hero_pro', label: 'Heros Pro', icon: Rocket },
  { id: 'africa_ecommerce', label: 'Paiement & CRM', icon: CreditCard },
  { id: 'nana_ecosystem', label: 'Écosystème NaNa', icon: GraduationCap },
  { id: 'media_embeds', label: 'Médias & Embeds', icon: Video },
  { id: 'social_share', label: 'Partage Social', icon: Share2 },
];

export const MODULAR_PRO_BLOCKS = [
  // ==========================================================================
  // 0. CONTENEUR FLEXBOX PRO (ELEMENTOR / WEBFLOW STYLE)
  // ==========================================================================
  {
    type: 'flex_container',
    category: 'sections',
    name: 'Conteneur Flexbox Pro',
    badge: 'Elementor / Webflow',
    description: 'Mise en page Flexbox avancée : direction, alignement, proportions libres, ordre mobile et sous-éléments.',
    icon: Layers,
    defaultData: {
      title: 'Section Flexbox Sur-Mesure',
      flexDirection: 'row',
      mobileFlexDirection: 'column',
      justifyContent: 'space-between',
      alignItems: 'stretch',
      flexWrap: 'wrap',
      gapPx: 16,
      flexItems: [
        {
          id: 'fx_1',
          title: 'Bloc Principal (60%)',
          text: 'Disposez vos contenus avec une précision Flexbox professionnelle : proportions libres, alignement vertical et ordre inversé sur mobile.',
          imageUrl: '',
          buttonText: 'Découvrir l’offre',
          basisPercent: '58%',
          flexGrow: 1,
          order: 1,
          mobileOrder: 2,
          alignSelf: 'auto',
          subPills: ['Responsive Auto', 'Ordre Mobile', 'Flex-Grow'],
        },
        {
          id: 'fx_2',
          title: 'Visuel / Carte (40%)',
          text: 'Passe automatiquement au-dessus sur mobile grâce à mobileOrder.',
          imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=700&q=80',
          buttonText: '',
          basisPercent: '38%',
          flexGrow: 1,
          order: 2,
          mobileOrder: 1,
          alignSelf: 'center',
          subPills: [],
        },
      ],
    },
  },
  // ==========================================================================
  // 1. CRO & CONVERSION AVANCÉE
  // ==========================================================================
  {
    type: 'scrollytelling',
    category: 'cro_pro',
    name: 'Scrollytelling Produit 3D',
    badge: 'Apple Style',
    description: 'Narration visuelle interactive étape par étape au défilement.',
    icon: Layers,
    defaultData: {
      ...DEFAULT_SCROLLYTELLING_DATA,
    },
  },
  {
    type: 'dynamic_heading',
    category: 'cro_pro',
    name: 'Titre Dynamique (URL)',
    badge: 'Personnalisation',
    description: 'Adapte automatiquement le titre selon ?city=, ?source= ou ?name=.',
    icon: Sparkles,
    defaultData: {
      ...DEFAULT_DYNAMIC_HEADING_DATA,
    },
  },
  {
    type: 'quiz_funnel',
    category: 'cro_pro',
    name: 'Quiz Micro-Engagement 2.0',
    badge: 'CRO +45%',
    description: 'Tunnel quiz interactif multi-étapes avec recommandation finale.',
    icon: Target,
    defaultData: {
      ...DEFAULT_QUIZ_FUNNEL_DATA,
    },
  },
  {
    type: 'multistep_form',
    category: 'cro_pro',
    name: 'Formulaire Multi-Étapes',
    badge: 'Pro Lead',
    description: 'Capture de leads progressive en 3 étapes avec barre de progression.',
    icon: MessageSquare,
    defaultData: {
      title: 'Qualifiez votre demande en 30 secondes',
      subtitle: 'Répondez à 3 questions rapides pour recevoir votre plan personnalisé.',
      ctaText: 'Recevoir mon plan gratuit',
      steps: [
        { label: 'Votre objectif principal', placeholder: 'Ex: Lancer ma boutique en ligne' },
        { label: 'Votre budget mensuel', placeholder: 'Ex: 50 000 - 200 000 FCFA' },
        { label: 'Votre WhatsApp ou Email', placeholder: '+225 07 00 00 00 00' },
      ],
    },
  },
  {
    type: 'evergreen_countdown',
    category: 'cro_pro',
    name: 'Evergreen Countdown',
    badge: 'Urgence Auto',
    description: 'Compte à rebours individuel persistant pour chaque nouveau visiteur.',
    icon: Clock,
    defaultData: {
      badge: 'OFFRE PERSONNALISÉE',
      title: 'Votre tarif préférentiel expire dans :',
      minutes: 45,
      ctaText: 'Verrouiller mon accès maintenant',
    },
  },
  {
    type: 'social_proof_popup',
    category: 'cro_pro',
    name: 'Social Proof Popup',
    badge: 'FOMO Live',
    description: 'Notification d’achat / inscription récente pour rassurer vos visiteurs.',
    icon: Users,
    defaultData: {
      buyerName: 'Aminata K.',
      city: 'Abidjan',
      actionText: 'vient de rejoindre la formation',
      timeAgo: 'Il y a 3 minutes',
      verifiedLabel: 'Vérifié par NaNaSwitch',
    },
  },
  {
    type: 'comparison',
    category: 'cro_pro',
    name: 'Comparatif Avant / Après',
    badge: 'Persuasion',
    description: 'Tableau comparatif clair entre la méthode classique et votre solution.',
    icon: Sliders,
    defaultData: {
      title: 'Pourquoi choisir notre méthode ?',
      leftTitle: 'Sans notre solution',
      rightTitle: 'Avec notre solution',
      rows: [
        { bad: 'Des semaines de bricolage technique', good: 'En ligne en moins de 15 minutes' },
        { bad: 'Aucun paiement Mobile Money natif', good: 'Wave, Orange Money, MTN & Carte intégrés' },
        { bad: 'Taux de conversion inférieur à 1%', good: 'Structure CRO optimisée jusqu’à 6%+' },
      ],
    },
  },
  {
    type: 'guarantee',
    category: 'cro_pro',
    name: 'Garantie 100% Sérénité',
    badge: 'Zéro Risque',
    description: 'Bloc sceau de garantie satisfait ou remboursé pour lever les freins.',
    icon: ShieldCheck,
    defaultData: {
      badge: 'GARANTIE 30 JOURS',
      title: '100% Satisfait ou Remboursé sans condition',
      description:
        'Testez l’intégralité du programme pendant 30 jours. Si vous n’êtes pas pleinement satisfait des résultats, un simple message suffit pour obtenir un remboursement intégral.',
    },
  },
  {
    type: 'founder',
    category: 'cro_pro',
    name: 'Mot du Fondateur',
    badge: 'Autorité',
    description: 'Lettre personnelle du créateur avec photo, histoire et signature.',
    icon: Award,
    defaultData: {
      founderName: 'Jean-Marc Kouassi',
      founderRole: 'Fondateur & Stratège Digital',
      title: 'Pourquoi j’ai créé ce programme pour vous',
      letter:
        'Il y a 3 ans, je partais de zéro sans équipe technique. Aujourd’hui, notre méthode aide des centaines d’entrepreneurs francophones à automatiser leurs ventes chaque jour.',
      avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&q=80',
    },
  },

  // ==========================================================================
  // 2. URGENCE & BANNIÈRES PRO
  // ==========================================================================
  {
    type: 'banner_countdown_floating_top',
    category: 'urgency_banners',
    name: 'Bannière Décompte & Promo',
    badge: 'Top Bar',
    description: 'Bannière d’urgence haute avec code promo copiable et minuteur.',
    icon: Flame,
    defaultData: {
      badge: 'OFFRE FLASH -50%',
      title: 'Profitez du tarif lancement avant la fermeture des portes',
      promoCode: 'NANA50',
      minutes: 29,
      ctaText: 'Appliquer le code',
    },
  },
  {
    type: 'banner_stock_ticker_marquee',
    category: 'urgency_banners',
    name: 'Ticker Défilant & Stock',
    badge: 'Marquee',
    description: 'Ruban d’annonce défilant mettant en avant la rareté et les avantages.',
    icon: TrendingUp,
    defaultData: {
      items: [
        '🔥 Plus que 7 places disponibles à ce tarif',
        '⚡ Accès immédiat après paiement Mobile Money ou Carte',
        '🎁 Bonus exclusifs inclus aujourd’hui uniquement',
      ],
    },
  },
  {
    type: 'banner_flash_stock_split',
    category: 'urgency_banners',
    name: 'Bannière Split Promo & Jauge',
    badge: 'Scarcity',
    description: 'Bannière double colonne avec jauge de stock critique en temps réel.',
    icon: Zap,
    defaultData: {
      title: 'Vague de lancement presque complète',
      subtitle: '88% des accès déjà réservés cette semaine',
      percentSold: 88,
      remainingText: 'Il reste 6 places',
      ctaText: 'Réserver ma place',
    },
  },
  {
    type: 'banner_floating_sticky_bottom',
    category: 'urgency_banners',
    name: 'Barre Flottante Achat 1-Clic',
    badge: 'Bottom CTA',
    description: 'Barre d’action compacte avec prix barré et bouton d’achat immédiat.',
    icon: ShoppingBag,
    defaultData: {
      productTitle: 'Pack Complet + Bonus IA',
      price: '25 000 FCFA',
      oldPrice: '75 000 FCFA',
      ctaText: 'Commander maintenant',
    },
  },

  // ==========================================================================
  // 3. HEROS PRO
  // ==========================================================================
  {
    type: 'hero_studio_showcase_3d',
    category: 'hero_pro',
    name: 'Hero Studio Showcase 3D',
    badge: 'Split Immersif',
    description: 'Hero split 2 colonnes avec mockup produit 3D et preuve sociale.',
    icon: Rocket,
    defaultData: {
      badge: 'NOUVELLE GÉNÉRATION',
      title: 'Transformez votre expertise en machine à revenus',
      subtitle: 'Créez, encaissez et automatisez vos ventes sur WhatsApp et Web en quelques clics.',
      ctaText: 'Démarrer maintenant',
      imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=900&q=80',
      ratingText: '4.9/5 basé sur +420 créateurs',
    },
  },
  {
    type: 'hero_vsl_cinematic',
    category: 'hero_pro',
    name: 'Hero VSL Cinématique',
    badge: 'Video Machine',
    description: 'Hero centré sur une vidéo de vente grand format avec CTA contrasté.',
    icon: Video,
    defaultData: {
      badge: 'VIDÉO EXCLUSIVE (3 MIN)',
      title: 'Découvrez comment générer vos 100 premières ventes automatiques',
      subtitle: 'Regardez cette courte démonstration avant de réserver votre accès.',
      videoUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      ctaText: 'Oui, je veux mon accès immédiat',
    },
  },
  {
    type: 'hero_luxury_signature',
    category: 'hero_pro',
    name: 'Hero Minimalist Luxury',
    badge: 'High-Ticket',
    description: 'Esthétique éditoriale haut de gamme pour offres premium et coaching.',
    icon: Crown,
    defaultData: {
      badge: 'ÉDITION PRIVÉE',
      title: 'L’excellence opérationnelle pour votre marque',
      subtitle: 'Accompagnement sur-mesure, architecture de conversion et résultats mesurables.',
      ctaText: 'Candidater au programme',
    },
  },
  {
    type: 'hero_lead_conversion_engine',
    category: 'hero_pro',
    name: 'Hero Direct Conversion',
    badge: 'Offre Choc',
    description: 'Hero orienté action directe avec points clés et formulaire express.',
    icon: Target,
    defaultData: {
      badge: 'ACCÈS IMMÉDIAT',
      title: 'Recevez votre kit de démarrage complet gratuitement',
      bullets: [
        'Modèles prêts à l’emploi testés sur le marché africain & européen',
        'Connexion directe WhatsApp & Mobile Money',
        'Support IA 24/7 inclus',
      ],
      ctaText: 'Télécharger le kit',
    },
  },

  // ==========================================================================
  // 4. E-COMMERCE, PAIEMENT AFRIQUE & CRM
  // ==========================================================================
  {
    type: 'mobile_money_afrique',
    category: 'africa_ecommerce',
    name: 'Paiement Mobile Afrique',
    badge: 'Wave / OM / MTN',
    description: 'Module d’encaissement local Wave, Orange Money, MTN MoMo & Moov.',
    icon: Smartphone,
    defaultData: {
      title: 'Paiement Sécurisé Mobile Money',
      amount: '25 000 FCFA',
      providers: ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money'],
      ctaText: 'Payer via Mobile Money',
    },
  },
  {
    type: 'cash_on_delivery',
    category: 'africa_ecommerce',
    name: 'Cash on Delivery (COD)',
    badge: 'À la livraison',
    description: 'Formulaire de commande rapide avec paiement en espèces à la livraison.',
    icon: ShoppingBag,
    defaultData: {
      title: 'Commandez maintenant, payez à la livraison',
      subtitle: 'Livraison express 24h-48h dans votre ville. Aucun paiement requis en ligne.',
      price: '19 500 FCFA',
      ctaText: 'Confirmer ma commande (COD)',
    },
  },
  {
    type: 'woocommerce_checkout',
    category: 'africa_ecommerce',
    name: 'WooCommerce Checkout',
    badge: 'E-Commerce',
    description: 'Bloc panier & paiement rapide synchronisable avec votre boutique.',
    icon: CreditCard,
    defaultData: {
      title: 'Finaliser votre commande',
      productName: 'Produit Phare Édition Pro',
      price: '35 000 FCFA',
      ctaText: 'Valider & Payer',
    },
  },
  {
    type: 'brevo_optin',
    category: 'africa_ecommerce',
    name: 'Opt-in Brevo (Email)',
    badge: 'CRM Email',
    description: 'Capture d’adresse email synchronisée avec vos listes Brevo.',
    icon: Mail,
    defaultData: {
      title: 'Rejoignez notre newsletter privée',
      subtitle: 'Recevez nos meilleures stratégies chaque mardi matin.',
      placeholder: 'votre@email.com',
      ctaText: 'M’inscrire gratuitement',
    },
  },
  {
    type: 'twilio_sms',
    category: 'africa_ecommerce',
    name: 'Alerte SMS / WhatsApp',
    badge: 'Twilio / WA',
    description: 'Inscription aux rappels automatiques par SMS ou WhatsApp avant le live.',
    icon: MessageSquare,
    defaultData: {
      title: 'Recevez le lien d’accès par SMS & WhatsApp',
      subtitle: 'Ne manquez pas le démarrage : rappel automatique 15 min avant.',
      placeholder: '+225 07 00 00 00 00',
      ctaText: 'Activer le rappel',
    },
  },
  {
    type: 'heatmap_tracking',
    category: 'africa_ecommerce',
    name: 'Heatmap & Tracking',
    badge: 'Analytics',
    description: 'Balise invisible de suivi des clics, scroll et conversions.',
    icon: Activity,
    defaultData: {
      provider: 'NaNa Heatmap + Clarity',
      trackingId: 'NANA-HM-2026',
      trackClicks: true,
      trackScroll: true,
    },
  },

  // ==========================================================================
  // 5. ÉCOSYSTÈME NANA & E-LEARNING
  // ==========================================================================
  {
    type: 'nana_campus_social',
    category: 'nana_ecosystem',
    name: 'NaNa Campus Social',
    badge: 'Communauté',
    description: 'Invitation directe à rejoindre votre espace communautaire Campus.',
    icon: Users,
    defaultData: {
      title: 'Rejoignez la communauté privée sur NaNa Campus',
      membersCount: '1 240 membres actifs',
      ctaText: 'Accéder au Campus',
    },
  },
  {
    type: 'nana_academie',
    category: 'nana_ecosystem',
    name: 'NaNa Académie',
    badge: 'LMS Intégré',
    description: 'Carte de présentation de votre formation hébergée sur NaNa Académie.',
    icon: GraduationCap,
    defaultData: {
      title: 'Formation Certifiante NaNa Académie',
      modulesCount: '12 Modules HD • Certificat inclus',
      ctaText: 'Voir le programme complet',
    },
  },
  {
    type: 'nana_live',
    category: 'nana_ecosystem',
    name: 'NaNa Live (Webinaire)',
    badge: 'Live Natif',
    description: 'Salle de webinaire interactive intégrée sans quitter votre tunnel.',
    icon: Radio,
    defaultData: {
      title: 'Session Live Interactive sur NaNa Live',
      schedule: 'Ce Jeudi à 20h00 GMT',
      ctaText: 'Réserver mon siège Live',
    },
  },
  {
    type: 'live_stream',
    category: 'nana_ecosystem',
    name: 'Live Stream Player',
    badge: 'Diffusion',
    description: 'Lecteur de diffusion en direct avec statut LIVE et compteur.',
    icon: Video,
    defaultData: {
      title: 'Diffusion en Direct',
      streamUrl: '',
      viewersCount: 148,
    },
  },
  {
    type: 'google_classroom',
    category: 'nana_ecosystem',
    name: 'Google Classroom Sync',
    badge: 'Éducation',
    description: 'Bouton d’accès et synchronisation avec votre classe Google Classroom.',
    icon: CheckCircle2,
    defaultData: {
      title: 'Accès Google Classroom Inclus',
      classCode: 'NANA-2026',
      ctaText: 'Rejoindre la classe',
    },
  },

  // ==========================================================================
  // 6. MÉDIAS & EMBEDS
  // ==========================================================================
  {
    type: 'interactive_carousel',
    category: 'media_embeds',
    name: 'Carrousel Premium',
    badge: 'Interactif',
    description: 'Carrousel multi-cartes interactif pour produits, résultats ou avis.',
    icon: Layers,
    defaultData: {
      title: 'Aperçu en images',
      slides: [
        { title: 'Interface Intuitive', caption: 'Créez vos pages sans coder', imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=700&q=80' },
        { title: 'Paiements Locaux', caption: 'Encaissez instantanément', imageUrl: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=700&q=80' },
        { title: 'Analytics Temps Réel', caption: 'Suivez chaque conversion', imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=700&q=80' },
      ],
    },
  },
  {
    type: 'interactive_slideshow',
    category: 'media_embeds',
    name: 'Slideshow (Diaporama)',
    badge: 'Galerie',
    description: 'Diaporama grand format avec navigation par flèches et indicateurs.',
    icon: ImageIcon,
    defaultData: {
      slides: [
        { title: 'Présentation Produit #1', imageUrl: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=900&q=80' },
        { title: 'Présentation Produit #2', imageUrl: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=900&q=80' },
      ],
    },
  },
  {
    type: 'product_visual_gallery',
    category: 'media_embeds',
    name: 'Galerie Produit Interactive',
    badge: 'E-Commerce',
    description: 'Image principale sélectionnable avec vignettes et badge offre.',
    icon: ShoppingBag,
    defaultData: {
      title: 'Découvrez le produit sous tous les angles',
      images: [
        'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700&q=80',
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700&q=80',
        'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=700&q=80',
      ],
    },
  },
  {
    type: 'embed_youtube',
    category: 'media_embeds',
    name: 'Embed YouTube',
    badge: 'Vidéo HD',
    description: 'Lecteur YouTube propre et responsive intégré au tunnel.',
    icon: Video,
    defaultData: { title: 'Vidéo de présentation', embedUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
  },
  {
    type: 'embed_tiktok',
    category: 'media_embeds',
    name: 'Embed TikTok',
    badge: 'Short Vidéo',
    description: 'Intégration d’une vidéo TikTok verticale dans votre page.',
    icon: Video,
    defaultData: { title: 'Extrait TikTok Viral', embedUrl: 'https://www.tiktok.com/@tiktok/video/7106594312292453675' },
  },
  {
    type: 'embed_facebook',
    category: 'media_embeds',
    name: 'Embed Facebook Video/Live',
    badge: 'Social Video',
    description: 'Carte d’intégration pour vidéo ou replay Facebook Live.',
    icon: Globe,
    defaultData: { title: 'Replay Facebook Live', embedUrl: 'https://www.facebook.com/' },
  },
  {
    type: 'embed_instagram',
    category: 'media_embeds',
    name: 'Embed Instagram',
    badge: 'Reel / Post',
    description: 'Mise en avant d’un Reel ou Post Instagram dans votre tunnel.',
    icon: ImageIcon,
    defaultData: { title: 'Publication Instagram', embedUrl: 'https://www.instagram.com/' },
  },
  {
    type: 'embed_linkedin',
    category: 'media_embeds',
    name: 'Embed LinkedIn',
    badge: 'B2B',
    description: 'Intégration d’un post ou article LinkedIn pour la crédibilité B2B.',
    icon: Globe,
    defaultData: { title: 'Publication LinkedIn', embedUrl: 'https://www.linkedin.com/' },
  },

  // ==========================================================================
  // 7. PARTAGE SOCIAL
  // ==========================================================================
  {
    type: 'social_share_bar',
    category: 'social_share',
    name: 'Barre de Partage (10 Réseaux)',
    badge: 'Viralité',
    description: 'Barre complète de partage vers WhatsApp, Telegram, TikTok, FB, X, etc.',
    icon: Share2,
    defaultData: {
      title: 'Partagez cette offre avec votre réseau',
      shareUrl: '',
      networks: ['whatsapp', 'telegram', 'facebook', 'x', 'linkedin', 'tiktok', 'instagram', 'youtube', 'pinterest', 'quora'],
    },
  },
  ...[
    { type: 'social_button_whatsapp', name: 'Bouton WhatsApp Direct', label: 'Discuter sur WhatsApp', color: '#25D366', network: 'whatsapp' },
    { type: 'social_button_telegram', name: 'Bouton Telegram Direct', label: 'Rejoindre sur Telegram', color: '#0088cc', network: 'telegram' },
    { type: 'social_button_tiktok', name: 'Bouton TikTok Direct', label: 'Suivre sur TikTok', color: '#010101', network: 'tiktok' },
    { type: 'social_button_instagram', name: 'Bouton Instagram Direct', label: 'Suivre sur Instagram', color: '#E1306C', network: 'instagram' },
    { type: 'social_button_facebook', name: 'Bouton Facebook Direct', label: 'Partager sur Facebook', color: '#1877F2', network: 'facebook' },
    { type: 'social_button_x', name: 'Bouton X (Twitter) Direct', label: 'Partager sur X', color: '#111827', network: 'x' },
    { type: 'social_button_youtube', name: 'Bouton YouTube Direct', label: 'Voir la chaîne YouTube', color: '#FF0000', network: 'youtube' },
    { type: 'social_button_linkedin', name: 'Bouton LinkedIn Direct', label: 'Connecter sur LinkedIn', color: '#0A66C2', network: 'linkedin' },
    { type: 'social_button_pinterest', name: 'Bouton Pinterest Direct', label: 'Épingler sur Pinterest', color: '#E60023', network: 'pinterest' },
    { type: 'social_button_quora', name: 'Bouton Quora Direct', label: 'Lire sur Quora', color: '#B92B27', network: 'quora' },
  ].map((s) => ({
    type: s.type,
    category: 'social_share',
    name: s.name,
    badge: 'Direct',
    description: `Bouton d'action directe vers ${s.network.toUpperCase()}.`,
    icon: Share2,
    defaultData: {
      label: s.label,
      url: 'https://',
      network: s.network,
      accentColor: s.color,
    },
  })),
];

export const MODULAR_PRO_BLOCK_TYPES = new Set(MODULAR_PRO_BLOCKS.map((b) => b.type));

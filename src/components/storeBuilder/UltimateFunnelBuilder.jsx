import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Download,
  Save,
  Trash2,
  X,
  Eye,
  Check,
  ChevronRight,
  Target,
  PlusCircle,
  FileCode2,
  Smartphone,
  Monitor,
  Tablet,
  Copy,
  Upload,
  Layers,
  Palette,
  Type,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  Tag,
  Clock,
  Flame,
  CheckCircle2,
  ExternalLink,
  Code2,
  Globe,
  Star,
  Zap,
  ShoppingBag,
  Sliders,
  AlertTriangle,
  RotateCcw,
  RefreshCw,
  Gift,
  HelpCircle,
  Percent,
  Search,
  Plus,
  ArrowUp,
  ArrowDown,
  Copy as DuplicateIcon,
  Maximize2,
  Settings,
  Share2,
  MousePointer,
  FileCode,
  Layout,
  MessageSquare,
  CreditCard,
  PhoneCall,
  Terminal,
  ChevronLeft,
  ChevronDown,
  Lock,
  GraduationCap,
  Video,
  Radio,
  Calendar,
  Users,
  Award,
  Send,
  QrCode,
  Share,
  BookOpen,
  Compass,
  Rocket,
  Undo2,
  Redo2,
  Columns,
  Image as ImageIcon,
  BarChart3,
  Sparkles,
  History,
  Home
} from 'lucide-react';
import { formatCFA, playTapBeep, playValidationBeep, playCancelSound, playCashChime } from '../../utils/audio';
import { incrementStoredFunnelsCount, isFeatureUnlocked, triggerProFeatureUpsell } from '../../utils/planFeatures';
import { computeBlockContainerStyle, isBlockHiddenForDevice, compileScopedCustomCss } from './funnelPixelEngine';
import { FunnelPixelStyleTab, FunnelResponsiveTab } from './FunnelPixelInspectorTabs';
import { StatsCountersProBlock, TabsToggleProBlock, PopupOfferProBlock, IconFeatureBoxProBlock, AccordionProBlock, HtmlShortcodeProBlock, FunnelHeaderProBlock, FunnelFooterProBlock } from './FunnelProWidgets';
import {
  generateThemeKitJson,
  parseThemeKitJson,
  generateThemeCss,
  generateStandaloneSiteHtml,
  generateRichElementorJson,
  generateThemeZipBlob,
  generatePwaWebAppZipBlob,
  downloadTextFile,
  downloadBlobFile,
  publishFunnelBundle,
  buildSpaHostConfigs
} from './funnelThemeExporter';
import { CanvasDebugBar } from './CanvasDebugBar';
import { runPrePublishAudit } from './prePublishAudit';
import { PrePublishChecklist } from './PrePublishChecklist';
import { OnlineCodeWorkbench } from './OnlineCodeWorkbench';
import { onApplyAgentResultToBuilder, compileCustomTsxBlocksForPublish } from './agentBuilderBridge';
import { compileMonacoToSandboxDoc } from './esbuildSandboxCompiler';
import {
  connectLocalDirectory,
  syncFilesToLocalDirectory,
  pushFilesToGithubRepo,
  buildProjectFilesMap
} from './projectSyncService';
import { PRESET_THEME_KITS } from './funnelThemeKits';
import { ThemeMarketplaceModal } from './ThemeMarketplaceModal';
import { CanvasAiChatDrawer } from './CanvasAiChatDrawer';
import { useBuilderCollaboration } from './useBuilderCollaboration';
import { useBuilderVersioning } from './useBuilderVersioning';
import { saveFunnelConfig, registerSubdomainInFirebase, getFunnelBySlug } from '../../services/omniFunnelService';
import {
  FUNNEL_PALETTES,
  DEFAULT_PALETTE,
  GRADIENT_COMBINATIONS,
  resolveFunnelTheme,
  resolveBlockTheme,
  resolveBlockButton,
  ensureContrastColor,
  readableTextOn,
  alpha
} from '../../lib/funnelColorLibrary';
import { saveTenantCustomDomain, cleanDomain } from '../../services/tenantDomainService';
import { AutoplayVideoBlock, DEFAULT_AUTOPLAY_VIDEO_DATA } from '../cro/AutoplayVideoBlock';
import { ImageUploadInput } from '../common/ImageUploadInput';
import { MODULAR_PRO_CATEGORIES, MODULAR_PRO_BLOCKS } from './FunnelModularProCatalog';
import { renderModularProBlock } from './FunnelModularProRenderer';
import { FunnelModularProInspector } from './FunnelModularProInspector';
import { FlexStudioProModal } from './FlexStudioProModal';
import { SAAS_DESIGN_CSS, initSpotlightHover, initScrollReveal } from './saasDesignEngine';
import { createPersistentAppStore, createRouter, DEFAULT_APP_STATE } from './appLogicEngine';
export { extractYouTubeVideoId } from './FunnelBuilder';

// ============================================================================
// GABARITS DE DÉMONSTRATION SIMULÉS (COURS, WEBINAIRE & PRODUIT)
// ============================================================================
export const SIMULATED_SOURCES = {
  course: {
    id: 'course-masterclass-ia',
    type: 'course',
    title: 'Masterclass Complète : Intelligence Artificielle & Automatisation No-Code',
    subtitle: 'Propulsez votre entreprise au niveau supérieur avec les outils de pointe (Claude, ChatGPT, Make & NaNa).',
    instructor: 'Prof. Amadou Traoré • Lead AI Architect',
    instructorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
    price: 35000,
    originalPrice: 75000,
    category: 'Intelligence Artificielle & Business',
    duration: '18 Heures • 6 Modules Certifiants',
    studentsCount: 1420
  },
  webinar: {
    id: 'webinar-live-sales',
    type: 'webinar',
    title: 'Grand Live Interactif : Clôturer 50 Ventes par Jour avec Nanasore & Funnels',
    subtitle: 'Démo en direct sans filtre, questions/réponses ouvertes et bonus VIP offert aux participants.',
    instructor: 'Aïcha Diallo & Mamadou Konaté • Experts Conversion',
    instructorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    image: 'https://images.unsplash.com/photo-1591115765373-5207764f72e7?auto=format&fit=crop&w=800&q=80',
    price: 0,
    originalPrice: 25000,
    category: 'Live / Webinaire Haute Fréquence',
    duration: 'Diffusion Jeudi 20h00 GMT • Replay Sécurisé',
    studentsCount: 840
  },
  product: {
    id: 'prod-terminal-elite',
    type: 'product',
    title: 'Terminal de Caisse Connecté NaNa Pro 5G - Pack Entreprise',
    subtitle: 'Lecteur NFC Wave & Orange Money intégré, imprimante thermique haute vitesse et batterie 72h.',
    instructor: 'NaNa Hardware Labs',
    instructorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    image: 'https://images.unsplash.com/photo-1546868871-7041f2a55e12?auto=format&fit=crop&w=800&q=80',
    price: 65000,
    originalPrice: 120000,
    category: 'Matériel POS & Fintech',
    duration: 'Livraison 24h & Garantie 1 An',
    studentsCount: 3200
  }
};

// ============================================================================
// 1. LA BANQUE D'OUTILS (CATÉGORIES & GABARITS DE BLOCS PRÊTS À L'EMPLOI)
// ============================================================================
export const BLOCK_CATEGORIES = [
  { id: 'all', label: 'Tous les Blocs' },
  { id: 'sections', label: 'Sections', icon: Layout },
  { id: 'forms', label: 'Formulaires', icon: MessageSquare },
  { id: 'cta', label: 'Boutons & CTA', icon: MousePointer },
  { id: 'animations', label: 'Animations', icon: Zap },
  { id: 'third_party', label: 'Outils Tiers', icon: Globe },
  ...MODULAR_PRO_CATEGORIES
];

export const READY_TO_USE_BLOCKS = [
  // --- SECTIONS ---
  {
    type: 'hero_live_masterclass',
    category: 'sections',
    name: 'Hero 3D Live & Masterclass',
    badge: 'Spécial Enseignant',
    description: 'Titre d\'impact, badge live clignotant, avatar formateur et visuel 3D en lévitation continue.',
    icon: GraduationCap,
    defaultData: {
      headline: 'Masterclass Exclusive : Dominez l\'Intelligence Artificielle en 2026',
      subheadline: 'Une immersion complète de 18 heures pour automatiser votre activité et décupler vos revenus.',
      promoBadge: '🔴 DIFFUSION EN DIRECT • ACCÈS LIMITÉ',
      instructorName: 'Prof. Amadou Traoré',
      instructorRole: 'Lead Architecte IA & Instructeur Certifié',
      instructorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
      image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
      price: 35000,
      originalPrice: 75000,
      buttonText: 'Réserver Ma Place au Live Maintenant 🎟️',
      bgColor: 'transparent'
    }
  },
  {
    type: 'syllabus_modules',
    category: 'sections',
    name: 'Programme & Syllabus de Cours',
    badge: 'Curriculum Pro',
    description: 'Découpage modulaire du programme pédagogique avec chapitres, durées et livrables.',
    icon: BookOpen,
    defaultData: {
      headline: 'Le Programme d\'Excellence Pas-à-Pas',
      subheadline: 'Chaque module comprend exercices pratiques, templates téléchargeables et sessions Q&R.',
      modules: [
        { title: 'Module 1 : Fondations des LLMs & Prompts de Niveau Expert', duration: '3h 30m', lessons: '8 leçons' },
        { title: 'Module 2 : Automatisation des Tunnels & Workflows No-Code', duration: '4h 15m', lessons: '11 leçons' },
        { title: 'Module 3 : Cas Réels Entreprise & Monétisation Directe', duration: '5h 00m', lessons: '14 leçons' }
      ]
    }
  },
  {
    type: 'instructor_bio',
    category: 'sections',
    name: 'Fiche Formateur & Certifications',
    badge: 'Autorité',
    description: 'Présentation de l\'instructeur avec ses distinctions, entreprises accompagnées et note moyenne.',
    icon: Award,
    defaultData: {
      name: 'Prof. Amadou Traoré',
      title: 'Architecte Logiciel Senior • 12+ Années d\'Expérience',
      bio: 'Pionnier des technologies Cloud et IA en Afrique de l\'Ouest, formateur de plus de 8 500 cadres et entrepreneurs.',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
      badges: ['Note Apprenants 4.9/5', 'Certifié Google & NaNa', 'Ex-Directeur Technique']
    }
  },
  {
    type: 'faq_webinar',
    category: 'sections',
    name: 'FAQ Levée des Objections',
    badge: 'Réassurance',
    description: 'Questions récurrentes sur le replay, le paiement Mobile Money et le certificat officiel.',
    icon: HelpCircle,
    defaultData: {
      headline: 'Questions Fréquentes sur la Session',
      items: [
        { q: 'Que se passe-t-il si je rate la diffusion en direct ?', a: 'Pas d\'inquiétude ! L\'enregistrement complet en haute définition (Replay) vous est envoyé par email et WhatsApp immédiatement après la session.' },
        { q: 'Puis-je régler par Wave ou Orange Money ?', a: 'Oui, tous les moyens de paiement locaux (Wave, OM, Moov, MTN, Carte Bancaire) sont acceptés avec validation automatique en 1 clic.' },
        { q: 'Obtiendrai-je un certificat à la fin ?', a: 'Oui, un certificat officiel nominatif vérifiable par QR Code vous sera délivré après validation des quiz.' }
      ]
    }
  },
  {
    type: 'autoplay_video',
    category: 'sections',
    name: 'Vidéo Autoplay Silencieuse',
    badge: 'Loop CDN ⚡',
    description: 'Vidéo courte muette en boucle 100% largeur (Cloudinary, BunnyCDN, MP4 direct) optimisée pour le CDN Cloudflare.',
    icon: Video,
    defaultData: {
      ...DEFAULT_AUTOPLAY_VIDEO_DATA,
      videoUrl: ''
    }
  },
  {
    type: 'flex_container',
    category: 'sections',
    name: 'Conteneur FlexStudio Pro (1–6 Cols)',
    badge: 'FlexStudio Pro',
    description: 'Grille Flexbox & Bento 1 à 6 colonnes, ratios asymétriques, repeatOn AppState, visibleIf et workflows.',
    icon: Layers,
    defaultData: {
      title: 'Section FlexStudio Pro',
      showGuides: true,
      columnsCount: 2,
      flexDirection: 'row',
      mobileFlexDirection: 'column',
      justifyContent: 'space-between',
      alignItems: 'stretch',
      flexWrap: 'wrap',
      gapPx: 16,
      flexItems: [
        {
          id: 'fx_1',
          title: 'Colonne 1 (50%)',
          text: 'Disposez vos contenus avec une précision FlexStudio Pro : 1 à 6 colonnes, Bento Grid et liaison AppState.',
          imageUrl: '',
          buttonText: 'Découvrir',
          basisPercent: '48%',
          flexGrow: 1,
          order: 1,
          mobileOrder: 1,
          alignSelf: 'auto',
          subPills: ['1–6 Colonnes', 'Bento Mode'],
          children: [],
        },
        {
          id: 'fx_2',
          title: 'Colonne 2 (50%)',
          text: 'Ajustez le nombre de colonnes (1 à 6) et le mode Bento depuis l’Inspecteur du Bloc.',
          imageUrl: '',
          buttonText: 'Configurer',
          basisPercent: '48%',
          flexGrow: 1,
          order: 2,
          mobileOrder: 2,
          alignSelf: 'auto',
          subPills: [],
          children: [],
        },
      ],
    },
  },
  {
    type: 'custom_tsx_app',
    category: 'sections',
    name: 'Composant React / App IA',
    badge: 'TSX / React',
    description: 'Bloc de code React TSX ou HTML compilé à la volée dans votre page.',
    icon: Code2,
    defaultData: {
      title: 'Composant React / App IA',
      code: '<div style="padding:20px;border-radius:16px;background:#071126;color:#fff;border:1px solid #1d4ed8;">Composant FlexStudio prêt</div>',
    },
  },
  {
    type: 'grid_row_container',
    category: 'sections',
    name: 'Rangée Multi-Colonnes (1–4 Cols)',
    badge: 'Grille Pro',
    description: 'Disposez 1 à 4 colonnes côte à côte avec image, titre, texte et bouton indépendants par colonne.',
    icon: Columns,
    defaultData: {
      headline: 'Pourquoi Choisir Cette Méthode ?',
      columnsCount: 2,
      gapPx: 20,
      cells: [
        {
          id: 'cell_1',
          title: 'Colonne 1 — Rapidité',
          text: 'Déployez votre tunnel haute conversion en quelques clics sans compétence technique.',
          imageUrl: '',
          buttonText: 'En savoir plus',
        },
        {
          id: 'cell_2',
          title: 'Colonne 2 — Paiement Local',
          text: 'Encaissez instantanément par Mobile Money, Wave, Orange Money ou à la livraison.',
          imageUrl: '',
          buttonText: 'Démarrer',
        },
      ],
    },
  },
  {
    type: 'atomic_heading',
    category: 'sections',
    name: 'Titre Libre (H1–H4)',
    badge: 'Atomique',
    description: 'Bloc titre indépendant personnalisable au pixel près (H1, H2, H3 ou H4).',
    icon: Type,
    defaultData: {
      headline: 'Votre Titre d’Impact Ici',
      tag: 'h2',
    },
  },
  {
    type: 'atomic_text',
    category: 'sections',
    name: 'Paragraphe / Texte Libre',
    badge: 'Atomique',
    description: 'Bloc de texte libre pour vos arguments de vente, notes ou conditions.',
    icon: MessageSquare,
    defaultData: {
      subheadline: 'Rédigez ici votre paragraphe persuasif. Ajustez la taille, la couleur, l’alignement et les marges dans l’onglet Style.',
    },
  },
  {
    type: 'atomic_image',
    category: 'sections',
    name: 'Image / Visuel Libre',
    badge: 'Atomique',
    description: 'Image autonome avec légende optionnelle et arrondi configurable.',
    icon: ImageIcon,
    defaultData: {
      image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80',
      caption: '',
    },
  },
  {
    type: 'atomic_spacer',
    category: 'sections',
    name: 'Espaceur / Séparateur',
    badge: 'Atomique',
    description: 'Espace vertical réglable en pixels avec ligne de séparation optionnelle.',
    icon: Sliders,
    defaultData: {
      heightPx: 40,
      showDivider: true,
    },
  },
  {
    type: 'pricing_table_pro',
    category: 'sections',
    name: 'Tableau de Tarifs (Pricing)',
    badge: 'Widget Pro',
    description: 'Comparez 2 à 3 formules avec badge Populaire, liste d’avantages et bouton CTA.',
    icon: CreditCard,
    defaultData: {
      headline: 'Choisissez Votre Formule',
      plans: [
        {
          id: 'plan_1',
          name: 'Essentiel',
          price: 15000,
          badge: '',
          features: ['Accès complet au programme', 'Support par WhatsApp', 'Mises à jour incluses'],
          buttonText: 'Choisir Essentiel',
          highlighted: false,
        },
        {
          id: 'plan_2',
          name: 'Pack VIP Pro',
          price: 35000,
          badge: 'POPULAIRE',
          features: ['Tout le pack Essentiel', 'Coaching privé 1-on-1', 'Bonus & Templates exclusifs'],
          buttonText: 'Rejoindre le Pack VIP 🚀',
          highlighted: true,
        },
      ],
    },
  },
  {
    type: 'testimonials_grid_pro',
    category: 'sections',
    name: 'Grille de Témoignages 5★',
    badge: 'Preuve Sociale',
    description: 'Affichez les avis vérifiés de vos clients avec note 5 étoiles, ville et citation.',
    icon: Star,
    defaultData: {
      headline: 'Ils Ont Transformé Leurs Résultats',
      items: [
        {
          id: 't_1',
          name: 'Aminata Koné',
          city: 'Abidjan',
          quote: 'Rentabilisé dès la première semaine ! Le tunnel est fluide et mes clients paient par Wave sans friction.',
        },
        {
          id: 't_2',
          name: 'Moussa Diallo',
          city: 'Dakar',
          quote: 'Interface ultra simple, résultat digne d’une agence pro. Je recommande à 100 %.',
        },
      ],
    },
  },
  {
    type: 'stats_counters_pro',
    category: 'animations',
    name: 'Compteurs & Barres de Progression',
    badge: 'Preuve Chiffrée',
    description: 'Mettez en avant vos chiffres clés (+2 500 clients, 98% satisfaction) avec barres animées.',
    icon: BarChart3,
    defaultData: {
      headline: 'Des Résultats Prouvés en Chiffres',
      stats: [
        { id: 's_1', value: '+2 500', label: 'Clients accompagnés', percent: 92 },
        { id: 's_2', value: '98%', label: 'Taux de satisfaction', percent: 98 },
        { id: 's_3', value: '24h', label: 'Livraison express moyenne', percent: 85 },
      ],
    },
  },
  {
    type: 'tabs_toggle_pro',
    category: 'sections',
    name: 'Onglets / Toggle Comparatif',
    badge: 'Widget Pro',
    description: 'Bascule interactive entre 2 ou 3 onglets (ex: Standard vs VIP, Avant vs Après, Programme).',
    icon: Layers,
    defaultData: {
      headline: 'Comparez Nos Options en Détail',
      tabs: [
        {
          id: 'tab_1',
          label: 'Option Standard',
          title: 'Tout ce qu’il faut pour démarrer rapidement',
          description: 'Accès immédiat aux ressources principales, support WhatsApp standard et garantie 7 jours.',
        },
        {
          id: 'tab_2',
          label: 'Option VIP 🔥',
          title: 'L’expérience complète avec accompagnement prioritaire',
          description: 'Inclut tout le pack Standard + sessions de suivi personnalisées, bonus exclusifs et accès à vie.',
        },
      ],
    },
  },
  {
    type: 'popup_offer_pro',
    category: 'cta',
    name: 'Popup Offre & Exit-Intent',
    badge: 'Widget Pro',
    description: 'Modale d’offre flash avec code promo copiable déclenchée au clic, après délai ou à la sortie.',
    icon: Zap,
    defaultData: {
      badgeText: '🎁 OFFRE SECRÈTE',
      headline: 'Attendez ! Profitez de -15% Aujourd’hui',
      subheadline: 'Copiez ce code exclusif et validez votre commande avant la fermeture de la page.',
      promoCode: 'VIP15',
      ctaText: 'Appliquer et Commander 🚀',
      triggerButtonText: '🎁 Débloquer mon Code -15%',
      triggerMode: 'exit_intent',
      delaySeconds: 5,
    },
  },
  {
    type: 'icon_feature_box_pro',
    category: 'sections',
    name: 'Boîte Icône + Texte',
    badge: 'Atomique',
    description: 'Bloc argument ou garantie avec icône, titre et texte en disposition horizontale ou centrée.',
    icon: ShieldCheck,
    defaultData: {
      icon: '🛡️',
      headline: 'Garantie Satisfait ou Remboursé 14 Jours',
      subheadline: 'Testez sans aucun risque : nous vous remboursons intégralement si vous n’êtes pas convaincu.',
      layout: 'horizontal',
    },
  },
  {
    type: 'accordion_pro',
    category: 'sections',
    name: 'Accordéon Pro Universel',
    badge: 'Widget Pro',
    description: 'Sections dépliables illimitées (mode 1 ouvert ou multi-ouverts) pour vos détails et garanties.',
    icon: ChevronDown,
    defaultData: {
      headline: 'Tout Ce Que Vous Devez Savoir',
      allowMultiple: false,
      items: [
        {
          id: 'acc_1',
          title: 'Comment recevoir mon accès ou ma commande ?',
          content: 'Dès validation, vous recevez votre confirmation par WhatsApp et Email en moins de 2 minutes.',
        },
        {
          id: 'acc_2',
          title: 'Quels moyens de paiement sont acceptés ?',
          content: 'Wave, Orange Money, MTN Moov, Carte Bancaire et Paiement à la livraison selon votre ville.',
        },
      ],
    },
  },
  {
    type: 'html_shortcode_pro',
    category: 'third_party',
    name: 'Code HTML & Shortcodes',
    badge: 'Dev / Embed',
    description: 'Insérez du HTML personnalisé ou des shortcodes dynamiques ({{funnel_title}}, {{sale_price}}, {{year}}).',
    icon: Code2,
    defaultData: {
      htmlCode: '<div style="padding:16px;border-radius:14px;border:1px dashed rgba(245,158,11,0.5);text-align:center;"><strong>{{funnel_title}}</strong> — Tarif Spécial : <strong>{{sale_price}}</strong> ({{year}})</div>',
    },
  },
  {
    type: 'funnel_header_pro',
    category: 'sections',
    name: 'En-tête Pro (Header)',
    badge: 'Theme Builder',
    description: 'Barre de navigation complète avec logo, liens, bouton CTA et mode Sticky au défilement.',
    icon: Layout,
    defaultData: {
      brandName: 'MA MARQUE',
      logoUrl: '',
      ctaText: 'Commander 🚀',
      sticky: false,
      links: [
        { id: 'h_1', label: 'Programme', href: '#' },
        { id: 'h_2', label: 'Témoignages', href: '#' },
        { id: 'h_3', label: 'FAQ', href: '#' },
      ],
    },
  },
  {
    type: 'funnel_footer_pro',
    category: 'sections',
    name: 'Pied de Page Pro (Footer)',
    badge: 'Theme Builder',
    description: 'Pied de page complet avec marque, liens légaux, contact WhatsApp/Email et copyright.',
    icon: Layout,
    defaultData: {
      brandName: 'MA MARQUE',
      description: 'Paiement sécurisé Mobile Money, Wave & Carte. Support client réactif 7j/7.',
      contactEmail: 'contact@maboutique.com',
      whatsappNumber: '+225 07 00 00 00',
      copyrightText: `© ${new Date().getFullYear()} Tous droits réservés.`,
      links: [
        { id: 'f_1', label: 'Mentions Légales', href: '#' },
        { id: 'f_2', label: 'Conditions de Vente', href: '#' },
      ],
    },
  },
  {
    type: 'marquee_partners',
    category: 'sections',
    name: 'Bandeau Marquee Partenaires',
    badge: 'Flagship',
    description: 'Bandeau défilant infini pour logos partenaires, technologies ou garanties.',
    icon: Sparkles,
    defaultData: {
      items: ['CLOUDFLARE EDGE', 'AWS ARCHITECTURE', 'STRIPE CONNECT', 'AI WORKFLOWS', 'ZERO-TRUST CLOUD'],
    },
  },
  {
    type: 'bento_grid_pro',
    category: 'sections',
    name: 'Grille Bento Asymétrique (7/5)',
    badge: 'Flagship',
    description: 'Grille Bento 12 colonnes avec cartes larges/moyennes, badges et tags techniques éditables.',
    icon: Layers,
    defaultData: {
      eyebrow: '01 // Capacités d’Ingénierie',
      headline: 'Conçu pour dominer votre marché.',
      subheadline: 'Design produit de classe mondiale et ingénierie distribuée orientée croissance.',
      cards: [
        { id: 'b1', span: 7, badge: 'SAAS CLOUD', title: 'Plateformes SaaS Multi-Tenants', description: 'Architecture scalable, sous-domaines dynamiques et facturation automatisée.', tags: ['Next.js', 'Cloudflare', 'Zero-Trust'] },
        { id: 'b2', span: 5, badge: 'AI AGENTS', title: 'Agents IA & Automatisation', description: 'Pipelines RAG propriétaires, assistants commerciaux et orchestration LLM.', tags: ['LLM', 'Vector DB', 'Workflows'] },
      ],
    },
  },
  {
    type: 'case_studies_pro',
    category: 'sections',
    name: 'Études de Cas Filtrables',
    badge: 'Flagship',
    description: 'Cartes portfolio avec mini-widget de métriques, barre de progression et filtres par catégorie.',
    icon: Award,
    defaultData: {
      eyebrow: '02 // Impact Mesurable',
      headline: 'Études de Cas Sélectionnées',
      categories: ['TOUS', 'SAAS', 'IA'],
      cases: [
        { id: 'c1', category: 'SAAS', tag: 'SAAS • FINTECH', metric: '+240% MRR', metricTitle: 'Volume Omnicanal', metricValue: 'LIVE • 99.99%', progress: 84, title: 'Atlas Cloud OS', description: 'Écosystème unifié combinant caisse, e-commerce et paiements.', stack: 'REMIX • EDGE • CLOUD', year: '2026' },
      ],
    },
  },
  {
    type: 'protocol_steps_pro',
    category: 'sections',
    name: 'Protocole d’Exécution (4 Phases)',
    badge: 'Flagship',
    description: 'Méthodologie en 4 colonnes éditables : Audit, Design, Ingénierie et Scale.',
    icon: Layers,
    defaultData: {
      eyebrow: '03 // Protocole d’Excellence',
      headline: 'De la vision brute au déploiement mondial en 4 phases.',
      steps: [
        { id: 'p1', stepLabel: 'PHASE 01', title: 'Audit & Architecture', description: 'Cartographie technique et modélisation des flux.' },
        { id: 'p2', stepLabel: 'PHASE 02', title: 'Design System Flagship', description: 'Prototypage haute fidélité orienté conversion.' },
        { id: 'p3', stepLabel: 'PHASE 03', title: 'Ingénierie & IA', description: 'Développement full-stack et intégrations API.' },
        { id: 'p4', stepLabel: 'PHASE 04', title: 'Scale & Télémétrie', description: 'Déploiement mondial et optimisation continue.' },
      ],
    },
  },
  {
    type: 'roi_simulator_pro',
    category: 'forms',
    name: 'Simulateur Interactif Budget & Délais',
    badge: 'Flagship',
    description: 'Configurateur dynamique avec cases à cocher calculant prix total et délais en temps réel.',
    icon: BarChart3,
    defaultData: {
      eyebrow: '04 // Configurateur Exécutif',
      headline: 'Estimez l’architecture de votre projet',
      subheadline: 'Sélectionnez les modules requis pour obtenir une estimation immédiate.',
      currencySymbol: '$',
      ctaText: 'Verrouiller cette configuration →',
      modules: [
        { id: 'm1', title: 'Plateforme Web / SaaS Flagship', subtitle: 'Architecture moderne, UI sur-mesure & SEO', price: 15000, weeks: 4, badge: 'Base', checked: true },
        { id: 'm2', title: 'Moteur IA & Agents Autonomes', subtitle: 'Intégration LLM & automatisation métier', price: 12000, weeks: 3, badge: '+3 sem.', checked: false },
      ],
    },
  },
  {
    type: 'specialists_grid_pro',
    category: 'sections',
    name: 'Grille Équipe & Spécialistes',
    badge: 'Flagship',
    description: 'Cartes profils (médecins, experts, consultants) avec photo, badge, spécialité et lien RDV.',
    icon: Users,
    defaultData: {
      eyebrow: '03 // Équipe & Experts',
      headline: 'Dirigé par des spécialistes reconnus',
      subheadline: 'Des praticiens expérimentés à votre écoute.',
      members: [
        { id: 'sp1', badge: 'CHEF DE PÔLE', role: 'Cardiologie & Chirurgie', name: 'Pr. Marc Delacroix', bio: 'Pionnier de la chirurgie mini-invasive avec +3 000 interventions.', languages: 'FR • EN', ctaText: 'Téléconsultation →', image: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=600&q=80' },
      ],
    },
  },
  {
    type: 'booking_whatsapp_momo',
    category: 'forms',
    name: 'Réservation WhatsApp & Mobile Money',
    badge: 'RDV + MoMo',
    description: 'Système complet de prise de rendez-vous (En Clinique / Téléconsultation, Date, Créneau, Mobile Money / Stripe & confirmation WhatsApp).',
    icon: Calendar,
    defaultData: {
      eyebrow: '04 // Coordination Confidentielle',
      headline: 'Planifier une Consultation',
      subheadline: 'Choisissez votre créneau et votre mode de règlement sécurisé.',
      whatsappNumber: '2250700000000',
      consultationFee: '25 000 FCFA',
      momoLabel: 'Mobile Money (Orange / Wave / MTN / Moov)',
      specialties: ['Bilan Médical Complet', 'Cardiologie', 'Neurosciences', 'Téléconsultation'],
      timeSlots: ['09:00', '11:00', '14:30', '16:30'],
      buttonText: 'Confirmer & Payer via Mobile Money / WhatsApp →',
    },
  },
  {
    type: 'gastro_menu_cart',
    category: 'sections',
    name: 'Carte Gastronomique & Commande WhatsApp',
    badge: 'Flagship',
    description: 'Menu filtrable (Entrées, Plats, Desserts & Cave) avec panier en direct et commande WhatsApp/Mobile Money.',
    icon: ShoppingBag,
    defaultData: {
      eyebrow: '02 // Carte de Saison',
      headline: 'Créations Signatures & Cave',
      whatsappNumber: '2250700000000',
      currencyLabel: 'FCFA',
      dishes: [
        { id: 'd1', category: 'entrees', badge: 'SANS GLUTEN', name: 'Carpaccio de Saint-Jacques & Bissap Blanc', price: 18500, description: 'Noix de Saint-Jacques snackées minute, émulsion à l’hibiscus blanc et huile de moringa.', image: 'https://images.unsplash.com/photo-1551218808-94e220e084d2?auto=format&fit=crop&w=700&q=80' },
        { id: 'd2', category: 'plats', badge: 'SIGNATURE', name: 'Filet de Bœuf Wagyu & Jus au Soumbala Noir', price: 38000, description: 'Mousseline d’igname rôtie au beurre noisette et réduction corsée aux épices torréfiées.', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=700&q=80' },
      ],
    },
  },
  {
    type: 'clinical_telemetry_hero',
    category: 'sections',
    name: 'Hero Télémétrie ECG & KPIs',
    badge: 'Flagship',
    description: 'Hero médical immersif avec double CTA (RDV + WhatsApp), 3 KPIs et carte Télémétrie ECG animée.',
    icon: Sparkles,
    defaultData: {
      promoBadge: 'GENÈVE • ABIDJAN • OUAGADOUGOU • PARIS',
      headline: 'L’alliance absolue de la science médicale et du soin humain.',
      subheadline: 'Chirurgiens spécialisés, imagerie prédictive assistée par IA et prise en charge privée d’exception.',
      buttonText: 'Consulter un Spécialiste →',
      whatsappText: 'WhatsApp Médical',
      whatsappNumber: '2250700000000',
      telemetryEyebrow: 'Télémétrie Clinique Live',
      telemetryTitle: 'Unité de Diagnostic Prédictif',
      awardTitle: 'Top 3 Mondial 2026',
      awardSubtitle: 'Innovation Chirurgicale & IA',
      kpis: [
        { value: '99.4 %', label: 'Taux de réussite chirurgicale' },
        { value: '140', label: 'Professeurs & Chirurgiens' },
        { value: '15 Min.', label: 'Délai Diagnostic IA' },
      ],
    },
  },
  {
    type: 'clinical_plateau_pro',
    category: 'sections',
    name: 'Plateau Technique & Check-Up (Sombre)',
    badge: 'Flagship',
    description: 'Section contrastée sombre avec liste d’équipements et programme Executive Check-Up.',
    icon: ShieldCheck,
    defaultData: {
      eyebrow: '02 // Plateau Technique de Pointe',
      headline: 'Voir l’invisible pour agir avant l’apparition des symptômes.',
      subheadline: 'Nos blocs opératoires hybrides intègrent les technologies médicales les plus avancées.',
      checkupEyebrow: 'Protocole Exclusif',
      checkupTitle: 'Executive Check-Up',
      checkupDuration: '1 Journée',
      equipments: [
        { title: 'Blocs Opératoires Robotisés Da Vinci Xi', badge: 'Précision 0.1 mm', description: 'Vision 3D haute définition magnifiée 10x.' },
        { title: 'IRM 7 Tesla & Intelligence Artificielle', badge: 'Détection Précoce', description: 'Analyse algorithmique croisée de 4 000 biomarqueurs.' },
      ],
      schedule: [
        { time: '08:30', title: 'Accueil Privé & Bilan Génomique', description: 'Suite privée et bilan biologique complet.' },
        { time: '10:00', title: 'Imagerie Corps Entier & Cardiaque', description: 'IRM haute résolution et Doppler 4D.' },
        { time: '14:30', title: 'Synthèse & Plan de Longévité', description: 'Passeport santé numérique chiffré.' },
      ],
    },
  },
  {
    type: 'international_desk_banner',
    category: 'cta',
    name: 'Bannière Patients Internationaux',
    badge: 'Flagship',
    description: 'Bannière dégradée sombre avec boutons WhatsApp Conciergerie et Second Avis.',
    icon: MessageSquare,
    defaultData: {
      eyebrow: 'International Patient Desk • Stripe & Mobile Money',
      headline: 'Vous résidez à l’étranger ? Nous organisons l’intégralité de votre parcours.',
      subheadline: 'Second avis médical sous 48h, assistance visa, transfert privé et règlement sécurisé.',
      whatsappText: 'WhatsApp Conciergerie',
      whatsappNumber: '2250700000000',
      ctaText: 'Demander un Second Avis',
    },
  },
  {
    type: 'flagship_centered_hero',
    category: 'sections',
    name: 'Hero Architectural Centré & 4 KPIs',
    badge: 'Flagship',
    description: 'Hero centré avec dégradé métallique, double CTA (Modale Brief + Ancrage) et 4 KPIs intégrés.',
    icon: Sparkles,
    defaultData: {
      promoBadge: 'ENTERPRISE DIGITAL ENGINEERING • PARIS • ABIDJAN • DUBAÏ',
      headline: 'Nous forgeons les infrastructures digitales des leaders mondiaux.',
      subheadline: 'De la conception de plateformes SaaS multi-tenants au déploiement d’agents IA autonomes et d’écosystèmes Fintech haute fréquence.',
      buttonText: 'Planifier un Audit Stratégique →',
      secondaryText: 'Explorer nos Études de Cas',
      secondaryHref: '#realisations',
      modalTitle: 'Initier une collaboration',
      modalSubtitle: 'Un Directeur Technique vous répondra sous 12h ouvrées.',
      modalCta: 'Transmettre le Brief au Comité Technique',
      kpis: [
        { value: '$420M+', label: 'Volume transactionnel généré' },
        { value: '99.98%', label: 'SLA Disponibilité Cloud Edge' },
        { value: '< 45ms', label: 'Latence moyenne mondiale' },
        { value: '3.8x', label: 'ROI moyen à 12 mois' },
      ],
    },
  },

  // --- FORMULAIRES ---
  {
    type: 'webinar_registration_form',
    category: 'forms',
    name: 'Inscription Live WhatsApp & Email',
    badge: 'Conversion +48%',
    description: 'Champs nom, email et téléphone WhatsApp avec invitation directe au groupe privé.',
    icon: MessageSquare,
    defaultData: {
      headline: 'Réservez Votre Accès Gratuit au Webinaire 🎟️',
      subheadline: 'Le lien privé de la salle Daily.co vous sera envoyé 15 minutes avant le début.',
      buttonText: 'Valider Mon Inscription Gratuite 🚀',
      reassurance: '🔒 Accès sécurisé • Vos coordonnées restent strictement confidentielles',
      seatsLeft: 12
    }
  },
  {
    type: 'checkout_1click_course',
    category: 'forms',
    name: 'Caisse 1-Clic Paiement Masterclass',
    badge: 'Paiement Flash',
    description: 'Sélection de pack et règlement sans friction par Mobile Money (Wave, Orange Money) ou Carte.',
    icon: CreditCard,
    defaultData: {
      headline: 'Finalisez Votre Accès à la Masterclass',
      amount: 35000,
      buttonText: 'Payer 35 000 F CFA & Commencer Immédiatement ⚡'
    }
  },

  // --- CTA (BOUTONS & APPELS À L'ACTION) ---
  {
    type: 'neon_pulse_cta',
    category: 'cta',
    name: 'Bouton Géant Pulse Néon 3D',
    badge: 'Urgence Max',
    description: 'Bouton haute conversion avec halo néon palpitant, micro-brillance et flèche d\'action.',
    icon: MousePointer,
    defaultData: {
      buttonText: 'JE RÉSERVE MON ACCÈS VIP AVANT CLÔTURE 🚀',
      subtext: '⚡ Offre limitée aux 100 premières inscriptions'
    }
  },
  {
    type: 'dual_action_cta',
    category: 'cta',
    name: 'Double Action (Direct + Replay)',
    badge: 'Flexibilité',
    description: 'Deux boutons côte-à-côte : "Participer en Direct" et "Recevoir le Replay par WhatsApp".',
    icon: Zap,
    defaultData: {
      primaryText: 'Assister en Direct (Interactif) 🔴',
      secondaryText: 'Recevoir le Replay & Support 📹'
    }
  },

  // --- ANIMATIONS ---
  {
    type: 'countdown_timer',
    category: 'animations',
    name: 'Minuteur Urgence Défilant (FOMO)',
    badge: 'Haute Tension',
    description: 'Compte à rebours animé avec jours, heures, minutes et micro-secondes avant début.',
    icon: Clock,
    defaultData: {
      title: '🚨 CLÔTURE DES INSCRIPTIONS DANS :',
      initialHours: 23,
      initialMinutes: 42,
      initialSeconds: 18
    }
  },
  {
    type: 'seats_progress_bar',
    category: 'animations',
    name: 'Jauge de Rareté des Places en Direct',
    badge: 'Preuve Sociale',
    description: 'Barre de progression indiquant visuellement le remplissage de la salle (ex: 88% plein).',
    icon: Flame,
    defaultData: {
      text: 'Plus que 12 places disponibles sur 100 !',
      percentage: 88
    }
  },

  // --- OUTILS TIERS ---
  {
    type: 'pixel_tracking_tag',
    category: 'third_party',
    name: 'Balisage Pixel Meta, TikTok & LinkedIn',
    badge: 'Tracking Pro',
    description: 'Déclencheur invisible d\'événements standards (ViewContent, Lead, Purchase) pour les campagnes publicitaires.',
    icon: Globe,
    defaultData: {
      metaPixelId: '128492049102938',
      tiktokPixelId: 'C78920192',
      eventName: 'Lead'
    }
  },
  {
    type: 'trust_badges_edu',
    category: 'third_party',
    name: 'Sceaux Accréditation & Paiement Sécurisé',
    badge: 'Garanties',
    description: 'Logos certifiés Wave, Orange Money, Visa, SSL 256-Bit et Sceau "Garantie Diplômante".',
    icon: ShieldCheck,
    defaultData: {
      text: 'Plateforme certifiée • Transactions 100% sécurisées • Accréditation NaNa Academy',
      badges: ['Cryptage SSL 256-Bit', 'Paiement Wave Direct', 'Orange Money', 'Certificat Agréé']
    }
  },
  ...MODULAR_PRO_BLOCKS
];

// Étapes standards du Funnel
export const FUNNEL_JOURNEY_STEPS = [
  { id: 'optin', name: 'Page de Capture (Opt-in)', conversion: '44.8%', icon: Target, shortName: 'Opt-in' },
  { id: 'sales', name: 'Page de Vente (Masterclass)', conversion: '22.1%', icon: ShoppingBag, shortName: 'Vente' },
  { id: 'upsell', name: 'Upsell 1-Clic (Coaching VIP)', conversion: '38.4%', icon: TrendingUp, shortName: 'Upsell' },
  { id: 'downsell', name: 'Downsell (Replay Éco)', conversion: '26.7%', icon: Tag, shortName: 'Downsell' }
];

// Palettes & Thèmes Visuels Prédéfinis — importés depuis la bibliothèque centrale (contraste vérifié)
export const THEME_PRESETS = FUNNEL_PALETTES;

export const UltimateFunnelBuilder = ({
  initialData = null,
  product = null,
  sourceType = 'course', // 'course' | 'webinar' | 'product'
  subscription = null,
  isOpen = true,
  onClose = () => {},
  onSave = () => {},
  onPublish = () => {},
  onDelete = () => {}
}) => {
  const resolvedInitialData = initialData || product;

  // Source active (avec détection automatique ou simulation)
  const [currentSourceKey, setCurrentSourceKey] = useState(
    resolvedInitialData?.type || sourceType || 'course'
  );

  // Fusion des données de l'enseignant reçues avec le fallback
  const activeSource = resolvedInitialData || SIMULATED_SOURCES[currentSourceKey] || SIMULATED_SOURCES.course;

  // 1. Navigation du Parcours (Capture -> Vente -> Upsell -> Downsell)
  const [activeStepId, setActiveStepId] = useState('sales');

  // Mode de rendu Canvas (Desktop, Tablette, Mobile)
  const [canvasDevice, setCanvasDevice] = useState('desktop');

  // Menu déroulant de Publication
  const [isPublishDropdownOpen, setIsPublishDropdownOpen] = useState(false);
  const publishDropdownRef = useRef(null);

  // Modales de Publication
  const [activePublishModal, setActivePublishModal] = useState(null); // 'web' | 'social' | 'internal' | null
  const [publishedInternalState, setPublishedInternalState] = useState(false);

  // Modale Paramètres & Personnalisation Globale
  const [isCustomizationModalOpen, setIsCustomizationModalOpen] = useState(false);
  const [customizationActiveTab, setCustomizationActiveTab] = useState('theme'); // 'theme' | 'general' | 'pricing' | 'seo' | 'pixels'

  const [customizationSettings, setCustomizationSettings] = useState(() => {
    const passed = initialData?.settings || initialData?.funnelData?.settings || {};
    const passedBrand = initialData?.brandColor || initialData?.primaryColor || passed.primaryColor || passed.brandColor;
    // Thème normalisé par la bibliothèque centrale (corrige les couleurs héritées / invalides)
    const resolvedTheme = resolveFunnelTheme({ ...(initialData || {}), settings: passed });
    const defaults = {
      themePreset: passed.themePreset || (passedBrand ? (THEME_PRESETS.find(p => p.primary.toLowerCase() === String(passedBrand).toLowerCase())?.id || 'custom') : DEFAULT_PALETTE.id),
      primaryColor: resolvedTheme.primary,
      accentColor: resolvedTheme.accent,
      bgColor: resolvedTheme.bg,
      fontFamily: passed.fontFamily || 'Inter',
      borderRadius: passed.borderRadius || 'rounded-2xl',
      ctaGlow: passed.ctaGlow !== undefined ? passed.ctaGlow : true,
      funnelTitle: passed.funnelTitle || activeSource?.title || 'Masterclass Complète : Intelligence Artificielle & Automatisation No-Code',
      funnelSubtitle: passed.funnelSubtitle || activeSource?.subtitle || 'Propulsez votre entreprise au niveau supérieur avec les outils de pointe (Claude, ChatGPT, Make & NaNa).',
      instructorName: passed.instructorName || activeSource?.instructor || 'Prof. Amadou Traoré',
      instructorRole: passed.instructorRole || activeSource?.category || 'Lead AI Architect • Intelligence Artificielle & Business',
      headerBadge: passed.headerBadge || (activeSource?.type === 'course' ? 'Espace Professeurs' : 'Live / Webinaire'),
      logoUrl: passed.logoUrl || activeSource?.instructorAvatar || '',
      salePrice: passed.salePrice || activeSource?.price || 35000,
      originalPrice: passed.originalPrice || activeSource?.originalPrice || 75000,
      currency: passed.currency || 'F CFA',
      discountBadge: passed.discountBadge || '-53% OFFRE LIMITÉE',
      enableWave: passed.enableWave !== undefined ? passed.enableWave : true,
      enableOrangeMoney: passed.enableOrangeMoney !== undefined ? passed.enableOrangeMoney : true,
      enableMtnMomo: passed.enableMtnMomo !== undefined ? passed.enableMtnMomo : true,
      enableMoovMoney: passed.enableMoovMoney !== undefined ? passed.enableMoovMoney : true,
      enableCard: passed.enableCard !== undefined ? passed.enableCard : true,
      enableCod: passed.enableCod !== undefined ? passed.enableCod : true,
      merchantWhatsapp: passed.merchantWhatsapp || '+225 07 00 00 00 00',
      hostingType: passed.hostingType || 'subdomain',
      subdomain: passed.subdomain || 'ia-masterclass',
      customDomain: passed.customDomain || '',
      metaTitle: passed.metaTitle || activeSource?.title || 'Masterclass IA & No-Code',
      metaDescription: passed.metaDescription || activeSource?.subtitle || 'Formation exclusive et certification officielle.',
      ogImageUrl: passed.ogImageUrl || activeSource?.image || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200',
      metaPixelId: passed.metaPixelId || '',
      googleAnalyticsId: passed.googleAnalyticsId || '',
      tiktokPixelId: passed.tiktokPixelId || '',
      gtmId: passed.gtmId || '',
      brevoListId: passed.brevoListId || '',
      googleSheetsWebhookUrl: passed.googleSheetsWebhookUrl || '',
      webhookUrl: passed.webhookUrl || '',
      redirectAfterPayment: passed.redirectAfterPayment || 'auto',
      redirectUrl: passed.redirectUrl || '',
      faviconUrl: passed.faviconUrl || '',
      customHeadScripts: passed.customHeadScripts || '',
      customGlobalCss: passed.customGlobalCss || '',
      installedExtensions: passed.installedExtensions || initialData?.installedExtensions || {}
    };
    try {
      // Le brouillon local ne s'applique QUE pour un nouveau tunnel (sans données passées),
      // afin d'éviter que les couleurs d'un tunnel ne contaminent un autre.
      const saved = localStorage.getItem('nana_funnel_custom_settings');
      const hasPassedData = Boolean(passedBrand || Object.keys(passed).length > 0);
      if (saved && !hasPassedData) {
        const merged = { ...defaults, ...JSON.parse(saved) };
        const t = resolveFunnelTheme({ settings: merged });
        return { ...merged, primaryColor: t.primary, accentColor: t.accent, bgColor: t.bg };
      }
    } catch (e) {}
    return defaults;
  });

  const [tempSettings, setTempSettings] = useState(customizationSettings);

  useEffect(() => {
    if (isCustomizationModalOpen) {
      setTempSettings(customizationSettings);
    }
  }, [isCustomizationModalOpen, customizationSettings]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!document.getElementById('saas-design-engine-css')) {
      const styleEl = document.createElement('style');
      styleEl.id = 'saas-design-engine-css';
      styleEl.textContent = SAAS_DESIGN_CSS;
      document.head.appendChild(styleEl);
    }
    const stopSpotlight = initSpotlightHover();
    const stopReveal = initScrollReveal();
    return () => {
      stopSpotlight();
      stopReveal();
    };
  }, []);

  const [, setAppStateSnapshot] = useState(() => DEFAULT_APP_STATE);
  const appStoreRef = useRef(null);
  const appRouterRef = useRef(null);
  if (!appStoreRef.current) {
    appStoreRef.current = createPersistentAppStore('nanaswitch_app_state', DEFAULT_APP_STATE, (nextData) => {
      setAppStateSnapshot({ ...nextData });
    });
    appRouterRef.current = createRouter(appStoreRef.current, ['/', '/dashboard', '/produit/:id', '/checkout'], false);
  }
  const appStore = appStoreRef.current;
  const appRouter = appRouterRef.current;
  const [isPublishingApp, setIsPublishingApp] = useState(false);
  const [publishedAppUrl, setPublishedAppUrl] = useState(null);
  const [isPublishAuditModalOpen, setIsPublishAuditModalOpen] = useState(false);
  const [hasSpaFallback, setHasSpaFallback] = useState(true);
  const [isWorkbenchOpen, setIsWorkbenchOpen] = useState(false);
  const [layoutSystemMode, setLayoutSystemMode] = useState('all'); // 'all' | 'flexbox' | 'classic'
  const [flexStudioBlockId, setFlexStudioBlockId] = useState(null);
  const [declaredRoutes, setDeclaredRoutes] = useState(['/', '/dashboard', '/produit/:id', '/checkout']);
  const addDeclaredRoute = (path) => {
    const clean = String(path || '').trim();
    if (!clean) return;
    setDeclaredRoutes((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
  };
  const [localDirHandle, setLocalDirHandle] = useState(null);
  const [isGithubPushModalOpen, setIsGithubPushModalOpen] = useState(false);
  const [ghToken, setGhToken] = useState('');
  const [ghOwner, setGhOwner] = useState('');
  const [ghRepo, setGhRepo] = useState('');
  const [ghBranch, setGhBranch] = useState('main');
  const [isPushingGithub, setIsPushingGithub] = useState(false);
  const [lastGhCommitUrl, setLastGhCommitUrl] = useState(null);
  const [customAppDomain, setCustomAppDomain] = useState('');
  const [isBindingAppDomain, setIsBindingAppDomain] = useState(false);
  const [boundAppDomainMsg, setBoundAppDomainMsg] = useState(null);

  // Pages personnalisées (Site Multi-Pages & Thèmes Complets)
  const [customPages, setCustomPages] = useState(() => {
    const passedPages = initialData?.pages || initialData?.funnelData?.pages;
    if (Array.isArray(passedPages)) {
      return passedPages.filter((p) => p?.isCustom);
    }
    return [];
  });
  const homeStepId = customizationSettings?.homeStepId || 'optin';
  const allPages = useMemo(() => {
    const overrides = customizationSettings?.pageNameOverrides || {};
    const list = [
      ...FUNNEL_JOURNEY_STEPS.map((s) => ({
        ...s,
        name: overrides[s.id] || s.name,
        isCustom: false,
        isHome: s.id === homeStepId,
      })),
      ...customPages.map((p) => ({
        ...p,
        name: overrides[p.id] || p.name,
        icon: p.icon || Layout,
        conversion: p.conversion || 'Page',
        isCustom: true,
        isHome: p.id === homeStepId,
      })),
    ];
    return list.sort((a, b) => (a.isHome === b.isHome ? 0 : a.isHome ? -1 : 1));
  }, [customPages, customizationSettings?.pageNameOverrides, homeStepId]);
  const [isAddPageModalOpen, setIsAddPageModalOpen] = useState(false);
  const [isThemeKitsModalOpen, setIsThemeKitsModalOpen] = useState(false);
  const [isAiChatOpen, setIsAiChatOpen] = useState(false);
  const [newPageName, setNewPageName] = useState('');

  // Modale Studio d'Exportation (HTML/CSS, Thème Kit JSON, Elementor)
  const [isElementorModalOpen, setIsElementorModalOpen] = useState(false);
  const [copiedElementor, setCopiedElementor] = useState(false);
  const [exportModalTab, setExportModalTab] = useState('html'); // 'html' | 'css' | 'theme_kit' | 'elementor'
  const [showImportThemeKit, setShowImportThemeKit] = useState(false);
  const [importThemeKitText, setImportThemeKitText] = useState('');

  // État de sauvegarde
  const [saveStatus, setSaveStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'

  // Inspecteur latéral rétractable (Visual / Code)
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const [inspectorMode, setInspectorMode] = useState('visual'); // 'visual' | 'code'
  const [inspectorTab, setInspectorTab] = useState('content'); // 'content' | 'style' | 'responsive' | 'tree'
  const [undoHistory, setUndoHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);
  const [codeTab, setCodeTab] = useState('html'); // 'html' | 'css' | 'js'

  // Tiroirs / Drawers mobiles (< lg)
  const [isModulesOpen, setIsModulesOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Recherche et filtrage dans la banque d'outils
  const [toolSearchQuery, setToolSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [toolboxTab, setToolboxTab] = useState('elements'); // 'elements' (Outils de Base) | 'sections' (Sections Pro)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Bloc sélectionné sur le Canvas
  const [selectedBlockId, setSelectedBlockId] = useState(null);

  // Modale d'import d'outils custom
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [customToolSnippet, setCustomToolSnippet] = useState('');

  // Modale de confirmation de suppression
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Toast temporaire
  const [toastMessage, setToastMessage] = useState(null);

  // États de Drag & Drop Permissif et Tolérant (UX Silicon Valley)
  const [isDraggingActive, setIsDraggingActive] = useState(false);
  const [dropTargetZone, setDropTargetZone] = useState(null); // null | 'top' | 'bottom' | number (index d'insertion)
  const dragCounterRef = useRef(0);
  const canvasScrollRef = useRef(null);

  // Code personnalisé pour l'éditeur IDE
  const [customHtmlInput, setCustomHtmlInput] = useState('');
  const [customCssInput, setCustomCssInput] = useState('');
  const [customJsInput, setCustomJsInput] = useState('');

  // Fermeture du dropdown au clic externe
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (publishDropdownRef.current && !publishDropdownRef.current.contains(e.target)) {
        setIsPublishDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Initialisation propre du Canvas (vide par défaut, prêt pour glisser-déposer, IA ou AppsMarket)
  const [funnelCanvasData, setFunnelCanvasData] = useState(() => {
    const defaultSteps = {
      optin: [],
      sales: [],
      checkout: [],
      upsell: [],
      downsell: []
    };

    try {
      const explicitSub = String(customizationSettings?.subdomain || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
      const slugToLoad = explicitSub && explicitSub !== 'ia-masterclass' ? explicitSub : '';
      const rawSaved = slugToLoad
        ? localStorage.getItem(`nana_funnel_f_${slugToLoad}`) ||
          localStorage.getItem(`nana_funnel_f-${slugToLoad}`) ||
          localStorage.getItem(`nana_funnel_${slugToLoad}`)
        : null;
      if (rawSaved) {
        const parsed = JSON.parse(rawSaved);
        const payload = parsed.template_data || parsed;
        if (payload?.steps && Array.isArray(payload.steps.sales) && payload.steps.sales.length > 0) {
          return {
            ...defaultSteps,
            ...payload.steps
          };
        }
        if (Array.isArray(payload?.blocks) && payload.blocks.length > 0) {
          return {
            ...defaultSteps,
            sales: payload.blocks
          };
        }
      }
    } catch (e) {}

    return defaultSteps;
  });

  // Synchronisation au montage avec Supabase (Network-First) uniquement si un sous-domaine utilisateur est défini
  useEffect(() => {
    let isCancelled = false;
    const explicitSub = String(customizationSettings?.subdomain || '').toLowerCase().trim().replace(/[^a-z0-9-]/g, '');
    if (!explicitSub || explicitSub === 'ia-masterclass') return;
    getFunnelBySlug(explicitSub, 'f').then((remoteFunnel) => {
      if (isCancelled || !remoteFunnel) return;
      const payload = remoteFunnel.template_data || remoteFunnel;
      if (!payload || typeof payload !== 'object') return;

      const remoteTheme = resolveFunnelTheme(payload);
      const remoteSettings = payload.settings || {};
      const heroBlock = (payload.blocks || payload.steps?.sales || []).find(b => b.type === 'hero_live_masterclass' || b.type === 'hero');
      const heroData = heroBlock?.data || heroBlock?.props || {};

      const syncedSettings = {
        ...customizationSettings,
        ...remoteSettings,
        themePreset: remoteTheme.id,
        primaryColor: remoteTheme.primary,
        accentColor: remoteTheme.accent,
        bgColor: remoteTheme.bg,
        funnelTitle: heroData.headline || payload.title || remoteSettings.funnelTitle || customizationSettings.funnelTitle,
        funnelSubtitle: heroData.subheadline || payload.subtitle || remoteSettings.funnelSubtitle || customizationSettings.funnelSubtitle,
        salePrice: Number(heroData.price) || Number(payload.salePrice) || Number(remoteSettings.salePrice) || customizationSettings.salePrice,
        originalPrice: Number(heroData.originalPrice) || Number(payload.originalPrice) || Number(remoteSettings.originalPrice) || customizationSettings.originalPrice,
        instructorName: heroData.instructorName || remoteSettings.instructorName || customizationSettings.instructorName,
        instructorRole: heroData.instructorRole || remoteSettings.instructorRole || customizationSettings.instructorRole,
        discountBadge: heroData.promoBadge || remoteSettings.discountBadge || customizationSettings.discountBadge,
        ogImageUrl: heroData.image || payload.ogImageUrl || remoteSettings.ogImageUrl || customizationSettings.ogImageUrl
      };

      setCustomizationSettings(syncedSettings);
      setTempSettings(syncedSettings);

      if (payload.steps && Array.isArray(payload.steps.sales) && payload.steps.sales.length > 0) {
        setFunnelCanvasData(prev => ({
          ...prev,
          ...payload.steps
        }));
      } else if (Array.isArray(payload.blocks) && payload.blocks.length > 0) {
        setFunnelCanvasData(prev => ({
          ...prev,
          sales: payload.blocks
        }));
      }
    }).catch(() => {});

    return () => {
      isCancelled = true;
    };
  }, []);

  const stepBlocks = funnelCanvasData;
  const setStepBlocks = setFunnelCanvasData;
  const funnelName = customizationSettings?.funnelTitle || activeSource?.title || 'Mon App';

  const triggerToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Collaboration Temps Réel (Supabase Realtime Presence + Broadcast + Curseurs)
  const [collabRoomId, setCollabRoomId] = useState(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('collab');
      if (q) return q;
    }
    return String(activeSource?.id || 'appsforger-live');
  });
  const [isCollabEnabled, setIsCollabEnabled] = useState(() => {
    if (typeof window !== 'undefined') {
      return Boolean(new URLSearchParams(window.location.search).get('collab'));
    }
    return false;
  });
  const [isCollabPopoverOpen, setIsCollabPopoverOpen] = useState(false);

  const {
    peers: collabPeers,
    isConnected: isCollabConnected,
    broadcastCursor,
    getShareUrl: getCollabShareUrl
  } = useBuilderCollaboration({
    enabled: isCollabEnabled,
    roomId: collabRoomId,
    userName: customizationSettings?.instructorName || activeSource?.instructor || 'Créateur',
    activePageId: activeStepId,
    selectedBlockId,
    funnelCanvasData,
    customPages,
    customizationSettings,
    onRemoteSync: (payload) => {
      if (payload.funnelCanvasData) setFunnelCanvasData(payload.funnelCanvasData);
      if (Array.isArray(payload.customPages)) setCustomPages(payload.customPages);
      if (payload.customizationSettings) setCustomizationSettings(payload.customizationSettings);
    }
  });

  // Versioning Visuel Léger (LocalStorage TTL + Supabase Auto-Cleanup)
  const [isVersionsDrawerOpen, setIsVersionsDrawerOpen] = useState(false);
  const [versionSummaryInput, setVersionSummaryInput] = useState('');
  const {
    versions: builderVersions,
    isSaving: isSavingVersion,
    saveVersion: saveBuilderVersion,
    restoreVersion: restoreBuilderVersion,
    deleteLocalVersion: deleteLocalBuilderVersion
  } = useBuilderVersioning({
    projectId: String(activeSource?.id || customizationSettings?.funnelTitle || 'appsforger-default'),
    authorName: customizationSettings?.instructorName || activeSource?.instructor || 'Créateur',
    getSnapshot: () => ({
      funnelCanvasData: JSON.parse(JSON.stringify(funnelCanvasData)),
      customPages: JSON.parse(JSON.stringify(customPages)),
      customizationSettings: JSON.parse(JSON.stringify(customizationSettings)),
      appState: appStore.getAll(),
      declaredRoutes
    }),
    onRestoreSnapshot: (snap) => {
      if (snap.funnelCanvasData) setFunnelCanvasData(snap.funnelCanvasData);
      if (Array.isArray(snap.customPages)) setCustomPages(snap.customPages);
      if (snap.customizationSettings) setCustomizationSettings(snap.customizationSettings);
      if (snap.appState && typeof snap.appState === 'object') {
        Object.entries(snap.appState).forEach(([k, v]) => appStore.set(k, v));
      }
      if (Array.isArray(snap.declaredRoutes)) setDeclaredRoutes(snap.declaredRoutes);
      try { playValidationBeep(); } catch (e) {}
      triggerToast('⏪ Version restaurée avec succès !');
      setIsVersionsDrawerOpen(false);
    }
  });

  // Sauvegarde et application dynamique des paramètres et personnalisation
  const handleSaveCustomization = async () => {
    const updatedSettings = { ...tempSettings };
    setCustomizationSettings(updatedSettings);
    try {
      localStorage.setItem('nana_funnel_custom_settings', JSON.stringify(updatedSettings));
    } catch (e) {}

    // Calcul synchrone des étapes nettoyées pour qu'elles soient immédiatement écrites dans Supabase & localStorage
    const computedSteps = { ...funnelCanvasData };
    if (computedSteps.sales) {
      computedSteps.sales = computedSteps.sales.map(block => {
        const cleanBlockData = { ...(block.data || {}) };
        if (!cleanBlockData.customBtnColor) {
          delete cleanBlockData.btnBgColor;
          delete cleanBlockData.btnTextColor;
          delete cleanBlockData.glowColor;
        }
        if (!cleanBlockData.customBlockBg) {
          delete cleanBlockData.bgColor;
        }
        if (block.type === 'hero_live_masterclass' || block.type === 'hero') {
          return {
            ...block,
            data: {
              ...cleanBlockData,
              headline: updatedSettings.funnelTitle || cleanBlockData.headline,
              subheadline: updatedSettings.funnelSubtitle || cleanBlockData.subheadline,
              instructorName: updatedSettings.instructorName || cleanBlockData.instructorName,
              instructorRole: updatedSettings.instructorRole || cleanBlockData.instructorRole,
              price: Number(updatedSettings.salePrice) || cleanBlockData.price,
              originalPrice: Number(updatedSettings.originalPrice) || cleanBlockData.originalPrice,
              promoBadge: updatedSettings.discountBadge || cleanBlockData.promoBadge,
              buttonText: `Rejoindre le Programme • ${formatCFA(Number(updatedSettings.salePrice) || cleanBlockData.price || 35000)} 🚀`
            }
          };
        }
        if (block.type === 'pricing_checkout_cta' || block.type === 'checkout_express_oneclick') {
          return {
            ...block,
            data: {
              ...cleanBlockData,
              price: Number(updatedSettings.salePrice) || cleanBlockData.price,
              originalPrice: Number(updatedSettings.originalPrice) || cleanBlockData.originalPrice
            }
          };
        }
        return { ...block, data: cleanBlockData };
      });
    }

    if (computedSteps.optin) {
      computedSteps.optin = computedSteps.optin.map(block => {
        const cleanBlockData = { ...(block.data || {}) };
        if (!cleanBlockData.customBtnColor) {
          delete cleanBlockData.btnBgColor;
          delete cleanBlockData.btnTextColor;
          delete cleanBlockData.glowColor;
        }
        if (!cleanBlockData.customBlockBg) {
          delete cleanBlockData.bgColor;
        }
        if (block.type === 'hero_live_masterclass') {
          return {
            ...block,
            data: {
              ...cleanBlockData,
              headline: `Accédez Gratuitement à l'Avant-Première : ${updatedSettings.funnelTitle}`,
              subheadline: `Animé par ${updatedSettings.instructorName}. Réservez votre accès avant la fermeture des inscriptions.`,
              instructorName: updatedSettings.instructorName,
              instructorRole: updatedSettings.instructorRole
            }
          };
        }
        return { ...block, data: cleanBlockData };
      });
    }

    setFunnelCanvasData(computedSteps);

    const targetSubdomain = (
      updatedSettings.subdomain ||
      'ia-masterclass'
    ).trim().toLowerCase().replace(/[^a-z0-9-]/g, '') || 'ia-masterclass';

    const rawCustom = updatedSettings.customDomain;
    const cleanCustomDomain = rawCustom ? cleanDomain(rawCustom) : null;
    const isRealCustom = updatedSettings.hostingType === 'custom_domain' && cleanCustomDomain && !cleanCustomDomain.endsWith('.nanasore.com') && !cleanCustomDomain.endsWith('.nsore.shop');

    const savedTheme = resolveFunnelTheme({ settings: updatedSettings });
    const salesBlocks = (computedSteps.sales && computedSteps.sales.length > 0)
      ? computedSteps.sales
      : currentStepBlocks;

    const funnelPayload = {
      id: targetSubdomain,
      slug: targetSubdomain,
      subdomain: targetSubdomain,
      customDomain: isRealCustom ? cleanCustomDomain : null,
      hostingType: isRealCustom ? 'custom_domain' : 'path',
      title: updatedSettings.funnelTitle || activeSource?.title || 'Tunnel de Vente',
      funnelTitle: updatedSettings.funnelTitle || activeSource?.title || 'Tunnel de Vente',
      subtitle: updatedSettings.funnelSubtitle || activeSource?.subtitle || '',
      metaTitle: updatedSettings.metaTitle || updatedSettings.funnelTitle || activeSource?.title || 'Offre Spéciale',
      metaDescription: updatedSettings.metaDescription || updatedSettings.funnelSubtitle || 'Vente flash et commande rapide.',
      ogImageUrl: updatedSettings.ogImageUrl || activeSource?.image || '',
      salePrice: Number(updatedSettings.salePrice) || activeSource?.price || 25000,
      originalPrice: Number(updatedSettings.originalPrice) || (updatedSettings.salePrice ? Number(updatedSettings.salePrice) * 1.5 : 45000),
      merchantWhatsapp: updatedSettings.merchantWhatsapp || '',
      currency: updatedSettings.currency || 'FCFA',
      product: activeSource || null,
      products: activeSource ? [activeSource] : [],
      source: activeSource,
      pages: allPages.map(({ id, name, isCustom }) => ({ id, name, slug: id, isCustom: Boolean(isCustom) })),
      installedExtensions: updatedSettings.installedExtensions || {},
      steps: computedSteps,
      // La vue en ligne affiche toujours la page de vente (et non l'étape ouverte dans l'éditeur)
      blocks: salesBlocks,
      brandColor: savedTheme.primary,
      primaryColor: savedTheme.primary,
      accentColor: savedTheme.accent,
      bgColor: savedTheme.bg,
      settings: {
        ...updatedSettings,
        brandColor: savedTheme.primary,
        primaryColor: savedTheme.primary,
        accentColor: savedTheme.accent,
        bgColor: savedTheme.bg
      },
      funnelType: 'ultimate',
      funnelStudio: 'ultimate_studio',
      linkPrefix: 'f',
      isPublished: true,
      updatedAt: new Date().toISOString()
    };

    // N'écrase plus les tunnels des autres alias : 'ia' n'est synchronisé qu'avec 'ia-masterclass'
    const targetAliases = Array.from(new Set([
      targetSubdomain,
      ...(['ia-masterclass', 'ia'].includes(targetSubdomain) ? ['ia-masterclass', 'ia'] : [])
    ]));

    try {
      targetAliases.forEach(alias => {
        localStorage.setItem(`nana_funnel_f_${alias}`, JSON.stringify(funnelPayload));
        localStorage.setItem(`nana_funnel_f-${alias}`, JSON.stringify(funnelPayload));
        localStorage.setItem(`nana_funnel_${alias}`, JSON.stringify(funnelPayload));
      });
      localStorage.setItem('nana_funnel_custom_settings', JSON.stringify(updatedSettings));
    } catch (e) {}

    // Écriture explicite immédiate dans Firestore/Supabase pour tous les alias
    try {
      for (const alias of targetAliases) {
        await registerSubdomainInFirebase(alias, funnelPayload.title, { ...funnelPayload, slug: alias, subdomain: alias });
        await saveFunnelConfig({ ...funnelPayload, slug: alias, subdomain: alias });
      }
    } catch (saveErr) {
      console.warn('[ULTIMATE-FUNNEL-BUILDER] Erreur enregistrement sous-domaine storage:', saveErr);
    }

    if (onSave) {
      try { onSave(funnelPayload); } catch (e) {}
    }

    triggerToast(`✅ Tunnel enregistré ! Lien direct : https://nsore.shop/f/${targetSubdomain} ✨`);
    try { playCashChime(); } catch (e) {}
    setIsCustomizationModalOpen(false);
  };

  // Réinitialisation des paramètres
  const handleResetCustomization = () => {
    const defaults = {
      themePreset: DEFAULT_PALETTE.id,
      primaryColor: DEFAULT_PALETTE.primary,
      accentColor: DEFAULT_PALETTE.accent,
      bgColor: DEFAULT_PALETTE.bg,
      fontFamily: 'Inter',
      borderRadius: 'rounded-2xl',
      ctaGlow: true,
      funnelTitle: activeSource?.title || 'Masterclass Complète : Intelligence Artificielle & Automatisation No-Code',
      funnelSubtitle: activeSource?.subtitle || 'Propulsez votre entreprise au niveau supérieur avec les outils de pointe (Claude, ChatGPT, Make & NaNa).',
      instructorName: activeSource?.instructor || 'Prof. Amadou Traoré',
      instructorRole: activeSource?.category || 'Lead AI Architect • Intelligence Artificielle & Business',
      headerBadge: activeSource?.type === 'course' ? 'Espace Professeurs' : 'Live / Webinaire',
      logoUrl: activeSource?.instructorAvatar || '',
      salePrice: activeSource?.price || 35000,
      originalPrice: activeSource?.originalPrice || 75000,
      currency: 'F CFA',
      discountBadge: '-53% OFFRE LIMITÉE',
      enableWave: true,
      enableOrangeMoney: true,
      enableMtnMomo: true,
      enableMoovMoney: true,
      enableCard: true,
      enableCod: true,
      merchantWhatsapp: '+225 07 00 00 00 00',
      hostingType: 'subdomain',
      subdomain: 'ia-masterclass',
      customDomain: '',
      metaTitle: activeSource?.title || 'Masterclass IA & No-Code',
      metaDescription: activeSource?.subtitle || 'Formation exclusive et certification officielle.',
      ogImageUrl: activeSource?.image || 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200',
      metaPixelId: '',
      googleAnalyticsId: '',
      tiktokPixelId: '',
      webhookUrl: '',
      redirectAfterPayment: 'auto'
    };
    setTempSettings(defaults);
    triggerToast('Paramètres réinitialisés aux valeurs d\'origine');
  };

  // Blocs de l'étape courante
  const currentStepBlocks = funnelCanvasData[activeStepId] || [];

  // Bloc sélectionné actuel
  const currentSelectedBlock = currentStepBlocks.find(b => b.id === selectedBlockId) || currentStepBlocks[0] || null;

  // Auto-sélection
  useEffect(() => {
    if (currentStepBlocks.length > 0 && (!selectedBlockId || !currentStepBlocks.some(b => b.id === selectedBlockId))) {
      setSelectedBlockId(currentStepBlocks[0].id);
    }
  }, [activeStepId, currentStepBlocks, selectedBlockId]);

  // Synchronisation des champs de code lors du changement de bloc
  useEffect(() => {
    if (currentSelectedBlock) {
      setCustomHtmlInput(currentSelectedBlock.data?.customHtml || `<div class="p-6 text-center">\n  <h2 class="text-2xl font-black text-blue-400">${currentSelectedBlock.data?.headline || currentSelectedBlock.name}</h2>\n  <p class="text-sm text-slate-300 mt-2">${currentSelectedBlock.data?.subheadline || ''}</p>\n</div>`);
      setCustomCssInput(currentSelectedBlock.data?.customCss || `/* Styles personnalisés pour ${currentSelectedBlock.name} */\n.block-custom {\n  transition: all 0.3s ease;\n  backdrop-filter: blur(16px);\n}`);
      setCustomJsInput(currentSelectedBlock.data?.customJs || `// Injection de scripts (Tracking Pixels, Event Listeners)\nconsole.log("Bloc actif : ${currentSelectedBlock.name}");`);
    }
  }, [selectedBlockId]);

  // ============================================================================
  // GESTION DU DRAG & DROP PERMISSIF & TOLÉRANT (CANVAS & ZONES D'INSERTION)
  // ============================================================================
  const handleDragStart = (e, blockTemplate) => {
    e.dataTransfer.setData('application/json', JSON.stringify(blockTemplate));
    e.dataTransfer.setData('text/plain', JSON.stringify(blockTemplate));
    e.dataTransfer.effectAllowed = 'copy';
    setIsDraggingActive(true);
  };

  const handleDragEnd = () => {
    setIsDraggingActive(false);
    setDropTargetZone(null);
    dragCounterRef.current = 0;
  };

  const handleCanvasDragEnter = (e) => {
    e.preventDefault();
    dragCounterRef.current += 1;
    setIsDraggingActive(true);
  };

  const handleCanvasDragLeave = (e) => {
    e.preventDefault();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      setIsDraggingActive(false);
      setDropTargetZone(null);
      dragCounterRef.current = 0;
    }
  };

  const handleCanvasDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const insertBlockAtIndex = (blockTemplate, targetIndex) => {
    const newBlock = {
      id: `block-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type: blockTemplate.type,
      name: blockTemplate.name,
      data: { ...blockTemplate.defaultData }
    };

    setFunnelCanvasData(prev => {
      const currentList = [...(prev[activeStepId] || [])];
      const safeIndex = typeof targetIndex === 'number'
        ? Math.max(0, Math.min(targetIndex, currentList.length))
        : currentList.length;
      currentList.splice(safeIndex, 0, newBlock);
      return {
        ...prev,
        [activeStepId]: currentList
      };
    });
    setSelectedBlockId(newBlock.id);
    return newBlock;
  };

  const handleDropAtIndex = (e, targetIndex) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingActive(false);
    setDropTargetZone(null);
    dragCounterRef.current = 0;

    try {
      const rawData = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (!rawData) return;
      const blockTemplate = JSON.parse(rawData);
      insertBlockAtIndex(blockTemplate, targetIndex);
      try { playValidationBeep(); } catch (err) {}
      triggerToast(`✨ Bloc "${blockTemplate.name}" inséré avec succès !`);
    } catch (err) {
      console.error('Drop error:', err);
    }
  };

  const handleCanvasDrop = (e) => {
    e.preventDefault();
    setIsDraggingActive(false);
    setDropTargetZone(null);
    dragCounterRef.current = 0;

    try {
      const rawData = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      if (!rawData) return;
      const blockTemplate = JSON.parse(rawData);

      if (typeof dropTargetZone === 'number') {
        insertBlockAtIndex(blockTemplate, dropTargetZone);
      } else if (dropTargetZone === 'top') {
        insertBlockAtIndex(blockTemplate, 0);
      } else {
        insertBlockAtIndex(blockTemplate, currentStepBlocks.length);
      }

      try { playValidationBeep(); } catch (err) {}
      triggerToast(`✨ Composant "${blockTemplate.name}" déposé avec succès !`);
    } catch (err) {
      console.error('Drop error:', err);
    }
  };

  const addNewBlock = (blockTemplate) => {
    const newBlock = insertBlockAtIndex(blockTemplate, currentStepBlocks.length);
    triggerToast(`✨ Bloc "${blockTemplate.name}" ajouté au Canvas !`);
    return newBlock;
  };

  const moveBlock = (index, direction) => {
    const newBlocks = [...currentStepBlocks];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newBlocks.length) return;

    const temp = newBlocks[index];
    newBlocks[index] = newBlocks[targetIndex];
    newBlocks[targetIndex] = temp;

    setFunnelCanvasData(prev => ({
      ...prev,
      [activeStepId]: newBlocks
    }));
    try { playTapBeep(); } catch (e) {}
  };

  const duplicateBlock = (index) => {
    const original = currentStepBlocks[index];
    const duplicated = {
      ...original,
      id: `block-dup-${Date.now()}`,
      name: `${original.name} (Copie)`,
      data: { ...original.data }
    };
    const newBlocks = [...currentStepBlocks];
    newBlocks.splice(index + 1, 0, duplicated);

    setFunnelCanvasData(prev => ({
      ...prev,
      [activeStepId]: newBlocks
    }));
    setSelectedBlockId(duplicated.id);
    try { playValidationBeep(); } catch (e) {}
  };

  const deleteBlock = (index) => {
    const newBlocks = currentStepBlocks.filter((_, idx) => idx !== index);
    setFunnelCanvasData(prev => ({
      ...prev,
      [activeStepId]: newBlocks
    }));
    if (newBlocks.length > 0) {
      setSelectedBlockId(newBlocks[Math.max(0, index - 1)].id);
    } else {
      setSelectedBlockId(null);
    }
    try { playCancelSound(); } catch (e) {}
  };

  const pushHistorySnapshot = useCallback((snapshot) => {
    setUndoHistory((prev) => [...prev.slice(-24), snapshot]);
    setRedoHistory([]);
  }, []);

  const handleUndo = useCallback(() => {
    if (undoHistory.length === 0) return;
    playTapBeep();
    const previous = undoHistory[undoHistory.length - 1];
    setUndoHistory((prev) => prev.slice(0, -1));
    setRedoHistory((prev) => [...prev, funnelCanvasData]);
    setFunnelCanvasData(previous);
  }, [undoHistory, funnelCanvasData]);

  const handleRedo = useCallback(() => {
    if (redoHistory.length === 0) return;
    playTapBeep();
    const next = redoHistory[redoHistory.length - 1];
    setRedoHistory((prev) => prev.slice(0, -1));
    setUndoHistory((prev) => [...prev, funnelCanvasData]);
    setFunnelCanvasData(next);
  }, [redoHistory, funnelCanvasData]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleUndo, handleRedo]);

  const updateSelectedBlock = (field, value) => {
    if (!selectedBlockId) return;
    pushHistorySnapshot(funnelCanvasData);
    let targetBlockType = null;
    setFunnelCanvasData(prev => ({
      ...prev,
      [activeStepId]: prev[activeStepId].map(block => {
        if (block.id === selectedBlockId) {
          targetBlockType = block.type;
          return {
            ...block,
            data: {
              ...block.data,
              [field]: value
            }
          };
        }
        return block;
      })
    }));

    // Synchronisation bidirectionnelle : si l'utilisateur modifie le Hero de la page de vente dans l'inspecteur,
    // on synchronise immédiatement customizationSettings et tempSettings pour éviter tout écrasement ultérieur.
    if (activeStepId === 'sales' && (targetBlockType === 'hero_live_masterclass' || targetBlockType === 'hero' || selectedBlockId === 'block-sales-hero')) {
      const settingsMap = {
        headline: 'funnelTitle',
        subheadline: 'funnelSubtitle',
        price: 'salePrice',
        originalPrice: 'originalPrice',
        promoBadge: 'discountBadge',
        instructorName: 'instructorName',
        instructorRole: 'instructorRole',
        image: 'ogImageUrl'
      };
      const settingKey = settingsMap[field];
      if (settingKey) {
        setCustomizationSettings(prev => {
          const next = { ...prev, [settingKey]: value };
          try {
            localStorage.setItem('nana_funnel_custom_settings', JSON.stringify(next));
          } catch (e) {}
          return next;
        });
        setTempSettings(prev => ({ ...prev, [settingKey]: value }));
      }
    }
  };

  const applyCodeInjection = () => {
    if (!selectedBlockId) return;
    updateSelectedBlock('customHtml', customHtmlInput);
    updateSelectedBlock('customCss', customCssInput);
    updateSelectedBlock('customJs', customJsInput);
    try { playValidationBeep(); } catch (e) {}
    triggerToast('Code HTML/CSS/JS injecté avec succès dans le Canvas ! ');
  };

  const effectiveSubdomain = (
    customizationSettings?.subdomain ||
    tempSettings?.subdomain ||
    'ia-masterclass'
  ).toLowerCase().trim().replace(/[^a-z0-9-]/g, '') || 'ia-masterclass';

  const handleSave = async () => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('nana_store_auth_user') || 'null');
      const storedSub = storedUser?.subscription || JSON.parse(localStorage.getItem('nana_store_sub') || 'null');
      const isSuperAdmin = storedUser?.role === 'super_admin' || storedUser?.role === 'SUPER_ADMIN';
      const isPaidSub = Boolean(
        isSuperAdmin ||
        (storedSub &&
          String(storedSub.status || '').toUpperCase() === 'ACTIVE' &&
          !String(storedSub.plan || storedSub.planId || '').toLowerCase().includes('free') &&
          !String(storedSub.plan || storedSub.planId || '').toLowerCase().includes('zero') &&
          !String(storedSub.plan || storedSub.planId || '').toLowerCase().includes('pay-as-you-go'))
      );
      if (!isPaidSub) {
        const { consumePaygModuleUsage } = await import('../../services/paygBillingService');
        const paygRes = await consumePaygModuleUsage({
          ownerKey: storedUser?.storeId || storedUser?.uid || storedUser?.id || '',
          moduleId: 'sales-funnel-pro',
          actionLabel: 'Publication Tunnel de Vente Ultimate',
          hasActivePaidSubscription: false,
          isSuperAdmin: false,
        });
        if (!paygRes.allowed) {
          alert(paygRes.message || 'Solde NaNa Wallet insuffisant (5 000 F CFA requis pour publier un tunnel de vente).');
          return;
        }
      }
    } catch {}
    const liveTheme = resolveFunnelTheme({ settings: customizationSettings });
    try { playCashChime(); } catch (e) {}
    setSaveStatus('saving');
    incrementStoredFunnelsCount();

    const rawCustom = customizationSettings.customDomain;
    const cleanCustomDomain = rawCustom ? cleanDomain(rawCustom) : null;
    const isRealCustom = customizationSettings.hostingType === 'custom_domain' && cleanCustomDomain && !cleanCustomDomain.endsWith('.nanasore.com') && !cleanCustomDomain.endsWith('.nsore.shop');

    const cleanedSteps = {};
    Object.keys(funnelCanvasData || {}).forEach(stepKey => {
      cleanedSteps[stepKey] = (funnelCanvasData[stepKey] || []).map(b => {
        const cleanData = { ...(b.data || {}) };
        if (!cleanData.customBtnColor) {
          delete cleanData.btnBgColor;
          delete cleanData.btnTextColor;
          delete cleanData.glowColor;
        }
        if (!cleanData.customBlockBg) {
          delete cleanData.bgColor;
        }
        return { ...b, data: cleanData };
      });
    });

    const salesBlocks = (cleanedSteps.sales && cleanedSteps.sales.length > 0) ? cleanedSteps.sales : currentStepBlocks;
    const heroSales = salesBlocks.find(b => b.type === 'hero_live_masterclass' || b.type === 'hero')?.data || {};

    const funnelPayload = {
      id: effectiveSubdomain,
      slug: effectiveSubdomain,
      subdomain: effectiveSubdomain,
      productId: activeSource?.id || effectiveSubdomain,
      customDomain: isRealCustom ? cleanCustomDomain : null,
      hostingType: isRealCustom ? 'custom_domain' : 'path',
      title: heroSales.headline || customizationSettings.funnelTitle || activeSource?.title || 'Tunnel de Vente',
      funnelTitle: heroSales.headline || customizationSettings.funnelTitle || activeSource?.title || 'Tunnel de Vente',
      subtitle: heroSales.subheadline || customizationSettings.funnelSubtitle || activeSource?.subtitle || '',
      metaTitle: customizationSettings.metaTitle || heroSales.headline || customizationSettings.funnelTitle || activeSource?.title || 'Offre Spéciale',
      metaDescription: customizationSettings.metaDescription || heroSales.subheadline || customizationSettings.funnelSubtitle || 'Vente flash et commande rapide.',
      ogImageUrl: heroSales.image || customizationSettings.ogImageUrl || activeSource?.image || '',
      salePrice: Number(heroSales.price) || Number(customizationSettings.salePrice) || activeSource?.price || 25000,
      originalPrice: Number(heroSales.originalPrice) || Number(customizationSettings.originalPrice) || (customizationSettings.salePrice ? Number(customizationSettings.salePrice) * 1.5 : 45000),
      merchantWhatsapp: customizationSettings.merchantWhatsapp || '',
      currency: customizationSettings.currency || 'FCFA',
      product: activeSource || null,
      products: activeSource ? [activeSource] : [],
      source: activeSource,
      steps: cleanedSteps,
      // La vue en ligne affiche toujours la page de vente (et non l'étape ouverte dans l'éditeur)
      blocks: salesBlocks,
      brandColor: liveTheme.primary,
      primaryColor: liveTheme.primary,
      accentColor: liveTheme.accent,
      bgColor: liveTheme.bg,
      settings: {
        ...customizationSettings,
        funnelTitle: heroSales.headline || customizationSettings.funnelTitle,
        funnelSubtitle: heroSales.subheadline || customizationSettings.funnelSubtitle,
        salePrice: Number(heroSales.price) || Number(customizationSettings.salePrice),
        originalPrice: Number(heroSales.originalPrice) || Number(customizationSettings.originalPrice),
        brandColor: liveTheme.primary,
        primaryColor: liveTheme.primary,
        accentColor: liveTheme.accent,
        bgColor: liveTheme.bg
      },
      funnelType: 'ultimate',
      funnelStudio: 'ultimate_studio',
      linkPrefix: 'f',
      isPublished: true,
      updatedAt: new Date().toISOString()
    };

    const allAliases = Array.from(new Set([
      effectiveSubdomain,
      customizationSettings?.subdomain,
      ...(['ia-masterclass', 'ia'].includes(effectiveSubdomain) ? ['ia-masterclass', 'ia'] : [])
    ].filter(Boolean).map(s => String(s).toLowerCase().trim().replace(/[^a-z0-9-]/g, ''))));

    try {
      allAliases.forEach(alias => {
        localStorage.setItem(`nana_funnel_f_${alias}`, JSON.stringify(funnelPayload));
        localStorage.setItem(`nana_funnel_f-${alias}`, JSON.stringify(funnelPayload));
        localStorage.setItem(`nana_funnel_${alias}`, JSON.stringify(funnelPayload));
      });
      localStorage.setItem('nana_funnel_custom_settings', JSON.stringify(funnelPayload.settings));
    } catch (e) {}

    try {
      for (const alias of allAliases) {
        await registerSubdomainInFirebase(alias, funnelPayload.title, { ...funnelPayload, slug: alias, subdomain: alias });
        await saveFunnelConfig({ ...funnelPayload, slug: alias, subdomain: alias });
      }

      if (isRealCustom && cleanCustomDomain) {
        await saveTenantCustomDomain(effectiveSubdomain, cleanCustomDomain, {
          storeName: funnelPayload.title,
          type: 'funnel',
          vendorType: 'funnel',
          funnelId: effectiveSubdomain,
          funnelSlug: effectiveSubdomain,
          dealSlug: effectiveSubdomain,
          logoUrl: funnelPayload.ogImageUrl || '',
          primaryColor: funnelPayload.brandColor || '#f59e0b',
          funnelData: funnelPayload,
          whiteLabel: {
            hidePoweredBy: true,
            hideReceiptLogo: true
          }
        });
      }
    } catch (e) {
      console.warn('[ULTIMATE-FUNNEL-BUILDER] Erreur storage handleSave:', e);
    }


    setSaveStatus('saved');
    if (onSave) onSave(funnelPayload);
    if (isRealCustom && cleanCustomDomain) {
      triggerToast(`💾 Tunnel enregistré et lié au domaine : https://${cleanCustomDomain} `);
    } else {
      triggerToast(`💾 Tunnel enregistré ! Lien direct : https://nsore.shop/f/${effectiveSubdomain}`);
    }
    setTimeout(() => setSaveStatus('idle'), 2500);
  };

  // Gestion Multi-Pages (ajout / suppression de pages pour sites web & thèmes complets)
  const handleAddCustomPage = (pageLabel) => {
    const cleanName = String(pageLabel || '').trim();
    if (!cleanName) return;
    const baseSlug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'page';
    let uniqueId = baseSlug;
    let counter = 2;
    while (allPages.some((p) => p.id === uniqueId)) {
      uniqueId = `${baseSlug}-${counter++}`;
    }

    const newPage = { id: uniqueId, name: cleanName, isCustom: true };
    setCustomPages((prev) => [...prev, newPage]);

    // Copier l'en-tête et le pied de page globaux s'ils existent sur la page active, + un Hero starter
    const existingHeader = (funnelCanvasData[activeStepId] || []).find((b) => b.type === 'funnel_header_pro');
    const existingFooter = (funnelCanvasData[activeStepId] || []).find((b) => b.type === 'funnel_footer_pro');
    const starterHero = {
      id: `block-${uniqueId}-hero-${Date.now()}`,
      type: 'hero_live_masterclass',
      name: `Hero — ${cleanName}`,
      data: {
        headline: cleanName,
        subheadline: `Section personnalisée de votre page ${cleanName}. Modifiez le texte, les visuels et les couleurs librement.`,
        promoBadge: cleanName.toUpperCase(),
        buttonText: 'Découvrir maintenant'
      }
    };
    const starterBlocks = [
      ...(existingHeader ? [{ ...existingHeader, id: `${existingHeader.id}-${uniqueId}` }] : []),
      starterHero,
      ...(existingFooter ? [{ ...existingFooter, id: `${existingFooter.id}-${uniqueId}` }] : [])
    ];

    setFunnelCanvasData((prev) => ({
      ...prev,
      [uniqueId]: starterBlocks
    }));
    setActiveStepId(uniqueId);
    setSelectedBlockId(starterHero.id);
    setIsAddPageModalOpen(false);
    setNewPageName('');
    try { playValidationBeep(); } catch (e) {}
    triggerToast(`📄 Page "${cleanName}" ajoutée au site !`);
  };

  const handleDeleteCustomPage = (pageId) => {
    setCustomPages((prev) => prev.filter((p) => p.id !== pageId));
    setFunnelCanvasData((prev) => {
      const next = { ...prev };
      delete next[pageId];
      return next;
    });
    if (activeStepId === pageId) {
      setActiveStepId('sales');
    }
    triggerToast('🗑️ Page personnalisée supprimée.');
  };

  const handleRenamePage = (pageId, currentName) => {
    if (typeof window === 'undefined') return;
    const nextName = window.prompt('Nouveau nom de la page :', currentName);
    if (!nextName || !nextName.trim()) return;
    const clean = nextName.trim();
    setCustomPages((prev) => prev.map((p) => (p.id === pageId ? { ...p, name: clean } : p)));
    setCustomizationSettings((prev) => ({
      ...prev,
      pageNameOverrides: {
        ...(prev?.pageNameOverrides || {}),
        [pageId]: clean,
      },
    }));
    try { playValidationBeep(); } catch {}
    triggerToast(`✏️ Page renommée en "${clean}" !`);
  };

  const handleSetHomePage = (pageId) => {
    setCustomizationSettings((prev) => ({
      ...prev,
      homeStepId: pageId,
    }));
    try { playValidationBeep(); } catch {}
    triggerToast('🏠 Page définie comme Accueil principal !');
  };

  const handleSyncGlobalBlockToAllPages = (sourceBlock) => {
    if (!sourceBlock || !['funnel_header_pro', 'funnel_footer_pro'].includes(sourceBlock.type)) return;
    const isHeader = sourceBlock.type === 'funnel_header_pro';
    setFunnelCanvasData((prev) => {
      const next = { ...prev };
      allPages.forEach((p) => {
        const list = Array.isArray(next[p.id]) ? [...next[p.id]] : [];
        const existingIdx = list.findIndex((b) => b.type === sourceBlock.type);
        const clonedBlock = {
          ...sourceBlock,
          id: existingIdx >= 0 ? list[existingIdx].id : `${sourceBlock.type}-${p.id}-${Date.now()}`,
          data: JSON.parse(JSON.stringify(sourceBlock.data || {})),
          pixelStyle: sourceBlock.pixelStyle ? JSON.parse(JSON.stringify(sourceBlock.pixelStyle)) : undefined
        };
        if (existingIdx >= 0) {
          list[existingIdx] = clonedBlock;
        } else if (isHeader) {
          list.unshift(clonedBlock);
        } else {
          list.push(clonedBlock);
        }
        next[p.id] = list;
      });
      return next;
    });
    try { playValidationBeep(); } catch (e) {}
    triggerToast(
      isHeader
        ? `🌐 Entête appliqué à toutes les ${allPages.length} pages !`
        : `🌐 Pied de page appliqué à toutes les ${allPages.length} pages !`
    );
  };

  const handleImportThemeKit = () => {
    const parsed = parseThemeKitJson(importThemeKitText);
    if (!parsed) {
      triggerToast('❌ JSON Thème Kit invalide. Vérifiez le format.');
      return;
    }
    const importedCustom = parsed.pages.filter(
      (p) => !FUNNEL_JOURNEY_STEPS.some((s) => s.id === p.id)
    );
    setCustomPages(importedCustom);
    setFunnelCanvasData((prev) => ({
      ...prev,
      ...parsed.stepsData
    }));
    if (parsed.themeMeta) {
      setCustomizationSettings((prev) => ({
        ...prev,
        funnelTitle: parsed.themeMeta.title || prev.funnelTitle,
        funnelSubtitle: parsed.themeMeta.subtitle || prev.funnelSubtitle,
        primaryColor: parsed.themeMeta.primaryColor || prev.primaryColor,
        accentColor: parsed.themeMeta.accentColor || prev.accentColor,
        bgColor: parsed.themeMeta.bgColor || prev.bgColor,
        installedExtensions: parsed.installedExtensions || prev.installedExtensions || {}
      }));
    }
    if (parsed.pages[0]?.id) {
      setActiveStepId(parsed.pages[0].id);
    }
    setShowImportThemeKit(false);
    setImportThemeKitText('');
    setIsElementorModalOpen(false);
    try { playValidationBeep(); } catch (e) {}
    triggerToast(`✅ Thème Kit importé (${parsed.pages.length} page(s)) !`);
  };

  const handleApplyPresetThemeKit = (kit) => {
    if (!kit) return;
    const importedCustom = (kit.pages || []).filter(
      (p) => !FUNNEL_JOURNEY_STEPS.some((s) => s.id === p.id)
    );
    setCustomPages(importedCustom);
    setFunnelCanvasData((prev) => ({
      ...prev,
      ...JSON.parse(JSON.stringify(kit.stepsData || {}))
    }));
    const clonedAppState = kit.themeKit?.settings?.appState || kit.appState;
    if (clonedAppState && typeof clonedAppState === 'object') {
      try {
        Object.entries(clonedAppState).forEach(([k, v]) => {
          appStore.set(k, v);
        });
      } catch (e) {}
    }
    if (kit.themeMeta) {
      setCustomizationSettings((prev) => ({
        ...prev,
        funnelTitle: kit.themeMeta.title || prev.funnelTitle,
        funnelSubtitle: kit.themeMeta.subtitle || prev.funnelSubtitle,
        primaryColor: kit.themeMeta.primaryColor || prev.primaryColor,
        accentColor: kit.themeMeta.accentColor || prev.accentColor,
        bgColor: kit.themeMeta.bgColor || prev.bgColor
      }));
    }
    if (kit.pages?.[0]?.id) {
      setActiveStepId(kit.pages[0].id);
    }
    setIsThemeKitsModalOpen(false);
    try { playValidationBeep(); } catch (e) {}
    triggerToast(`🎨 Kit "${kit.name}" appliqué (${kit.pages?.length || 1} pages + AppState) !`);
  };

  React.useEffect(() => {
    try {
      const pendingRaw = localStorage.getItem('nana_pending_cloned_kit_v1');
      if (pendingRaw) {
        localStorage.removeItem('nana_pending_cloned_kit_v1');
        const pendingKit = JSON.parse(pendingRaw);
        if (pendingKit) {
          handleApplyPresetThemeKit(pendingKit);
        }
      }
    } catch (e) {}
  }, []);

  const exporterParams = useMemo(
    () => ({
      title: customizationSettings?.funnelTitle || activeSource?.title || 'Mon Site Web',
      subtitle: customizationSettings?.funnelSubtitle || activeSource?.subtitle || '',
      pages: allPages.map(({ id, name, isCustom }) => ({ id, name, slug: id, isCustom: Boolean(isCustom) })),
      stepsData: funnelCanvasData,
      brandColor: customizationSettings?.primaryColor,
      primaryColor: customizationSettings?.primaryColor,
      accentColor: customizationSettings?.accentColor,
      bgColor: customizationSettings?.bgColor,
      salePrice: customizationSettings?.salePrice || activeSource?.price,
      currency: customizationSettings?.currency || 'FCFA',
      activePageId: activeStepId,
      webhookUrl: customizationSettings?.webhookUrl || '',
      whatsappPhone: customizationSettings?.merchantWhatsapp || '',
      installedExtensions: customizationSettings?.installedExtensions || {},
      metaPixelId: customizationSettings?.metaPixelId || '',
      googleAnalyticsId: customizationSettings?.googleAnalyticsId || '',
      tiktokPixelId: customizationSettings?.tiktokPixelId || '',
      gtmId: customizationSettings?.gtmId || ''
    }),
    [customizationSettings, activeSource, allPages, funnelCanvasData, activeStepId]
  );

  // Export JSON Elementor enrichi (widgets natifs)
  const generateElementorJson = () => generateRichElementorJson(exporterParams, activeStepId);

  const funnelOrigin = typeof window !== 'undefined'
    ? (window.location.hostname.includes('localhost') ? window.location.origin : 'https://nsore.shop')
    : 'https://nsore.shop';
  const publicFunnelUrl = useMemo(() => {
    if (customizationSettings.hostingType === 'custom_domain' && customizationSettings.customDomain) {
      return `https://${customizationSettings.customDomain.replace(/^https?:\/\//, '')}`;
    }
    const slug = effectiveSubdomain || 'offre';
    return `${funnelOrigin}/f/${slug}`;
  }, [customizationSettings.hostingType, customizationSettings.customDomain, effectiveSubdomain, funnelOrigin]);

  const directPathUrl = publicFunnelUrl;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[200] h-[100dvh] w-full overflow-hidden bg-[#020612] flex flex-col font-sans select-none text-slate-100">
      
      {/* ================================================================== */}
      {/* 1. LE MENU SUPÉRIEUR FIXE (NAVIGATION & HUB DE PUBLICATION)       */}
      {/* ================================================================== */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 w-full px-2.5 sm:px-4 bg-[#071126]/95 border-b border-blue-900/50 flex items-center justify-between gap-2 shrink-0 backdrop-blur-xl shadow-2xl select-none">
        
        {/* Identité & Données reçues du Cours/Webinaire */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 lg:min-w-0">
          {/* Bouton de Retour */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              if (onClose) onClose();
            }}
            className="p-2 sm:px-3 sm:py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 hover:text-white border border-blue-500/35 transition active:scale-95 cursor-pointer flex items-center gap-1.5 shrink-0 shadow-sm"
            title="Retour au Dashboard"
          >
            <ArrowLeft className="w-4 h-4 text-blue-400" />
            <span className="hidden md:inline text-xs font-bold">Retour</span>
          </button>

          <div className="hidden lg:flex w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-tr from-blue-700 via-blue-600 to-blue-500 items-center justify-center shadow-lg shadow-blue-600/30 text-white font-black shrink-0">
            <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>

          <div className="hidden lg:block truncate">
            <div className="flex items-center gap-2">
              <h1 className="text-xs sm:text-base font-black text-white tracking-tight flex items-center gap-1.5 truncate">
                <span className="truncate">Apps Forger</span>
                <Zap className="w-4 h-4 text-blue-400 shrink-0" />
              </h1>

              {/* Badge du type de source */}
              <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-[10px] font-bold text-indigo-300 shrink-0">
                {activeSource.type === 'course' ? <GraduationCap className="w-3 h-3 text-indigo-400" /> : <Video className="w-3 h-3 text-rose-400" />}
                <span>{customizationSettings?.headerBadge || (activeSource.type === 'course' ? 'Espace Professeurs' : 'Live / Webinaire')}</span>
              </span>
            </div>

            <p className="text-[11px] sm:text-xs text-slate-400 truncate max-w-[140px] sm:max-w-xs md:max-w-md">
              {customizationSettings?.funnelTitle || activeSource.title}
            </p>
          </div>
        </div>

        {/* Sélecteur de Pages & Parcours Client (Multi-Pages & Site Web Complet) */}
        <div className="hidden lg:flex items-center bg-[#040a18]/90 p-1 rounded-2xl border border-blue-900/50 max-w-[46vw] overflow-x-auto no-scrollbar">
          {allPages.map((step) => {
            const Icon = step.icon || Layout;
            const isActive = activeStepId === step.id;
            return (
              <div key={step.id} className="relative flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    try { playTapBeep(); } catch (e) {}
                    setActiveStepId(step.id);
                  }}
                  className={`relative px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isActive ? 'text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="ultimateStepperIndicator"
                      className="absolute inset-0 bg-gradient-to-r from-blue-700/40 to-blue-500/30 border border-blue-500/50 rounded-xl"
                      transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                    />
                  )}
                  <Icon className={`w-3.5 h-3.5 relative z-10 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                  {step.isHome && <Home className="w-3 h-3 relative z-10 text-blue-400" title="Page d'Accueil" />}
                  <span className="relative z-10 whitespace-nowrap">{step.name}</span>
                  <span className="relative z-10 text-[10px] font-mono text-blue-300 bg-blue-500/15 px-1.5 py-0.2 rounded-md border border-blue-500/30">
                    {step.conversion}
                  </span>
                </button>
                {isActive && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRenamePage(step.id, step.name);
                      }}
                      title="Renommer cette page"
                      className="relative z-10 p-1 rounded-lg text-slate-400 hover:text-blue-300 hover:bg-blue-500/10 cursor-pointer"
                    >
                      <Type className="w-3 h-3" />
                    </button>
                    {!step.isHome && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetHomePage(step.id);
                        }}
                        title="Définir comme page d'Accueil"
                        className="relative z-10 p-1 rounded-lg text-slate-400 hover:text-blue-300 hover:bg-blue-500/10 cursor-pointer"
                      >
                        <Home className="w-3 h-3" />
                      </button>
                    )}
                  </>
                )}
                {step.isCustom && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteCustomPage(step.id);
                    }}
                    title="Supprimer cette page"
                    className="relative z-10 -ml-1 mr-1 p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsAddPageModalOpen(true);
            }}
            className="ml-1 px-2.5 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/40 text-[11px] font-black flex items-center gap-1 cursor-pointer shrink-0 transition"
            title="Ajouter une nouvelle page (Accueil, À propos, Catalogue, Contact...)"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Page</span>
          </button>
        </div>

        {/* Actions & Hub de Publication */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* Undo / Redo rapides sur Mobile */}
          <div className="flex lg:hidden items-center gap-0.5 bg-slate-950 p-0.5 rounded-xl border border-slate-800 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoHistory.length === 0}
              title="Annuler"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-300 disabled:opacity-25 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoHistory.length === 0}
              title="Rétablir"
              className="p-2 rounded-lg hover:bg-slate-800 text-slate-300 disabled:opacity-25 cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
          
          {/* Bouton Historique & Versioning Visuel */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsVersionsDrawerOpen(true);
            }}
            className="px-2.5 sm:px-3 py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/35 hover:border-blue-400 text-blue-100 hover:text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shrink-0 shadow-sm"
            title="Historique des versions (LocalStorage + Supabase TTL)"
          >
            <History className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden xl:inline">Versions ({builderVersions.length})</span>
          </button>

          {/* Bouton Collaboration Temps Réel (Live Collab) */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsCollabPopoverOpen((o) => !o)}
              className={`px-2.5 sm:px-3 py-2 rounded-xl border font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-sm ${
                isCollabEnabled
                  ? 'bg-blue-600/25 border-blue-400 text-white'
                  : 'bg-[#0d1b38] hover:bg-[#13264d] border-blue-500/35 hover:border-blue-400 text-blue-100 hover:text-white'
              }`}
              title="Collaboration temps réel & curseurs partagés"
            >
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden xl:inline">
                {isCollabEnabled
                  ? `Live (${collabPeers.length + 1})`
                  : 'Live Collab'}
              </span>
              {isCollabEnabled && (
                <span
                  className={`w-2 h-2 rounded-full ${
                    isCollabConnected ? 'bg-emerald-400 animate-pulse' : 'bg-blue-400'
                  }`}
                />
              )}
            </button>

            {isCollabPopoverOpen && (
              <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl p-4 z-50 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-black text-white">Collaboration Temps Réel</div>
                    <div className="text-[11px] text-slate-400">
                      {isCollabEnabled
                        ? isCollabConnected
                          ? `Connecté • ${collabPeers.length + 1} actif(s)`
                          : 'Connexion Supabase Realtime...'
                        : 'Session collaborative inactive'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsCollabPopoverOpen(false)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isCollabEnabled;
                      setIsCollabEnabled(next);
                      triggerToast(
                        next
                          ? '🟢 Live Collab activé ! Partagez le lien pour éditer ensemble.'
                          : 'Live Collab désactivé.'
                      );
                    }}
                    className={`flex-1 py-2 rounded-xl font-bold transition ${
                      isCollabEnabled
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {isCollabEnabled ? 'Quitter la session' : 'Démarrer Live Collab'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCollabEnabled) setIsCollabEnabled(true);
                      try {
                        navigator.clipboard.writeText(getCollabShareUrl());
                        triggerToast('🔗 Lien Live Collab copié !');
                      } catch {}
                    }}
                    className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold inline-flex items-center gap-1"
                    title="Copier le lien d'invitation"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Inviter</span>
                  </button>
                </div>

                {isCollabEnabled && (
                  <div className="pt-2 border-t border-slate-800 space-y-1.5 max-h-40 overflow-y-auto">
                    <div className="text-[10px] uppercase font-bold text-slate-400">
                      Participants ({collabPeers.length + 1})
                    </div>
                    <div className="flex items-center justify-between text-[11px] bg-slate-950/70 px-2.5 py-1.5 rounded-lg">
                      <span className="font-semibold text-white">Vous ({customizationSettings?.instructorName || 'Créateur'})</span>
                      <span className="text-emerald-400 font-bold">En ligne</span>
                    </div>
                    {collabPeers.map((p) => (
                      <div
                        key={p.clientId}
                        className="flex items-center justify-between text-[11px] bg-slate-950/70 px-2.5 py-1.5 rounded-lg"
                      >
                        <span className="flex items-center gap-1.5 font-semibold text-slate-200 truncate">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: p.color }}
                          />
                          <span className="truncate">{p.userName}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {p.activePageId || 'canvas'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bouton Paramètres & Personnalisation (Desktop — sur mobile dans la barre Elementor en bas) */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsCustomizationModalOpen(true);
            }}
            className="hidden lg:flex px-3 py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 hover:text-white border border-blue-500/35 hover:border-blue-400 font-bold text-xs items-center gap-1.5 transition active:scale-95 cursor-pointer shadow-sm group shrink-0"
            title="Paramètres généraux, branding, design et personnalisation du tunnel"
          >
            <Settings className="w-3.5 h-3.5 text-blue-400 group-hover:rotate-90 transition-transform duration-300" />
            <span>Paramètres &amp; Personnalisation</span>
          </button>

          {/* Bouton IA Canvas Builder (Desktop — sur mobile dans la barre Elementor en bas) */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsAiChatOpen(true);
            }}
            className="hidden lg:flex px-3 py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 hover:text-white border border-blue-500/35 hover:border-blue-400 text-xs font-bold items-center gap-1.5 transition cursor-pointer shadow-sm shrink-0"
            title="Demander conseil ou générer un bloc essentiel avec Mentor code"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>IA Canvas</span>
          </button>

          {/* Bouton Marketplace de Thèmes & Sites Web (Explorer, Vendre, Activer) */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsThemeKitsModalOpen(true);
            }}
            className="hidden lg:flex px-3 py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 hover:text-white text-xs font-bold items-center gap-1.5 transition cursor-pointer border border-blue-500/35 hover:border-blue-400 shadow-sm shrink-0"
            title="Explorer la Marketplace de Thèmes ou vendre votre création (80% créateur)"
          >
            <Palette className="w-3.5 h-3.5 text-blue-400" />
            <span>Marketplace Thèmes</span>
          </button>

          {/* Bouton Studio d'Exportation HTML / CSS / JSON */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsElementorModalOpen(true);
            }}
            className="hidden lg:flex px-3 py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 hover:text-white text-xs font-bold items-center gap-1.5 transition cursor-pointer border border-blue-500/35 hover:border-blue-400 shadow-sm shrink-0"
            title="Exporter en HTML/CSS autonome, CSS global, Thème Kit JSON ou Structure Page JSON"
          >
            <FileCode2 className="w-3.5 h-3.5 text-blue-400" />
            <span>Exporter HTML / JSON</span>
          </button>

          {/* ============================================================== */}
          {/* BOUTON D'ACTION PRINCIPAL : PUBLIER L'APP / SITE               */}
          {/* ============================================================== */}
          <div className="relative" ref={publishDropdownRef}>
            
            <button
              onClick={() => {
                try { playTapBeep(); } catch (e) {}
                setIsPublishDropdownOpen(!isPublishDropdownOpen);
              }}
              className="relative px-3 sm:px-4 py-2 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500 hover:from-blue-600 hover:to-blue-400 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-lg shadow-blue-600/35 active:scale-95 group overflow-hidden border border-blue-400/40"
            >
              <Rocket className="w-4 h-4 text-white relative z-10 group-hover:rotate-12 transition-transform" />
              <span className="relative z-10 hidden sm:inline">Publier App / Site</span>
              <span className="relative z-10 sm:hidden">Publier</span>
              <ChevronDown className={`w-3.5 h-3.5 relative z-10 transition-transform ${isPublishDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Menu Déroulant Premium de Publication */}
            <AnimatePresence>
              {isPublishDropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10, scale: 0.95 }}
                  transition={{ duration: 0.18 }}
                  className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] bg-slate-900 border border-slate-800 rounded-2xl p-2 shadow-2xl backdrop-blur-xl z-50 divide-y divide-slate-800/60"
                >
                  {/* Option 0 : Publier App / Site Web (Audit + 1-Clic + SPA) */}
                  <button
                    onClick={async () => {
                      setIsPublishDropdownOpen(false);
                      await handleSave();
                      setIsPublishAuditModalOpen(true);
                      try { playValidationBeep(); } catch (e) {}
                    }}
                    className="w-full p-2.5 rounded-xl hover:bg-slate-800/80 flex items-start gap-3 transition cursor-pointer text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Rocket className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white group-hover:text-indigo-300 transition">
                        Publier App / Site Web (1-Clic)
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Audit /100, React TSX, fallback SPA &amp; domaine custom.
                      </p>
                    </div>
                  </button>

                  {/* Option 1 : Publier sur le Web (Funnel) */}
                  <button
                    onClick={async () => {
                      setIsPublishDropdownOpen(false);
                      await handleSave();
                      setActivePublishModal('web');
                      try { playValidationBeep(); } catch (e) {}
                    }}
                    className="w-full p-2.5 rounded-xl hover:bg-slate-800/80 flex items-start gap-3 transition cursor-pointer text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white group-hover:text-emerald-300 transition">
                        Publier Tunnel sur le Web
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Génère une URL publique instantanée avec SSL et QR Code.
                      </p>
                    </div>
                  </button>

                  {/* Option 2 : Partager sur les Réseaux Sociaux */}
                  <button
                    onClick={async () => {
                      setIsPublishDropdownOpen(false);
                      await handleSave();
                      setActivePublishModal('social');
                      try { playValidationBeep(); } catch (e) {}
                    }}
                    className="w-full p-2.5 rounded-xl hover:bg-slate-800/80 flex items-start gap-3 transition cursor-pointer text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Share2 className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white group-hover:text-indigo-300 transition">
                        Partager sur les Réseaux
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Cartes optimisées pour WhatsApp, LinkedIn et Facebook.
                      </p>
                    </div>
                  </button>

                  {/* Option 3 : Publier en Interne */}
                  <button
                    onClick={async () => {
                      setIsPublishDropdownOpen(false);
                      await handleSave();
                      setActivePublishModal('internal');
                      try { playCashChime(); } catch (e) {}
                    }}
                    className="w-full p-2.5 rounded-xl hover:bg-slate-800/80 flex items-start gap-3 transition cursor-pointer text-left group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-blue-600/10 border border-blue-600/20 text-blue-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                      <Compass className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-white group-hover:text-blue-300 transition">
                        Publier en Interne
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Rend le tunnel visible dans le catalogue étudiant & la marketplace.
                      </p>
                    </div>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Icône unique Paramètres (roue dentée en haut sur Mobile) */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsCustomizationModalOpen(true);
            }}
            className="lg:hidden p-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-300 hover:text-white border border-blue-500/35 cursor-pointer shrink-0 active:scale-95 transition"
            title="Paramètres"
            aria-label="Paramètres"
          >
            <Settings className="w-4 h-4 text-blue-400" />
          </button>

          {/* Bouton Sidebar Dépliable sur Mobile (regroupe tous les boutons par priorité) */}
          <button
            type="button"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              setIsMobileMenuOpen(true);
            }}
            className="lg:hidden px-3 py-2 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 hover:text-white border border-blue-500/35 font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95 transition"
            title="Ouvrir le menu d'actions"
          >
            <Layers className="w-4 h-4 text-blue-400" />
            <span>Menu</span>
          </button>

          {/* Bouton Voir le Rendu en Direct (Desktop) */}
          <a
            href={publicFunnelUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              void handleSave();
            }}
            className="hidden lg:flex px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-bold text-xs items-center gap-1.5 transition cursor-pointer shrink-0"
            title="Voir le rendu en direct"
          >
            <Eye className="w-4 h-4" />
            <span>Voir</span>
          </a>

          {/* Bouton Sauvegarder (Desktop) */}
          <button
            onClick={handleSave}
            disabled={saveStatus === 'saving'}
            className="hidden lg:flex px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs items-center gap-1.5 transition cursor-pointer"
            title="Sauvegarder en brouillon"
          >
            {saveStatus === 'saving' ? (
              <RefreshCw className="w-4 h-4 animate-spin text-blue-400" />
            ) : saveStatus === 'saved' ? (
              <Check className="w-4 h-4 text-emerald-400" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{saveStatus === 'saved' ? 'Enregistré ✓' : 'Sauvegarder'}</span>
          </button>

          {/* Bouton Supprimer (Desktop) */}
          <button
            onClick={() => setIsDeleteModalOpen(true)}
            className="hidden lg:flex p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition cursor-pointer"
            title="Supprimer ce funnel"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          {/* Fermer (Desktop) */}
          <button
            onClick={() => {
              try { playTapBeep(); } catch (e) {}
              onClose();
            }}
            className="hidden lg:flex p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer ml-1"
            title="Fermer le constructeur"
          >
            <X className="w-5 h-5" />
          </button>

        </div>
      </header>

      {/* Bannière de Notification Toast */}
      {toastMessage && (
        <div className="absolute top-18 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-slate-900/95 border border-blue-600/50 text-blue-300 text-xs font-bold shadow-2xl backdrop-blur-md flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ================================================================== */}
      {/* 2. ESPACE DE TRAVAIL EN 3 ZONES INTERACTIVES (BANQUE, CANVAS, CODE) */}
      {/* ================================================================== */}
      <div className="flex-1 min-h-0 h-full w-full flex overflow-hidden relative">
        
        {/* ================================================================ */}
        {/* 2. LA BANQUE D'OUTILS (TIROIR MOBILE / FIXE DESKTOP)              */}
        {/* ================================================================ */}
        {/* Backdrop sombre sur mobile */}
        {isModulesOpen && (
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-200"
            onClick={() => setIsModulesOpen(false)}
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-50 w-3/4 sm:w-80 max-w-[85vw] lg:relative lg:translate-x-0 lg:w-80 lg:shrink-0 h-full max-h-full bg-slate-900/95 border-r border-slate-800/80 flex flex-col shadow-2xl backdrop-blur-md overflow-hidden select-none transform transition-transform duration-300 ease-in-out ${
            isModulesOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none lg:pointer-events-auto lg:translate-x-0'
          }`}
        >
          {/* En-tête fixe de la bibliothèque */}
          <div className="p-4 border-b border-slate-800/80 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-200">
                  Banque d&apos;Outils
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-blue-300 bg-blue-500/15 px-1.5 py-0.5 rounded border border-blue-500/30">
                  Prêt au Drop
                </span>
                {/* Bouton Fermer sur Mobile */}
                <button
                  type="button"
                  onClick={() => setIsModulesOpen(false)}
                  className="p-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-200 hover:text-white transition lg:hidden cursor-pointer border border-blue-500/30"
                  title="Fermer la banque d'outils"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Onglets Elementor : Outils de Base vs Sections Pré-faites */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#040a18] border border-blue-900/50">
              <button
                type="button"
                onClick={() => {
                  setToolboxTab('elements');
                  try { playTapBeep(); } catch {}
                }}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  toolboxTab === 'elements'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Outils de Base</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setToolboxTab('sections');
                  try { playTapBeep(); } catch {}
                }}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  toolboxTab === 'sections'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Sections Pro</span>
              </button>
            </div>

            {/* Recherche de blocs */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-blue-400/70" />
              <input
                type="text"
                value={toolSearchQuery}
                onChange={(e) => setToolSearchQuery(e.target.value)}
                placeholder={toolboxTab === 'elements' ? 'Chercher un outil (Flexbox, Titre, Image...)' : 'Chercher une section (Hero, CRO, Paiement...)'}
                className="w-full bg-[#040a18] border border-blue-900/50 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 transition"
              />
            </div>

            {/* Filtres par Catégorie (onglet Sections Pro) */}
            {toolboxTab === 'sections' && (
              <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
                {BLOCK_CATEGORIES.map(cat => (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 transition cursor-pointer ${
                      selectedCategory === cat.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#040a18] text-slate-400 hover:text-white border border-blue-900/40'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Contenu du Tiroir */}
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3 space-y-4 custom-scrollbar">
            {toolboxTab === 'elements' ? (
              (() => {
                const q = toolSearchQuery.trim().toLowerCase();
                const structureTypes = ['custom_tsx_app', 'atomic_spacer'];
                const basicTypes = [
                  ...(layoutSystemMode !== 'classic' ? ['flex_container'] : []),
                  ...(layoutSystemMode !== 'flexbox' ? ['grid_row_container'] : []),
                  'atomic_heading',
                  'atomic_text',
                  'atomic_image',
                  'autoplay_video',
                  'neon_pulse_cta',
                  'icon_feature_box_pro',
                  'webinar_registration_form',
                  'multistep_form',
                  'countdown_timer',
                  'accordion_pro',
                  'tabs_toggle_pro',
                  'html_shortcode_pro',
                  'funnel_header_pro',
                  'funnel_footer_pro',
                ];
                const matchQuery = (b) =>
                  !q || b.name.toLowerCase().includes(q) || b.description.toLowerCase().includes(q);
                const structureBlocks = structureTypes
                  .map((t) => READY_TO_USE_BLOCKS.find((b) => b.type === t))
                  .filter((b) => b && matchQuery(b));
                const basicBlocks = basicTypes
                  .map((t) => READY_TO_USE_BLOCKS.find((b) => b.type === t))
                  .filter((b) => b && matchQuery(b));

                const renderTile = (block) => {
                  const Icon = block.icon;
                  return (
                    <button
                      key={block.type}
                      type="button"
                      draggable
                      onDragStart={(e) => handleDragStart(e, block)}
                      onDragEnd={handleDragEnd}
                      onClick={() => {
                        addNewBlock(block);
                        try { playValidationBeep(); } catch (e) {}
                        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                          setIsModulesOpen(false);
                        }
                      }}
                      className="p-3 rounded-2xl bg-[#040a18]/90 border border-blue-900/40 hover:border-blue-500/70 hover:bg-[#08142c] active:scale-95 transition-all flex flex-col items-center justify-center text-center gap-2 cursor-pointer group shadow-sm"
                    >
                      <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-bold text-slate-100 leading-tight line-clamp-2">
                        {block.name}
                      </span>
                    </button>
                  );
                };

                return (
                  <>
                    {/* Sélecteur de système de mise en page (style Elementor : Flexbox vs Classique Colonnes) */}
                    <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#040a18] border border-blue-900/50">
                      {[
                        { id: 'all', label: 'Tous' },
                        { id: 'flexbox', label: 'Flexbox Pro' },
                        { id: 'classic', label: 'Classique' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLayoutSystemMode(opt.id)}
                          className={`py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                            layoutSystemMode === opt.id
                              ? 'bg-blue-600 text-white shadow'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {basicBlocks.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-blue-400">
                            Éléments de base
                          </span>
                          <span className="text-[9.5px] text-slate-500">Tap = Ajouter</span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {basicBlocks.map(renderTile)}
                        </div>
                      </div>
                    )}

                    {structureBlocks.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 px-1 block">
                          Structure avancée
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {structureBlocks.map(renderTile)}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()
            ) : (
              <>
                <p className="text-[11px] text-slate-400 font-medium px-1 flex items-center gap-1">
                  <MousePointer className="w-3 h-3 text-blue-400" />
                  <span>Glissez ou appuyez sur + Ajouter :</span>
                </p>

                {READY_TO_USE_BLOCKS
                  .filter(b => (selectedCategory === 'all' || b.category === selectedCategory) &&
                               (b.name.toLowerCase().includes(toolSearchQuery.toLowerCase()) || b.description.toLowerCase().includes(toolSearchQuery.toLowerCase())))
                  .map((block) => {
                    const Icon = block.icon;
                    return (
                      <div
                        key={block.type}
                        draggable
                        onDragStart={(e) => handleDragStart(e, block)}
                        onDragEnd={handleDragEnd}
                        className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 hover:border-blue-600/50 hover:bg-slate-800/40 transition-all duration-200 cursor-grab active:cursor-grabbing group shadow-sm flex flex-col gap-1.5 select-none relative overflow-hidden"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-xl bg-blue-600/10 border border-blue-600/20 text-blue-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                              <Icon className="w-3.5 h-3.5" />
                            </div>
                            <h4 className="font-bold text-xs text-white group-hover:text-blue-300 transition">
                              {block.name}
                            </h4>
                          </div>
                          {block.badge && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-blue-600/10 text-blue-400 border border-blue-600/20">
                              {block.badge}
                            </span>
                          )}
                        </div>

                        <p className="text-[10.5px] text-slate-400 leading-relaxed line-clamp-2">
                          {block.description}
                        </p>

                        <div className="pt-1.5 flex items-center justify-between border-t border-slate-800/60 text-[10px] text-slate-500">
                          <span>Glisser vers le centre</span>
                          <button
                            onClick={() => {
                              addNewBlock(block);
                              try { playValidationBeep(); } catch (e) {}
                              if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                                setIsModulesOpen(false);
                              }
                            }}
                            className="text-blue-400 hover:text-blue-300 font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Ajouter</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </>
            )}
          </div>

          {/* Bouton fixe en bas : "Importer des Outils Personnalisés" */}
          <div className="p-3 bg-slate-950 border-t border-slate-800/80 shrink-0">
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-blue-400" />
              <span>Importer des Outils Personnalisés</span>
            </button>
          </div>

        </aside>

        {/* ================================================================ */}
        {/* 3. LE CANVAS CENTRAL (ZONE DE CRÉATION DRAG & DROP WYSIWYG)        */}
        {/* ================================================================ */}
        <main
          className="flex-1 w-full min-h-0 h-full max-h-full bg-[#04060d] flex flex-col overflow-hidden relative"
          onDragOver={handleCanvasDragOver}
          onDragEnter={handleCanvasDragEnter}
          onDragLeave={handleCanvasDragLeave}
          onDrop={handleCanvasDrop}
        >
          {/* Sélecteur de Pages Mobile / Tablette (< lg) */}
          <div className="lg:hidden px-3 py-2 bg-slate-950/90 border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {allPages.map((step) => {
              const isActive = activeStepId === step.id;
              return (
                <div key={step.id} className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      try { playTapBeep(); } catch (e) {}
                      setActiveStepId(step.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition flex items-center gap-1 ${
                      isActive
                        ? 'bg-blue-600/20 text-blue-300 border border-blue-600/40'
                        : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-white'
                    }`}
                  >
                    {step.isHome && <span><Home className="w-3 h-3 inline text-blue-400" /></span>}
                    <span>{step.name}</span>
                  </button>
                  {isActive && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRenamePage(step.id, step.name)}
                        title="Renommer cette page"
                        className="p-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] cursor-pointer"
                      >
                        ✏️
                      </button>
                      {!step.isHome && (
                        <button
                          type="button"
                          onClick={() => handleSetHomePage(step.id)}
                          title="Définir comme page d'Accueil"
                          className="p-1 rounded-lg bg-slate-900 border border-slate-700 text-[11px] cursor-pointer"
                        >
                          🏠
                        </button>
                      )}
                    </>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => {
                try { playTapBeep(); } catch (e) {}
                setIsAddPageModalOpen(true);
              }}
              className="px-2.5 py-1 rounded-lg bg-blue-600/15 text-blue-300 border border-blue-600/30 text-[11px] font-black flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Page</span>
            </button>
          </div>

          {/* Barre d'Outils du Canvas (Sélecteur d'Écran Responsive) - Desktop uniquement (Mobile a Undo/Redo en haut) */}
          <div className="hidden lg:flex h-12 px-6 bg-slate-900/60 border-b border-slate-800/80 items-center justify-between shrink-0 backdrop-blur-sm z-20">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Canvas WYSIWYG :</span>
              <span className="text-white bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-700">
                {allPages.find(s => s.id === activeStepId)?.name || activeStepId}
              </span>
              <div className="flex items-center gap-1 ml-2 bg-slate-950 p-0.5 rounded-lg border border-slate-800">
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={undoHistory.length === 0}
                  title="Annuler (Ctrl+Z)"
                  className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-25 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoHistory.length === 0}
                  title="Rétablir (Ctrl+Y)"
                  className="p-1 rounded hover:bg-slate-800 text-slate-300 disabled:opacity-25 cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Sélecteur de périphérique */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
              <button
                onClick={() => setCanvasDevice('desktop')}
                className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  canvasDevice === 'desktop' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
                title="Grand Écran Ordinateur"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Desktop</span>
              </button>

              <button
                onClick={() => setCanvasDevice('tablet')}
                className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  canvasDevice === 'tablet' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
                title="Tablette Tactile"
              >
                <Tablet className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tablette</span>
              </button>

              <button
                onClick={() => setCanvasDevice('mobile')}
                className={`p-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  canvasDevice === 'mobile' ? 'bg-slate-800 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
                title="Smartphone Mobile"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mobile</span>
              </button>
            </div>
          </div>

          {/* Espace de Rendu du Canvas - Pleine largeur bord à bord sur Mobile, centré sur Desktop */}
          <div
            ref={canvasScrollRef}
            onMouseMove={(e) => {
              if (!isCollabEnabled) return;
              const rect = e.currentTarget.getBoundingClientRect();
              broadcastCursor(
                Math.round(e.clientX - rect.left),
                Math.round(e.clientY - rect.top + e.currentTarget.scrollTop)
              );
            }}
            className="flex-1 overflow-y-auto overflow-x-hidden h-full min-h-0 overscroll-contain p-0 pb-4 lg:p-8 lg:pb-24 flex flex-col items-center custom-scrollbar relative bg-gradient-to-b from-[#08142c] via-[#040a18] to-[#02040a]"
          >
            {/* Curseurs en direct des collaborateurs */}
            {isCollabEnabled &&
              collabPeers.map((peer) =>
                peer.cursor ? (
                  <div
                    key={peer.clientId}
                    className="pointer-events-none absolute z-50 flex items-start gap-1 transition-all duration-75"
                    style={{ left: peer.cursor.x, top: peer.cursor.y }}
                  >
                    <MousePointer
                      className="w-4 h-4 drop-shadow"
                      style={{ color: peer.color, fill: peer.color }}
                    />
                    <span
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-lg whitespace-nowrap"
                      style={{ background: peer.color }}
                    >
                      {peer.userName}
                    </span>
                  </div>
                ) : null
              )}

            {/* Bannière flottante d'aide au drop en cours de manipulation */}
            {isDraggingActive && (
              <div className="sticky top-2 z-40 mx-auto w-fit px-4 py-1.5 rounded-full bg-blue-600 text-white font-black text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2 mb-4">
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Zone de dépôt active : Déposez le bloc dans la zone de votre choix</span>
              </div>
            )}

            {(() => {
              const canvasTheme = resolveFunnelTheme({ settings: customizationSettings });
              return (
                <div
                  style={{
                    background: canvasTheme.pageGradient || canvasTheme.bg,
                    backgroundColor: canvasTheme.bg,
                    color: canvasTheme.text,
                    borderColor: canvasTheme.surfaceBorder,
                    fontFamily: customizationSettings?.fontFamily ? `${customizationSettings.fontFamily}, sans-serif` : undefined
                  }}
                  className={`transition-all duration-300 h-fit min-h-full pb-12 lg:pb-32 relative w-full overflow-x-hidden ${
                    canvasDevice === 'mobile'
                      ? 'lg:w-[380px] lg:rounded-[44px] lg:border-[8px] lg:border-slate-800 lg:shadow-[0_30px_90px_rgba(0,0,0,0.45)] lg:ring-1 lg:ring-slate-700/60'
                      : canvasDevice === 'tablet'
                      ? 'lg:w-[640px] lg:rounded-3xl lg:border-2 lg:shadow-2xl'
                      : 'lg:max-w-4xl lg:rounded-3xl lg:border lg:shadow-2xl'
                  } ${
                    isDraggingActive ? 'ring-2 ring-blue-600/40 shadow-[0_0_50px_rgba(37,99,235,0.1)]' : ''
                  }`}
                >
                  {/* Encoche smartphone uniquement sur Desktop en simulation Mobile */}
                  {canvasDevice === 'mobile' && (
                    <div className="hidden lg:flex h-6 bg-slate-900 items-center justify-center border-b border-slate-800/60">
                      <div className="w-24 h-3.5 bg-slate-950 rounded-full" />
                    </div>
                  )}

                  <CanvasDebugBar
                    currentRoute={appStore.get('route') || '/'}
                    routeParams={appStore.get('routeParams') || {}}
                    isLoading={Boolean(appStore.get('isLoading'))}
                    apiError={appStore.get('apiError') || null}
                    authUser={appStore.get('auth.user') || null}
                    onNavigate={(path) => appRouter?.navigate(path)}
                    onClearError={() => appStore.set('apiError', null)}
                    isPublishing={isPublishingApp}
                    publishedUrl={publishedAppUrl}
                    localDirConnected={Boolean(localDirHandle)}
                    onSyncLocal={async () => {
                      try {
                        const dir = localDirHandle || (await connectLocalDirectory());
                        if (!localDirHandle) setLocalDirHandle(dir);
                        const html = generateStandaloneSiteHtml({
                          title: customizationSettings?.brandName || funnelName || 'Mon App',
                          subtitle: customizationSettings?.tagline || '',
                          primaryColor: customizationSettings?.primaryColor || '#6366f1',
                          brandColor: customizationSettings?.primaryColor || '#6366f1',
                          presetId: customizationSettings?.themePreset || 'saas_dark',
                          pages: allPages,
                          blocksByPage: stepBlocks,
                          settings: customizationSettings,
                        });
                        const files = buildProjectFilesMap({
                          html,
                          spaConfigs: buildSpaHostConfigs(),
                          blocksByPage: stepBlocks,
                        });
                        const { writtenCount } = await syncFilesToLocalDirectory(dir, files);
                        if (typeof triggerToast === 'function') {
                          triggerToast(`📁 ${writtenCount} fichier(s) synchronisé(s) dans le dossier local !`);
                        }
                      } catch (err) {
                        appStore.set('apiError', err?.message || 'Erreur synchro locale');
                      }
                    }}
                    onOpenGithubPush={() => setIsGithubPushModalOpen(true)}
                    onOpenWorkbench={() => setIsWorkbenchOpen(true)}
                    onPublish={() => setIsPublishAuditModalOpen(true)}
                  />

                  {/* Zone de Dépôt Supérieure Permissive (Insérer au début du tunnel) */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      e.dataTransfer.dropEffect = 'copy';
                      setDropTargetZone('top');
                    }}
                    onDragLeave={(e) => {
                      e.stopPropagation();
                      if (dropTargetZone === 'top') setDropTargetZone(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleDropAtIndex(e, 0);
                    }}
                    className={`transition-all duration-200 select-none ${
                      dropTargetZone === 'top'
                        ? 'h-16 bg-gradient-to-b from-blue-600/20 to-transparent border-b-2 border-blue-400 flex items-center justify-center'
                        : isDraggingActive
                        ? 'h-10 border-b border-dashed border-blue-600/40 bg-blue-600/[0.03] flex items-center justify-center'
                        : 'h-2 hover:h-6 opacity-0 hover:opacity-100 flex items-center justify-center'
                    }`}
                  >
                    {(isDraggingActive || dropTargetZone === 'top') && (
                      <span className={`text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 px-3 py-1 rounded-full transition shadow-sm ${
                        dropTargetZone === 'top'
                          ? 'bg-blue-600 text-white shadow-blue-600/30 animate-pulse'
                          : 'bg-slate-900/90 text-blue-400 border border-blue-600/30'
                      }`}>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Insérer au début du tunnel</span>
                      </span>
                    )}
                  </div>

                  {/* Rendu des blocs avec micro-animations Framer Motion au survol */}
                  <div className="pb-8 lg:pb-24" style={{ borderColor: canvasTheme.surfaceBorder }}>
                    {currentStepBlocks.length === 0 && (
                      <div className="m-4 sm:m-8 p-8 sm:p-12 rounded-3xl bg-[#07132b]/85 border border-blue-500/30 text-center space-y-5 shadow-2xl">
                        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-tr from-blue-700 to-blue-500 flex items-center justify-center text-white shadow-lg shadow-blue-600/30">
                          <Layers className="w-7 h-7" />
                        </div>
                        <div className="space-y-1.5 max-w-md mx-auto">
                          <h3 className="text-base sm:text-lg font-black text-white">
                            Canvas prêt à bâtir
                          </h3>
                          <p className="text-xs sm:text-sm text-blue-200/75 leading-relaxed">
                            Créez votre <strong>Application Web / SaaS</strong>, <strong>Site professionnel</strong> ou <strong>Funnel complet</strong> : ajoutez un bloc, générez avec l&apos;IA ou clonez un modèle depuis AppsMarket.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => setIsModulesOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500 hover:from-blue-600 hover:to-blue-400 text-white font-bold text-xs inline-flex items-center gap-1.5 shadow-lg shadow-blue-600/30 cursor-pointer transition"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Ajouter un bloc</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsAiChatOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 border border-blue-500/35 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
                          >
                            <Sparkles className="w-4 h-4 text-blue-400" />
                            <span>Générer avec IA</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setIsThemeKitsModalOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-100 border border-blue-500/35 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer transition"
                          >
                            <Palette className="w-4 h-4 text-blue-400" />
                            <span>Modèles AppsMarket</span>
                          </button>
                        </div>
                      </div>
                    )}
                    {currentStepBlocks.map((block, index) => {
                      const isSelected = block.id === selectedBlockId;
                      const isHoveredDropZone = dropTargetZone === index + 1;
                      const blkTheme = resolveBlockTheme(block.data, canvasTheme);
                      const isHiddenOnDevice = isBlockHiddenForDevice(block.data?.pixelStyle, canvasDevice);
                      const pixelStyleCss = computeBlockContainerStyle(block.data?.pixelStyle, canvasDevice);
                      const scopedCss = compileScopedCustomCss(
                        `[data-funnel-block-id="${block.id}"]`,
                        block.data?.pixelStyle?.customCss || block.data?.customCss
                      );

                      return (
                        <React.Fragment key={block.id}>
                          <motion.div
                            layout
                            data-funnel-block-id={block.id}
                            onClick={() => setSelectedBlockId(block.id)}
                            whileHover={{ scale: 1.002 }}
                            transition={{ duration: 0.15 }}
                            className={`relative group p-2.5 sm:p-6 transition-all duration-200 cursor-pointer border-b ${
                              isSelected
                                ? 'ring-2 ring-blue-600 shadow-lg'
                                : ''
                            } ${isHiddenOnDevice ? 'opacity-35 grayscale' : ''}`}
                            style={{
                              background: block.data?.bgColor ? blkTheme.moduleGradient : undefined,
                              backgroundColor: block.data?.bgColor || undefined,
                              color: blkTheme.text,
                              borderColor: canvasTheme.surfaceBorder,
                              ...pixelStyleCss,
                            }}
                          >
                            {scopedCss && <style>{scopedCss}</style>}
                            {isHiddenOnDevice && (
                              <div className="mb-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold">
                                👁️ Masqué sur {canvasDevice}
                              </div>
                            )}
                            {/* Poignée Elementor non-superposée AU-DESSUS du bloc (ne cache jamais le contenu) */}
                            <div
                              className={`mb-2 flex items-center justify-between gap-2 bg-slate-900/95 border border-slate-700/90 px-2.5 py-1.5 rounded-xl shadow-lg text-white transition-all ${
                                isSelected ? 'flex' : 'hidden group-hover:flex'
                              }`}
                            >
                              <span className="text-[10.5px] font-black text-blue-400 truncate">
                                #{index + 1} · {block.name}
                              </span>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedBlockId(block.id);
                                    setIsSettingsOpen(true);
                                    setIsModulesOpen(false);
                                    try { playTapBeep(); } catch {}
                                  }}
                                  className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-black text-[10px] flex items-center gap-1 cursor-pointer"
                                  title="Éditer ce module"
                                >
                                  <Sliders className="w-3 h-3" />
                                  <span>Éditer</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); moveBlock(index, 'up'); }}
                                  disabled={index === 0}
                                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                                  title="Monter"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); moveBlock(index, 'down'); }}
                                  disabled={index === currentStepBlocks.length - 1}
                                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 disabled:opacity-30 cursor-pointer"
                                  title="Descendre"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); duplicateBlock(index); }}
                                  className="p-1.5 rounded-lg hover:bg-slate-800 text-indigo-300 cursor-pointer"
                                  title="Dupliquer ce bloc"
                                >
                                  <DuplicateIcon className="w-3.5 h-3.5" />
                                </button>

                                {block.type === 'flex_container' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setFlexStudioBlockId(block.id);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    title="Ouvrir FlexStudio Pro (3 Onglets, Imbrication & Export)"
                                  >
                                    <Layers className="w-3 h-3" />
                                    <span>FlexStudio Pro</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); deleteBlock(index); }}
                                  className="p-1.5 rounded-lg hover:bg-rose-950/60 text-rose-400 cursor-pointer"
                                  title="Supprimer ce bloc"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            {/* Composant Visuel de Rendu WYSIWYG */}
                            {renderWYSIWYGBlock(block, activeSource, customizationSettings, canvasDevice, 0, { appStore, router: appRouter })}

                          </motion.div>

                      {/* Zone de Dépôt Inter-Blocs Permissive et Tolérante */}
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'copy';
                          setDropTargetZone(index + 1);
                        }}
                        onDragLeave={(e) => {
                          e.stopPropagation();
                          if (dropTargetZone === index + 1) setDropTargetZone(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleDropAtIndex(e, index + 1);
                        }}
                        className={`transition-all duration-200 flex items-center justify-center relative select-none ${
                          isHoveredDropZone
                            ? 'h-14 bg-gradient-to-r from-blue-600/15 via-blue-600/25 to-blue-600/15 border-y-2 border-blue-400'
                            : isDraggingActive
                            ? 'h-9 border-y border-dashed border-blue-600/30 bg-blue-600/[0.02]'
                            : 'h-2 hover:h-6'
                        }`}
                      >
                        {(isDraggingActive || isHoveredDropZone) && (
                          <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-bold transition shadow-sm ${
                            isHoveredDropZone
                              ? 'bg-blue-600 text-white scale-105 shadow-blue-600/30'
                              : 'bg-slate-900/90 text-blue-400 border border-blue-600/20'
                          }`}>
                            <Plus className="w-3 h-3" />
                            <span>Insérer ici </span>
                          </div>
                        )}
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Grande Zone de Dépôt Inférieure Permissive (Large Drop Zone Frustration-Free) */}
              <div className="p-6">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'copy';
                    setDropTargetZone('bottom');
                  }}
                  onDragLeave={(e) => {
                    e.stopPropagation();
                    if (dropTargetZone === 'bottom') setDropTargetZone(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleDropAtIndex(e, currentStepBlocks.length);
                  }}
                  onClick={() => {
                    try { playTapBeep(); } catch (err) {}
                    setIsModulesOpen(true);
                    setIsSettingsOpen(false);
                  }}
                  className={`w-full min-h-[140px] sm:min-h-[160px] rounded-3xl border-2 border-dashed transition-all duration-200 flex flex-col items-center justify-center p-6 text-center cursor-pointer group select-none ${
                    dropTargetZone === 'bottom'
                      ? 'border-blue-400 bg-blue-600/15 text-blue-200 scale-[1.01] shadow-2xl shadow-blue-600/20 ring-4 ring-blue-600/20'
                      : isDraggingActive
                      ? 'border-blue-600/60 bg-blue-600/[0.04] text-blue-300 ring-2 ring-blue-600/20 animate-pulse'
                      : 'border-slate-800 hover:border-blue-600/50 bg-slate-900/40 hover:bg-slate-900/70 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-110 ${
                    dropTargetZone === 'bottom'
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/40'
                      : 'bg-blue-600/10 border border-blue-600/20 text-blue-400'
                  }`}>
                    <Plus className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-black text-white tracking-wide flex items-center gap-1.5">
                    <span>Construisez votre Page, Tunnel ou Thème</span>
                    <span className="text-blue-400"><Zap className="w-3.5 h-3.5 inline text-blue-400" /></span>
                  </h4>
                  <p className="text-xs text-slate-300 mt-1.5 max-w-md leading-relaxed">
                    Touchez ici pour ouvrir les <strong>Outils de Base</strong> (Flexbox, Colonnes, Titre, Image, Bouton) ou les <strong>Sections Pro</strong>, renommez vos pages en haut pour créer un site complet (Accueil, Blog, Boutique…), ou ouvrez <strong>Thèmes</strong> pour installer ou vendre votre création.
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-[10.5px] font-bold text-blue-300 bg-blue-600/10 px-3 py-1 rounded-full border border-blue-600/25">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Funnels · Sites Web · Thèmes Complets</span>
                  </div>
                </div>
              </div>

                </div>
              );
            })()}
          </div>
        </main>

        {/* ================================================================ */}
        {/* 4. L'INSPECTEUR & ÉDITEUR DE CODE (TIROIR MOBILE / FIXE DESKTOP)    */}
        {/* ================================================================ */}
        {/* Backdrop sombre sur mobile */}
        {isSettingsOpen && (
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-200"
            onClick={() => setIsSettingsOpen(false)}
          />
        )}

        <aside
          className={`fixed inset-y-0 right-0 z-50 w-3/4 sm:w-96 max-w-[85vw] lg:relative lg:translate-x-0 lg:shrink-0 h-full max-h-full bg-slate-900/95 border-l border-slate-800/80 flex flex-col shadow-2xl backdrop-blur-md transition-all duration-300 overflow-hidden select-none transform ${
            isSettingsOpen ? 'translate-x-0 pointer-events-auto' : 'translate-x-full pointer-events-none lg:pointer-events-auto lg:translate-x-0'
          } ${isInspectorOpen ? 'lg:w-88 lg:sm:w-96' : 'lg:w-10'}`}
        >
          {/* Bascule de panneau rétractable - Fixe en haut */}
          <div className="h-12 border-b border-slate-800/80 flex items-center justify-between px-3 gap-2 shrink-0">
            {isInspectorOpen ? (
              <>
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-blue-400" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
                    Inspecteur & Code
                  </h3>
                </div>

                {/* Bouton Fermer sur Mobile */}
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition lg:hidden cursor-pointer shrink-0"
                  title="Fermer l'inspecteur"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Bascule Visual / Code */}
                <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[10.5px] font-bold">
                  <button
                    onClick={() => setInspectorMode('visual')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                      inspectorMode === 'visual' ? 'bg-blue-600 text-white font-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Visual
                  </button>
                  <button
                    onClick={() => setInspectorMode('code')}
                    className={`px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1 ${
                      inspectorMode === 'code' ? 'bg-indigo-600 text-white font-black' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Terminal className="w-3 h-3" />
                    <span>Code VS</span>
                  </button>
                </div>

                <button
                  onClick={() => setIsInspectorOpen(false)}
                  className="p-1 text-slate-400 hover:text-white transition cursor-pointer"
                  title="Replier le panneau"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            ) : (
              <button
                onClick={() => setIsInspectorOpen(true)}
                className="w-full h-full flex items-center justify-center text-slate-400 hover:text-blue-400 transition cursor-pointer"
                title="Déplier l'inspecteur"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Corps de l'Inspecteur - Défilement indépendant façon macOS */}
          {isInspectorOpen && (
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-4 custom-scrollbar">
              
              {!currentSelectedBlock ? (
                <div className="text-center py-12 text-slate-500 text-xs">
                  Sélectionnez un bloc dans le Canvas pour l'ajuster.
                </div>
              ) : inspectorMode === 'visual' ? (
                
                // --- MODE VISUAL (UI INTUITIVE) ---
                <div className="space-y-4 animate-in fade-in duration-200">
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase text-blue-400">
                        Bloc Sélectionné
                      </span>
                      <h4 className="text-xs font-bold text-white">
                        {currentSelectedBlock.name}
                      </h4>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500">
                      ID: {currentSelectedBlock.id.slice(-6)}
                    </span>
                  </div>

                  {/* Onglets Inspecteur style Elementor / Webflow */}
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                    {[
                      { id: 'content', label: '📝 Contenu' },
                      { id: 'style', label: '🎨 Style' },
                      { id: 'responsive', label: '📱 Écran' },
                      { id: 'tree', label: '🌳 Arbre' },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setInspectorTab(t.id)}
                        className={`py-1.5 px-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer truncate ${
                          inspectorTab === t.id
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  {inspectorTab === 'content' && (
                    <>

                  {/* Titre d'Accroche */}
                  {currentSelectedBlock.data?.headline !== undefined && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Titre d'Accroche
                      </label>
                      <textarea
                        rows={2}
                        value={currentSelectedBlock.data.headline}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-600 resize-none leading-relaxed"
                      />
                    </div>
                  )}

                  {/* Sous-titre */}
                  {currentSelectedBlock.data?.subheadline !== undefined && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Sous-titre / Promesse
                      </label>
                      <textarea
                        rows={2}
                        value={currentSelectedBlock.data.subheadline}
                        onChange={(e) => updateSelectedBlock('subheadline', e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-600 resize-none"
                      />
                    </div>
                  )}

                  {/* Texte du bouton CTA */}
                  {currentSelectedBlock.data?.buttonText !== undefined && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Libellé du Bouton (CTA)
                      </label>
                      <input
                        type="text"
                        value={currentSelectedBlock.data.buttonText}
                        onChange={(e) => updateSelectedBlock('buttonText', e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-600"
                      />
                    </div>
                  )}

                  {/* Tarification */}
                  {currentSelectedBlock.data?.price !== undefined && (
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1">
                          Prix (F CFA)
                        </label>
                        <input
                          type="number"
                          value={currentSelectedBlock.data.price}
                          onChange={(e) => updateSelectedBlock('price', Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-blue-400 font-bold focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          Prix Barré (F CFA)
                        </label>
                        <input
                          type="number"
                          value={currentSelectedBlock.data.originalPrice || 0}
                          onChange={(e) => updateSelectedBlock('originalPrice', Number(e.target.value))}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-slate-400 line-through focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                  )}

                  {/* Visuel & Médias */}
                  {currentSelectedBlock.data?.image !== undefined && (
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        URL de l'image / Vidéo
                      </label>
                      <input
                        type="url"
                        value={currentSelectedBlock.data.image}
                        onChange={(e) => updateSelectedBlock('image', e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-600 mb-2"
                      />
                      <div className="h-28 rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                        <img src={currentSelectedBlock.data.image} alt="Aperçu" className="w-full h-full object-cover" />
                      </div>
                    </div>
                  )}

                  {/* Couleurs et Personnalisation */}
                  <div className="pt-3 border-t border-slate-800 space-y-3">
                    <label className="block text-xs font-bold text-slate-300">
                      Design, Dégradés & Couleurs (Contraste Auto WCAG)
                    </label>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">Couleur d'Accent</span>
                      <div className="flex items-center gap-1.5">
                        {currentSelectedBlock.data?.accentColor && (
                          <button
                            type="button"
                            onClick={() => updateSelectedBlock('accentColor', undefined)}
                            className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                            title="Réinitialiser à la couleur du thème"
                          >
                            Auto
                          </button>
                        )}
                        <input
                          type="color"
                          value={currentSelectedBlock.data?.accentColor || customizationSettings?.primaryColor || DEFAULT_PALETTE.primary}
                          onChange={(e) => updateSelectedBlock('accentColor', e.target.value)}
                          className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">Couleur Bouton</span>
                      <div className="flex items-center gap-1.5">
                        {currentSelectedBlock.data?.customBtnColor && (
                          <button
                            type="button"
                            onClick={() => {
                              updateSelectedBlock('customBtnColor', false);
                              updateSelectedBlock('btnBgColor', undefined);
                            }}
                            className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                            title="Réinitialiser à la couleur du thème"
                          >
                            Thème
                          </button>
                        )}
                        <input
                          type="color"
                          value={(currentSelectedBlock.data?.customBtnColor && currentSelectedBlock.data?.btnBgColor) || customizationSettings?.primaryColor || DEFAULT_PALETTE.primary}
                          onChange={(e) => {
                            updateSelectedBlock('customBtnColor', true);
                            updateSelectedBlock('btnBgColor', e.target.value);
                          }}
                          className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-400">Fond du Bloc</span>
                      <div className="flex items-center gap-1.5">
                        {(currentSelectedBlock.data?.customBlockBg || currentSelectedBlock.data?.bgColor) && (
                          <button
                            type="button"
                            onClick={() => {
                              updateSelectedBlock('customBlockBg', false);
                              updateSelectedBlock('bgColor', undefined);
                            }}
                            className="text-[10px] px-2 py-1 rounded bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                            title="Réinitialiser au fond du thème"
                          >
                            Auto Thème
                          </button>
                        )}
                        <input
                          type="color"
                          value={currentSelectedBlock.data?.bgColor || customizationSettings?.bgColor || DEFAULT_PALETTE.bg}
                          onChange={(e) => {
                            updateSelectedBlock('customBlockBg', true);
                            updateSelectedBlock('bgColor', e.target.value);
                          }}
                          className="w-8 h-8 rounded-lg bg-slate-950 border border-slate-800 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Éditeur Rangée Multi-Colonnes (grid_row_container) */}
                  {currentSelectedBlock.type === 'grid_row_container' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-black uppercase text-blue-400">
                          🧱 Colonnes ({currentSelectedBlock.data?.columnsCount || 2})
                        </span>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4].map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => {
                                const prevCells = currentSelectedBlock.data?.cells || [];
                                const nextCells = Array.from({ length: cnt }, (_, idx) =>
                                  prevCells[idx] || {
                                    id: `cell_${Date.now()}_${idx}`,
                                    title: `Colonne ${idx + 1}`,
                                    text: 'Contenu de votre colonne...',
                                    imageUrl: '',
                                    buttonText: '',
                                  }
                                );
                                updateSelectedBlock('columnsCount', cnt);
                                updateSelectedBlock('cells', nextCells);
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                                (currentSelectedBlock.data?.columnsCount || 2) === cnt
                                  ? 'bg-blue-600 text-white border-blue-400'
                                  : 'bg-slate-900 text-slate-300 border-slate-700'
                              }`}
                            >
                              {cnt}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                          <span>Espacement entre colonnes (Gap)</span>
                          <span className="text-blue-400 font-mono">{currentSelectedBlock.data?.gapPx ?? 20}px</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={48}
                          step={4}
                          value={currentSelectedBlock.data?.gapPx ?? 20}
                          onChange={(e) => updateSelectedBlock('gapPx', Number(e.target.value))}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-2">
                        {(currentSelectedBlock.data?.cells || []).map((cell, cIdx) => (
                          <div key={cell.id || cIdx} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                            <span className="text-[10px] font-black text-indigo-400 block">Colonne #{cIdx + 1}</span>
                            <input
                              type="text"
                              value={cell.title || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cells || []).map((c, i) =>
                                  i === cIdx ? { ...c, title: e.target.value } : c
                                );
                                updateSelectedBlock('cells', next);
                              }}
                              placeholder="Titre colonne..."
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none"
                            />
                            <textarea
                              rows={2}
                              value={cell.text || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cells || []).map((c, i) =>
                                  i === cIdx ? { ...c, text: e.target.value } : c
                                );
                                updateSelectedBlock('cells', next);
                              }}
                              placeholder="Texte colonne..."
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none resize-none"
                            />
                            <input
                              type="url"
                              value={cell.imageUrl || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cells || []).map((c, i) =>
                                  i === cIdx ? { ...c, imageUrl: e.target.value } : c
                                );
                                updateSelectedBlock('cells', next);
                              }}
                              placeholder="URL image (optionnel)"
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none"
                            />
                            <input
                              type="text"
                              value={cell.buttonText || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cells || []).map((c, i) =>
                                  i === cIdx ? { ...c, buttonText: e.target.value } : c
                                );
                                updateSelectedBlock('cells', next);
                              }}
                              placeholder="Bouton CTA (optionnel)"
                              className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Éditeur Titre Libre & Texte Libre (atomic_heading / atomic_text) */}
                  {(currentSelectedBlock.type === 'atomic_heading' || currentSelectedBlock.type === 'atomic_text') && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-blue-900/50 space-y-3">
                      {currentSelectedBlock.type === 'atomic_heading' && (
                        <div>
                          <label className="block text-[11px] font-bold text-slate-300 mb-1">Balise HTML (H1–H4)</label>
                          <select
                            value={currentSelectedBlock.data?.tag || 'h2'}
                            onChange={(e) => updateSelectedBlock('tag', e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white outline-none"
                          >
                            <option value="h1">H1 (Très grand titre)</option>
                            <option value="h2">H2 (Titre de section)</option>
                            <option value="h3">H3 (Sous-titre)</option>
                            <option value="h4">H4 (Petit titre)</option>
                          </select>
                        </div>
                      )}

                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-300 mb-1">
                          <span>Taille du texte</span>
                          <span className="text-blue-400 font-mono">
                            {currentSelectedBlock.data?.fontSize || (currentSelectedBlock.type === 'atomic_heading' ? 32 : 16)}px
                          </span>
                        </div>
                        <input
                          type="range"
                          min={12}
                          max={72}
                          step={1}
                          value={currentSelectedBlock.data?.fontSize || (currentSelectedBlock.type === 'atomic_heading' ? 32 : 16)}
                          onChange={(e) => updateSelectedBlock('fontSize', Number(e.target.value))}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-300 mb-1.5">Couleur du texte</label>
                        <div className="flex items-center gap-2 flex-wrap">
                          <input
                            type="color"
                            value={currentSelectedBlock.data?.textColor || '#ffffff'}
                            onChange={(e) => updateSelectedBlock('textColor', e.target.value)}
                            className="w-8 h-8 rounded-lg bg-transparent border border-slate-700 cursor-pointer"
                          />
                          {['#ffffff', '#60a5fa', '#22d3ee', '#34d399', '#f59e0b', '#0f172a'].map((col) => (
                            <button
                              key={col}
                              type="button"
                              onClick={() => updateSelectedBlock('textColor', col)}
                              className={`w-6 h-6 rounded-full border cursor-pointer ${
                                currentSelectedBlock.data?.textColor === col ? 'border-white scale-110' : 'border-slate-700'
                              }`}
                              style={{ backgroundColor: col }}
                              title={col}
                            />
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-300 mb-1">Alignement</label>
                          <select
                            value={currentSelectedBlock.data?.textAlign || 'left'}
                            onChange={(e) => updateSelectedBlock('textAlign', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                          >
                            <option value="left">Gauche</option>
                            <option value="center">Centré</option>
                            <option value="right">Droite</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10.5px] font-bold text-slate-300 mb-1">Épaisseur</label>
                          <select
                            value={currentSelectedBlock.data?.fontWeight || (currentSelectedBlock.type === 'atomic_heading' ? '800' : '400')}
                            onChange={(e) => updateSelectedBlock('fontWeight', e.target.value)}
                            className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white"
                          >
                            <option value="400">Normal</option>
                            <option value="600">Semi-gras</option>
                            <option value="700">Gras</option>
                            <option value="800">Extra-gras</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Éditeur Image Libre (atomic_image) */}
                  {currentSelectedBlock.type === 'atomic_image' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-300 mb-1">Légende (optionnel)</label>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.caption || ''}
                        onChange={(e) => updateSelectedBlock('caption', e.target.value)}
                        placeholder="Ex: Aperçu du produit..."
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white outline-none"
                      />
                    </div>
                  )}

                  {/* Éditeur Espaceur / Séparateur (atomic_spacer) */}
                  {currentSelectedBlock.type === 'atomic_spacer' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div>
                        <div className="flex justify-between text-[10.5px] text-slate-300 mb-1">
                          <span>Hauteur de l'espaceur</span>
                          <span className="text-blue-400 font-mono">{currentSelectedBlock.data?.heightPx ?? 40}px</span>
                        </div>
                        <input
                          type="range"
                          min={8}
                          max={200}
                          step={4}
                          value={currentSelectedBlock.data?.heightPx ?? 40}
                          onChange={(e) => updateSelectedBlock('heightPx', Number(e.target.value))}
                          className="w-full accent-blue-600 cursor-pointer"
                        />
                      </div>
                      <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                        <span>Afficher la ligne de séparation</span>
                        <input
                          type="checkbox"
                          checked={Boolean(currentSelectedBlock.data?.showDivider)}
                          onChange={(e) => updateSelectedBlock('showDivider', e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600"
                        />
                      </label>
                    </div>
                  )}

                  {/* Éditeur Tableau de Tarifs (pricing_table_pro) */}
                  {currentSelectedBlock.type === 'pricing_table_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-black uppercase text-blue-400">
                          💳 Formules ({(currentSelectedBlock.data?.plans || []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.plans || [];
                            if (prev.length >= 3) return;
                            updateSelectedBlock('plans', [
                              ...prev,
                              {
                                id: `plan_${Date.now()}`,
                                name: `Pack #${prev.length + 1}`,
                                price: 45000,
                                badge: '',
                                features: ['Avantage 1', 'Avantage 2'],
                                buttonText: 'Choisir ce pack',
                                highlighted: false,
                              },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter formule
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.plans || []).map((plan, pIdx) => (
                        <div key={plan.id || pIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={plan.name || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.plans || []).map((p, i) =>
                                  i === pIdx ? { ...p, name: e.target.value } : p
                                );
                                updateSelectedBlock('plans', next);
                              }}
                              placeholder="Nom formule"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none"
                            />
                            <input
                              type="number"
                              value={plan.price || 0}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.plans || []).map((p, i) =>
                                  i === pIdx ? { ...p, price: Number(e.target.value) } : p
                                );
                                updateSelectedBlock('plans', next);
                              }}
                              placeholder="Prix FCFA"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-blue-400 font-bold text-[11px] outline-none"
                            />
                          </div>
                          <input
                            type="text"
                            value={plan.buttonText || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.plans || []).map((p, i) =>
                                i === pIdx ? { ...p, buttonText: e.target.value } : p
                              );
                              updateSelectedBlock('plans', next);
                            }}
                            placeholder="Texte du bouton CTA"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Témoignages (testimonials_grid_pro) */}
                  {currentSelectedBlock.type === 'testimonials_grid_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-black uppercase text-blue-400">
                          ⭐ Témoignages ({(currentSelectedBlock.data?.items || []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.items || [];
                            updateSelectedBlock('items', [
                              ...prev,
                              { id: `t_${Date.now()}`, name: 'Client Vérifié', city: 'Abidjan', quote: 'Excellent produit !' },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter avis
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.items || []).map((item, tIdx) => (
                        <div key={item.id || tIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={item.name || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.items || []).map((it, i) =>
                                  i === tIdx ? { ...it, name: e.target.value } : it
                                );
                                updateSelectedBlock('items', next);
                              }}
                              placeholder="Nom"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none"
                            />
                            <input
                              type="text"
                              value={item.city || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.items || []).map((it, i) =>
                                  i === tIdx ? { ...it, city: e.target.value } : it
                                );
                                updateSelectedBlock('items', next);
                              }}
                              placeholder="Ville"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={item.quote || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.items || []).map((it, i) =>
                                i === tIdx ? { ...it, quote: e.target.value } : it
                              );
                              updateSelectedBlock('items', next);
                            }}
                            placeholder="Citation client..."
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none resize-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Compteurs & Barres de Progression (stats_counters_pro) */}
                  {currentSelectedBlock.type === 'stats_counters_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-black uppercase text-blue-400">
                          📊 Compteurs ({(currentSelectedBlock.data?.stats || []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.stats || [];
                            updateSelectedBlock('stats', [
                              ...prev,
                              { id: `s_${Date.now()}`, value: '100%', label: 'Nouveau critère', percent: 90 },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter compteur
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.stats || []).map((st, sIdx) => (
                        <div key={st.id || sIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              type="text"
                              value={st.value || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.stats || []).map((it, i) =>
                                  i === sIdx ? { ...it, value: e.target.value } : it
                                );
                                updateSelectedBlock('stats', next);
                              }}
                              placeholder="Chiffre (ex: 98%)"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-blue-400 font-bold text-[11px] outline-none"
                            />
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={st.percent ?? 90}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.stats || []).map((it, i) =>
                                  i === sIdx ? { ...it, percent: Math.min(100, Math.max(0, Number(e.target.value))) } : it
                                );
                                updateSelectedBlock('stats', next);
                              }}
                              placeholder="% barre (0-100)"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none"
                            />
                          </div>
                          <input
                            type="text"
                            value={st.label || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.stats || []).map((it, i) =>
                                i === sIdx ? { ...it, label: e.target.value } : it
                              );
                              updateSelectedBlock('stats', next);
                            }}
                            placeholder="Libellé (ex: Taux de satisfaction)"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Onglets / Toggle Comparatif (tabs_toggle_pro) */}
                  {currentSelectedBlock.type === 'tabs_toggle_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-black uppercase text-blue-400">
                          🗂️ Onglets ({(currentSelectedBlock.data?.tabs || []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.tabs || [];
                            if (prev.length >= 4) return;
                            updateSelectedBlock('tabs', [
                              ...prev,
                              { id: `tab_${Date.now()}`, label: `Onglet ${prev.length + 1}`, title: 'Titre onglet', description: 'Contenu...' },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter onglet
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.tabs || []).map((tab, tIdx) => (
                        <div key={tab.id || tIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <input
                            type="text"
                            value={tab.label || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.tabs || []).map((it, i) =>
                                i === tIdx ? { ...it, label: e.target.value } : it
                              );
                              updateSelectedBlock('tabs', next);
                            }}
                            placeholder="Nom de l'onglet"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-blue-400 font-bold text-[11px] outline-none"
                          />
                          <input
                            type="text"
                            value={tab.title || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.tabs || []).map((it, i) =>
                                i === tIdx ? { ...it, title: e.target.value } : it
                              );
                              updateSelectedBlock('tabs', next);
                            }}
                            placeholder="Titre affiché"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[11px] outline-none"
                          />
                          <textarea
                            rows={2}
                            value={tab.description || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.tabs || []).map((it, i) =>
                                i === tIdx ? { ...it, description: e.target.value } : it
                              );
                              updateSelectedBlock('tabs', next);
                            }}
                            placeholder="Description détaillée..."
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none resize-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Popup Offre & Exit-Intent (popup_offer_pro) */}
                  {currentSelectedBlock.type === 'popup_offer_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🎁 Configuration Popup
                      </span>
                      <select
                        value={currentSelectedBlock.data?.triggerMode || 'exit_intent'}
                        onChange={(e) => updateSelectedBlock('triggerMode', e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
                      >
                        <option value="exit_intent">Déclencheur : Intention de sortie (Exit-Intent)</option>
                        <option value="delay">Déclencheur : Après délai (secondes)</option>
                        <option value="click">Déclencheur : Au clic uniquement</option>
                      </select>
                      {currentSelectedBlock.data?.triggerMode === 'delay' && (
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={currentSelectedBlock.data?.delaySeconds ?? 5}
                          onChange={(e) => updateSelectedBlock('delaySeconds', Number(e.target.value))}
                          placeholder="Délai (secondes)"
                          className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
                        />
                      )}
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.triggerButtonText || ''}
                        onChange={(e) => updateSelectedBlock('triggerButtonText', e.target.value)}
                        placeholder="Bouton d'ouverture"
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.promoCode || ''}
                          onChange={(e) => updateSelectedBlock('promoCode', e.target.value)}
                          placeholder="Code promo (ex: VIP15)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-blue-400 font-bold text-[11px] outline-none"
                        />
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.ctaText || ''}
                          onChange={(e) => updateSelectedBlock('ctaText', e.target.value)}
                          placeholder="Bouton action popup"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {/* Éditeur Boîte Icône + Texte (icon_feature_box_pro) */}
                  {currentSelectedBlock.type === 'icon_feature_box_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🛡️ Icône, Disposition & Couleurs
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.icon || ''}
                          onChange={(e) => updateSelectedBlock('icon', e.target.value)}
                          placeholder="Emoji / Icône (ex: 🛡️)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-xs outline-none"
                        />
                        <select
                          value={currentSelectedBlock.data?.layout || 'horizontal'}
                          onChange={(e) => updateSelectedBlock('layout', e.target.value)}
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
                        >
                          <option value="horizontal">Horizontale</option>
                          <option value="vertical">Centrée / Verticale</option>
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {[
                          { key: 'iconColor', label: 'Couleur Icône' },
                          { key: 'iconBgColor', label: 'Fond Icône' },
                          { key: 'titleColor', label: 'Couleur Titre' },
                          { key: 'cardBgColor', label: 'Fond Carte' },
                        ].map((cp) => (
                          <div key={cp.key} className="flex items-center justify-between bg-slate-900 px-2 py-1 rounded-lg border border-slate-800">
                            <span className="text-[10px] text-slate-300">{cp.label}</span>
                            <input
                              type="color"
                              value={currentSelectedBlock.data?.[cp.key] || '#F59E0B'}
                              onChange={(e) => updateSelectedBlock(cp.key, e.target.value)}
                              className="w-6 h-6 rounded border border-slate-700 bg-transparent cursor-pointer"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Éditeur Accordéon Pro (accordion_pro) */}
                  {currentSelectedBlock.type === 'accordion_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-black uppercase text-blue-400">
                          📂 Accordéon ({(currentSelectedBlock.data?.items || []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.items || [];
                            updateSelectedBlock('items', [
                              ...prev,
                              { id: `acc_${Date.now()}`, title: `Question #${prev.length + 1}`, content: 'Votre réponse détaillée...' },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter élément
                        </button>
                      </div>
                      <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                        <span>Autoriser plusieurs ouverts</span>
                        <input
                          type="checkbox"
                          checked={Boolean(currentSelectedBlock.data?.allowMultiple)}
                          onChange={(e) => updateSelectedBlock('allowMultiple', e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600"
                        />
                      </label>
                      {(currentSelectedBlock.data?.items || []).map((item, aIdx) => (
                        <div key={item.id || aIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <input
                            type="text"
                            value={item.title || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.items || []).map((it, i) =>
                                i === aIdx ? { ...it, title: e.target.value } : it
                              );
                              updateSelectedBlock('items', next);
                            }}
                            placeholder="Titre de l'élément"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white font-bold text-[11px] outline-none"
                          />
                          <textarea
                            rows={2}
                            value={item.content || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.items || []).map((it, i) =>
                                i === aIdx ? { ...it, content: e.target.value } : it
                              );
                              updateSelectedBlock('items', next);
                            }}
                            placeholder="Contenu dépliable..."
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white text-[10.5px] outline-none resize-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Code HTML & Shortcodes (html_shortcode_pro) */}
                  {currentSelectedBlock.type === 'html_shortcode_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🧩 HTML & Shortcodes Dynamiques
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {['{{funnel_title}}', '{{sale_price}}', '{{year}}'].map((sc) => (
                          <button
                            key={sc}
                            type="button"
                            onClick={() => updateSelectedBlock('htmlCode', `${currentSelectedBlock.data?.htmlCode || ''} ${sc}`)}
                            className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-blue-300 font-mono text-[10px] cursor-pointer hover:border-blue-400"
                          >
                            + {sc}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={5}
                        value={currentSelectedBlock.data?.htmlCode || ''}
                        onChange={(e) => updateSelectedBlock('htmlCode', e.target.value)}
                        placeholder="<div>Votre HTML ou shortcode...</div>"
                        className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300 font-mono text-[11px] outline-none resize-y"
                      />
                    </div>
                  )}

                  {/* Éditeur En-tête Pro (funnel_header_pro) */}
                  {currentSelectedBlock.type === 'funnel_header_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🔝 Configuration En-tête (Header)
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.brandName || ''}
                        onChange={(e) => updateSelectedBlock('brandName', e.target.value)}
                        placeholder="Nom de la marque / Logo texte"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <input
                        type="url"
                        value={currentSelectedBlock.data?.logoUrl || ''}
                        onChange={(e) => updateSelectedBlock('logoUrl', e.target.value)}
                        placeholder="URL Logo image (optionnel)"
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px] outline-none"
                      />
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.ctaText || ''}
                        onChange={(e) => updateSelectedBlock('ctaText', e.target.value)}
                        placeholder="Bouton CTA (ex: Commander 🚀)"
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-blue-400 font-bold text-[11px] outline-none"
                      />
                      <label className="flex items-center justify-between text-[11px] text-slate-300 cursor-pointer">
                        <span>Fixe au défilement (Sticky)</span>
                        <input
                          type="checkbox"
                          checked={Boolean(currentSelectedBlock.data?.sticky)}
                          onChange={(e) => updateSelectedBlock('sticky', e.target.checked)}
                          className="w-4 h-4 rounded text-blue-600"
                        />
                      </label>
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400">Liens de navigation</span>
                          <button
                            type="button"
                            onClick={() => {
                              const prev = currentSelectedBlock.data?.links || [];
                              updateSelectedBlock('links', [...prev, { id: `h_${Date.now()}`, label: 'Lien', href: '#' }]);
                            }}
                            className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                          >
                            + Ajouter lien
                          </button>
                        </div>
                        {(currentSelectedBlock.data?.links || []).map((lnk, lIdx) => (
                          <div key={lnk.id || lIdx} className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              value={lnk.label || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.links || []).map((it, i) =>
                                  i === lIdx ? { ...it, label: e.target.value } : it
                                );
                                updateSelectedBlock('links', next);
                              }}
                              placeholder="Libellé"
                              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px] outline-none"
                            />
                            <input
                              type="text"
                              value={lnk.href || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.links || []).map((it, i) =>
                                  i === lIdx ? { ...it, href: e.target.value } : it
                                );
                                updateSelectedBlock('links', next);
                              }}
                              placeholder="URL (# ou https://...)"
                              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10.5px] outline-none"
                            />
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSyncGlobalBlockToAllPages(currentSelectedBlock)}
                        className="w-full py-2 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 text-[11px] font-bold cursor-pointer transition"
                      >
                        🌐 Appliquer cet Entête à toutes les pages ({allPages.length})
                      </button>
                    </div>
                  )}

                  {/* Éditeur Pied de Page Pro (funnel_footer_pro) */}
                  {currentSelectedBlock.type === 'funnel_footer_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🔻 Configuration Pied de Page (Footer)
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.brandName || ''}
                        onChange={(e) => updateSelectedBlock('brandName', e.target.value)}
                        placeholder="Nom de la marque"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <textarea
                        rows={2}
                        value={currentSelectedBlock.data?.description || ''}
                        onChange={(e) => updateSelectedBlock('description', e.target.value)}
                        placeholder="Description courte..."
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px] outline-none resize-none"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="email"
                          value={currentSelectedBlock.data?.contactEmail || ''}
                          onChange={(e) => updateSelectedBlock('contactEmail', e.target.value)}
                          placeholder="Email support"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px] outline-none"
                        />
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.whatsappNumber || ''}
                          onChange={(e) => updateSelectedBlock('whatsappNumber', e.target.value)}
                          placeholder="WhatsApp"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px] outline-none"
                        />
                      </div>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.copyrightText || ''}
                        onChange={(e) => updateSelectedBlock('copyrightText', e.target.value)}
                        placeholder="Copyright..."
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10.5px] outline-none"
                      />
                      <div className="space-y-1.5 pt-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400">Liens pied de page</span>
                          <button
                            type="button"
                            onClick={() => {
                              const prev = currentSelectedBlock.data?.links || [];
                              updateSelectedBlock('links', [...prev, { id: `f_${Date.now()}`, label: 'Lien', href: '#' }]);
                            }}
                            className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                          >
                            + Ajouter lien
                          </button>
                        </div>
                        {(currentSelectedBlock.data?.links || []).map((lnk, lIdx) => (
                          <div key={lnk.id || lIdx} className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              value={lnk.label || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.links || []).map((it, i) =>
                                  i === lIdx ? { ...it, label: e.target.value } : it
                                );
                                updateSelectedBlock('links', next);
                              }}
                              placeholder="Libellé"
                              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px] outline-none"
                            />
                            <input
                              type="text"
                              value={lnk.href || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.links || []).map((it, i) =>
                                  i === lIdx ? { ...it, href: e.target.value } : it
                                );
                                updateSelectedBlock('links', next);
                              }}
                              placeholder="URL (# ou https://...)"
                              className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10.5px] outline-none"
                            />
                          </div>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSyncGlobalBlockToAllPages(currentSelectedBlock)}
                        className="w-full py-2 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/40 text-[11px] font-bold cursor-pointer transition"
                      >
                        🌐 Appliquer ce Pied de Page à toutes les pages ({allPages.length})
                      </button>
                    </div>
                  )}

                  {/* Éditeur Bandeau Marquee (marquee_partners) */}
                  {currentSelectedBlock.type === 'marquee_partners' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        ✨ Éléments du Bandeau Marquee
                      </span>
                      <textarea
                        rows={4}
                        value={(currentSelectedBlock.data?.items || []).join('\n')}
                        onChange={(e) =>
                          updateSelectedBlock(
                            'items',
                            e.target.value.split('\n').map((s) => s.trim()).filter(Boolean)
                          )
                        }
                        placeholder="1 partenaire / techno par ligne"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] outline-none"
                      />
                    </div>
                  )}

                  {/* Éditeur Grille Bento Asymétrique (bento_grid_pro) */}
                  {currentSelectedBlock.type === 'bento_grid_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🧩 Grille Bento (Colonnes & Cartes)
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.eyebrow || ''}
                        onChange={(e) => updateSelectedBlock('eyebrow', e.target.value)}
                        placeholder="Sur-titre (ex: 01 // Capacités)"
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-indigo-300 text-[10.5px] outline-none"
                      />
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre principal"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <textarea
                        rows={2}
                        value={currentSelectedBlock.data?.subheadline || ''}
                        onChange={(e) => updateSelectedBlock('subheadline', e.target.value)}
                        placeholder="Sous-titre..."
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10.5px] outline-none resize-none"
                      />
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Colonnes / Cartes Bento</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.cards || [];
                            updateSelectedBlock('cards', [
                              ...prev,
                              { id: `b_${Date.now()}`, span: 5, badge: 'MODULE', title: 'Nouvelle Carte', description: 'Description...', tags: ['Tag 1'] },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter colonne
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.cards || []).map((card, cIdx) => (
                        <div key={card.id || cIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <select
                              value={Number(card.span) === 4 ? '4' : Number(card.span) === 5 ? '5' : '7'}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cards || []).map((it, i) =>
                                  i === cIdx ? { ...it, span: Number(e.target.value) } : it
                                );
                                updateSelectedBlock('cards', next);
                              }}
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-indigo-300 font-bold"
                            >
                              <option value="7">Large (7/12)</option>
                              <option value="5">Moyenne (5/12)</option>
                              <option value="4">3 Col (4/12)</option>
                            </select>
                            <input
                              type="text"
                              value={card.badge || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cards || []).map((it, i) =>
                                  i === cIdx ? { ...it, badge: e.target.value } : it
                                );
                                updateSelectedBlock('cards', next);
                              }}
                              placeholder="Badge"
                              className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-white"
                            />
                            <button
                              type="button"
                              onClick={() => updateSelectedBlock('cards', (currentSelectedBlock.data?.cards || []).filter((_, i) => i !== cIdx))}
                              className="text-rose-400 text-[10px] font-bold px-1.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <input
                            type="text"
                            value={card.title || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.cards || []).map((it, i) =>
                                i === cIdx ? { ...it, title: e.target.value } : it
                              );
                              updateSelectedBlock('cards', next);
                            }}
                            placeholder="Titre carte"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-bold text-white"
                          />
                          <textarea
                            rows={2}
                            value={card.description || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.cards || []).map((it, i) =>
                                i === cIdx ? { ...it, description: e.target.value } : it
                              );
                              updateSelectedBlock('cards', next);
                            }}
                            placeholder="Description..."
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-300 resize-none"
                          />
                          <input
                            type="text"
                            value={(card.tags || []).join(', ')}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.cards || []).map((it, i) =>
                                i === cIdx ? { ...it, tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) } : it
                              );
                              updateSelectedBlock('cards', next);
                            }}
                            placeholder="Tags séparés par virgule"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-400"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Études de Cas Filtrables (case_studies_pro) */}
                  {currentSelectedBlock.type === 'case_studies_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        📊 Études de Cas & Portfolio
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.eyebrow || ''}
                        onChange={(e) => updateSelectedBlock('eyebrow', e.target.value)}
                        placeholder="Sur-titre"
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-indigo-300 text-[10.5px] outline-none"
                      />
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre section"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Projets / Cartes</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.cases || [];
                            updateSelectedBlock('cases', [
                              ...prev,
                              { id: `c_${Date.now()}`, category: 'SAAS', tag: 'SAAS', metric: '+180% ROI', metricTitle: 'Performance', metricValue: 'LIVE', progress: 85, title: 'Nouveau Projet', description: 'Description...', stack: 'REACT • CLOUD', year: '2026' },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter projet
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.cases || []).map((cs, cIdx) => (
                        <div key={cs.id || cIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={cs.title || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cases || []).map((it, i) =>
                                  i === cIdx ? { ...it, title: e.target.value } : it
                                );
                                updateSelectedBlock('cases', next);
                              }}
                              placeholder="Nom du projet"
                              className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[11px] font-bold text-white"
                            />
                            <button
                              type="button"
                              onClick={() => updateSelectedBlock('cases', (currentSelectedBlock.data?.cases || []).filter((_, i) => i !== cIdx))}
                              className="text-rose-400 text-[10px] font-bold px-1.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="text"
                              value={cs.category || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cases || []).map((it, i) =>
                                  i === cIdx ? { ...it, category: e.target.value } : it
                                );
                                updateSelectedBlock('cases', next);
                              }}
                              placeholder="Catégorie filtre"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-indigo-300"
                            />
                            <input
                              type="text"
                              value={cs.metric || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.cases || []).map((it, i) =>
                                  i === cIdx ? { ...it, metric: e.target.value } : it
                                );
                                updateSelectedBlock('cases', next);
                              }}
                              placeholder="Métrique (+240%)"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-emerald-400"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={cs.description || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.cases || []).map((it, i) =>
                                i === cIdx ? { ...it, description: e.target.value } : it
                              );
                              updateSelectedBlock('cases', next);
                            }}
                            placeholder="Description..."
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-300 resize-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Protocole 4 Phases (protocol_steps_pro) */}
                  {currentSelectedBlock.type === 'protocol_steps_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🧭 Protocole en Phases
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.eyebrow || ''}
                        onChange={(e) => updateSelectedBlock('eyebrow', e.target.value)}
                        placeholder="Sur-titre"
                        className="w-full px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-indigo-300 text-[10.5px] outline-none"
                      />
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre principal"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      {(currentSelectedBlock.data?.steps || []).map((st, sIdx) => (
                        <div key={st.id || sIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                          <div className="grid grid-cols-3 gap-1">
                            <input
                              type="text"
                              value={st.stepLabel || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.steps || []).map((it, i) =>
                                  i === sIdx ? { ...it, stepLabel: e.target.value } : it
                                );
                                updateSelectedBlock('steps', next);
                              }}
                              placeholder="PHASE 01"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-indigo-300 font-bold"
                            />
                            <input
                              type="text"
                              value={st.title || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.steps || []).map((it, i) =>
                                  i === sIdx ? { ...it, title: e.target.value } : it
                                );
                                updateSelectedBlock('steps', next);
                              }}
                              placeholder="Titre phase"
                              className="col-span-2 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-bold text-white"
                            />
                          </div>
                          <textarea
                            rows={2}
                            value={st.description || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.steps || []).map((it, i) =>
                                i === sIdx ? { ...it, description: e.target.value } : it
                              );
                              updateSelectedBlock('steps', next);
                            }}
                            placeholder="Description..."
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-300 resize-none"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Simulateur Budget & Délais (roi_simulator_pro) */}
                  {currentSelectedBlock.type === 'roi_simulator_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🧮 Simulateur Budget & Délais
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre simulateur"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.currencySymbol || '$'}
                          onChange={(e) => updateSelectedBlock('currencySymbol', e.target.value)}
                          placeholder="Devise ($ / € / F)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px]"
                        />
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.ctaText || ''}
                          onChange={(e) => updateSelectedBlock('ctaText', e.target.value)}
                          placeholder="Texte CTA"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-blue-300 text-[10.5px]"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Options cochables</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.modules || [];
                            updateSelectedBlock('modules', [
                              ...prev,
                              { id: `m_${Date.now()}`, title: 'Nouveau Module', subtitle: 'Détails...', price: 5000, weeks: 2, badge: '+2 sem.', checked: false },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter module
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.modules || []).map((mod, mIdx) => (
                        <div key={mod.id || mIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={mod.title || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.modules || []).map((it, i) =>
                                  i === mIdx ? { ...it, title: e.target.value } : it
                                );
                                updateSelectedBlock('modules', next);
                              }}
                              placeholder="Titre option"
                              className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-bold text-white"
                            />
                            <button
                              type="button"
                              onClick={() => updateSelectedBlock('modules', (currentSelectedBlock.data?.modules || []).filter((_, i) => i !== mIdx))}
                              className="text-rose-400 text-[10px] font-bold px-1.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <input
                              type="number"
                              value={mod.price ?? 0}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.modules || []).map((it, i) =>
                                  i === mIdx ? { ...it, price: Number(e.target.value) } : it
                                );
                                updateSelectedBlock('modules', next);
                              }}
                              placeholder="Prix"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-emerald-300"
                            />
                            <input
                              type="number"
                              value={mod.weeks ?? 0}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.modules || []).map((it, i) =>
                                  i === mIdx ? { ...it, weeks: Number(e.target.value) } : it
                                );
                                updateSelectedBlock('modules', next);
                              }}
                              placeholder="Semaines"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-indigo-300"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Grille Spécialistes / Équipe (specialists_grid_pro) */}
                  {currentSelectedBlock.type === 'specialists_grid_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🩺 Équipe & Spécialistes
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre section"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Profils</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.members || [];
                            updateSelectedBlock('members', [
                              ...prev,
                              { id: `sp_${Date.now()}`, badge: 'SPÉCIALISTE', role: 'Département', name: 'Dr. Nouveau Praticien', bio: 'Expertise clinique...', languages: 'FR • EN', ctaText: 'Téléconsultation →', image: '' },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter profil
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.members || []).map((m, mIdx) => (
                        <div key={m.id || mIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={m.name || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.members || []).map((it, i) =>
                                  i === mIdx ? { ...it, name: e.target.value } : it
                                );
                                updateSelectedBlock('members', next);
                              }}
                              placeholder="Nom du praticien"
                              className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-bold text-white"
                            />
                            <button
                              type="button"
                              onClick={() => updateSelectedBlock('members', (currentSelectedBlock.data?.members || []).filter((_, i) => i !== mIdx))}
                              className="text-rose-400 text-[10px] font-bold px-1.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <input
                            type="text"
                            value={m.role || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.members || []).map((it, i) =>
                                i === mIdx ? { ...it, role: e.target.value } : it
                              );
                              updateSelectedBlock('members', next);
                            }}
                            placeholder="Spécialité / Rôle"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-teal-300"
                          />
                          <input
                            type="url"
                            value={m.image || ''}
                            onChange={(e) => {
                              const next = (currentSelectedBlock.data?.members || []).map((it, i) =>
                                i === mIdx ? { ...it, image: e.target.value } : it
                              );
                              updateSelectedBlock('members', next);
                            }}
                            placeholder="URL Photo"
                            className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-slate-300"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Réservation WhatsApp & Mobile Money (booking_whatsapp_momo) */}
                  {currentSelectedBlock.type === 'booking_whatsapp_momo' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-emerald-400 block">
                        📅 Réservation WhatsApp & Mobile Money
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre réservation"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.whatsappNumber || ''}
                          onChange={(e) => updateSelectedBlock('whatsappNumber', e.target.value)}
                          placeholder="N° WhatsApp (ex: 22507...)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-emerald-300 text-[10.5px]"
                        />
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.consultationFee || ''}
                          onChange={(e) => updateSelectedBlock('consultationFee', e.target.value)}
                          placeholder="Tarif (ex: 25 000 FCFA)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-blue-300 text-[10.5px]"
                        />
                      </div>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.momoLabel || ''}
                        onChange={(e) => updateSelectedBlock('momoLabel', e.target.value)}
                        placeholder="Libellé Mobile Money"
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10.5px]"
                      />
                      <textarea
                        rows={3}
                        value={(currentSelectedBlock.data?.specialties || []).join('\n')}
                        onChange={(e) =>
                          updateSelectedBlock('specialties', e.target.value.split('\n').map((s) => s.trim()).filter(Boolean))
                        }
                        placeholder="1 spécialité par ligne"
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-[10.5px]"
                      />
                      <input
                        type="text"
                        value={(currentSelectedBlock.data?.timeSlots || []).join(', ')}
                        onChange={(e) =>
                          updateSelectedBlock('timeSlots', e.target.value.split(',').map((s) => s.trim()).filter(Boolean))
                        }
                        placeholder="Créneaux (ex: 09:00, 11:00, 14:30)"
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[10.5px]"
                      />
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.buttonText || ''}
                        onChange={(e) => updateSelectedBlock('buttonText', e.target.value)}
                        placeholder="Texte bouton"
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-blue-300 text-[10.5px] font-bold"
                      />
                    </div>
                  )}

                  {/* Éditeur Carte Gastronomique & Commande WhatsApp (gastro_menu_cart) */}
                  {currentSelectedBlock.type === 'gastro_menu_cart' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                      <span className="text-[10.5px] font-black uppercase text-blue-400 block">
                        🍽️ Carte & Commande WhatsApp
                      </span>
                      <input
                        type="text"
                        value={currentSelectedBlock.data?.headline || ''}
                        onChange={(e) => updateSelectedBlock('headline', e.target.value)}
                        placeholder="Titre de la carte"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-700 text-white text-[11px] font-bold outline-none"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.whatsappNumber || ''}
                          onChange={(e) => updateSelectedBlock('whatsappNumber', e.target.value)}
                          placeholder="WhatsApp (22507...)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-emerald-300 text-[10.5px]"
                        />
                        <input
                          type="text"
                          value={currentSelectedBlock.data?.currencyLabel || 'FCFA'}
                          onChange={(e) => updateSelectedBlock('currencyLabel', e.target.value)}
                          placeholder="Devise (FCFA)"
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-blue-300 text-[10.5px]"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Plats & Créations</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prev = currentSelectedBlock.data?.dishes || [];
                            updateSelectedBlock('dishes', [
                              ...prev,
                              { id: `d_${Date.now()}`, category: 'plats', badge: 'CHEF', name: 'Nouveau Plat', price: 22000, description: 'Description gastronomique...', image: '' },
                            ]);
                          }}
                          className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                        >
                          + Ajouter plat
                        </button>
                      </div>
                      {(currentSelectedBlock.data?.dishes || []).map((dish, dIdx) => (
                        <div key={dish.id || dIdx} className="p-2 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={dish.name || ''}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.dishes || []).map((it, i) =>
                                  i === dIdx ? { ...it, name: e.target.value } : it
                                );
                                updateSelectedBlock('dishes', next);
                              }}
                              placeholder="Nom du plat"
                              className="flex-1 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10.5px] font-bold text-white"
                            />
                            <button
                              type="button"
                              onClick={() => updateSelectedBlock('dishes', (currentSelectedBlock.data?.dishes || []).filter((_, i) => i !== dIdx))}
                              className="text-rose-400 text-[10px] font-bold px-1.5 cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-1">
                            <select
                              value={dish.category || 'plats'}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.dishes || []).map((it, i) =>
                                  i === dIdx ? { ...it, category: e.target.value } : it
                                );
                                updateSelectedBlock('dishes', next);
                              }}
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-blue-300"
                            >
                              <option value="entrees">Entrées</option>
                              <option value="plats">Plats Nobles</option>
                              <option value="desserts">Desserts & Cave</option>
                            </select>
                            <input
                              type="number"
                              value={dish.price ?? 0}
                              onChange={(e) => {
                                const next = (currentSelectedBlock.data?.dishes || []).map((it, i) =>
                                  i === dIdx ? { ...it, price: Number(e.target.value) } : it
                                );
                                updateSelectedBlock('dishes', next);
                              }}
                              placeholder="Prix"
                              className="px-2 py-1 rounded bg-slate-950 border border-slate-700 text-[10px] text-emerald-300"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Éditeur Hero Télémétrie ECG (clinical_telemetry_hero) */}
                  {currentSelectedBlock.type === 'clinical_telemetry_hero' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-teal-400 block">
                        💓 Hero Télémétrie ECG & KPIs
                      </span>
                      <input type="text" value={currentSelectedBlock.data?.promoBadge || ''} onChange={(e) => updateSelectedBlock('promoBadge', e.target.value)} placeholder="Badge villes" className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-teal-300" />
                      <input type="text" value={currentSelectedBlock.data?.headline || ''} onChange={(e) => updateSelectedBlock('headline', e.target.value)} placeholder="Titre principal" className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-bold text-white" />
                      <textarea rows={2} value={currentSelectedBlock.data?.subheadline || ''} onChange={(e) => updateSelectedBlock('subheadline', e.target.value)} placeholder="Sous-titre..." className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-slate-300 resize-none" />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input type="text" value={currentSelectedBlock.data?.buttonText || ''} onChange={(e) => updateSelectedBlock('buttonText', e.target.value)} placeholder="Bouton principal" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-white" />
                        <input type="text" value={currentSelectedBlock.data?.whatsappNumber || ''} onChange={(e) => updateSelectedBlock('whatsappNumber', e.target.value)} placeholder="N° WhatsApp" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-emerald-300" />
                      </div>
                      <input type="text" value={currentSelectedBlock.data?.telemetryTitle || ''} onChange={(e) => updateSelectedBlock('telemetryTitle', e.target.value)} placeholder="Titre carte télémétrie" className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-white" />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input type="url" value={currentSelectedBlock.data?.photo1 || ''} onChange={(e) => updateSelectedBlock('photo1', e.target.value)} placeholder="URL Photo 1" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300" />
                        <input type="url" value={currentSelectedBlock.data?.photo2 || ''} onChange={(e) => updateSelectedBlock('photo2', e.target.value)} placeholder="URL Photo 2" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300" />
                      </div>
                    </div>
                  )}

                  {/* Éditeur Plateau Technique & Check-Up (clinical_plateau_pro) */}
                  {currentSelectedBlock.type === 'clinical_plateau_pro' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-teal-400 block">
                        🏥 Plateau Technique (Fond Sombre)
                      </span>
                      <input type="text" value={currentSelectedBlock.data?.headline || ''} onChange={(e) => updateSelectedBlock('headline', e.target.value)} placeholder="Titre plateau" className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-bold text-white" />
                      <input type="text" value={currentSelectedBlock.data?.checkupTitle || ''} onChange={(e) => updateSelectedBlock('checkupTitle', e.target.value)} placeholder="Titre Check-Up" className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-teal-300" />
                      <input type="text" value={currentSelectedBlock.data?.checkupDuration || ''} onChange={(e) => updateSelectedBlock('checkupDuration', e.target.value)} placeholder="Durée (ex: 1 Journée)" className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-blue-300" />
                    </div>
                  )}

                  {/* Éditeur Bannière Patients Internationaux (international_desk_banner) */}
                  {currentSelectedBlock.type === 'international_desk_banner' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-teal-400 block">
                        ✈️ Bannière Patients Internationaux
                      </span>
                      <input type="text" value={currentSelectedBlock.data?.headline || ''} onChange={(e) => updateSelectedBlock('headline', e.target.value)} placeholder="Titre bannière" className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-bold text-white" />
                      <textarea rows={2} value={currentSelectedBlock.data?.subheadline || ''} onChange={(e) => updateSelectedBlock('subheadline', e.target.value)} placeholder="Description..." className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-slate-300 resize-none" />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input type="text" value={currentSelectedBlock.data?.whatsappNumber || ''} onChange={(e) => updateSelectedBlock('whatsappNumber', e.target.value)} placeholder="N° WhatsApp" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-emerald-300" />
                        <input type="text" value={currentSelectedBlock.data?.ctaText || ''} onChange={(e) => updateSelectedBlock('ctaText', e.target.value)} placeholder="Texte CTA" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-white" />
                      </div>
                    </div>
                  )}

                  {/* Éditeur Hero Architectural Centré (flagship_centered_hero) */}
                  {currentSelectedBlock.type === 'flagship_centered_hero' && (
                    <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                      <span className="text-[10.5px] font-black uppercase text-indigo-400 block">
                        🌐 Hero Centré & 4 KPIs + Modale Brief
                      </span>
                      <input type="text" value={currentSelectedBlock.data?.promoBadge || ''} onChange={(e) => updateSelectedBlock('promoBadge', e.target.value)} placeholder="Badge stratégique" className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-indigo-300" />
                      <input type="text" value={currentSelectedBlock.data?.headline || ''} onChange={(e) => updateSelectedBlock('headline', e.target.value)} placeholder="Titre principal" className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-[11px] font-bold text-white" />
                      <textarea rows={2} value={currentSelectedBlock.data?.subheadline || ''} onChange={(e) => updateSelectedBlock('subheadline', e.target.value)} placeholder="Sous-titre..." className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-slate-300 resize-none" />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input type="text" value={currentSelectedBlock.data?.buttonText || ''} onChange={(e) => updateSelectedBlock('buttonText', e.target.value)} placeholder="CTA Principal (Modale)" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-white" />
                        <input type="text" value={currentSelectedBlock.data?.secondaryText || ''} onChange={(e) => updateSelectedBlock('secondaryText', e.target.value)} placeholder="CTA Secondaire" className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300" />
                      </div>
                      <input type="text" value={currentSelectedBlock.data?.modalTitle || ''} onChange={(e) => updateSelectedBlock('modalTitle', e.target.value)} placeholder="Titre Modale Brief" className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[10.5px] text-blue-300" />
                    </div>
                  )}

                    {currentSelectedBlock.type === 'flex_container' && (
                      <button
                        type="button"
                        onClick={() => setFlexStudioBlockId(currentSelectedBlock.id)}
                        className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-cyan-600 hover:brightness-110 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-blue-900/40 cursor-pointer"
                      >
                        <Layers className="w-4 h-4" />
                        <span>Ouvrir FlexStudio Pro (3 Onglets &amp; Export)</span>
                      </button>
                    )}

                    <FunnelModularProInspector
                      block={currentSelectedBlock}
                      updateField={updateSelectedBlock}
                      appStore={appStore}
                    />
                    </>
                  )}

                  {inspectorTab === 'style' && (
                    <FunnelPixelStyleTab
                      pixelStyle={currentSelectedBlock.data?.pixelStyle || {}}
                      device={canvasDevice}
                      onChange={(nextStyle) => updateSelectedBlock('pixelStyle', nextStyle)}
                      onReset={() => updateSelectedBlock('pixelStyle', {})}
                    />
                  )}

                  {inspectorTab === 'responsive' && (
                    <FunnelResponsiveTab
                      pixelStyle={currentSelectedBlock.data?.pixelStyle || {}}
                      onChange={(nextStyle) => updateSelectedBlock('pixelStyle', nextStyle)}
                    />
                  )}

                  {inspectorTab === 'tree' && (
                    <div className="space-y-2 animate-in fade-in duration-150">
                      <span className="text-[10px] font-black uppercase tracking-wider text-blue-400 block">
                        🌳 Arborescence ({currentStepBlocks.length} sections)
                      </span>
                      <div className="space-y-1.5">
                        {currentStepBlocks.map((b, bIdx) => (
                          <div
                            key={b.id}
                            onClick={() => setSelectedBlockId(b.id)}
                            className={`p-2 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition ${
                              b.id === selectedBlockId
                                ? 'bg-blue-600/15 border-blue-600 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span className="text-[11px] font-bold truncate">
                              #{bIdx + 1} {b.name}
                            </span>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={bIdx === 0}
                                onClick={(e) => { e.stopPropagation(); moveBlock(bIdx, 'up'); }}
                                className="p-1 rounded hover:bg-slate-800 disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={bIdx === currentStepBlocks.length - 1}
                                onClick={(e) => { e.stopPropagation(); moveBlock(bIdx, 'down'); }}
                                className="p-1 rounded hover:bg-slate-800 disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); deleteBlock(bIdx); }}
                                className="p-1 rounded hover:bg-rose-950/60 text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                </div>

              ) : (
                
                // --- MODE CODE (AVANCÉ FAÇON VS CODE) ---
                <div className="space-y-3 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-mono text-indigo-400">
                      <FileCode className="w-3.5 h-3.5" />
                      <span>Éditeur Code Live (VS Code)</span>
                    </div>
                    <span className="text-[10px] font-mono bg-indigo-500/10 text-indigo-300 px-2 py-0.5 rounded border border-indigo-500/20">
                      Live Injection
                    </span>
                  </div>

                  {/* Onglets de fichiers */}
                  <div className="grid grid-cols-3 gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-[11px] font-mono">
                    <button
                      onClick={() => setCodeTab('html')}
                      className={`py-1 rounded-lg transition cursor-pointer ${
                        codeTab === 'html' ? 'bg-slate-800 text-blue-400 font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      HTML
                    </button>
                    <button
                      onClick={() => setCodeTab('css')}
                      className={`py-1 rounded-lg transition cursor-pointer ${
                        codeTab === 'css' ? 'bg-slate-800 text-indigo-400 font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      CSS
                    </button>
                    <button
                      onClick={() => setCodeTab('js')}
                      className={`py-1 rounded-lg transition cursor-pointer ${
                        codeTab === 'js' ? 'bg-slate-800 text-emerald-400 font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      JS Tracking
                    </button>
                  </div>

                  {/* Boîte IDE façon VS Code */}
                  <div className="rounded-2xl border border-slate-800 bg-[#0d1117] overflow-hidden shadow-2xl">
                    <div className="px-3 py-1.5 bg-[#161b22] border-b border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80 inline-block" />
                        <span className="w-2.5 h-2.5 rounded-full bg-blue-600/80 inline-block" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80 inline-block" />
                        <span className="ml-2 font-bold text-slate-300">
                          {codeTab === 'html' ? 'block.html' : codeTab === 'css' ? 'theme.css' : 'tracking-pixels.js'}
                        </span>
                      </span>
                      <span>UTF-8</span>
                    </div>

                    <textarea
                      rows={14}
                      value={codeTab === 'html' ? customHtmlInput : codeTab === 'css' ? customCssInput : customJsInput}
                      onChange={(e) => {
                        if (codeTab === 'html') setCustomHtmlInput(e.target.value);
                        else if (codeTab === 'css') setCustomCssInput(e.target.value);
                        else setCustomJsInput(e.target.value);
                      }}
                      className="w-full bg-[#0d1117] text-slate-200 font-mono text-[11px] p-3 focus:outline-none resize-none leading-relaxed select-text"
                      spellCheck={false}
                    />
                  </div>

                  <button
                    onClick={applyCodeInjection}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition cursor-pointer active:scale-95"
                  >
                    <Check className="w-4 h-4 text-emerald-300" />
                    <span>Appliquer et Injecter au Canvas </span>
                  </button>
                </div>
              )}

            </div>
          )}
        </aside>
      </div>

      {/* ================================================================== */}
      {/* SIDEBAR MOBILE DÉPLIABLE CLASSÉE PAR PRIORITÉ & PLAN D'ACTION         */}
      {/* ================================================================== */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-[260] bg-black/75 backdrop-blur-sm flex justify-end animate-in fade-in duration-150"
          onClick={() => setIsMobileMenuOpen(false)}
        >
          <aside
            className="w-[86vw] max-w-xs h-full bg-[#071126] border-l border-blue-900/60 shadow-2xl flex flex-col text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3.5 border-b border-blue-900/50 bg-[#040a18] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-400" />
                <span className="text-sm font-black tracking-tight">Plan d&apos;Action Builder</span>
              </div>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] text-blue-200 hover:text-white border border-blue-500/30 cursor-pointer"
                title="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-5 text-xs">
              {/* PRIORITÉ 1 : CONSTRUIRE */}
              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-blue-400 px-1">
                  1. Construire
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsModulesOpen(true);
                      setIsSettingsOpen(false);
                      try { playTapBeep(); } catch {}
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500 text-white font-bold flex items-center gap-2.5 shadow-md cursor-pointer active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ajouter un Bloc / Outils</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsAiChatOpen(true);
                      try { playTapBeep(); } catch {}
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Sparkles className="w-4 h-4 text-blue-400" />
                    <span>Générer avec IA Canvas</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsThemeKitsModalOpen(true);
                      try { playTapBeep(); } catch {}
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Palette className="w-4 h-4 text-blue-400" />
                    <span>Modèles AppsMarket</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsAddPageModalOpen(true);
                      try { playTapBeep(); } catch {}
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Layout className="w-4 h-4 text-blue-400" />
                    <span>Ajouter une Page</span>
                  </button>
                </div>
              </div>

              {/* PRIORITÉ 2 : ÉDITER & COLLABORER */}
              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-blue-400 px-1">
                  2. Éditer &amp; Collaborer
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsSettingsOpen(true);
                      setIsModulesOpen(false);
                      try { playTapBeep(); } catch {}
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Sliders className="w-4 h-4 text-blue-400" />
                    <span>Inspecteur du Bloc</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsCollabPopoverOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center justify-between cursor-pointer active:scale-95"
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-blue-400" />
                      <span>Live Collab</span>
                    </span>
                    <span className="text-[10px] text-blue-300">
                      {isCollabEnabled ? `${collabPeers.length + 1} actif(s)` : 'Off'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsVersionsDrawerOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center justify-between cursor-pointer active:scale-95"
                  >
                    <span className="flex items-center gap-2.5">
                      <History className="w-4 h-4 text-blue-400" />
                      <span>Versions &amp; Rollback</span>
                    </span>
                    <span className="text-[10px] text-blue-300">{builderVersions.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      void handleSave();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Save className="w-4 h-4 text-blue-400" />
                    <span>{saveStatus === 'saved' ? 'Enregistré' : 'Sauvegarder'}</span>
                  </button>
                </div>
              </div>

              {/* PRIORITÉ 3 : TESTER, EXPORTER & PUBLIER */}
              <div className="space-y-2">
                <div className="text-[10px] font-black uppercase tracking-wider text-blue-400 px-1">
                  3. Tester, Exporter &amp; Publier
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      setIsMobileMenuOpen(false);
                      await handleSave();
                      setIsPublishAuditModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-blue-700 via-blue-600 to-blue-500 text-white font-bold flex items-center gap-2.5 shadow-md cursor-pointer active:scale-95"
                  >
                    <Rocket className="w-4 h-4" />
                    <span>Audit &amp; Publier (1-Clic)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsWorkbenchOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Terminal className="w-4 h-4 text-blue-400" />
                    <span>Code &amp; Agent IA</span>
                  </button>

                  <a
                    href={publicFunnelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      try { playTapBeep(); } catch {}
                      void handleSave();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Eye className="w-4 h-4 text-blue-400" />
                    <span>Voir en direct</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsElementorModalOpen(true);
                      try { playTapBeep(); } catch {}
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-500/30 text-blue-100 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <FileCode2 className="w-4 h-4 text-blue-400" />
                    <span>Exporter HTML / JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false);
                      setIsDeleteModalOpen(true);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 text-rose-300 font-bold flex items-center gap-2.5 cursor-pointer active:scale-95"
                  >
                    <Trash2 className="w-4 h-4 text-rose-400" />
                    <span>Supprimer le projet</span>
                  </button>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE 1 : PUBLIER SUR LE WEB                                      */}
      {/* ================================================================== */}
      {activePublishModal === 'web' && (
        <div className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-slate-900 border border-emerald-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Publier sur le Web 🌐</h3>
                  <p className="text-xs text-slate-400">Tunnel de vente accessible en direct sur internet</p>
                </div>
              </div>
              <button onClick={() => setActivePublishModal(null)} className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* URL Publique */}
            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <label className="block text-xs font-bold text-slate-300">Lien Public Direct :</label>
              <div className="flex items-center gap-2 bg-slate-900 px-3 py-2 rounded-xl border border-slate-800 text-xs font-mono text-emerald-400 truncate">
                <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{publicFunnelUrl}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(publicFunnelUrl);
                    triggerToast('Lien public copié dans le presse-papier ! ✓');
                    try { playValidationBeep(); } catch (e) {}
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copier l'URL</span>
                </button>
                <a
                  href={publicFunnelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Tester en Live</span>
                </a>
              </div>
            </div>

            {/* Simulation QR Code Smartphone */}
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400">
              <div className="w-12 h-12 bg-white rounded-xl p-1 shrink-0 flex items-center justify-center">
                <QrCode className="w-10 h-10 text-slate-950" />
              </div>
              <p>Scannez ce QR Code avec un smartphone pour tester immédiatement l'expérience mobile haute conversion.</p>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE 2 : PARTAGER SUR LES RÉSEAUX SOCIAUX                        */}
      {/* ================================================================== */}
      {activePublishModal === 'social' && (
        <div className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-slate-900 border border-indigo-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                  <Share2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Partage Multi-Canal 📲</h3>
                  <p className="text-xs text-slate-400">Cartes prêtes pour WhatsApp, LinkedIn & Facebook</p>
                </div>
              </div>
              <button onClick={() => setActivePublishModal(null)} className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Carte de Prévisualisation OpenGraph */}
            <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden shadow-lg">
              <div className="h-32 bg-cover bg-center" style={{ backgroundImage: `url(${activeSource.image})` }} />
              <div className="p-4 space-y-1">
                <span className="text-[10px] font-black uppercase text-blue-400">NaNa Academy</span>
                <h4 className="text-xs font-black text-white leading-snug">{activeSource.title}</h4>
                <p className="text-[11px] text-slate-400 line-clamp-2">{activeSource.subtitle}</p>
              </div>
            </div>

            {/* Boutons de Partage Direct */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* WhatsApp */}
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(`🔥 *INVITATION PRIVILÈGE NA NA*\n\nNe manquez pas : *${activeSource.title}*\n\n👉 *Rejoindre le tunnel :* ${publicFunnelUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-emerald-950/40"
              >
                <PhoneCall className="w-4 h-4" />
                <span>Diffuser sur WhatsApp</span>
              </a>

              {/* LinkedIn */}
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(publicFunnelUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-black text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Share className="w-4 h-4" />
                <span>Publier sur LinkedIn</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE 3 : PUBLIER EN INTERNE                                      */}
      {/* ================================================================== */}
      {activePublishModal === 'internal' && (
        <div className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-blue-600/40 rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-600/10 text-blue-400 flex items-center justify-center mx-auto">
              <Compass className="w-7 h-7" />
            </div>

            <h3 className="text-base font-black text-white">
              Activer dans le Catalogue Interne NaNa ?
            </h3>

            <p className="text-xs text-slate-400 leading-relaxed">
              Ce tunnel sera immédiatement référencé dans l'<strong>Espace Étudiants</strong> et la <strong>Marketplace Marchande</strong> de NaNa. Tous les utilisateurs pourront s'inscrire ou commander en 1-clic.
            </p>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs text-left space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Élément :</span>
                <strong className="text-white truncate max-w-[200px]">{activeSource.title}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Statut actuel :</span>
                <span className="text-emerald-400 font-bold">Prêt pour diffusion</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setActivePublishModal(null)}
                className="py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={() => {
                  setPublishedInternalState(true);
                  setActivePublishModal(null);
                  triggerToast('Tunnel publié avec succès dans le catalogue interne NaNa ! 🚀');
                  try { playCashChime(); } catch (e) {}
                }}
                className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs cursor-pointer shadow-lg shadow-blue-600/20"
              >
                Confirmer la Publication
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE : PARAMÈTRES & PERSONNALISATION DU TUNNEL                   */}
      {/* ================================================================== */}
      {isCustomizationModalOpen && (
        <div className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-3 sm:p-5 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            
            {/* Entête de la Modale */}
            <div className="flex items-center justify-between p-5 border-b border-slate-800 bg-slate-950/60">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-600/10 border border-blue-600/30 text-blue-400 flex items-center justify-center shadow-lg shadow-blue-600/10">
                  <Settings className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-white">Paramètres & Personnalisation</h3>
                    <span className="px-2 py-0.5 rounded-full bg-blue-600/10 text-blue-400 border border-blue-600/20 text-[10px] font-bold">
                      Global Funnel Studio
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Ajustez le design, le branding, les tarifs, le domaine et les pixels de votre tunnel.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  try { playTapBeep(); } catch (e) {}
                  setIsCustomizationModalOpen(false);
                }}
                className="p-2 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                title="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Onglets de navigation */}
            <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-800/80 bg-slate-950/40 overflow-x-auto scrollbar-none">
              {[
                { id: 'theme', label: 'Thème & Design', icon: Palette },
                { id: 'general', label: 'Général & Branding', icon: Sliders },
                { id: 'pricing', label: 'Tarifs & Paiements', icon: CreditCard },
                { id: 'seo', label: 'Hébergement & SEO', icon: Globe },
                { id: 'pixels', label: 'Pixels & Webhooks', icon: Code2 }
              ].map(tab => {
                const TabIcon = tab.icon;
                const isActive = customizationActiveTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      try { playTapBeep(); } catch (e) {}
                      setCustomizationActiveTab(tab.id);
                    }}
                    className={`px-3.5 py-2.5 rounded-t-xl text-xs font-bold flex items-center gap-2 border-b-2 transition cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'border-blue-400 text-blue-400 bg-slate-800/50'
                        : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/20'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Corps défilable de la modale */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 select-none">
              {/* Onglet 1: Thème & Design */}
              {customizationActiveTab === 'theme' && (
                <div className="space-y-6">
                  {/* Presets */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-blue-400" />
                      <span>Palettes Modernes Autonomes (Claires, Éditoriales & Profondes — Sans Noir)</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {THEME_PRESETS.map((p) => {
                        const isSelected = tempSettings.themePreset === p.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => {
                              try { playTapBeep(); } catch (e) {}
                              const newColors = {
                                themePreset: p.id,
                                primaryColor: p.primary,
                                accentColor: p.accent,
                                bgColor: p.bg,
                                gradientStyle: p.gradientId || 'aurora_mesh'
                              };
                              setTempSettings(prev => ({ ...prev, ...newColors }));
                              setCustomizationSettings(prev => ({ ...prev, ...newColors }));
                              setFunnelCanvasData(prev => {
                                const cleaned = {};
                                Object.keys(prev).forEach(stepKey => {
                                  cleaned[stepKey] = (prev[stepKey] || []).map(b => ({
                                    ...b,
                                    data: {
                                      ...(b.data || {}),
                                      customBtnColor: false,
                                      customBlockBg: false,
                                      btnBgColor: undefined,
                                      btnTextColor: undefined,
                                      glowColor: undefined,
                                      accentColor: undefined,
                                      bgColor: undefined
                                    }
                                  }));
                                });
                                return cleaned;
                              });
                            }}
                            className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative ${
                              isSelected
                                ? 'bg-slate-800/90 border-blue-400 ring-2 ring-blue-400/30 shadow-lg'
                                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40'
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="text-xs font-black text-white">{p.name}</span>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-blue-400" />
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mb-3">{p.desc}</p>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-full border border-white/20 shadow-inner" style={{ backgroundColor: p.primary }} title="Couleur Principale" />
                                <span className="w-5 h-5 rounded-full border border-white/20 shadow-inner" style={{ backgroundColor: p.accent }} title="Couleur d'Accent" />
                                <span className="w-5 h-5 rounded-full border border-white/20 shadow-inner" style={{ backgroundColor: p.bg }} title="Couleur de Fond" />
                              </div>
                              <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700">
                                {p.category === 'light_modern' ? '☀️ Clair' : '✨ Profond'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Combinaisons de Dégradés (Modules & Textes) */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-400" />
                      <span>Combinaisons de Dégradés (Modules, Cartes & Textes)</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {GRADIENT_COMBINATIONS.map((g) => {
                        const isGradSelected = (tempSettings.gradientStyle || 'aurora_mesh') === g.id;
                        const pCol = tempSettings.primaryColor || DEFAULT_PALETTE.primary;
                        const aCol = tempSettings.accentColor || DEFAULT_PALETTE.accent;
                        return (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => {
                              setTempSettings(prev => ({ ...prev, gradientStyle: g.id }));
                              setCustomizationSettings(prev => ({ ...prev, gradientStyle: g.id }));
                            }}
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                              isGradSelected
                                ? 'bg-slate-800/90 border-blue-400 ring-1 ring-blue-400/30'
                                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-black text-white truncate">{g.name}</div>
                              <div className="text-[10px] text-slate-400 truncate mt-0.5">{g.desc}</div>
                            </div>
                            <span
                              className="w-10 h-7 rounded-lg shrink-0 border border-white/20 shadow-sm"
                              style={{ background: g.ctaGradient(pCol, aCol) }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Couleurs personnalisées */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <Palette className="w-4 h-4 text-indigo-400" />
                        <span>Ajustement Fin des Couleurs (Hex)</span>
                      </h4>
                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                        ✓ Adaptation Auto des Textes (Anti-Effacement WCAG)
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Couleur Principale (CTA & Titres)</label>
                        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                          <input
                            type="color"
                            value={tempSettings.primaryColor || DEFAULT_PALETTE.primary}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTempSettings(prev => ({ ...prev, primaryColor: val, themePreset: 'custom' }));
                              setCustomizationSettings(prev => ({ ...prev, primaryColor: val, themePreset: 'custom' }));
                            }}
                            className="w-7 h-7 rounded-lg border-0 bg-transparent cursor-pointer"
                          />
                          <input
                            type="text"
                            value={tempSettings.primaryColor || DEFAULT_PALETTE.primary}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTempSettings(prev => ({ ...prev, primaryColor: val, themePreset: 'custom' }));
                              setCustomizationSettings(prev => ({ ...prev, primaryColor: val, themePreset: 'custom' }));
                            }}
                            className="bg-transparent text-xs font-mono text-white focus:outline-none w-full"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Couleur d'Accentuation</label>
                        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                          <input
                            type="color"
                            value={tempSettings.accentColor || DEFAULT_PALETTE.accent}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTempSettings(prev => ({ ...prev, accentColor: val, themePreset: 'custom' }));
                              setCustomizationSettings(prev => ({ ...prev, accentColor: val, themePreset: 'custom' }));
                            }}
                            className="w-7 h-7 rounded-lg border-0 bg-transparent cursor-pointer"
                          />
                          <input
                            type="text"
                            value={tempSettings.accentColor || DEFAULT_PALETTE.accent}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTempSettings(prev => ({ ...prev, accentColor: val, themePreset: 'custom' }));
                              setCustomizationSettings(prev => ({ ...prev, accentColor: val, themePreset: 'custom' }));
                            }}
                            className="bg-transparent text-xs font-mono text-white focus:outline-none w-full"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Couleur Fond Canvas</label>
                        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                          <input
                            type="color"
                            value={tempSettings.bgColor || DEFAULT_PALETTE.bg}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTempSettings(prev => ({ ...prev, bgColor: val, themePreset: 'custom' }));
                              setCustomizationSettings(prev => ({ ...prev, bgColor: val, themePreset: 'custom' }));
                            }}
                            className="w-7 h-7 rounded-lg border-0 bg-transparent cursor-pointer"
                          />
                          <input
                            type="text"
                            value={tempSettings.bgColor || DEFAULT_PALETTE.bg}
                            onChange={(e) => {
                              const val = e.target.value;
                              setTempSettings(prev => ({ ...prev, bgColor: val, themePreset: 'custom' }));
                              setCustomizationSettings(prev => ({ ...prev, bgColor: val, themePreset: 'custom' }));
                            }}
                            className="bg-transparent text-xs font-mono text-white focus:outline-none w-full"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Typographie & Rayons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                        <Type className="w-3.5 h-3.5 text-blue-400" />
                        <span>Police de Caractères</span>
                      </label>
                      <select
                        value={tempSettings.fontFamily || 'Inter'}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, fontFamily: e.target.value }))}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-400 cursor-pointer font-bold"
                      >
                        <option value="Inter">Inter (Moderne & Épuré)</option>
                        <option value="Poppins">Poppins (Dynamique & Start-up)</option>
                        <option value="Montserrat">Montserrat (Élégant & Impactant)</option>
                        <option value="Plus Jakarta Sans">Plus Jakarta Sans (Fintech & Tech)</option>
                        <option value="Outfit">Outfit (Impact & Moderne)</option>
                      </select>
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800">
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                        <span>Rayon des Arrondis (Boutons & Blocs)</span>
                      </label>
                      <select
                        value={tempSettings.borderRadius || 'rounded-2xl'}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, borderRadius: e.target.value }))}
                        className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-400 cursor-pointer font-bold"
                      >
                        <option value="rounded-lg">Subtil (8px)</option>
                        <option value="rounded-xl">Moyen (12px)</option>
                        <option value="rounded-2xl">Prononcé (16px) - Recommandé</option>
                        <option value="rounded-3xl">Extra Large (24px)</option>
                        <option value="rounded-full">Pilule (Complet)</option>
                      </select>
                    </div>
                  </div>

                  {/* Effet Halo Lumineux (CTA Glow) */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between">
                    <div>
                      <h5 className="text-xs font-bold text-white flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-blue-400" />
                        <span>Halo Lumineux Pulsant (CTA Glow Effect)</span>
                      </h5>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Attire l'attention visuelle sur les boutons de commande pour maximiser le taux de conversion.
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tempSettings.ctaGlow !== false}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, ctaGlow: e.target.checked }))}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                    </label>
                  </div>

                  {/* Aperçu en direct du Thème */}
                  <div className="p-4 rounded-2xl border border-slate-800 bg-slate-950 space-y-3">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Aperçu en direct du style & contraste automatique</span>
                    {(() => {
                      const previewTheme = resolveFunnelTheme({ settings: tempSettings });
                      return (
                        <div
                          className="p-5 rounded-2xl border flex flex-col items-center justify-center gap-3 text-center transition-all"
                          style={{
                            background: previewTheme.moduleGradient,
                            backgroundColor: previewTheme.bg,
                            borderColor: previewTheme.surfaceBorder,
                            color: previewTheme.text,
                            fontFamily: tempSettings.fontFamily || 'Inter, sans-serif'
                          }}
                        >
                          <span
                            className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider"
                            style={{
                              backgroundColor: alpha(previewTheme.primary, 0.14),
                              color: previewTheme.primaryTextOnBg,
                              border: `1px solid ${alpha(previewTheme.primary, 0.35)}`
                            }}
                          >
                             Badge Offre Spéciale
                          </span>
                          <h4 className="text-sm font-black max-w-md" style={{ color: previewTheme.text }}>
                            {tempSettings.funnelTitle || 'Titre de votre Tunnel de Vente'}
                          </h4>
                          <p className="text-xs max-w-sm" style={{ color: previewTheme.mutedText }}>
                            Les couleurs de texte s'adaptent automatiquement au fond et aux dégradés choisis.
                          </p>
                          <button
                            type="button"
                            className={`px-5 py-2.5 font-black text-xs shadow-lg cursor-pointer ${tempSettings.borderRadius || 'rounded-2xl'}`}
                            style={{
                              background: previewTheme.ctaGradient,
                              backgroundColor: previewTheme.primary,
                              color: previewTheme.onPrimary,
                              boxShadow: tempSettings.ctaGlow !== false ? `0 8px 24px ${alpha(previewTheme.primary, 0.45)}` : undefined
                            }}
                          >
                            Commander Maintenant • {formatCFA(tempSettings.salePrice || 35000)} 🚀
                          </button>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Onglet 2: Général & Branding */}
              {customizationActiveTab === 'general' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                      Titre Principal du Tunnel / Cours
                    </label>
                    <input
                      type="text"
                      value={tempSettings.funnelTitle || ''}
                      onChange={(e) => setTempSettings(prev => ({ ...prev, funnelTitle: e.target.value }))}
                      placeholder="Ex: Masterclass Complète : Intelligence Artificielle & Automatisation"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                      Sous-titre & Proposition de Valeur
                    </label>
                    <textarea
                      rows={2}
                      value={tempSettings.funnelSubtitle || ''}
                      onChange={(e) => setTempSettings(prev => ({ ...prev, funnelSubtitle: e.target.value }))}
                      placeholder="Ex: Propulsez votre entreprise au niveau supérieur avec les outils de pointe."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-medium resize-none leading-relaxed"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Nom de l'Instructeur / Marque
                      </label>
                      <input
                        type="text"
                        value={tempSettings.instructorName || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, instructorName: e.target.value }))}
                        placeholder="Ex: Prof. Amadou Traoré"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Rôle / Titre de l'Expert
                      </label>
                      <input
                        type="text"
                        value={tempSettings.instructorRole || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, instructorRole: e.target.value }))}
                        placeholder="Ex: Lead AI Architect • Intelligence Artificielle & Business"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Badge d'En-tête de la Page
                      </label>
                      <input
                        type="text"
                        value={tempSettings.headerBadge || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, headerBadge: e.target.value }))}
                        placeholder="Ex: Espace Professeurs, Masterclass Certifiante..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        URL Avatar ou Logo Formateur
                      </label>
                      <input
                        type="text"
                        value={tempSettings.logoUrl || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, logoUrl: e.target.value }))}
                        placeholder="https://..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Onglet 3: Tarifs & Paiements */}
              {customizationActiveTab === 'pricing' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Prix de Vente Effectif
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={tempSettings.salePrice || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, salePrice: e.target.value }))}
                          placeholder="35000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-black"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-blue-400 font-bold">F CFA</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Prix Barré (Valeur d'origine)
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          value={tempSettings.originalPrice || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, originalPrice: e.target.value }))}
                          placeholder="75000"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-400 placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold line-through"
                        />
                        <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-bold">F CFA</span>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Badge Réduction
                      </label>
                      <input
                        type="text"
                        value={tempSettings.discountBadge || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, discountBadge: e.target.value }))}
                        placeholder="-53% OFFRE LIMITÉE"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-blue-300 placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold"
                      />
                    </div>
                  </div>

                  {/* Passerelles acceptées */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-400" />
                      <span>Passerelles de Paiement Autorisées</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Activez ou désactivez les moyens de paiement acceptés pour cette offre.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
                      {[
                        { key: 'enableWave', label: 'Wave Direct', icon: '🌊' },
                        { key: 'enableOrangeMoney', label: 'Orange Money', icon: '🍊' },
                        { key: 'enableMtnMomo', label: 'MTN Mobile Money', icon: '🟡' },
                        { key: 'enableMoovMoney', label: 'Moov Money', icon: '🔵' },
                        { key: 'enableCard', label: 'Cartes Visa/Mastercard', icon: '💳' },
                        { key: 'enableCod', label: 'Paiement Livraison / Dépôt', icon: '📦' }
                      ].map(gateway => (
                        <label key={gateway.key} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-900 border border-slate-800/80 hover:border-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={tempSettings[gateway.key] !== false}
                            onChange={(e) => setTempSettings(prev => ({ ...prev, [gateway.key]: e.target.checked }))}
                            className="rounded border-slate-700 text-blue-600 focus:ring-blue-400 cursor-pointer"
                          />
                          <span className="text-sm">{gateway.icon}</span>
                          <span className="text-xs font-bold text-slate-200">{gateway.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                      <PhoneCall className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Numéro WhatsApp Marchand pour Notifications et Support</span>
                    </label>
                    <input
                      type="text"
                      value={tempSettings.merchantWhatsapp || ''}
                      onChange={(e) => setTempSettings(prev => ({ ...prev, merchantWhatsapp: e.target.value }))}
                      placeholder="+225 07 00 00 00 00"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Devise d'affichage & facturation
                      </label>
                      <select
                        value={tempSettings.currency || 'F CFA'}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, currency: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-blue-400 font-bold"
                      >
                        <option value="F CFA">F CFA (XOF - Afrique de l'Ouest)</option>
                        <option value="FCFA">FCFA (XAF - Afrique Centrale)</option>
                        <option value="€">Euro (€)</option>
                        <option value="$">Dollar US ($)</option>
                        <option value="MAD">Dirham Marocain (MAD)</option>
                        <option value="GNF">Franc Guinéen (GNF)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Redirection après paiement
                      </label>
                      <select
                        value={tempSettings.redirectAfterPayment || 'auto'}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, redirectAfterPayment: e.target.value }))}
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-blue-400 font-bold"
                      >
                        <option value="auto">Page de remerciement automatique</option>
                        <option value="whatsapp">Rediriger vers WhatsApp Marchand</option>
                        <option value="custom_url">URL personnalisée</option>
                      </select>
                    </div>
                  </div>

                  {tempSettings.redirectAfterPayment === 'custom_url' && (
                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        URL de redirection après paiement
                      </label>
                      <input
                        type="url"
                        value={tempSettings.redirectUrl || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, redirectUrl: e.target.value }))}
                        placeholder="https://votresite.com/merci"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Onglet 4: Hébergement & SEO */}
              {customizationActiveTab === 'seo' && (
                <div className="space-y-4">
                  {/* Mode d'hébergement */}
                  <div>
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
                      Mode d'Hébergement & Domaine
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div
                        onClick={() => setTempSettings(prev => ({ ...prev, hostingType: 'subdomain' }))}
                        className={`p-3.5 rounded-2xl border cursor-pointer transition ${
                          tempSettings.hostingType === 'subdomain'
                            ? 'bg-slate-800/80 border-blue-400 ring-2 ring-blue-400/20'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-white">Sous-Domaine NaNa Gratuit</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold">Inclus</span>
                        </div>
                        <p className="text-[11px] text-slate-400">Hébergement rapide et sécurisé avec SSL mondial automatique.</p>
                      </div>

                      <div
                        onClick={() => setTempSettings(prev => ({ ...prev, hostingType: 'custom_domain' }))}
                        className={`p-3.5 rounded-2xl border cursor-pointer transition ${
                          tempSettings.hostingType === 'custom_domain'
                            ? 'bg-slate-800/80 border-blue-400 ring-2 ring-blue-400/20'
                            : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-black text-white">Nom de Domaine Personnalisé</span>
                          <span className="px-2 py-0.5 rounded-full bg-blue-600/20 text-blue-400 text-[10px] font-bold">Pro</span>
                        </div>
                        <p className="text-[11px] text-slate-400">Liez votre propre domaine (ex: formation.mon-site.com).</p>
                      </div>
                    </div>
                  </div>

                  {tempSettings.hostingType === 'custom_domain' ? (
                    <div className="space-y-3.5">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                            Votre Nom de Domaine (ex: www.maboutique.com ou promo.maboutique.com)
                          </label>
                          <span className="text-[10px] font-bold text-blue-400 bg-blue-600/10 px-2 py-0.5 rounded-md border border-blue-600/20">
                            CNAME Requis
                          </span>
                        </div>
                        <input
                          type="text"
                          value={tempSettings.customDomain || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, customDomain: e.target.value.toLowerCase().trim() }))}
                          placeholder="promo.maboutique.com"
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                        />
                      </div>

                      {/* Guide Étape par Étape Enregistrement DNS CNAME */}
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/30 border border-slate-800 space-y-3 text-xs">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-xs">
                              1
                            </div>
                            <h5 className="font-bold text-white text-xs">
                              Configuration DNS chez votre registraire (Namecheap, GoDaddy, Hostinger, OVH, Cloudflare...)
                            </h5>
                          </div>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold">
                            SSL HTTPS Automatique Inclus
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-400 leading-relaxed">
                          Pour relier votre propre domaine à ce tunnel, accédez au gestionnaire de zone DNS de votre hébergeur et ajoutez l'enregistrement suivant :
                        </p>

                        {/* Carte Enregistrement CNAME */}
                        <div className="p-3 rounded-xl bg-slate-950/90 border border-slate-800/80 space-y-2 font-mono text-[11px]">
                          <div className="text-[10px] uppercase font-bold tracking-wider text-blue-400 flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
                            <span>Enregistrement CNAME Recommandé (Sous-domaine ou WWW) :</span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-200">
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <span className="text-[10px] text-slate-400 block font-sans">Type :</span>
                              <span className="font-bold text-white">CNAME</span>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                              <span className="text-[10px] text-slate-400 block font-sans">Nom / Hôte :</span>
                              <span className="font-bold text-emerald-400">www</span> <span className="text-slate-400 font-sans text-[10px]">(ou sous-domaine)</span>
                            </div>
                            <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                              <div>
                                <span className="text-[10px] text-slate-400 block font-sans">Cible / Valeur :</span>
                                <span className="font-bold text-blue-300">hosting.nsore.shop</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText('hosting.nsore.shop');
                                  triggerToast('Cible "hosting.nsore.shop" copiée ! ✓');
                                  try { playValidationBeep(); } catch (e) {}
                                }}
                                className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-blue-300 hover:text-white transition cursor-pointer"
                                title="Copier la cible"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Alternative Racine A-Record */}
                        <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800/60 flex items-start gap-2 text-[11px] text-slate-400">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-slate-200 font-bold">Domaine racine (sans www) : </span>
                            Créez un enregistrement <code className="text-blue-300 font-mono">CNAME</code> ou <code className="text-blue-300 font-mono">A</code> pointant vers <code className="text-blue-300 font-mono">cname.nsore.shop</code> (Réseau Cloudflare Edge & SSL automatique).
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/60">
                          <span className="flex items-center gap-1 text-slate-400">
                            <Clock className="w-3 h-3 text-blue-400" />
                            <span>Propagation DNS : 5 à 30 minutes</span>
                          </span>
                          <span className="text-emerald-400 font-bold">
                            ✓ Certificat SSL HTTPS émis gratuitement
                          </span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block">
                          Lien de Partage Direct (Path-based URL universelle)
                        </label>
                        <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                          Accessible Immédiatement (Lien Direct Instantané)
                        </span>
                      </div>
                      <div className="flex items-center rounded-xl bg-slate-950 border border-slate-800 focus-within:border-blue-400 transition overflow-hidden">
                        <span className="bg-slate-900 px-3.5 py-2.5 text-xs text-blue-400 font-mono font-bold border-r border-slate-800 select-none shrink-0">
                          https://nsore.shop/f/
                        </span>
                        <input
                          type="text"
                          value={tempSettings.subdomain || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, subdomain: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '') }))}
                          placeholder="mon-tunnel"
                          className="flex-1 bg-transparent px-3 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none font-bold font-mono min-w-0"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const fullUrl = `https://nsore.shop/f/${tempSettings.subdomain || 'mon-tunnel'}`;
                            navigator.clipboard.writeText(fullUrl);
                            triggerToast('Lien copié : ' + fullUrl);
                            try { playCashChime(); } catch (e) {}
                          }}
                          className="px-3.5 py-2.5 bg-blue-600 hover:bg-blue-400 active:scale-95 text-slate-950 text-xs font-bold font-mono border-l border-blue-700/40 flex items-center gap-1.5 transition shrink-0 cursor-pointer shadow-sm"
                          title="Copier le lien direct du tunnel"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copier</span>
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Votre tunnel est automatiquement prêt sur : <strong className="text-blue-300 font-mono">https://nsore.shop/f/{tempSettings.subdomain || 'mon-tunnel'}</strong> (1 clic, sans configuration DNS).</span>
                      </p>
                    </div>
                  )}

                  {/* SEO Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                        Balise Titre Google (Meta Title)
                      </label>
                      <input
                        type="text"
                        value={tempSettings.metaTitle || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, metaTitle: e.target.value }))}
                        placeholder="Masterclass IA & Automatisation No-Code"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-bold"
                      />
                    </div>

                    <div>
                      <ImageUploadInput
                        label="Image de Partage WhatsApp & Réseaux (OpenGraph)"
                        value={tempSettings.ogImageUrl || ''}
                        onChange={(url) => setTempSettings(prev => ({ ...prev, ogImageUrl: url }))}
                        placeholder="https://i.ibb.co/... ou parcourir"
                        badge="ImgBB Direct"
                        previewHeight="h-28"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                      Description Google & Réseaux Sociaux (Meta Description)
                    </label>
                    <textarea
                      rows={2}
                      value={tempSettings.metaDescription || ''}
                      onChange={(e) => setTempSettings(prev => ({ ...prev, metaDescription: e.target.value }))}
                      placeholder="Découvrez notre masterclass certifiante pour transformer votre carrière..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-medium resize-none leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-1.5">
                      Icône d'onglet / Favicon (URL PNG ou ICO)
                    </label>
                    <input
                      type="url"
                      value={tempSettings.faviconUrl || ''}
                      onChange={(e) => setTempSettings(prev => ({ ...prev, faviconUrl: e.target.value }))}
                      placeholder="https://votresite.com/favicon.png"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                    />
                  </div>

                  {/* Prévisualisation Carte WhatsApp */}
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <span className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Aperçu de la Carte lors d'un Partage WhatsApp</span>
                    </span>
                    <div className="max-w-md rounded-2xl bg-[#0b141a] border border-[#202c33] p-2.5 text-left space-y-2 shadow-xl">
                      {tempSettings.ogImageUrl && (
                        <img
                          src={tempSettings.ogImageUrl}
                          alt="OpenGraph"
                          className="w-full h-32 object-cover rounded-xl border border-white/5"
                        />
                      )}
                      <div>
                        <h5 className="text-xs font-bold text-slate-100 line-clamp-1">{tempSettings.metaTitle || tempSettings.funnelTitle}</h5>
                        <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{tempSettings.metaDescription || tempSettings.funnelSubtitle}</p>
                        <span className="text-[9px] text-slate-500 uppercase tracking-wider mt-1 block">
                          {tempSettings.hostingType === 'custom_domain' ? (tempSettings.customDomain || 'mondomaine.com') : `${tempSettings.subdomain || 'ia-masterclass'}.nana.ci`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Onglet 5: Pixels & Webhooks */}
              {customizationActiveTab === 'pixels' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Code2 className="w-4 h-4 text-indigo-400" />
                      <span>Pixels de Suivi Publicitaire (Tracking)</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Traquez précisément les visites, ajouts au panier et paiements confirmés pour vos campagnes publicitaires.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Meta Pixel ID (Facebook / Instagram)</label>
                        <input
                          type="text"
                          value={tempSettings.metaPixelId || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, metaPixelId: e.target.value }))}
                          placeholder="Ex: 8492019482019"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Google Analytics 4 (GA4)</label>
                        <input
                          type="text"
                          value={tempSettings.googleAnalyticsId || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, googleAnalyticsId: e.target.value }))}
                          placeholder="Ex: G-XXXXXXXXXX"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">TikTok Pixel ID</label>
                        <input
                          type="text"
                          value={tempSettings.tiktokPixelId || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, tiktokPixelId: e.target.value }))}
                          placeholder="Ex: C89F0A3810..."
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Google Tag Manager (GTM)</label>
                        <input
                          type="text"
                          value={tempSettings.gtmId || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, gtmId: e.target.value }))}
                          placeholder="Ex: GTM-XXXXXXX"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Zap className="w-4 h-4 text-blue-400" />
                      <span>Webhook d'Automatisation (Make, Zapier, n8n)</span>
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      Recevez un événement JSON instantané à chaque nouvelle commande ou formulaire.
                    </p>

                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={tempSettings.webhookUrl || ''}
                        onChange={(e) => setTempSettings(prev => ({ ...prev, webhookUrl: e.target.value }))}
                        placeholder="https://hook.eu1.make.com/..."
                        className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const targetUrl = (tempSettings.webhookUrl || '').trim();
                          if (!targetUrl) {
                            triggerToast('⚠️ Renseignez d’abord une URL de Webhook.');
                            return;
                          }
                          try {
                            await fetch(targetUrl, {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              mode: 'no-cors',
                              body: JSON.stringify({ event: 'sale_test', source: 'NaNaSwitch Studio', timestamp: new Date().toISOString() })
                            });
                            try { playValidationBeep(); } catch (e) {}
                            triggerToast('✅ Requête test envoyée vers votre Webhook !');
                          } catch {
                            triggerToast('⚠️ Impossible de joindre cette URL Webhook.');
                          }
                        }}
                        className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-blue-300 border border-blue-600/30 text-xs font-bold transition cursor-pointer"
                      >
                        Tester
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Globe className="w-4 h-4 text-emerald-400" />
                      <span>Intégrations Emailing & CRM (Brevo / Google Sheets)</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Brevo / Auto-répondeur (ID Liste)</label>
                        <input
                          type="text"
                          value={tempSettings.brevoListId || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, brevoListId: e.target.value }))}
                          placeholder="Ex: 14"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Google Sheets Sync (Apps Script URL)</label>
                        <input
                          type="url"
                          value={tempSettings.googleSheetsWebhookUrl || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, googleSheetsWebhookUrl: e.target.value }))}
                          placeholder="https://script.google.com/macros/s/..."
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-400 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                      <Code2 className="w-4 h-4 text-blue-400" />
                      <span>Scripts &lt;head&gt; &amp; CSS Global du Site / Tunnel</span>
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">Scripts personnalisés (&lt;head&gt; — Clarity, Crisp, Hotjar, etc.)</label>
                        <textarea
                          rows={3}
                          value={tempSettings.customHeadScripts || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, customHeadScripts: e.target.value }))}
                          placeholder="<!-- Collez votre script de suivi ici -->"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-[11px] text-blue-200 placeholder-slate-500 focus:outline-none focus:border-blue-400 font-mono resize-y"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 font-bold block mb-1">CSS Global Personnalisé</label>
                        <textarea
                          rows={3}
                          value={tempSettings.customGlobalCss || ''}
                          onChange={(e) => setTempSettings(prev => ({ ...prev, customGlobalCss: e.target.value }))}
                          placeholder=".mon-bouton { letter-spacing: 0.05em; }"
                          className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-[11px] text-emerald-200 placeholder-slate-500 focus:outline-none focus:border-emerald-400 font-mono resize-y"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pied de Modale avec Actions */}
            <div className="p-4 sm:p-5 border-t border-slate-800 bg-slate-950/80 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleResetCustomization}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Rétablir par défaut</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomizationModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer"
                >
                  Annuler
                </button>

                <button
                  type="button"
                  onClick={handleSaveCustomization}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-600 hover:to-blue-400 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-blue-600/20 active:scale-95 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4 text-slate-950" />
                  <span>Enregistrer & Appliquer</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE : STUDIO D'EXPORTATION HTML / CSS / THÈME KIT JSON          */}
      {/* ================================================================== */}
      {isElementorModalOpen && (() => {
        const safeSlug = (customizationSettings?.subdomain || 'mon-site')
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-') || 'mon-site';
        const activeExportContent =
          exportModalTab === 'html'
            ? generateStandaloneSiteHtml(exporterParams)
            : exportModalTab === 'css'
            ? generateThemeCss(exporterParams)
            : exportModalTab === 'theme_kit'
            ? generateThemeKitJson(exporterParams)
            : generateElementorJson();

        return (
          <div className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
            <div className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col max-h-[90vh]">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
                    <FileCode2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white">Studio d'Exportation Multi-Pages & Thèmes 🚀</h3>
                    <p className="text-xs text-slate-400">
                      Exportez votre site complet ({allPages.length} page{allPages.length > 1 ? 's' : ''}) en HTML/CSS autonome, Thème Kit JSON ou Structure Page JSON
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsElementorModalOpen(false);
                    setShowImportThemeKit(false);
                  }}
                  className="p-2 rounded-full hover:bg-slate-800 text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Onglets d'export */}
              <div className="flex flex-wrap items-center gap-1.5 mt-3 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
                {[
                  { id: 'html', label: '🌐 Site HTML/CSS Complet' },
                  { id: 'css', label: '🎨 CSS Thème (theme.css)' },
                  { id: 'theme_kit', label: '📦 Thème Kit JSON' },
                  { id: 'elementor', label: ' Structure Page JSON' }
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setExportModalTab(tab.id);
                      setShowImportThemeKit(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      exportModalTab === tab.id
                        ? 'bg-indigo-600 text-white shadow'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowImportThemeKit((v) => !v)}
                  className="ml-auto px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600/15 hover:bg-blue-600/25 text-blue-300 border border-blue-600/30 cursor-pointer"
                >
                  {showImportThemeKit ? '← Retour Aperçu' : '📥 Importer Thème Kit JSON'}
                </button>
              </div>

              {showImportThemeKit ? (
                <div className="flex-1 my-4 flex flex-col gap-3">
                  <p className="text-xs text-slate-300">
                    Collez le contenu d'un fichier <strong>Thème Kit JSON</strong> exporté depuis NaNaSwitch pour restaurer toutes ses pages et styles :
                  </p>
                  <textarea
                    rows={12}
                    value={importThemeKitText}
                    onChange={(e) => setImportThemeKitText(e.target.value)}
                    placeholder='{ "schemaVersion": "2.0", "pages": [ ... ] }'
                    className="flex-1 w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 font-mono text-xs text-blue-300 focus:outline-none focus:border-blue-600"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowImportThemeKit(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={handleImportThemeKit}
                      className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black cursor-pointer"
                    >
                      Importer & Appliquer le Thème
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <pre className="flex-1 p-4 my-4 rounded-2xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-emerald-400 overflow-y-auto select-text leading-relaxed">
                    {activeExportContent}
                  </pre>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {exportModalTab === 'html' && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const zipBlob = generateThemeZipBlob(exporterParams);
                              downloadBlobFile(`${safeSlug}-theme-pack.zip`, zipBlob);
                              triggerToast('📦 Archive ZIP multi-fichiers (index.html, pages, theme.css, JSON) téléchargée !');
                            }}
                            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Télécharger Pack ZIP Multi-Fichiers (.zip)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const subTarget = subscription || initialData?.subscription || initialData?.plan;
                              const unlocked = isFeatureUnlocked(subTarget, 'PWA_WEBAPP_EXPORT');
                              if (!unlocked) {
                                triggerProFeatureUpsell('PWA_WEBAPP_EXPORT');
                                triggerToast('🔒 L’export Application Web (PWA + Manifest + Service Worker) est réservé au plan Pro.');
                                return;
                              }
                              const pwaZipBlob = generatePwaWebAppZipBlob({
                                ...exporterParams,
                                faviconUrl: customizationSettings?.faviconUrl || '',
                              });
                              downloadBlobFile(`${safeSlug}-webapp-pwa.zip`, pwaZipBlob);
                              triggerToast('📱 Application Web PWA exportée (manifest.webmanifest + sw.js + icône injectés) !');
                            }}
                            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg border border-indigo-400/40 cursor-pointer"
                            title="Exporte votre site en Application Web installable (manifest.webmanifest + Service Worker sw.js) — Fonctionnalité Pro"
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>Exporter en Application Web (PWA)</span>
                            <span className="ml-1 px-1.5 py-0.5 rounded bg-blue-400 text-slate-950 text-[9px] font-black uppercase">
                              {isFeatureUnlocked(subscription || initialData?.subscription || initialData?.plan, 'PWA_WEBAPP_EXPORT') ? 'PRO' : '🔒 PRO'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              downloadTextFile(`${safeSlug}-site-complet.html`, activeExportContent, 'text/html;charset=utf-8');
                              triggerToast('🌐 Site multi-pages HTML/CSS téléchargé !');
                            }}
                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Fichier Unique (.html)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const singleHtml = generateStandaloneSiteHtml(exporterParams, { singlePageId: activeStepId });
                              downloadTextFile(`${safeSlug}-${activeStepId}.html`, singleHtml, 'text/html;charset=utf-8');
                              triggerToast(`📄 Page "${activeStepId}.html" téléchargée !`);
                            }}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 border border-slate-700 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Page active (.html)</span>
                          </button>
                        </>
                      )}
                      {exportModalTab === 'css' && (
                        <button
                          type="button"
                          onClick={() => {
                            downloadTextFile(`${safeSlug}-theme.css`, activeExportContent, 'text/css;charset=utf-8');
                            triggerToast('🎨 Fichier theme.css téléchargé !');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Télécharger theme.css</span>
                        </button>
                      )}
                      {exportModalTab === 'theme_kit' && (
                        <button
                          type="button"
                          onClick={() => {
                            downloadTextFile(`${safeSlug}-theme-kit.json`, activeExportContent, 'application/json;charset=utf-8');
                            triggerToast('📦 Thème Kit JSON téléchargé !');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Télécharger Thème Kit (.json)</span>
                        </button>
                      )}
                      {exportModalTab === 'elementor' && (
                        <button
                          type="button"
                          onClick={() => {
                            downloadTextFile(`${safeSlug}-${activeStepId}-structure.json`, activeExportContent, 'application/json;charset=utf-8');
                            triggerToast(' Fichier Structure JSON téléchargé !');
                          }}
                          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                          <span>Télécharger Structure (.json)</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(activeExportContent);
                        setCopiedElementor(true);
                        try { playValidationBeep(); } catch (e) {}
                        setTimeout(() => setCopiedElementor(false), 2000);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer"
                    >
                      {copiedElementor ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                      <span>{copiedElementor ? 'Copié dans le presse-papier !' : 'Copier le Code'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}

      {isPublishAuditModalOpen && (() => {
        const slug = (customizationSettings?.brandName || funnelName || 'mon-app')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'mon-app';
        const audit = runPrePublishAudit({
          blocksByPage: stepBlocks,
          appState: appStore.getAll(),
          declaredRoutes,
          seo: {
            title: customizationSettings?.brandName || funnelName || '',
            description: customizationSettings?.tagline || '',
          },
          subdomain: slug,
          hasSpaFallback,
          onInitStateKey: (pathKey, defVal) => appStore.set(pathKey, defVal),
          onEnableSpaFallback: () => setHasSpaFallback(true),
        });
        return (
          <div className="fixed inset-0 z-[136] bg-black/80 flex items-center justify-center p-4 backdrop-blur-md">
            <PrePublishChecklist
              audit={audit}
              isPublishing={isPublishingApp}
              onClose={() => setIsPublishAuditModalOpen(false)}
              customDomain={customAppDomain}
              onChangeCustomDomain={setCustomAppDomain}
              isBindingDomain={isBindingAppDomain}
              boundDomainMessage={boundAppDomainMsg}
              onBindCustomDomain={async () => {
                try {
                  setIsBindingAppDomain(true);
                  const res = await fetch('/api/deploy/domain', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ domain: customAppDomain, subdomain: slug }),
                  });
                  const data = await res.json();
                  if (!res.ok) throw new Error(data.message || 'Erreur liaison domaine');
                  setBoundAppDomainMsg(`✓ Domaine ${data.domain} relié à /app/${data.subdomain}`);
                } catch (err) {
                  appStore.set('apiError', err?.message || 'Erreur liaison domaine');
                } finally {
                  setIsBindingAppDomain(false);
                }
              }}
              onFocusNode={(nodeId, pageId) => {
                if (pageId && pageId !== activeStepId) setActiveStepId(pageId);
                setSelectedBlockId(nodeId);
                setIsPublishAuditModalOpen(false);
              }}
              onPublish={async () => {
                try {
                  setIsPublishingApp(true);
                  let html = generateStandaloneSiteHtml({
                    title: customizationSettings?.brandName || funnelName || 'Mon App',
                    subtitle: customizationSettings?.tagline || '',
                    primaryColor: customizationSettings?.primaryColor || '#6366f1',
                    brandColor: customizationSettings?.primaryColor || '#6366f1',
                    presetId: customizationSettings?.themePreset || 'saas_dark',
                    pages: allPages,
                    blocksByPage: stepBlocks,
                    settings: customizationSettings,
                  });
                  const { importMapTag, compiledHtmlBlocks } = await compileCustomTsxBlocksForPublish(
                    stepBlocks,
                    compileMonacoToSandboxDoc
                  );
                  if (importMapTag) {
                    html = html.replace('</head>', `${importMapTag}\n</head>`);
                  }
                  if (compiledHtmlBlocks) {
                    html = html.replace('</body>', `${compiledHtmlBlocks}\n</body>`);
                  }
                  const res = await publishFunnelBundle(html, slug);
                  setPublishedAppUrl(res.publicUrl);
                  setIsPublishAuditModalOpen(false);
                  saveBuilderVersion({
                    summary: `Publication (${res.publicUrl})`,
                    sourceType: 'publish',
                    isPublished: true,
                    skipThrottle: true
                  }).catch(() => {});
                  if (typeof triggerToast === 'function') {
                    triggerToast(`🚀 App publiée : ${res.publicUrl}`);
                  }
                } catch (err) {
                  appStore.set('apiError', err?.message || 'Erreur publication');
                } finally {
                  setIsPublishingApp(false);
                }
              }}
            />
          </div>
        );
      })()}

      {isWorkbenchOpen && (() => {
        const currentHtml = generateStandaloneSiteHtml({
          title: customizationSettings?.brandName || funnelName || 'Mon App',
          subtitle: customizationSettings?.tagline || '',
          primaryColor: customizationSettings?.primaryColor || '#6366f1',
          accentColor: customizationSettings?.accentColor || '#3b82f6',
          bgColor: customizationSettings?.bgColor || '#08080c',
          designPreset: customizationSettings?.themePreset || 'saas_dark',
          pages: allPages,
          stepsData: stepBlocks || {},
        });
        return (
          <div className="fixed inset-0 z-[137] bg-black/85 flex items-center justify-center p-2 sm:p-4 backdrop-blur-md">
            <div className="w-full max-w-6xl h-[92vh] sm:h-[85vh]">
              <OnlineCodeWorkbench
                initialCode={currentHtml}
                currentTree={stepBlocks}
                appState={appStore.getAll()}
                declaredRoutes={declaredRoutes}
                userId={initialData?.userId || initialData?.ownerId}
                subscription={initialData?.subscription || null}
                onClose={() => setIsWorkbenchOpen(false)}
                onApplyCodeToBuilder={async (_code, aiResult) => {
                  await onApplyAgentResultToBuilder({
                    aiResult,
                    activePageId: activeStepId,
                    selectedBlockId,
                    setStepBlocks,
                    appStore,
                    addDeclaredRoute,
                  });
                  saveBuilderVersion({
                    summary: aiResult?.explanation || 'Génération Agent IA',
                    sourceType: 'ai_agent',
                    isPublished: false
                  }).catch(() => {});
                  if (typeof triggerToast === 'function') {
                    triggerToast('🤖 Agent IA appliqué au builder (blocs, outils & workflows) !');
                  }
                }}
              />
            </div>
          </div>
        );
      })()}

      {isGithubPushModalOpen && (
        <div className="fixed inset-0 z-[138] bg-black/80 flex items-center justify-center p-4 backdrop-blur-md">
          <div className="w-full max-w-md bg-[#111117] border border-white/10 rounded-2xl p-5 space-y-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">🐙 Push GitHub (1 commit)</h3>
              <button
                type="button"
                onClick={() => setIsGithubPushModalOpen(false)}
                className="px-2 py-1 rounded bg-white/10 text-zinc-300 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <input
              type="password"
              value={ghToken}
              onChange={(e) => setGhToken(e.target.value)}
              placeholder="Token GitHub (scope repo)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={ghOwner}
                onChange={(e) => setGhOwner(e.target.value.trim())}
                placeholder="Owner (ex: mon-user)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
              <input
                type="text"
                value={ghRepo}
                onChange={(e) => setGhRepo(e.target.value.trim())}
                placeholder="Repo (ex: mon-app)"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
              />
            </div>
            <input
              type="text"
              value={ghBranch}
              onChange={(e) => setGhBranch(e.target.value.trim())}
              placeholder="Branche (main)"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white"
            />
            {lastGhCommitUrl && (
              <a
                href={lastGhCommitUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-emerald-300 underline truncate"
              >
                ✓ Dernier commit : {lastGhCommitUrl}
              </a>
            )}
            <button
              type="button"
              disabled={isPushingGithub || !ghToken || !ghOwner || !ghRepo}
              onClick={async () => {
                try {
                  setIsPushingGithub(true);
                  const html = generateStandaloneSiteHtml({
                    title: customizationSettings?.brandName || funnelName || 'Mon App',
                    subtitle: customizationSettings?.tagline || '',
                    primaryColor: customizationSettings?.primaryColor || '#6366f1',
                    brandColor: customizationSettings?.primaryColor || '#6366f1',
                    presetId: customizationSettings?.themePreset || 'saas_dark',
                    pages: allPages,
                    blocksByPage: stepBlocks,
                    settings: customizationSettings,
                  });
                  const files = buildProjectFilesMap({
                    html,
                    spaConfigs: buildSpaHostConfigs(),
                    blocksByPage: stepBlocks,
                  });
                  const { commitUrl } = await pushFilesToGithubRepo({
                    token: ghToken,
                    owner: ghOwner,
                    repo: ghRepo,
                    branch: ghBranch || 'main',
                    files,
                  });
                  setLastGhCommitUrl(commitUrl);
                  if (typeof triggerToast === 'function') {
                    triggerToast('🐙 Projet poussé sur GitHub en 1 commit !');
                  }
                } catch (err) {
                  appStore.set('apiError', err?.message || 'Erreur Push GitHub');
                } finally {
                  setIsPushingGithub(false);
                }
              }}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              {isPushingGithub ? 'Push en cours...' : 'Envoyer tout le projet (1 commit)'}
            </button>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE : AJOUTER UNE PAGE (SITE WEB MULTI-PAGES & THÈMES)          */}
      {/* ================================================================== */}
      {isAddPageModalOpen && (
        <div className="fixed inset-0 z-[135] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Layout className="w-4 h-4 text-blue-400" />
                <span>Nouvelle Page du Site</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddPageModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Créez un site web ou thème complet en ajoutant des pages (l'entête et le pied de page actifs sont automatiquement repris).
            </p>
            <div className="flex flex-wrap gap-1.5">
              {['Accueil', 'Blog', 'À propos', 'Services & Tarifs', 'Catalogue', 'Contact', 'Mentions Légales'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleAddCustomPage(preset)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-blue-600/20 hover:text-blue-300 border border-slate-700 hover:border-blue-600/40 text-xs font-bold text-slate-200 cursor-pointer transition"
                >
                  + {preset}
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                type="text"
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCustomPage(newPageName);
                }}
                placeholder="Ou nom personnalisé (ex: Témoignages)..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => handleAddCustomPage(newPageName)}
                disabled={!newPageName.trim()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-400 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
              >
                Créer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {flexStudioBlockId && (() => {
        const targetBlock = currentStepBlocks.find((b) => b.id === flexStudioBlockId);
        return (
          <FlexStudioProModal
            isOpen={Boolean(flexStudioBlockId)}
            initialTree={targetBlock?.data?.flexStudioTree || null}
            projectTitle={customizationSettings?.funnelTitle || activeSource?.title || 'FlexStudio Pro'}
            onClose={() => setFlexStudioBlockId(null)}
            onApplyToBuilder={({ tree, columnsCount, gapPx }) => {
              setFunnelCanvasData((prev) => ({
                ...prev,
                [activeStepId]: (prev[activeStepId] || []).map((b) =>
                  b.id === flexStudioBlockId
                    ? {
                        ...b,
                        data: {
                          ...(b.data || {}),
                          columnsCount,
                          gapPx,
                          flexStudioTree: tree
                        }
                      }
                    : b
                )
              }));
              triggerToast('FlexStudio Pro appliqué et synchronisé sur le Canvas !');
            }}
          />
        );
      })()}

      {/* ================================================================== */}
      {/* MODALE : MARKETPLACE DE THÈMES & SITES WEB                         */}
      {/* ================================================================== */}
      <ThemeMarketplaceModal
        isOpen={isThemeKitsModalOpen}
        onClose={() => setIsThemeKitsModalOpen(false)}
        currentProject={exporterParams}
        defaultAuthorName={customizationSettings?.instructorName || activeSource?.instructor || 'Mon Studio'}
        onInstallTheme={handleApplyPresetThemeKit}
        onNotify={triggerToast}
        installedExtensions={customizationSettings?.installedExtensions || {}}
        onToggleExtension={(ext, enabled) => {
          setCustomizationSettings((prev) => {
            const currentExts = prev.installedExtensions || {};
            return {
              ...prev,
              installedExtensions: {
                ...currentExts,
                [ext.id]: {
                  enabled,
                  installedAt: currentExts[ext.id]?.installedAt || new Date().toISOString(),
                  settings: { ...ext.defaultSettings, ...(currentExts[ext.id]?.settings || {}) }
                }
              }
            };
          });
          try { playValidationBeep(); } catch (e) {}
          triggerToast(
            enabled
              ? `🧩 Extension "${ext.name}" activée !`
              : `Extension "${ext.name}" désactivée.`
          );
        }}
        onUpdateExtensionSetting={(extId, key, value) => {
          setCustomizationSettings((prev) => {
            const currentExts = prev.installedExtensions || {};
            const target = currentExts[extId] || { enabled: true, settings: {} };
            return {
              ...prev,
              installedExtensions: {
                ...currentExts,
                [extId]: {
                  ...target,
                  settings: { ...(target.settings || {}), [key]: value }
                }
              }
            };
          });
        }}
      />

      {/* ================================================================== */}
      {/* TIROIR : AÏCHA IA CANVAS BUILDER (CHAT + CRÉDITS IA)               */}
      {/* ================================================================== */}
      <CanvasAiChatDrawer
        isOpen={isAiChatOpen}
        onClose={() => setIsAiChatOpen(false)}
        currentTitle={customizationSettings?.funnelTitle || activeSource?.title || 'Mon Site Web'}
        currentPages={allPages.map(({ id, name, isCustom }) => ({ id, name, slug: id, isCustom: Boolean(isCustom) }))}
        activePageId={activeStepId}
        userId={initialData?.userId || initialData?.ownerId}
        subscription={initialData?.subscription || null}
        onAppendBlocks={(newBlocks, targetPageId) => {
          const pageKey = targetPageId || activeStepId || 'sales';
          setFunnelCanvasData((prev) => ({
            ...prev,
            [pageKey]: [...(prev[pageKey] || []), ...newBlocks]
          }));
          triggerToast(`Partie essentielle ajoutée par Mentor code sur la page "${pageKey}".`);
        }}
        onApplyGeneratedSite={(generated) => {
          handleApplyPresetThemeKit({
            name: generated.themeMeta?.title || 'Site IA',
            pages: generated.pages || [],
            stepsData: generated.stepsData || {},
            themeMeta: generated.themeMeta
          });
        }}
        onNotify={triggerToast}
      />

      {/* ================================================================== */}
      {/* MODALE : IMPORTER DES OUTILS PERSONNALISÉS                         */}
      {/* ================================================================== */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-600/10 text-blue-400 flex items-center justify-center mx-auto">
              <Plus className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white">Importer un Bloc Personnalisé </h3>
            <p className="text-xs text-slate-400">Collez votre composant HTML ou Tailwind pour l'ajouter à votre banque d'outils.</p>
            <textarea
              rows={4}
              value={customToolSnippet}
              onChange={(e) => setCustomToolSnippet(e.target.value)}
              placeholder="<div class='p-6 rounded-2xl bg-slate-950...'>Mon Nouveau Bloc</div>"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-emerald-400 focus:outline-none focus:border-blue-600"
            />
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setIsImportModalOpen(false)} className="py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs">
                Annuler
              </button>
              <button
                onClick={() => {
                  setIsImportModalOpen(false);
                  triggerToast('Bloc personnalisé ajouté avec succès à la banque ! ✓');
                  try { playValidationBeep(); } catch (e) {}
                }}
                className="py-2.5 rounded-xl bg-blue-600 text-white font-black text-xs"
              >
                Ajouter à la Banque
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODALE : CONFIRMATION DE SUPPRESSION                               */}
      {/* ================================================================== */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-[140] bg-black/85 flex items-center justify-center p-4 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-black text-white mb-1">Supprimer ce Funnel ?</h3>
            <p className="text-xs text-slate-400 mb-6">Tous les blocs et configurations pour cette étape seront définitivement effacés.</p>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => setIsDeleteModalOpen(false)} className="py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs">
                Annuler
              </button>
              <button
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  onDelete(activeSource.id);
                  onClose();
                }}
                className="py-2.5 rounded-xl bg-rose-600 text-white font-bold text-xs shadow-lg shadow-rose-600/30"
              >
                Oui, Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* TIROIR : VERSIONING VISUEL LÉGER (LOCALSTORAGE + SUPABASE TTL)     */}
      {/* ================================================================== */}
      {isVersionsDrawerOpen && (
        <div
          className="fixed inset-0 z-[140] bg-black/70 backdrop-blur-sm flex justify-end"
          onClick={() => setIsVersionsDrawerOpen(false)}
        >
          <div
            className="w-full max-w-md h-full bg-[#0c101b] border-l border-slate-800 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-indigo-400" />
                  <span>Historique des versions ({builderVersions.length})</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  LocalStorage + Supabase (TTL 14j brouillons • 90j publiés • auto-purge)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsVersionsDrawerOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sauvegarde manuelle rapide */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await saveBuilderVersion({
                  summary: versionSummaryInput.trim() || 'Snapshot manuel',
                  sourceType: 'manual',
                  isPublished: false,
                  skipThrottle: true
                });
                setVersionSummaryInput('');
                if (res?.reason === 'DEDUPLICATED') {
                  triggerToast('ℹ️ Aucun changement depuis la dernière version.');
                } else {
                  triggerToast('💾 Version sauvegardée (Local + Supabase) !');
                }
              }}
              className="p-4 border-b border-slate-800 space-y-2 bg-slate-900/50"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  value={versionSummaryInput}
                  onChange={(e) => setVersionSummaryInput(e.target.value)}
                  placeholder="Note de version (ex: Nouveau Hero + Checkout)"
                  className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={isSavingVersion}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {isSavingVersion ? '...' : 'Sauvegarder'}
                </button>
              </div>
            </form>

            {/* Liste chronologique */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {builderVersions.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800 text-center space-y-1.5">
                  <p className="text-xs font-bold text-white">Aucune version enregistrée</p>
                  <p className="text-[11px] text-slate-400">
                    Cliquez sur « Sauvegarder » ou publiez votre app pour créer votre premier point de restauration.
                  </p>
                </div>
              ) : (
                builderVersions.map((ver) => {
                  const pageCount = Object.keys(ver.snapshot?.funnelCanvasData || {}).length;
                  const blockCount = Object.values(ver.snapshot?.funnelCanvasData || {}).reduce(
                    (s, arr) => s + (Array.isArray(arr) ? arr.length : 0),
                    0
                  );
                  return (
                    <div
                      key={ver.id}
                      className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 hover:border-indigo-500/40 transition space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 font-black text-[11px]">
                            {ver.versionLabel}
                          </span>
                          {ver.isPublished && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                              Publiée
                            </span>
                          )}
                          {ver.sourceType === 'ai_agent' && (
                            <span className="px-2 py-0.5 rounded-md bg-blue-600/20 text-blue-300 font-bold text-[10px]">
                              Agent IA
                            </span>
                          )}
                          {ver.sourceType === 'rollback_backup' && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-700 text-slate-300 font-bold text-[10px]">
                              Backup
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {ver.storage === 'cloud' ? '☁️ Cloud + Local' : '💾 Local'}
                        </span>
                      </div>

                      <div className="text-xs font-semibold text-white">
                        {ver.summary || 'Snapshot projet'}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>
                          {pageCount} pages • {blockCount} blocs • {ver.authorName}
                        </span>
                        <span>
                          {ver.createdAt
                            ? new Date(ver.createdAt).toLocaleString('fr-FR', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit'
                              })
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1">
                        {ver.storage === 'local' && (
                          <button
                            type="button"
                            onClick={() => deleteLocalBuilderVersion(ver.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 text-[11px] font-semibold cursor-pointer"
                          >
                            Supprimer
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => restoreBuilderVersion(ver)}
                          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restaurer</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

// ============================================================================
// 5. MOTEUR DE RENDU DES BLOCS DU CANVAS (WYSIWYG RENDERER)
// ============================================================================
function renderWYSIWYGBlock(block, activeSource, customizationSettings = {}, canvasDevice = 'desktop', depth = 0, appCtx = null) {
  const d = block.data || {};
  const resolvedTheme = resolveFunnelTheme({ settings: customizationSettings });
  const blk = resolveBlockTheme(d, resolvedTheme);
  const themePrimary = blk.primaryText;
  const themeAccent = blk.accentText;
  const resolvedBtn = resolveBlockButton(d, resolvedTheme);
  const btnBg = resolvedBtn.bg;
  const btnText = resolvedBtn.text;
  const btnGradient = resolvedBtn.gradient;

  switch (block.type) {
    case 'grid_row_container': {
      const colsCount = Number(d.columnsCount) || 2;
      const gapPx = typeof d.gapPx === 'number' ? d.gapPx : 20;
      const cells = Array.isArray(d.cells) ? d.cells.slice(0, colsCount) : [];
      const gridColsClass =
        colsCount === 1
          ? 'grid-cols-1'
          : colsCount === 3
            ? 'grid-cols-1 md:grid-cols-3'
            : colsCount === 4
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
              : 'grid-cols-1 md:grid-cols-2';
      return (
        <div className="space-y-4">
          {d.headline && (
            <h3 className="text-xl sm:text-2xl font-black text-center" style={{ color: blk.text }}>
              {d.headline}
            </h3>
          )}
          <div className={`grid ${gridColsClass}`} style={{ gap: `${gapPx}px` }}>
            {cells.map((cell, idx) => (
              <div
                key={cell.id || idx}
                className="p-5 rounded-2xl border flex flex-col justify-between gap-3"
                style={{
                  backgroundColor: blk.surface || 'rgba(15, 23, 42, 0.45)',
                  borderColor: blk.surfaceBorder || 'rgba(148, 163, 184, 0.25)',
                }}
              >
                {cell.imageUrl && (
                  <img
                    src={cell.imageUrl}
                    alt={cell.title || ''}
                    className="w-full h-40 object-cover rounded-xl"
                  />
                )}
                <div className="space-y-1.5">
                  {cell.title && (
                    <h4 className="text-base font-extrabold" style={{ color: blk.text }}>
                      {cell.title}
                    </h4>
                  )}
                  {cell.text && (
                    <p className="text-xs leading-relaxed opacity-85" style={{ color: blk.text }}>
                      {cell.text}
                    </p>
                  )}
                </div>
                {cell.buttonText && (
                  <button
                    type="button"
                    className="w-full py-2.5 px-4 rounded-xl font-bold text-xs cursor-pointer transition hover:opacity-90"
                    style={{ background: btnGradient || btnBg, color: btnText }}
                  >
                    {cell.buttonText}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'atomic_heading': {
      const Tag = ['h1', 'h2', 'h3', 'h4'].includes(d.tag) ? d.tag : 'h2';
      const defaultSize =
        Tag === 'h1' ? 'text-3xl sm:text-5xl' : Tag === 'h3' ? 'text-xl sm:text-2xl' : Tag === 'h4' ? 'text-lg' : 'text-2xl sm:text-4xl';
      return (
        <Tag
          className={`${d.fontSize ? '' : defaultSize} font-black tracking-tight`}
          style={{
            color: d.textColor || blk.text,
            fontSize: d.fontSize ? `${d.fontSize}px` : undefined,
            textAlign: d.textAlign || undefined,
            fontWeight: d.fontWeight || undefined,
          }}
        >
          {d.headline || 'Votre Titre Ici'}
        </Tag>
      );
    }

    case 'atomic_text':
      return (
        <p
          className={`${d.fontSize ? '' : 'text-sm sm:text-base'} leading-relaxed opacity-90`}
          style={{
            color: d.textColor || blk.text,
            fontSize: d.fontSize ? `${d.fontSize}px` : undefined,
            textAlign: d.textAlign || undefined,
            fontWeight: d.fontWeight || undefined,
          }}
        >
          {d.subheadline || 'Votre paragraphe ici...'}
        </p>
      );

    case 'atomic_image':
      return (
        <figure className="space-y-2 flex flex-col items-center">
          {d.image && (
            <img
              src={d.image}
              alt={d.caption || 'Visuel'}
              className="w-full max-h-[460px] object-cover rounded-2xl shadow-lg"
            />
          )}
          {d.caption && (
            <figcaption className="text-xs opacity-75 text-center" style={{ color: blk.text }}>
              {d.caption}
            </figcaption>
          )}
        </figure>
      );

    case 'atomic_spacer': {
      const h = typeof d.heightPx === 'number' ? d.heightPx : 40;
      return (
        <div className="w-full flex items-center justify-center" style={{ height: `${h}px` }}>
          {d.showDivider && <div className="w-full border-t border-current opacity-20" />}
        </div>
      );
    }

    case 'pricing_table_pro': {
      const plans = Array.isArray(d.plans) ? d.plans : [];
      return (
        <div className="space-y-6">
          {d.headline && (
            <h3 className="text-2xl sm:text-3xl font-black text-center" style={{ color: blk.text }}>
              {d.headline}
            </h3>
          )}
          <div className={`grid grid-cols-1 ${plans.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-5`}>
            {plans.map((plan, idx) => (
              <div
                key={plan.id || idx}
                className={`p-6 rounded-3xl border flex flex-col justify-between gap-5 ${
                  plan.highlighted ? 'ring-2 ring-amber-400 shadow-2xl scale-[1.01]' : ''
                }`}
                style={{
                  backgroundColor: blk.surface || 'rgba(15, 23, 42, 0.55)',
                  borderColor: plan.highlighted ? '#F59E0B' : (blk.surfaceBorder || 'rgba(148,163,184,0.25)'),
                }}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-lg font-black" style={{ color: blk.text }}>{plan.name}</h4>
                    {plan.badge && (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black uppercase">
                        {plan.badge}
                      </span>
                    )}
                  </div>
                  <div className="text-3xl font-black" style={{ color: themePrimary }}>
                    {formatCFA(plan.price || 0)}
                  </div>
                  <ul className="space-y-2 pt-2">
                    {(plan.features || []).map((f, fIdx) => (
                      <li key={fIdx} className="flex items-center gap-2 text-xs" style={{ color: blk.text }}>
                        <Check className="w-4 h-4 shrink-0 text-emerald-400" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  className="w-full py-3 px-4 rounded-xl font-black text-xs cursor-pointer transition hover:opacity-90"
                  style={{ background: btnGradient || btnBg, color: btnText }}
                >
                  {plan.buttonText || 'Choisir cette offre'}
                </button>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'testimonials_grid_pro': {
      const items = Array.isArray(d.items) ? d.items : [];
      return (
        <div className="space-y-5">
          {d.headline && (
            <h3 className="text-2xl font-black text-center" style={{ color: blk.text }}>
              {d.headline}
            </h3>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {items.map((item, idx) => (
              <div
                key={item.id || idx}
                className="p-5 rounded-2xl border space-y-3"
                style={{
                  backgroundColor: blk.surface || 'rgba(15, 23, 42, 0.45)',
                  borderColor: blk.surfaceBorder || 'rgba(148, 163, 184, 0.25)',
                }}
              >
                <div className="text-amber-400 text-xs tracking-widest">★★★★★</div>
                <p className="text-xs sm:text-sm leading-relaxed italic opacity-90" style={{ color: blk.text }}>
                  &ldquo;{item.quote}&rdquo;
                </p>
                <div className="text-xs font-bold" style={{ color: themePrimary }}>
                  {item.name} {item.city ? `• ${item.city}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'stats_counters_pro':
      return (
        <StatsCountersProBlock
          headline={d.headline}
          stats={d.stats}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'tabs_toggle_pro':
      return (
        <TabsToggleProBlock
          headline={d.headline}
          tabs={d.tabs}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'popup_offer_pro':
      return (
        <PopupOfferProBlock
          badgeText={d.badgeText}
          headline={d.headline}
          subheadline={d.subheadline}
          promoCode={d.promoCode}
          ctaText={d.ctaText}
          triggerButtonText={d.triggerButtonText}
          triggerMode={d.triggerMode}
          delaySeconds={d.delaySeconds}
          isBuilderMode={true}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'icon_feature_box_pro':
      return (
        <IconFeatureBoxProBlock
          icon={d.icon}
          headline={d.headline}
          subheadline={d.subheadline}
          layout={d.layout}
          iconColor={d.iconColor}
          iconBgColor={d.iconBgColor}
          titleColor={d.titleColor}
          cardBgColor={d.cardBgColor}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'accordion_pro':
      return (
        <AccordionProBlock
          headline={d.headline}
          allowMultiple={d.allowMultiple}
          items={d.items}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'html_shortcode_pro':
      return (
        <HtmlShortcodeProBlock
          htmlCode={d.htmlCode}
          funnelTitle={activeSource?.title || 'Votre Offre'}
          salePrice={formatCFA(activeSource?.price || 35000)}
          textColor={blk.text}
        />
      );

    case 'funnel_header_pro':
      return (
        <FunnelHeaderProBlock
          brandName={d.brandName}
          logoUrl={d.logoUrl}
          links={d.links}
          ctaText={d.ctaText}
          sticky={d.sticky}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'funnel_footer_pro':
      return (
        <FunnelFooterProBlock
          brandName={d.brandName}
          description={d.description}
          links={d.links}
          contactEmail={d.contactEmail}
          whatsappNumber={d.whatsappNumber}
          copyrightText={d.copyrightText}
          textColor={blk.text}
          accentColor={themePrimary}
          surfaceColor={blk.surface}
          borderColor={blk.surfaceBorder}
        />
      );

    case 'marquee_partners':
      return (
        <div className="py-4 px-3 rounded-xl border border-white/10 bg-slate-950/70 overflow-hidden">
          <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-black tracking-widest uppercase text-slate-400">
            {(d.items || []).map((it, i) => (
              <span key={i} className="px-2 py-0.5 rounded bg-white/5">{it}</span>
            ))}
          </div>
        </div>
      );

    case 'bento_grid_pro':
      return (
        <div className="space-y-4">
          {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest" style={{ color: themePrimary }}>{d.eyebrow}</div>}
          {d.headline && <h3 className="text-xl font-black" style={{ color: blk.text }}>{d.headline}</h3>}
          {d.subheadline && <p className="text-xs opacity-75" style={{ color: blk.text }}>{d.subheadline}</p>}
          <div className="grid grid-cols-12 gap-3">
            {(d.cards || []).map((c, idx) => (
              <div key={c.id || idx} className={`${Number(c.span) === 5 ? 'col-span-12 md:col-span-5' : 'col-span-12 md:col-span-7'} p-4 rounded-2xl border`} style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
                {c.badge && <span className="inline-block text-[9px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 mb-2">{c.badge}</span>}
                <h4 className="text-sm font-black mb-1" style={{ color: blk.text }}>{c.title}</h4>
                <p className="text-xs opacity-75 mb-3" style={{ color: blk.text }}>{c.description}</p>
                {Array.isArray(c.tags) && (
                  <div className="flex flex-wrap gap-1">
                    {c.tags.map((t, tIdx) => <span key={tIdx} className="text-[9px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-300">{t}</span>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      );

    case 'case_studies_pro':
      return (
        <div className="space-y-4">
          {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest" style={{ color: themePrimary }}>{d.eyebrow}</div>}
          {d.headline && <h3 className="text-xl font-black" style={{ color: blk.text }}>{d.headline}</h3>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(d.cases || []).map((cs, idx) => (
              <div key={cs.id || idx} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
                <div className="p-3 bg-gradient-to-br from-indigo-950/80 to-slate-950 border-b border-white/10 space-y-2">
                  <div className="flex justify-between text-[9px] font-mono">
                    <span className="text-indigo-300">{cs.tag || cs.category}</span>
                    <span className="text-emerald-400">{cs.metric}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-black/40 border border-white/10 text-[10px] text-white font-bold flex justify-between">
                    <span>{cs.metricTitle || 'KPI'}</span>
                    <span className="text-emerald-400">{cs.metricValue || 'LIVE'}</span>
                  </div>
                </div>
                <div className="p-3">
                  <h4 className="text-sm font-black mb-1" style={{ color: blk.text }}>{cs.title}</h4>
                  <p className="text-[11px] opacity-75" style={{ color: blk.text }}>{cs.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'protocol_steps_pro':
      return (
        <div className="space-y-4">
          {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest text-center" style={{ color: themePrimary }}>{d.eyebrow}</div>}
          {d.headline && <h3 className="text-xl font-black text-center" style={{ color: blk.text }}>{d.headline}</h3>}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {(d.steps || []).map((st, idx) => (
              <div key={st.id || idx} className="p-4 rounded-2xl border" style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
                <span className="text-[10px] font-mono font-bold" style={{ color: themePrimary }}>{st.stepLabel}</span>
                <h4 className="text-sm font-black mt-1 mb-1" style={{ color: blk.text }}>{st.title}</h4>
                <p className="text-[11px] opacity-75" style={{ color: blk.text }}>{st.description}</p>
              </div>
            ))}
          </div>
        </div>
      );

    case 'roi_simulator_pro': {
      const mods = Array.isArray(d.modules) ? d.modules : [];
      const curr = d.currencySymbol || '$';
      const total = mods.filter((m) => m.checked).reduce((a, m) => a + (Number(m.price) || 0), 0) || (Number(mods[0]?.price) || 15000);
      const wks = mods.filter((m) => m.checked).reduce((a, m) => a + (Number(m.weeks) || 0), 0) || (Number(mods[0]?.weeks) || 4);
      return (
        <div className="p-5 rounded-2xl border space-y-4" style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
          <div>
            {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest" style={{ color: themePrimary }}>{d.eyebrow}</div>}
            {d.headline && <h3 className="text-lg font-black" style={{ color: blk.text }}>{d.headline}</h3>}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-7 space-y-2">
              {mods.map((m, idx) => (
                <div key={m.id || idx} className="p-2.5 rounded-xl border border-white/10 bg-black/20 flex items-center justify-between text-xs">
                  <span className="font-bold" style={{ color: blk.text }}>{m.checked ? '☑️' : '⬜'} {m.title}</span>
                  <span className="font-mono text-[10px] opacity-70">{m.badge || `+${m.weeks} sem.`}</span>
                </div>
              ))}
            </div>
            <div className="md:col-span-5 p-4 rounded-xl bg-black/30 border border-white/10 text-center space-y-2">
              <div className="text-[10px] font-mono uppercase opacity-70">Estimation</div>
              <div className="text-2xl font-black" style={{ color: themePrimary }}>{curr}{total.toLocaleString('en-US')}</div>
              <div className="text-xs opacity-80">Délai : <strong>{wks} semaines</strong></div>
            </div>
          </div>
        </div>
      );
    }

    case 'specialists_grid_pro':
      return (
        <div className="space-y-4">
          {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest text-center" style={{ color: themePrimary }}>{d.eyebrow}</div>}
          {d.headline && <h3 className="text-xl font-black text-center" style={{ color: blk.text }}>{d.headline}</h3>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(d.members || []).map((m, idx) => (
              <div key={m.id || idx} className="p-3 rounded-2xl border space-y-2" style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
                <div className="h-28 rounded-xl bg-slate-900 overflow-hidden relative flex items-end p-2.5">
                  {m.image && <img src={m.image} alt={m.name} className="absolute inset-0 w-full h-full object-cover object-top opacity-75" />}
                  <div className="relative z-10 text-white">
                    <div className="text-[9px] font-mono text-teal-300">{m.role}</div>
                    <div className="text-xs font-black">{m.name}</div>
                  </div>
                </div>
                <p className="text-[11px] opacity-75 line-clamp-2" style={{ color: blk.text }}>{m.bio}</p>
              </div>
            ))}
          </div>
        </div>
      );

    case 'booking_whatsapp_momo':
      return (
        <div className="p-5 rounded-2xl border space-y-3" style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
          <div className="text-center">
            {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest" style={{ color: themePrimary }}>{d.eyebrow}</div>}
            {d.headline && <h3 className="text-lg font-black" style={{ color: blk.text }}>{d.headline}</h3>}
            {d.subheadline && <p className="text-xs opacity-75" style={{ color: blk.text }}>{d.subheadline}</p>}
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 rounded-lg border border-white/10 bg-black/20">🏥 En Clinique / 📹 Vidéo</div>
            <div className="p-2 rounded-lg border border-white/10 bg-black/20">📱 Mobile Money ({d.consultationFee || '25 000 FCFA'})</div>
          </div>
          <div className="p-2.5 rounded-xl text-center text-xs font-black text-white" style={{ backgroundColor: themePrimary }}>
            {d.buttonText || 'Confirmer via WhatsApp & Mobile Money →'}
          </div>
        </div>
      );

    case 'gastro_menu_cart':
      return (
        <div className="space-y-4">
          {d.eyebrow && <div className="text-[10px] font-mono uppercase tracking-widest" style={{ color: themePrimary }}>{d.eyebrow}</div>}
          {d.headline && <h3 className="text-xl font-black" style={{ color: blk.text }}>{d.headline}</h3>}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(d.dishes || []).map((dish, idx) => (
              <div key={dish.id || idx} className="rounded-2xl border overflow-hidden" style={{ backgroundColor: blk.surface, borderColor: blk.surfaceBorder }}>
                {dish.image && <img src={dish.image} alt={dish.name} className="w-full h-24 object-cover" />}
                <div className="p-3 space-y-1">
                  <div className="flex justify-between gap-2 text-xs font-black" style={{ color: blk.text }}>
                    <span>{dish.name}</span>
                    <span style={{ color: themePrimary }}>{Number(dish.price || 0).toLocaleString('fr-FR')} {d.currencyLabel || 'FCFA'}</span>
                  </div>
                  <p className="text-[10.5px] opacity-75 line-clamp-2" style={{ color: blk.text }}>{dish.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'clinical_telemetry_hero':
      return (
        <div className="p-5 rounded-2xl bg-gradient-to-br from-teal-700 via-teal-800 to-slate-950 text-white grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-7 space-y-2">
            {d.promoBadge && <span className="inline-block text-[9px] font-mono uppercase px-2 py-0.5 rounded-full bg-white/15">{d.promoBadge}</span>}
            <h3 className="text-xl font-black leading-tight">{d.headline}</h3>
            <p className="text-xs text-teal-100">{d.subheadline}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="px-3 py-1.5 rounded-lg bg-teal-500 text-slate-950 text-[10px] font-black">{d.buttonText || 'Consulter'}</span>
              <span className="px-3 py-1.5 rounded-lg bg-white text-slate-950 text-[10px] font-black">💬 {d.whatsappText || 'WhatsApp'}</span>
            </div>
          </div>
          <div className="md:col-span-5 p-4 rounded-2xl bg-[#071923] border border-white/10 space-y-2">
            <div className="text-[9px] font-mono text-teal-400 uppercase">{d.telemetryEyebrow || 'Télémétrie Clinique Live'}</div>
            <div className="text-xs font-black">{d.telemetryTitle || 'Unité de Diagnostic Prédictif'}</div>
            <div className="p-2 rounded-lg bg-[#0b2534] text-[10px] font-mono text-emerald-400 flex justify-between">
              <span>RYTHME SINUSAL • 68 BPM</span><span>STABLE</span>
            </div>
          </div>
        </div>
      );

    case 'clinical_plateau_pro':
      return (
        <div className="p-5 rounded-2xl bg-[#071923] text-white grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div className="space-y-2">
            {d.eyebrow && <div className="text-[9px] font-mono text-teal-400 uppercase">{d.eyebrow}</div>}
            <h3 className="text-lg font-black">{d.headline}</h3>
            {(d.equipments || []).map((eq, i) => (
              <div key={i} className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs">
                <div className="font-bold">{eq.title}</div>
                <div className="text-[10px] text-slate-400">{eq.description}</div>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-2xl bg-[#0b2534] border border-white/10 space-y-2">
            <div className="flex justify-between items-center text-xs font-black">
              <span>{d.checkupTitle || 'Executive Check-Up'}</span>
              <span className="text-[10px] font-mono text-amber-300">{d.checkupDuration || '1 Journée'}</span>
            </div>
            {(d.schedule || []).map((sc, i) => (
              <div key={i} className="text-[10.5px] flex gap-2">
                <span className="font-mono text-teal-400 font-bold">{sc.time}</span>
                <span>{sc.title}</span>
              </div>
            ))}
          </div>
        </div>
      );

    case 'international_desk_banner':
      return (
        <div className="p-5 rounded-2xl bg-gradient-to-r from-[#071923] to-[#0e3144] text-white flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-md">
            {d.eyebrow && <div className="text-[9px] font-mono text-teal-300 uppercase">{d.eyebrow}</div>}
            <h3 className="text-base font-black">{d.headline}</h3>
          </div>
          <div className="flex gap-2">
            <span className="px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-[10px] font-black">💬 {d.whatsappText || 'WhatsApp'}</span>
            <span className="px-3 py-1.5 rounded-lg bg-teal-400 text-slate-950 text-[10px] font-black">{d.ctaText || 'Second Avis'}</span>
          </div>
        </div>
      );

    case 'flagship_centered_hero':
      return (
        <div className="p-6 rounded-2xl bg-[#050507] text-white text-center space-y-4 border border-white/10">
          {d.promoBadge && <span className="inline-block text-[9px] font-mono uppercase px-3 py-1 rounded-full bg-white/5 border border-white/10 text-indigo-300">{d.promoBadge}</span>}
          <h3 className="text-2xl font-black leading-tight">{d.headline}</h3>
          <p className="text-xs text-slate-400 max-w-xl mx-auto">{d.subheadline}</p>
          <div className="flex justify-center gap-2 pt-1">
            <span className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-[11px] font-bold">{d.buttonText || 'Audit →'}</span>
            {d.secondaryText && <span className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white text-[11px]">{d.secondaryText}</span>}
          </div>
          {Array.isArray(d.kpis) && d.kpis.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10">
              {d.kpis.map((k, idx) => (
                <div key={idx}>
                  <div className="text-lg font-black">{k.value}</div>
                  <div className="text-[9px] font-mono uppercase text-slate-400">{k.label}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case 'autoplay_video':
      return (
        <AutoplayVideoBlock
          block={block}
          data={d}
          isBuilderMode={true}
        />
      );

    case 'hero_live_masterclass':
      return (
        <div className="flex flex-col items-center text-center">
          {d.promoBadge && (
            <div
              style={{
                backgroundColor: alpha(resolvedTheme.primary, 0.14),
                borderColor: alpha(resolvedTheme.primary, 0.35),
                color: themePrimary
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black tracking-wider uppercase mb-4 border"
            >
              <Award className="w-3.5 h-3.5" style={{ color: themePrimary }} />
              <span>{d.promoBadge}</span>
            </div>
          )}

          <h1
            className="text-xl sm:text-3xl font-black leading-tight tracking-tight max-w-2xl mb-3"
            style={{ color: blk.text }}
          >
            {d.headline}
          </h1>

          {d.subheadline && (
            <p
              className="text-xs sm:text-sm font-medium max-w-xl mb-5 leading-relaxed"
              style={{ color: blk.bodyText }}
            >
              {d.subheadline}
            </p>
          )}

          {/* Formateur & Accréditation */}
          {d.instructorName && (
            <div
              className="flex items-center gap-2.5 mb-5 px-3.5 py-1.5 rounded-full border shadow-sm"
              style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
            >
              {d.instructorAvatar && (
                <img src={d.instructorAvatar} alt={d.instructorName} className="w-7 h-7 rounded-full object-cover border" style={{ borderColor: alpha(resolvedTheme.primary, 0.5) }} />
              )}
              <span className="text-xs font-bold" style={{ color: blk.text }}>{d.instructorName}</span>
              {d.instructorRole && (
                <span className="text-[10px]" style={{ color: blk.mutedText }}>• {d.instructorRole}</span>
              )}
            </div>
          )}

          {/* Image/Média Produit Showcase avec Animation Flottante 3D */}
          {d.image && (
            <div className="my-3 relative w-full max-w-md mx-auto">
              <motion.div
                animate={{
                  y: [0, -8, 0],
                  rotate: [0, 0.5, -0.5, 0]
                }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: 'easeInOut'
                }}
                className="rounded-2xl overflow-hidden aspect-video border shadow-2xl flex items-center justify-center pointer-events-none"
                style={{ backgroundColor: blk.surface, borderColor: alpha(resolvedTheme.primary, 0.35) }}
              >
                <img src={d.image} alt={d.headline || 'Showcase'} className="w-full h-full object-cover" />
              </motion.div>
            </div>
          )}

          {d.price !== undefined && (
            <div className="flex items-baseline justify-center gap-3 my-3">
              <span className="text-2xl sm:text-4xl font-black" style={{ color: themePrimary }}>
                {formatCFA(d.price)}
              </span>
              {d.originalPrice && d.originalPrice > d.price && (
                <span className="text-sm sm:text-lg line-through font-semibold" style={{ color: blk.mutedText }}>
                  {formatCFA(d.originalPrice)}
                </span>
              )}
            </div>
          )}

          {d.buttonText && (
            <div className="w-full max-w-md mt-2">
              <button
                className="w-full py-3.5 px-6 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
                style={{
                  background: btnGradient,
                  backgroundColor: btnBg,
                  color: btnText,
                  boxShadow: `0 10px 25px ${alpha(btnBg, 0.35)}`
                }}
              >
                <span>{d.buttonText}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      );

    case 'syllabus_modules':
      return (
        <div className="space-y-4 py-2 text-left">
          <div className="text-center">
            <h3 className="text-base font-black" style={{ color: blk.text }}>{d.headline}</h3>
            {d.subheadline && <p className="text-xs mt-1" style={{ color: blk.mutedText }}>{d.subheadline}</p>}
          </div>
          <div className="space-y-2.5 max-w-2xl mx-auto">
            {(d.modules || []).map((m, i) => (
              <div
                key={i}
                className="p-3.5 rounded-2xl border flex items-center justify-between shadow-sm"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black"
                    style={{ backgroundColor: alpha(resolvedTheme.primary, 0.15), color: themePrimary }}
                  >
                    0{i + 1}
                  </div>
                  <div>
                    <h5 className="text-xs font-bold" style={{ color: blk.text }}>{m.title}</h5>
                    <span className="text-[10px]" style={{ color: blk.mutedText }}>{m.lessons}</span>
                  </div>
                </div>
                <span
                  className="text-[11px] font-mono px-2 py-0.5 rounded-md font-bold"
                  style={{ color: themeAccent, backgroundColor: alpha(resolvedTheme.accent, 0.14) }}
                >
                  {m.duration}
                </span>
              </div>
            ))}
          </div>
        </div>
      );

    case 'webinar_registration_form':
      return (
        <div
          className="max-w-md mx-auto p-5 rounded-3xl text-center space-y-3 shadow-xl border"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: alpha(resolvedTheme.primary, 0.35) }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto"
            style={{ backgroundColor: alpha(resolvedTheme.primary, 0.15), color: themePrimary }}
          >
            <MessageSquare className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-black" style={{ color: blk.text }}>{d.headline}</h3>
          <p className="text-xs" style={{ color: blk.mutedText }}>{d.subheadline}</p>
          <input
            type="tel"
            disabled
            placeholder="Numéro WhatsApp (+226 70 00 00 00)"
            className="w-full border rounded-xl px-3 py-2 text-xs font-mono text-center"
            style={{ backgroundColor: blk.inputBg, borderColor: blk.inputBorder, color: blk.inputText }}
          />
          <button
            className="w-full py-3 rounded-xl font-black text-xs hover:brightness-110 transition cursor-pointer"
            style={{ background: btnGradient, backgroundColor: btnBg, color: btnText, boxShadow: `0 10px 25px ${alpha(btnBg, 0.35)}` }}
          >
            {d.buttonText}
          </button>
          <p className="text-[10px]" style={{ color: blk.mutedText }}>{d.reassurance}</p>
        </div>
      );

    case 'countdown_timer':
      return (
        <div
          className="p-4 rounded-2xl border text-center max-w-md mx-auto space-y-2 shadow-sm"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="text-[11px] font-black tracking-wider flex items-center justify-center gap-1.5" style={{ color: themePrimary }}>
            <Clock className="w-3.5 h-3.5" />
            <span>{d.title}</span>
          </div>
          <div className="flex items-center justify-center gap-3 font-mono font-black text-lg" style={{ color: blk.text }}>
            <div className="px-3 py-1.5 rounded-xl border" style={{ backgroundColor: blk.inputBg, borderColor: blk.border }}>
              {String(d.initialHours || 18).padStart(2, '0')}<span className="text-[10px] block font-sans" style={{ color: blk.mutedText }}>HEURES</span>
            </div>
            <span>:</span>
            <div className="px-3 py-1.5 rounded-xl border" style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: themePrimary }}>
              {String(d.initialMinutes || 30).padStart(2, '0')}<span className="text-[10px] block font-sans" style={{ color: blk.mutedText }}>MINUTES</span>
            </div>
            <span>:</span>
            <div className="px-3 py-1.5 rounded-xl border" style={{ backgroundColor: blk.inputBg, borderColor: blk.border, color: themePrimary }}>
              {String(d.initialSeconds || 45).padStart(2, '0')}<span className="text-[10px] block font-sans" style={{ color: blk.mutedText }}>SECONDES</span>
            </div>
          </div>
        </div>
      );

    case 'seats_progress_bar':
      return (
        <div
          className="p-3.5 rounded-2xl border max-w-md mx-auto space-y-2 shadow-sm"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5" style={{ color: themePrimary }}>
              <Flame className="w-3.5 h-3.5" />
              <span>{d.text}</span>
            </span>
            <span className="font-mono" style={{ color: blk.mutedText }}>{d.percentage}% Réservé</span>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden p-0.5 border" style={{ backgroundColor: blk.inputBg, borderColor: blk.border }}>
            <div className="h-full rounded-full transition-all" style={{ background: resolvedTheme.ctaGradient, width: `${d.percentage}%` }} />
          </div>
        </div>
      );

    case 'neon_pulse_cta':
      return (
        <div className="text-center py-4 space-y-2 max-w-md mx-auto">
          <button
            className="w-full py-4 px-6 rounded-2xl font-black text-xs sm:text-sm tracking-wide shadow-2xl hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer flex items-center justify-center gap-2"
            style={{
              background: btnGradient,
              backgroundColor: btnBg,
              color: btnText,
              boxShadow: (d.customBtnColor && d.glowColor) ? `0 0 35px ${d.glowColor}` : `0 0 30px ${alpha(btnBg, 0.4)}`
            }}
          >
            <span>{d.buttonText}</span>
            <Zap className="w-4 h-4" />
          </button>
          {d.subtext && <p className="text-[10.5px] font-medium" style={{ color: blk.mutedText }}>{d.subtext}</p>}
        </div>
      );

    case 'instructor_bio':
      return (
        <div
          className="p-5 rounded-3xl border max-w-2xl mx-auto flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left shadow-sm"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
        >
          <img src={d.avatar} alt={d.name} className="w-16 h-16 rounded-2xl object-cover shrink-0 border" style={{ borderColor: alpha(resolvedTheme.primary, 0.5) }} />
          <div className="space-y-1">
            <h4 className="text-sm font-black" style={{ color: blk.text }}>{d.name}</h4>
            <p className="text-xs font-bold" style={{ color: themePrimary }}>{d.title}</p>
            <p className="text-xs leading-relaxed" style={{ color: blk.bodyText }}>{d.bio}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(d.badges || []).map((b, idx) => (
                <span
                  key={idx}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg border"
                  style={{ backgroundColor: blk.inputBg, color: blk.bodyText, borderColor: blk.border }}
                >
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>
      );

    case 'faq_webinar':
      return (
        <div className="space-y-3 py-2 max-w-2xl mx-auto text-left">
          <h4 className="text-sm font-black text-center mb-3" style={{ color: blk.text }}>{d.headline}</h4>
          {(d.items || []).map((item, idx) => (
            <div
              key={idx}
              className="p-3.5 rounded-2xl border space-y-1 shadow-sm"
              style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border }}
            >
              <h5 className="text-xs font-bold flex items-center gap-2" style={{ color: blk.text }}>
                <span style={{ color: themePrimary }} className="font-black">Q :</span> {item.q}
              </h5>
              <p className="text-xs pl-4" style={{ color: blk.mutedText }}>{item.a}</p>
            </div>
          ))}
        </div>
      );

    case 'trust_badges_edu':
      return (
        <div className="py-2 text-center space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(d.badges || []).map((badge, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[10px] font-bold"
                style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border, color: blk.bodyText }}
              >
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                <span>{badge}</span>
              </span>
            ))}
          </div>
          <p className="text-[10px]" style={{ color: blk.mutedText }}>{d.text}</p>
        </div>
      );

    default: {
      const modularProRendered = renderModularProBlock(
        block,
        blk,
        resolvedBtn,
        canvasDevice,
        (childBlock, nextDepth) => renderWYSIWYGBlock(childBlock, activeSource, customizationSettings, canvasDevice, nextDepth, appCtx),
        depth,
        appCtx
      );
      if (modularProRendered) return modularProRendered;
      return (
        <div
          className="p-4 rounded-xl text-center text-xs border"
          style={{ background: blk.moduleGradient, backgroundColor: blk.cardBg, borderColor: blk.border, color: blk.bodyText }}
        >
          Bloc : {block.name}
        </div>
      );
    }
  }
}

export default UltimateFunnelBuilder;

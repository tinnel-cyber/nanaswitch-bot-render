/**
 * ============================================================================
 * REGISTRE CANONIQUE DES 27 MODULES NANASORE (SOURCE UNIQUE DE VÉRITÉ)
 * ============================================================================
 * 
 * Fichier de référence immuable définissant l'architecture des 27 modules
 * officiels répartis en 4 blocs distincts :
 *   - 11 Applications
 *   - 7 Services
 *   - 6 Modules
 *   - 3 Outils
 * 
 * Tout nouveau composant (Sidebar, Hub, Routeur, Omnibar) doit consommer ce
 * registre comme seule source de vérité.
 */

export type ModuleType = 'APPLICATION' | 'SERVICE' | 'MODULE' | 'OUTIL';
// Alias rétro-compatible
export type TaxonomyType = ModuleType;

export interface CanonicalModule {
  id: string;                 // Identifiant canonique (slug unique)
  slug: string;               // Slug URL / identifiant technique
  name: string;               // Nom officiel affiché
  route: string;              // Route de destination canonique
  category: string;           // Catégorie fonctionnelle
  description: string;        // Description concise du module
  type: ModuleType;           // Type de module : APPLICATION | SERVICE | MODULE | OUTIL
  taxonomy: ModuleType;       // Alias pour compatibilité
  defaultActive: boolean;     // Activation par défaut pour les nouveaux comptes
  view?: string;              // Clé de vue interne pour le routeur d'état (ex: POS, STUDIO)
  actionId?: string;          // Action interne (ex: SOVEREIGN_GATEWAY, EMPLOYEE_MANAGEMENT)
  icon?: string;              // Nom de l'icône Lucide associée
  keywords?: string[];        // Mots-clés de recherche Omnibar / Hub
  aliases?: string[];         // Identifiants alternatifs ou historiques supportés
  requiredRoles?: string[];   // Rôles requis (ex: vendor, admin)
  permissions?: string[];     // Permissions requises pour l'accès
  isUnderConstruction?: boolean; // Module en construction (ne répond pas aux appels marchands)
  isFrozen?: boolean;         // Module gelé (désactivé temporairement)
  hiddenFromOmnibar?: boolean; // Masqué de l'Omnibar et des suggestions de recherche
}

// Rétro-compatibilité pour les composants existants
export type AppModule = CanonicalModule;

// ============================================================================
// BLOC 1 : LES 11 APPLICATIONS
// ============================================================================
export const APPLICATIONS_BLOCK: CanonicalModule[] = [
  {
    id: 'emailing',
    slug: 'emailing',
    name: 'Studio E-mailing & Campagnes Pro',
    route: '/dashboard/marketing/emailing',
    category: 'Marketing & Vente',
    description: "Éditeur visuel d'e-mails, segmentation d'audience et revente de quotas Pro.",
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    view: 'EMAILING',
    icon: 'Mail',
    keywords: ['email', 'emailing', 'campagne', 'pro', 'marketing', 'newsletter', 'quotas', 'mailing', 'contacts', 'diffusion', 'crm'],
    aliases: ['app-emailing', 'campaigns', 'marketing-emailing', 'email-studio', 'campagne-emailing']
  },

  {
    id: 'ai-advisor',
    slug: 'ai-advisor',
    name: 'Directeur de Croissance • Agent Nsore',
    route: '/dashboard/ai-advisor',
    category: 'Marketing & Vente',
    description: "Directeur de la stratégie commerciale Nanasore, orientation des 29 modules, arbitrage de rentabilité et accompagnement KYC.",
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    view: 'AI_ADVISOR',
    icon: 'Award',
    keywords: ['nsore', 'agent-nsore', 'directeur', 'croissance', 'strategie', 'ia', 'conseil', 'monetisation', 'commission', 'abonnement', 'roi'],
    aliases: ['app-ai-advisor', 'growth-director', 'directeur-croissance', 'agent-nsore', 'conseiller-ia', 'ai-gemini']
  },

  {
    id: 'pos',
    slug: 'pos',
    name: 'Caisse Tactile Magasin (POS)',
    route: '/dashboard/pos',
    category: 'Commerce & Vente',
    description: 'Encaissement express au comptoir, tickets & paiements (Sur souscription de plan).',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'POS',
    icon: 'ShoppingCart',
    keywords: ['caisse', 'pos', 'vente', 'encaissement', 'ticket', 'comptoir', 'magasin'],
    aliases: ['app-pos', 'caisse-pos', 'mod-pos', 'cash_register', 'pos-caisse-core', '/pos', '/dashboard/caisse']
  },
  {
    id: 'studio',
    slug: 'studio',
    name: 'Vitrine en Ligne (E-Shop) & Thèmes',
    route: '/dashboard/vitrine',
    category: 'Commerce & Vente',
    description: 'Boutique connectée, choix/construction de thème, panier client & commande WhatsApp.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    view: 'STUDIO',
    icon: 'Store',
    keywords: ['boutique', 'eshop', 'vitrine', 'ecommerce', 'web', 'online', 'store', 'theme', 'builder', 'design'],
    aliases: ['app-studio', 'online_store', 'vitrine-eshop', 'mod-vitrine', 'eshop', 'vitrine', 'studio-vitrine', '/shop', 'theme-builder', 'srv-theme-builder', 'theme-builder-studio']
  },
  {
    id: 'wameet',
    slug: 'wameet',
    name: 'Wameet',
    route: '/wameet',
    category: 'Réseau & Social',
    description: 'Réseau social professionnel, messagerie & stories marchands (Gelé).',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    isUnderConstruction: true,
    isFrozen: true,
    hiddenFromOmnibar: true,
    view: 'WAMEET',
    icon: 'MessageSquare',
    keywords: ['wameet', 'social', 'reseau', 'messagerie', 'stories'],
    aliases: ['app-wameet', 'wameet-network']
  },
  {
    id: 'nanagenerator',
    slug: 'nanagenerator',
    name: 'Nanagénérateur AI',
    route: '/dashboard/ai-studio',
    category: 'Studio IA',
    description: 'Création de vidéos et visuels publicitaires par intelligence artificielle.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    view: 'AI_STUDIO',
    icon: 'Sparkles',
    keywords: ['nanagenerator', 'video', 'image', 'ia', 'pub', 'studio', 'nanagenerateur'],
    aliases: ['app-nanagenerator', 'ai-generator', 'nanagenerateur', 'studio-ia', 'APPS_NANAGENERATOR', '/dashboard/apps/nanagenerator']
  },
  {
    id: 'ultimate-funnel',
    slug: 'ultimate-funnel',
    name: 'Funnels & Sites Builder Pro',
    route: '/dashboard/funnel/ultimate',
    category: 'Tunnels de Vente',
    description: 'Constructeur de sites multi-pages & tunnels haute conversion avec IA, Marketplace et paiements express.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'ULTIMATE_FUNNEL',
    icon: 'TrendingUp',
    keywords: ['ultimate', 'funnel', 'builder', 'conversion', 'upsell', 'tunnel'],
    aliases: ['app-ultimate-funnel', 'sales_funnels', 'ultimate-funnel-builder', 'funnel-builder', 'tunnels-vente']
  },
  {
    id: 'modular-funnel',
    slug: 'modular-funnel',
    name: 'Funnel Builder Modulaire',
    route: '/dashboard/funnel/modular',
    category: 'Tunnels de Vente',
    description: 'Concepteur modulaire par blocs drag & drop pour tunnels sur-mesure.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'MODULAR_FUNNEL',
    icon: 'Layers',
    keywords: ['modular', 'funnel', 'modulaire', 'drag-and-drop'],
    aliases: ['app-modular-funnel', 'modular-funnel-builder']
  },
  {
    id: 'deal-builder',
    slug: 'deal-builder',
    name: 'Public Deal Page Builder',
    route: '/dashboard/funnel/physical',
    category: 'Tunnels de Vente',
    description: "Créateur de pages d'offres flash et de deals publics physiques à conversion immédiate.",
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'PHYSICAL_FUNNEL',
    icon: 'Tag',
    keywords: ['deal', 'public', 'page', 'builder', 'flash'],
    aliases: ['app-deal-builder', 'public-deal-builder']
  },
  {
    id: 'salles-vip',
    slug: 'salles-vip',
    name: 'Salles VIP & Cercles Privés',
    route: '/dashboard/salles-vip',
    category: 'Réseau & Communauté',
    description: 'Salons privés payants, cercles VIP et monétisation de communautés par abonnement.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'SALLES_VIP',
    icon: 'Crown',
    keywords: ['vip', 'salles', 'salles-vip', 'cercles', 'prives', 'communaute', 'abonnement'],
    aliases: ['app-salles-vip', 'salle-vip', 'vip', '/salles-vip']
  },
  {
    id: 'nanawallet',
    slug: 'nanawallet',
    name: 'NaNa Wallet (Portefeuille Marchand)',
    route: '/dashboard/wallet',
    category: 'Finances & Trésorerie',
    description: 'Portefeuille électronique souverain, soldes encaissés, retraits Mobile Money et virements.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    view: 'NANA_WALLET',
    icon: 'Wallet',
    keywords: ['wallet', 'nanawallet', 'portefeuille', 'solde', 'retrait', 'mobile money', 'tresorerie'],
    aliases: ['mod-nanawallet', 'nana-wallet', 'portefeuille', '/wallet']
  },
  {
    id: 'nanamarket',
    slug: 'nanamarket',
    name: 'NaNa Market (Annuaire B2B2C)',
    route: '/dashboard/market',
    category: 'Marketplace',
    description: 'Place de marché nationale et annuaire des marchands vérifiés.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    view: 'MARKET_DIRECTORY',
    icon: 'Globe',
    keywords: ['market', 'marketplace', 'annuaire', 'b2b2c'],
    aliases: ['app-nanamarket', 'mod-market-directory', 'nana-market']
  },
  {
    id: 'webinar',
    slug: 'webinar',
    name: 'Studio de Génération de Live et Webinaire',
    route: '/dashboard/lives',
    category: 'Direct Live',
    description: 'Diffusion vidéo en direct avec vente de produits en temps réel.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'WEBINAR',
    icon: 'Video',
    keywords: ['live', 'webinaire', 'streaming', 'video', 'shopping', 'direct'],
    aliases: ['app-webinar', 'webinars_live', 'live-webinar', 'lives', '/webinar']
  },
  {
    id: 'docusign',
    slug: 'docusign',
    name: 'DocuSign Hub & Contrats Signés',
    route: '/dashboard/docusign',
    category: 'Juridique',
    description: 'Signature électronique légale de contrats de vente et partenariats.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'DOCUSIGN',
    icon: 'FileCheck',
    keywords: ['docusign', 'contrats', 'signature', 'juridique', 'legal'],
    aliases: ['app-docusign', 'digital_signature', 'contrats', 'docusign-hub', '/docusign']
  },
  {
    id: 'vendor-upload',
    slug: 'academic-upload',
    name: 'Espace Upload Académique & Vendeur',
    route: '/academic/upload',
    category: 'Éducation',
    description: "Module d'upload unifié de cours, devoirs et produits numériques marchands (Compression ZIP & R2)",
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: true,
    requiredRoles: ['vendor', 'admin', 'professeur', 'etudiant'],
    permissions: ['vendor', 'admin', 'professeur', 'etudiant'],
    view: 'ACADEMIC_UPLOAD',
    icon: 'UploadCloud',
    keywords: ['upload', 'academy', 'academie', 'academique', 'cours', 'devoir', 'remise', 'professeur', 'etudiant', 'étudiant', 'devoirs', 'r2', 'zip', 'rendu', 'campus', 'vendor', 'vendeur', 'upload academy', 'upload vendor', 'documents'],
    aliases: ['vendor-upload', 'academic-upload', 'upload-academy', 'upload-academie', 'academy-upload', 'studio-upload', 'upload-vendeur', 'upload-academique']
  },
  {
    id: 'cvpro',
    slug: 'cvpro',
    name: 'CVPro & Création Documentaire',
    route: '/dashboard/cv',
    category: 'Application & Carrière',
    description: 'Application de génération de CV professionnels haute définition, attestations et portfolios vendeurs.',
    type: 'APPLICATION',
    taxonomy: 'APPLICATION',
    defaultActive: false,
    view: 'CV_CREATOR',
    icon: 'FileText',
    keywords: ['cvpro', 'cv', 'attestations', 'documents', 'curriculum', 'carriere', 'emploi', 'recrutement'],
    aliases: ['app-cvpro', 'mod-cvpro', 'cv-pro']
  }
];

// ============================================================================
// BLOC 2 : LES 7 SERVICES
// ============================================================================
export const SERVICES_BLOCK: CanonicalModule[] = [
  {
    id: 'crm-automation',
    slug: 'crm-automation',
    name: 'CRM & Automation (WooCommerce, Twilio SMS, Brevo)',
    route: '/dashboard/connecteurs',
    category: 'Intégrations & Connecteurs',
    description: 'Connecteurs WooCommerce, Passerelle SMS / OTP Twilio, Emailing Brevo API v3, Push et routage paiements (En construction).',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    isUnderConstruction: true,
    view: 'SETTINGS_EXTENSIONS',
    icon: 'Cpu',
    keywords: ['crm', 'automation', 'connecteurs', 'woocommerce', 'brevo', 'twilio', 'sms-otp'],
    aliases: ['srv-crm-automation', 'settings_integrations', 'crm_automation', 'connecteurs', 'connectors-webhooks']
  },
  {
    id: 'partner',
    slug: 'partner',
    name: 'Espace Partenaire & Affiliation',
    route: '/dashboard/partenaire',
    category: 'Croissance',
    description: "Programme d'affiliation avec commissions automatiques et liens parrainage.",
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    view: 'PARTNER',
    icon: 'Award',
    keywords: ['affiliation', 'partenaire', 'parrainage', 'commissions'],
    aliases: ['srv-partner', 'partner-program', 'partners-affiliate', '/partner']
  },
  {
    id: 'course-create',
    slug: 'course-create',
    name: 'Centre de Création de Cours & Formation (Cours Forge)',
    route: '/dashboard/formateur',
    category: 'Formation',
    description: 'Création de cours, modules vidéo, quiz, correction des devoirs et suivi des cohortes.',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    view: 'INSTRUCTOR',
    icon: 'GraduationCap',
    keywords: ['formateur', 'creation-cours', 'cohortes', 'pedagogique', 'cours', 'forge', 'quiz', 'lms'],
    aliases: ['srv-course-create', 'instructor-hub', 'cours-forge', 'app-cours-forge', 'lms_learning', 'course-forge']
  },
  {
    id: 'academy-support',
    slug: 'academy-support',
    name: "Centre de Formation et D'Accompagnement",
    route: '/dashboard/campus',
    category: 'Éducation',
    description: 'Espace cours, leçons vidéo et accompagnement des apprenants.',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    view: 'CAMPUS',
    icon: 'Compass',
    keywords: ['academie', 'formation', 'accompagnement', 'cours-video', 'campus'],
    aliases: ['srv-academy-support', 'lms-academy', '/academy']
  },
  {
    id: 'lms-marketplace',
    slug: 'lms-marketplace',
    name: 'Marketplace de Formations (LMS)',
    route: '/dashboard/marketplace',
    category: 'Éducation',
    description: 'Catalogue public et découverte des formations, cours vidéo et programmes certifiants.',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    view: 'CATALOG',
    icon: 'BookOpen',
    keywords: ['marketplace', 'lms', 'formations', 'catalogue', 'cours'],
    aliases: ['srv-lms-marketplace', 'mod-lms-marketplace', 'catalog', '/marketplace']
  },
  {
    id: 'nana-academy',
    slug: 'nana-academy',
    name: 'NaNa Académie (Centre de Tutoriels)',
    route: '/dashboard/tutoriels',
    category: 'Éducation',
    description: 'Tutoriels vidéo pas-à-pas et guides interactifs pour maîtriser tous les modules Nanasore.',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: true,
    view: 'ACADEMY',
    icon: 'PlayCircle',
    keywords: ['tutoriels', 'academie', 'guides', 'aide', 'video', 'formation'],
    aliases: ['srv-academy', 'mod-nana-academy', 'tutoriels', '/tutoriels']
  },
  {
    id: 'certificate-hub',
    slug: 'certificate-hub',
    name: 'Certificats Officiels & QR Code',
    route: '/dashboard/certificats',
    category: 'Formation',
    description: 'Génération et vérification officielle de diplômes et certificats de réussite avec QR Code.',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    view: 'CERTIFICATE',
    icon: 'Award',
    keywords: ['certificats', 'diplomes', 'qr-code', 'attestation', 'formation', 'verification'],
    aliases: ['srv-certificates', 'official-cert', 'certificats', 'certificate', '/certificats']
  },
  {
    id: 'nana-switch',
    slug: 'nana-switch',
    name: 'NaNa Switch Cloud (Multi-Comptes)',
    route: '/dashboard/switch',
    category: 'Communication & Réseau',
    description: 'Basculez instantanément entre vos boutiques et comptes sans vous reconnecter (Gelé).',
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    isUnderConstruction: true,
    isFrozen: true,
    hiddenFromOmnibar: true,
    view: 'NANA_SWITCH',
    icon: 'Repeat',
    keywords: ['switch', 'cloud', 'multi-comptes', 'boutiques'],
    aliases: ['srv-nana-switch']
  },
  {
    id: 'kyc',
    slug: 'kyc',
    name: "Chaîne d'Identification KYC & Sécurité",
    route: '/dashboard/kyc',
    category: 'Conformité',
    description: "Vérification des pièces d'identité et conformité juridique des marchands.",
    type: 'SERVICE',
    taxonomy: 'SERVICE',
    defaultActive: false,
    view: 'KYC_VERIFICATION',
    icon: 'ShieldCheck',
    keywords: ['kyc', 'identification', 'securite', 'conformite'],
    aliases: ['srv-kyc', 'kyc-verification', 'kyc-chain', 'SETTINGS_KYC', '/kyc']
  }
];

// ============================================================================
// BLOC 3 : LES MODULES MÉTIERS
// ============================================================================
export const MODULES_BLOCK: CanonicalModule[] = [
  {
    id: 'inventory',
    slug: 'inventory',
    name: 'Stock & Inventaire Intelligent',
    route: '/dashboard/inventaire',
    category: 'Gestion',
    description: 'Suivi en temps réel des quantités, alertes de rupture et codes-barres.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: true,
    view: 'INVENTORY',
    icon: 'Boxes',
    keywords: ['stock', 'inventaire', 'produits', 'rupture', 'codes-barres'],
    aliases: ['mod-inventory', 'catalog-inventory', 'inventory_suppliers', 'mod_stock', 'inventory-stock', '/inventory']
  },
  {
    id: 'customer-orders',
    slug: 'customer-orders',
    name: 'Commandes Clients & Livraisons',
    route: '/dashboard/commandes',
    category: 'Commerce & Vente',
    description: 'Suivi complet des commandes boutique, statuts de livraison et gestion des expéditions.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: true,
    view: 'CUSTOMER_ORDERS',
    icon: 'Package',
    keywords: ['commandes', 'livraisons', 'expeditions', 'orders', 'clients', 'suivi'],
    aliases: ['orders-quotes', 'delivery-heatmap', 'commandes', 'orders', '/commandes']
  },
  {
    id: 'quotes-projects',
    slug: 'quotes-projects',
    name: 'Devis & Projets (Escrow)',
    route: '/dashboard/commandes/devis',
    category: 'Commerce & Vente',
    description: 'Création de devis professionnels, suivi de projets clients et paiements sécurisés Escrow.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: false,
    view: 'QUOTES_PROJECTS',
    icon: 'FileText',
    keywords: ['devis', 'projets', 'escrow', 'proforma', 'facturation', 'quotes'],
    aliases: ['devis', 'devis-projets', 'quotes', '/devis']
  },
  {
    id: 'debts',
    slug: 'debts',
    name: 'Gestion des Dettes (Ardoises clients)',
    route: '/dashboard/dettes',
    category: 'Trésorerie',
    description: 'Carnet de crédits clients, échéanciers et relances WhatsApp en 1 clic.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: true,
    view: 'DEBT_BOOK',
    icon: 'BookMarked',
    keywords: ['dettes', 'ardoises', 'credit-client', 'creances', 'relances'],
    aliases: ['mod-debts', 'crm_customers', 'mod_credit_book', 'credit-book', 'debt-book', 'debts-credit']
  },
  {
    id: 'analytics',
    slug: 'analytics',
    name: 'Analytique & Courbe des Gains',
    route: '/dashboard/rapports',
    category: 'Statistiques',
    description: "Graphiques de chiffre d'affaires, marges bénéficiaires et produits phares.",
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: true,
    view: 'REPORTS',
    icon: 'BarChart2',
    keywords: ['analytique', 'gains', 'statistiques', 'courbe', 'chiffre-affaires'],
    aliases: ['mod-analytics', 'analytics_reports', 'reports-analytics']
  },
  {
    id: 'team-employees',
    slug: 'team-employees',
    name: 'Gestion des Employés / Caissiers',
    route: '/dashboard/staff',
    category: 'Sécurité & RH',
    description: "Droits d'accès par code PIN, caissiers multiples et traçabilité des ventes.",
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: true,
    view: 'EMPLOYEE_MANAGEMENT',
    actionId: 'EMPLOYEE_MANAGEMENT',
    icon: 'Users',
    keywords: ['employes', 'caissiers', 'equipe', 'droits', 'shifts', 'pin'],
    aliases: ['mod-team-employees', 'team_staff', 'cashier-sessions', 'EMPLOYEE_MANAGEMENT', '/dashboard/equipe']
  },
  {
    id: 'pixels-crm',
    slug: 'pixels-crm',
    name: 'Pixels de Tracking / CRM Avancé',
    route: '/dashboard/tracking-crm',
    category: 'Marketing',
    description: 'Connexion des pixels Facebook Meta, Google Analytics & TikTok Ads.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: false,
    view: 'TRACKING_PIXELS_CRM',
    actionId: 'TRACKING_PIXELS_CRM',
    icon: 'Activity',
    keywords: ['pixels', 'tracking', 'meta', 'tiktok', 'analytics'],
    aliases: ['mod-pixels-crm', 'tracking-pixels', 'TRACKING_PIXELS_CRM', 'TRACKING_CRM']
  },
  {
    id: 'custom-domain',
    slug: 'custom-domain',
    name: 'Domaine Personnalisé PRO',
    route: '/dashboard/domaine',
    category: 'Commerce & Vente',
    description: 'Connectez votre propre nom de domaine (.com, .bf, .ci) avec SSL automatique sur votre vitrine.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: false,
    view: 'CUSTOM_DOMAIN',
    actionId: 'CUSTOM_DOMAIN',
    icon: 'Globe',
    keywords: ['domaine', 'custom-domain', 'dns', 'ssl', 'site', 'url', 'personnalise'],
    aliases: ['mod-custom-domain', 'CUSTOM_DOMAIN', 'domaine-personnalise', '/domaine']
  },
  {
    id: 'white-label',
    slug: 'white-label',
    name: 'Marque Blanche (Retrait Logo)',
    route: '/dashboard/marque-blanche',
    category: 'Conformité',
    description: 'Retirez la marque Nanasore de votre boutique et de vos factures pour une identité 100 % propriétaire.',
    type: 'MODULE',
    taxonomy: 'MODULE',
    defaultActive: false,
    view: 'WHITE_LABEL',
    actionId: 'WHITE_LABEL',
    icon: 'Shield',
    keywords: ['marque-blanche', 'white-label', 'logo', 'branding', 'identite'],
    aliases: ['mod-white-label', 'WHITE_LABEL', 'marque-blanche', '/marque-blanche']
  }
];

// ============================================================================
// BLOC 4 : LES 3 OUTILS
// ============================================================================
export const OUTILS_BLOCK: CanonicalModule[] = [
  {
    id: 'scanner',
    slug: 'scanner',
    name: 'Scanner Code-Barres & Douchette USB/Caméra',
    route: '/dashboard/scanner',
    category: 'Matériel POS',
    description: 'Détection instantanée via douchette physique laser ou caméra mobile.',
    type: 'OUTIL',
    taxonomy: 'OUTIL',
    defaultActive: true,
    view: 'BARCODE_SCANNER',
    icon: 'QrCode',
    keywords: ['scanner', 'douchette', 'codes-barres', 'camera', 'laser'],
    aliases: ['tool-scanner', 'mod_barcode_scanner', 'barcode-scanner', '/scanner']
  },
  {
    id: 'barcode-studio',
    slug: 'barcode-studio',
    name: 'Studio de création de code barre et QR code',
    route: '/dashboard/barcode-studio',
    category: 'Matériel POS & Impression',
    description: 'Studio professionnel 1D & 2D (EAN-13, Code 128, QR Code, Data Matrix, PDF417) avec logo, autocollants et export PNG/JPEG/SVG/PDF.',
    type: 'OUTIL',
    taxonomy: 'OUTIL',
    defaultActive: true,
    view: 'BARCODE_STUDIO',
    icon: 'QrCode',
    keywords: ['studio', 'code barre', 'code-barre', 'qr code', 'qrcode', 'autocollant', 'impression', 'ean13', '1d', '2d'],
    aliases: ['mod_barcode_studio', 'studio-code-barre', '/barcode-studio']
  },
  {
    id: 'excel',
    slug: 'excel',
    name: 'Import & Export de Fichiers Excel / CSV',
    route: '/dashboard/inventaire/excel',
    category: 'Données',
    description: 'Importation en masse de catalogues produits et export comptable.',
    type: 'OUTIL',
    taxonomy: 'OUTIL',
    defaultActive: true,
    view: 'EXCEL_IMPORT',
    icon: 'FileSpreadsheet',
    keywords: ['excel', 'csv', 'import', 'export', 'donnees'],
    aliases: ['tool-excel', 'excel-import', 'excel-importer', '/excel']
  },
  {
    id: 'gateway',
    slug: 'gateway',
    name: 'Passerelle Souveraine / Connecter API Nanasore',
    route: '/dashboard/gateway',
    category: 'Intégration API',
    description: 'Intégration directe des API souveraines et webhooks temps réel.',
    type: 'OUTIL',
    taxonomy: 'OUTIL',
    defaultActive: false,
    view: 'SOVEREIGN_GATEWAY',
    actionId: 'SOVEREIGN_GATEWAY',
    icon: 'Key',
    keywords: ['passerelle', 'api', 'webhooks', 'souveraine', 'connecteur'],
    aliases: ['tool-gateway', 'sovereign-gateway', 'SOVEREIGN_GATEWAY', '/dashboard/passerelle-souveraine']
  }
];

// ============================================================================
// REGISTRE GLOBAL CONSOLIDÉ (EXACTEMENT 27 MODULES)
// ============================================================================
export const CANONICAL_APP_REGISTRY: CanonicalModule[] = [
  ...APPLICATIONS_BLOCK,
  ...SERVICES_BLOCK,
  ...MODULES_BLOCK,
  ...OUTILS_BLOCK
];

// Alias exportés pour compatibilité intégrale
export const ALL_OFFICIAL_CATALOG: CanonicalModule[] = CANONICAL_APP_REGISTRY;
export const OFFICIAL_MODULES: CanonicalModule[] = CANONICAL_APP_REGISTRY;
export const appRegistry: CanonicalModule[] = CANONICAL_APP_REGISTRY;

// Indexation optimisée O(1)
const MODULES_BY_ID_MAP = new Map<string, CanonicalModule>();
const MODULES_BY_ROUTE_MAP = new Map<string, CanonicalModule>();

CANONICAL_APP_REGISTRY.forEach((mod) => {
  // Indexation par id canonique et slug
  MODULES_BY_ID_MAP.set(mod.id.toLowerCase(), mod);
  MODULES_BY_ID_MAP.set(mod.slug.toLowerCase(), mod);
  MODULES_BY_ID_MAP.set(mod.name.toLowerCase(), mod);

  // Indexation par route
  if (mod.route) {
    MODULES_BY_ROUTE_MAP.set(mod.route.toLowerCase(), mod);
  }

  // Indexation des alias historiques
  if (mod.aliases) {
    mod.aliases.forEach((alias) => {
      MODULES_BY_ID_MAP.set(alias.toLowerCase(), mod);
    });
  }
});

// ============================================================================
// FONCTIONS UTILITAIRES EXPORTÉES
// ============================================================================

/**
 * Récupère un module par son ID, son slug, son nom ou un de ses alias
 */
export function getModuleById(idOrSlugOrAlias: string): CanonicalModule | undefined {
  if (!idOrSlugOrAlias) return undefined;
  return MODULES_BY_ID_MAP.get(idOrSlugOrAlias.trim().toLowerCase());
}

/**
 * Alias de compatibilité
 */
export const getOfficialModuleById = getModuleById;

/**
 * Récupère un module par sa route de destination
 */
export function getModuleByRoute(route: string): CanonicalModule | undefined {
  if (!route) return undefined;
  return MODULES_BY_ROUTE_MAP.get(route.trim().toLowerCase());
}

/**
 * Récupère tous les modules appartenant à un type spécifique
 */
export function getModulesByType(type: ModuleType): CanonicalModule[] {
  return CANONICAL_APP_REGISTRY.filter((mod) => mod.type === type);
}

/**
 * Vérifie si un module est activé par défaut
 */
export function isModuleDefaultActive(idOrSlugOrAlias: string): boolean {
  const mod = getModuleById(idOrSlugOrAlias);
  return mod ? mod.defaultActive : false;
}

/**
 * Retourne la liste complète des 27 modules validés
 */
export function getAllModules(): CanonicalModule[] {
  return [...CANONICAL_APP_REGISTRY];
}

/**
 * Alias de compatibilité
 */
export const getAllOfficialModules = getAllModules;

export default CANONICAL_APP_REGISTRY;

import { ExportableBlock, ExportablePage } from './funnelThemeExporter';

export interface PresetThemeKit {
  id: string;
  name: string;
  category: string;
  badge: string;
  description: string;
  previewGradient: string;
  themeMeta: {
    title: string;
    subtitle: string;
    primaryColor: string;
    accentColor: string;
    bgColor: string;
    surfaceColor?: string;
    textColor?: string;
    mutedColor?: string;
    designPreset?: string;
    heroImage?: string;
  };
  pages: ExportablePage[];
  stepsData: Record<string, ExportableBlock[]>;
}

function makeHeader(brandName: string, pages: ExportablePage[], ctaText: string): ExportableBlock {
  return {
    id: `hdr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'funnel_header_pro',
    name: 'Entête Navigation Pro',
    data: {
      brandName,
      ctaText,
      ctaUrl: `#page-${pages[pages.length - 1]?.id || 'sales'}`,
      links: pages.map((p, i) => ({
        id: `lnk-${i}`,
        label: p.name,
        href: `#page-${p.id}`
      }))
    }
  };
}

function makeFooter(brandName: string, description: string, pages: ExportablePage[]): ExportableBlock {
  return {
    id: `ftr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: 'funnel_footer_pro',
    name: 'Pied de Page Pro',
    data: {
      brandName,
      description,
      copyright: `© ${new Date().getFullYear()} ${brandName}. Tous droits réservés.`,
      links: pages.map((p, i) => ({
        id: `flnk-${i}`,
        label: p.name,
        href: `#page-${p.id}`
      }))
    }
  };
}

export const PRESET_THEME_KITS: PresetThemeKit[] = [
  {
    id: 'agence-web-pro',
    name: 'Orbita Studio — Architecture & IA',
    category: 'Services & B2B',
    badge: '4 PAGES • FLAGSHIP OS',
    description: 'Architecture Obsidian Glassmorphism complète : Hero, KPIs, Marquee, Grille Bento 7/5, Études de Cas filtrables, Protocole 4 phases et Simulateur ROI interactif.',
    previewGradient: 'from-indigo-600 via-purple-600 to-cyan-500',
    themeMeta: {
      title: 'ORBITA STUDIO',
      subtitle: 'Ingénierie SaaS, systèmes IA sur-mesure et expériences e-commerce haute performance.',
      primaryColor: '#6366f1',
      accentColor: '#a855f7',
      bgColor: '#050507',
      surfaceColor: '#0c0d12',
      textColor: '#f4f4f6',
      mutedColor: '#a1a1aa',
      designPreset: 'swiss_agency',
      heroImage: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80'
    },
    pages: [
      { id: 'sales', name: 'Accueil', slug: 'accueil', isCustom: false },
      { id: 'services', name: 'Services & Tarifs', slug: 'services', isCustom: true },
      { id: 'a-propos', name: 'À propos', slug: 'a-propos', isCustom: true },
      { id: 'contact', name: 'Contact', slug: 'contact', isCustom: true }
    ],
    stepsData: (() => {
      const pages: ExportablePage[] = [
        { id: 'sales', name: 'Accueil', isCustom: false },
        { id: 'services', name: 'Services & Tarifs', isCustom: true },
        { id: 'a-propos', name: 'À propos', isCustom: true },
        { id: 'contact', name: 'Contact', isCustom: true }
      ];
      const hdr = makeHeader('ORBITA STUDIO', pages, 'Initier un Projet');
      const ftr = makeFooter('ORBITA STUDIO', 'Cabinet d’ingénierie digitale & design stratégique • contact@orbitastudio.example', pages);
      return {
        sales: [
          hdr,
          {
            id: 'orb-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Flagship',
            data: {
              promoBadge: 'ENTERPRISE DIGITAL ENGINEERING • PARIS • ABIDJAN • DUBAÏ',
              headline: 'Nous forgeons les infrastructures digitales des leaders mondiaux.',
              subheadline: 'De la conception de plateformes SaaS multi-tenants au déploiement d’agents IA autonomes et d’écosystèmes Fintech haute fréquence.',
              buttonText: 'Planifier un Audit Stratégique →',
              image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'orb-kpis',
            type: 'stats_counters_pro',
            name: 'Métriques Clés (KPIs)',
            data: {
              headline: 'Performance & Impact Mesurable',
              items: [
                { value: '$420M', suffix: '+', label: 'Volume transactionnel généré' },
                { value: '99.98', suffix: '%', label: 'SLA Disponibilité Cloud Edge' },
                { value: '45', suffix: 'ms', label: 'Latence moyenne mondiale' }
              ]
            }
          },
          {
            id: 'orb-marquee',
            type: 'marquee_partners',
            name: 'Bandeau Infrastructures',
            data: {
              items: [
                'CLOUDFLARE EDGE',
                'AWS ARCHITECTURE',
                'STRIPE & MOBILE MONEY',
                'LLM ORCHESTRATION',
                'VERCEL NETWORK',
                'ZERO-TRUST SECURITY'
              ]
            }
          },
          {
            id: 'orb-bento',
            type: 'bento_grid_pro',
            name: 'Expertises Bento (7/5)',
            data: {
              eyebrow: '01 // Capacités d’Ingénierie',
              headline: 'Conçu pour dominer votre marché.',
              subheadline: 'Nous fusionnons design produit de classe mondiale et ingénierie distribuée pour transformer vos idées en actifs rentables.',
              cards: [
                {
                  id: 'bento-1',
                  span: 7,
                  badge: 'SAAS & CLOUD',
                  title: 'Plateformes SaaS & Cloud Multi-Tenants',
                  description: 'Architecture complète de logiciels B2B/B2C scalables : sous-domaines dynamiques, isolation des données et facturation automatisée.',
                  tags: ['Next.js / Remix', 'Edge Workers', 'Microservices', 'Zero-Trust Auth']
                },
                {
                  id: 'bento-2',
                  span: 5,
                  badge: 'AGENTS IA',
                  title: 'Agents IA & Automatisation',
                  description: 'Pipelines RAG propriétaires, assistants commerciaux autonomes et orchestration de modèles connectés à vos bases.',
                  tags: ['LLM Orchestration', 'Vector DB', 'AI Workflows']
                },
                {
                  id: 'bento-3',
                  span: 5,
                  badge: 'FINTECH',
                  title: 'Fintech, Paiements & Séquestre',
                  description: 'Passerelles hybrides (Cartes, Mobile Money, Web3), systèmes de séquestre et réconciliation temps réel.',
                  tags: ['Multi-Devises', 'Mobile Money API', 'Escrow Engine']
                },
                {
                  id: 'bento-4',
                  span: 7,
                  badge: 'DESIGN SYSTEM',
                  title: 'Design System & Expériences Flagship',
                  description: 'Interfaces sur-mesure à haute conversion, tunnels ultra-rapides et direction artistique de prestige.',
                  tags: ['UI/UX Sur-Mesure', 'Lighthouse 99+', 'CRO & Analytics']
                }
              ]
            }
          },
          {
            id: 'orb-cases',
            type: 'case_studies_pro',
            name: 'Études de Cas Filtrables',
            data: {
              eyebrow: '02 // Impact Mesurable',
              headline: 'Études de Cas Sélectionnées',
              categories: ['TOUS', 'SAAS', 'IA'],
              cases: [
                {
                  id: 'case-1',
                  category: 'SAAS',
                  tag: 'SAAS • FINTECH',
                  metric: '+240% Croissance MRR',
                  metricTitle: 'Volume Omnicanal',
                  metricValue: 'LIVE • 99.99%',
                  progress: 84,
                  title: 'Atlas Cloud OS',
                  description: 'Écosystème SaaS unifié combinant point de vente physique, e-commerce dynamique et paiements mobiles.',
                  stack: 'REMIX • CLOUDFLARE • EDGE',
                  year: '2026'
                },
                {
                  id: 'case-2',
                  category: 'IA',
                  tag: 'GENERATIVE AI',
                  metric: '-78% Coût Production',
                  metricTitle: 'Pipeline Vidéo & Copy IA',
                  metricValue: '4K • 18ms',
                  progress: 92,
                  title: 'Pulse AI Orchestrator',
                  description: 'Studio de production créative automatisée orchestrant scripts publicitaires et rendus haute définition.',
                  stack: 'REACT • WORKERS • DIFFUSION',
                  year: '2026'
                },
                {
                  id: 'case-3',
                  category: 'SAAS',
                  tag: 'ENTERPRISE EDTECH',
                  metric: '85 000+ Apprenants',
                  metricTitle: 'Taux de complétion',
                  metricValue: '94.2%',
                  progress: 94,
                  title: 'Nova Executive Academy',
                  description: 'Infrastructure internationale de formation exécutive avec classes virtuelles et certifications signées.',
                  stack: 'CLOUDFRONT • STREAM • LMS',
                  year: '2026'
                }
              ]
            }
          },
          {
            id: 'orb-protocol',
            type: 'protocol_steps_pro',
            name: 'Protocole 4 Phases',
            data: {
              eyebrow: '03 // Protocole d’Excellence',
              headline: 'De la vision brute au déploiement mondial en 4 phases.',
              steps: [
                { id: 'st-1', stepLabel: 'PHASE 01', title: 'Audit & Architecture', description: 'Cartographie technique, modélisation des flux et sécurisation des données.' },
                { id: 'st-2', stepLabel: 'PHASE 02', title: 'Design System Flagship', description: 'Prototypage haute fidélité et direction artistique orientée conversion.' },
                { id: 'st-3', stepLabel: 'PHASE 03', title: 'Ingénierie & IA', description: 'Développement full-stack agile, APIs de paiement/IA et tests de charge.' },
                { id: 'st-4', stepLabel: 'PHASE 04', title: 'Scale & Télémétrie', description: 'Déploiement mondial sans interruption et monitoring 24/7.' }
              ]
            }
          },
          {
            id: 'orb-sim',
            type: 'roi_simulator_pro',
            name: 'Simulateur Budget & Délais',
            data: {
              eyebrow: '04 // Configurateur Exécutif',
              headline: 'Estimez l’architecture de votre projet',
              subheadline: 'Sélectionnez les modules requis pour obtenir une estimation immédiate de l’investissement et du calendrier.',
              currencySymbol: '$',
              ctaText: 'Verrouiller cette configuration →',
              modules: [
                { id: 'mod-1', title: 'Plateforme Web / SaaS Flagship & Design System', subtitle: 'Architecture moderne, UI sur-mesure, SEO & Edge', price: 15000, weeks: 4, badge: 'Base', checked: true },
                { id: 'mod-2', title: 'Moteur IA & Agents Autonomes', subtitle: 'Intégration LLM, automatisation métier & pipelines IA', price: 12000, weeks: 3, badge: '+3 sem.', checked: false },
                { id: 'mod-3', title: 'Infrastructure Fintech & Paiements Multi-Devises', subtitle: 'Cartes, Mobile Money, Séquestre & Facturation', price: 10000, weeks: 3, badge: '+3 sem.', checked: false },
                { id: 'mod-4', title: 'Applications Mobiles Natives (iOS & Android)', subtitle: 'Synchronisation temps réel & notifications push', price: 14000, weeks: 4, badge: '+4 sem.', checked: false }
              ]
            }
          },
          {
            id: 'orb-brief',
            type: 'contact_form',
            name: 'Brief Confidentiel',
            data: {
              headline: 'Initier une collaboration',
              subheadline: 'Un Directeur Technique vous répondra sous 12h ouvrées avec une première analyse architecturale.',
              buttonText: 'Transmettre le Brief au Comité Technique →'
            }
          },
          ftr
        ],
        services: [
          hdr,
          {
            id: 'ag-pricing',
            type: 'pricing',
            name: 'Grille Tarifs Agence',
            data: {
              headline: 'Nos Formules d’Accompagnement',
              plans: [
                { name: 'Sprint Design', price: '15 000 $', features: ['Design System complet', 'Prototype interactif', 'Livraison en 4 semaines'], buttonText: 'Choisir Sprint' },
                { name: 'Plateforme SaaS + IA', price: '27 000 $', features: ['Architecture Full-Stack', 'Agents IA & Paiements', 'Garantie SLA 99.98%'], buttonText: 'Choisir SaaS + IA' },
                { name: 'Enterprise Sur-Mesure', price: 'Sur Devis', features: ['Équipe dédiée', 'Intégrations API complexes', 'Audit sécurité SOC2'], buttonText: 'Nous contacter' }
              ]
            }
          },
          ftr
        ],
        'a-propos': [
          hdr,
          {
            id: 'ag-about',
            type: 'hero_live_masterclass',
            name: 'À propos',
            data: {
              promoBadge: 'NOTRE VISION',
              headline: 'Ingénierie d’élite & design stratégique',
              subheadline: 'Nous accompagnons les fondateurs ambitieux et les entreprises internationales dans la création de leurs actifs technologiques majeurs.',
              buttonText: 'Voir nos réalisations',
              image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=900&q=80'
            }
          },
          ftr
        ],
        contact: [
          hdr,
          {
            id: 'ag-contact',
            type: 'contact_form',
            name: 'Formulaire de Contact',
            data: {
              headline: 'Parlons de votre architecture',
              subheadline: 'Réponse garantie sous 12 heures ouvrées.',
              buttonText: 'Envoyer ma demande 📩'
            }
          },
          ftr
        ]
      };
    })()
  },
  {
    id: 'restaurant-gastro',
    name: 'Maison Ébène — Gastronomie & Chef',
    category: 'Restauration & Food',
    badge: '3 PAGES • ÉDITORIAL CLAIR',
    description: 'Direction artistique éditoriale crème & espresso (Playfair Display) pour restaurant gastronomique, bistrot ou traiteur.',
    previewGradient: 'from-amber-700 via-orange-600 to-stone-800',
    themeMeta: {
      title: 'Maison Ébène',
      subtitle: 'Cuisine de saison, accords raffinés et table d’hôtes contemporaine.',
      primaryColor: '#b45309',
      accentColor: '#d97706',
      bgColor: '#faf6f0',
      surfaceColor: '#ffffff',
      textColor: '#1c1612',
      mutedColor: '#5c4f45',
      designPreset: 'editorial_bistro',
      heroImage: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80'
    },
    pages: [
      { id: 'sales', name: 'Accueil', slug: 'accueil', isCustom: false },
      { id: 'carte', name: 'La Carte & Menus', slug: 'carte', isCustom: true },
      { id: 'reservation', name: 'Réservation', slug: 'reservation', isCustom: true }
    ],
    stepsData: (() => {
      const pages: ExportablePage[] = [
        { id: 'sales', name: 'Accueil', isCustom: false },
        { id: 'carte', name: 'La Carte & Menus', isCustom: true },
        { id: 'reservation', name: 'Réservation', isCustom: true }
      ];
      const hdr = makeHeader('Maison Saveurs', pages, 'Réserver une table');
      const ftr = makeFooter('Maison Saveurs', 'Ouvert du mardi au dimanche • 12h – 23h30.', pages);
      return {
        sales: [
          hdr,
          {
            id: 'rest-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Restaurant',
            data: {
              promoBadge: 'CUISINE AUTHENTIQUE & MODERNE',
              headline: 'L’art de la table, entre tradition et audace ✨',
              subheadline: 'Découvrez nos plats signatures préparés chaque jour avec des ingrédients locaux d’exception.',
              buttonText: 'Découvrir la Carte →',
              image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'rest-reviews',
            type: 'testimonials',
            name: 'Avis Clients',
            data: {
              headline: 'Ce que disent nos convives',
              items: [
                { name: 'Aminata K.', role: 'Guide Gourmand', quote: 'Un service impeccable et des saveurs inoubliables.' },
                { name: 'Marc D.', role: 'Client régulier', quote: 'Le meilleur endroit de la ville pour un dîner d’affaires ou en couple.' },
                { name: 'Fatou S.', role: 'Événementiel', quote: 'Le service traiteur a sublimé notre réception de 150 invités.' }
              ]
            }
          },
          ftr
        ],
        carte: [
          hdr,
          {
            id: 'rest-menu',
            type: 'tabs_toggle_pro',
            name: 'Carte par Onglets',
            data: {
              headline: 'Notre Carte de Saison',
              tabs: [
                { label: '🥗 Entrées', content: 'Tartare de mangue & avocat (6 500 FCFA) • Velouté de patate douce rôti (5 500 FCFA)' },
                { label: '🍖 Plats Signatures', content: 'Pavé de capitaine grillé aux épices douces (14 500 FCFA) • Souris d’agneau confite 7h (16 000 FCFA)' },
                { label: '🍰 Desserts', content: 'Fondant chocolat noir & fleur de sel (5 000 FCFA) • Tiramisu mangue-passion (5 500 FCFA)' }
              ]
            }
          },
          ftr
        ],
        reservation: [
          hdr,
          {
            id: 'rest-book',
            type: 'optin_form',
            name: 'Réservation Table',
            data: {
              headline: 'Réservez votre table en 30 secondes',
              subheadline: 'Indiquez vos coordonnées, notre maître d’hôtel confirme par SMS/WhatsApp.',
              buttonText: 'Confirmer ma réservation 🍽️'
            }
          },
          ftr
        ]
      };
    })()
  },
  {
    id: 'coach-academie',
    name: 'Apex Academy — Masterclass & LMS',
    category: 'Formation & Coaching',
    badge: '4 PAGES • EMERALD NOIR',
    description: 'Design High-Ticket émeraude sombre & or champagne pour coachs, formateurs, masterclasses et académies en ligne.',
    previewGradient: 'from-emerald-600 via-teal-700 to-amber-500',
    themeMeta: {
      title: 'Apex Academy',
      subtitle: 'Accélérez votre carrière avec des cohortes intensives et du mentorat 1-to-1.',
      primaryColor: '#f59e0b',
      accentColor: '#10b981',
      bgColor: '#04100d',
      surfaceColor: '#081c17',
      textColor: '#ecfdf5',
      mutedColor: '#94a3b8',
      designPreset: 'emerald_academy',
      heroImage: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80'
    },
    pages: [
      { id: 'sales', name: 'Programme', slug: 'programme', isCustom: false },
      { id: 'optin', name: 'Capture (Opt-in)', slug: 'optin', isCustom: false },
      { id: 'temoignages', name: 'Témoignages', slug: 'temoignages', isCustom: true },
      { id: 'faq-inscription', name: 'FAQ & Inscription', slug: 'faq', isCustom: true }
    ],
    stepsData: (() => {
      const pages: ExportablePage[] = [
        { id: 'sales', name: 'Programme', isCustom: false },
        { id: 'optin', name: 'Capture (Opt-in)', isCustom: false },
        { id: 'temoignages', name: 'Témoignages', isCustom: true },
        { id: 'faq-inscription', name: 'FAQ & Inscription', isCustom: true }
      ];
      const hdr = makeHeader('Académie Impact', pages, 'Rejoindre la cohorte');
      const ftr = makeFooter('Académie Impact', 'Formations certifiantes & accompagnement pratique.', pages);
      return {
        sales: [
          hdr,
          {
            id: 'coach-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Formation',
            data: {
              promoBadge: 'COHORTE OUVERTE • PLACES LIMITÉES',
              headline: 'Passez de débutant à expert certifié en 6 semaines 🎓',
              subheadline: 'Méthode étape par étape, sessions live hebdomadaires et communauté privée d’entraide.',
              buttonText: 'Accéder au programme →',
              image: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'coach-modules',
            type: 'tabs_toggle_pro',
            name: 'Modules du Programme',
            data: {
              headline: 'Le cursus détaillé',
              tabs: [
                { label: 'Module 1 : Fondations', content: 'Audit de départ, positionnement et plan d’action 90 jours.' },
                { label: 'Module 2 : Exécution', content: 'Ateliers pratiques filmés, modèles prêts à copier et cas réels.' },
                { label: 'Module 3 : Croissance', content: 'Acquisition client, automatisation et passage à l’échelle.' }
              ]
            }
          },
          ftr
        ],
        optin: [
          hdr,
          {
            id: 'coach-optin',
            type: 'optin_form',
            name: 'Masterclass Gratuite',
            data: {
              headline: 'Recevez la Masterclass Vidéo Gratuite (45 min) 🎁',
              subheadline: 'Découvrez les 3 leviers exacts utilisés par nos meilleurs élèves.',
              buttonText: 'Recevoir mon accès gratuit →'
            }
          },
          ftr
        ],
        temoignages: [
          hdr,
          {
            id: 'coach-rev',
            type: 'testimonials',
            name: 'Résultats Élèves',
            data: {
              headline: 'Ils ont transformé leur activité',
              items: [
                { name: 'Ibrahima T.', role: 'Consultant', quote: 'J’ai signé mes 3 premiers clients dès la semaine 4.' },
                { name: 'Clarisse M.', role: 'Entrepreneure', quote: 'Contenu ultra concret, zéro blabla, accompagnement au top.' },
                { name: 'Yannick B.', role: 'Freelance', quote: 'Le meilleur investissement de mon année.' }
              ]
            }
          },
          ftr
        ],
        'faq-inscription': [
          hdr,
          {
            id: 'coach-faq',
            type: 'accordion_pro',
            name: 'FAQ Programme',
            data: {
              headline: 'Questions fréquentes',
              items: [
                { question: 'Combien de temps dure l’accès ?', answer: 'Vous bénéficiez d’un accès à vie aux vidéos et mises à jour.' },
                { question: 'Puis-je payer par Mobile Money ?', answer: 'Oui, Wave, Orange Money, MTN MoMo et carte bancaire sont acceptés.' }
              ]
            }
          },
          {
            id: 'coach-price',
            type: 'pricing',
            name: 'Inscription',
            data: {
              headline: 'Rejoignez la cohorte maintenant',
              plans: [
                { name: 'Accès Complet', price: '45 000 FCFA', originalPrice: '90 000 FCFA', features: ['Tous les modules vidéo', 'Replays & Templates', 'Certificat de réussite'], buttonText: 'M’inscrire maintenant 🚀' }
              ]
            }
          },
          ftr
        ]
      };
    })()
  },
  {
    id: 'boutique-d2c',
    name: 'Kora Atelier — Mode & Cosmétique',
    category: 'E-Commerce',
    badge: '3 PAGES • LUXURY IVORY',
    description: 'Thème e-commerce haute couture ivoire & noir (Cormorant Garamond) avec compte à rebours, avis vérifiés et garantie.',
    previewGradient: 'from-rose-700 via-rose-500 to-amber-200',
    themeMeta: {
      title: 'Kora Atelier',
      subtitle: 'Essentiels de soin & pièces signature livrés en 24h.',
      primaryColor: '#be123c',
      accentColor: '#e11d48',
      bgColor: '#fffbf7',
      surfaceColor: '#ffffff',
      textColor: '#18181b',
      mutedColor: '#52525b',
      designPreset: 'luxury_atelier',
      heroImage: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80'
    },
    pages: [
      { id: 'sales', name: 'Produit Vedette', slug: 'produit', isCustom: false },
      { id: 'avis', name: 'Avis Clients', slug: 'avis', isCustom: true },
      { id: 'support', name: 'Livraison & Garantie', slug: 'support', isCustom: true }
    ],
    stepsData: (() => {
      const pages: ExportablePage[] = [
        { id: 'sales', name: 'Produit Vedette', isCustom: false },
        { id: 'avis', name: 'Avis Clients', isCustom: true },
        { id: 'support', name: 'Livraison & Garantie', isCustom: true }
      ];
      const hdr = makeHeader('Aura Essentials', pages, 'Commander -40%');
      const ftr = makeFooter('Aura Essentials', 'Livraison express • Paiement à la livraison ou Mobile Money.', pages);
      return {
        sales: [
          hdr,
          {
            id: 'd2c-cd',
            type: 'countdown_urgency',
            name: 'Urgence Flash',
            data: { headline: '🔥 Vente Flash -40% se termine dans :', hours: 12 }
          },
          {
            id: 'd2c-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Produit',
            data: {
              promoBadge: 'BEST-SELLER 2026 • STOCK LIMITÉ',
              headline: 'Le compagnon quotidien pensé pour durer ⚡',
              subheadline: 'Design ergonomique, autonomie record et garantie 12 mois incluse.',
              buttonText: 'Commander maintenant • 24 900 FCFA',
              image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'd2c-feat',
            type: 'icon_feature_box_pro',
            name: 'Garanties',
            data: {
              headline: 'Pourquoi choisir Aura ?',
              features: [
                { title: 'Livraison Express 24h', description: 'Expédié le jour même dans votre ville.', iconColor: '#f43f5e' },
                { title: 'Garantie 12 Mois', description: 'Échange immédiat en cas de défaut.', iconColor: '#fb7185' },
                { title: 'Paiement Flexible', description: 'Wave, Orange Money ou Cash à la livraison.', iconColor: '#f59e0b' }
              ]
            }
          },
          ftr
        ],
        avis: [
          hdr,
          {
            id: 'd2c-rev',
            type: 'testimonials',
            name: 'Avis Vérifiés',
            data: {
              headline: 'Noté 4.9/5 par +1 400 clients',
              items: [
                { name: 'Koffi A.', role: 'Achat vérifié', quote: 'Reçu le lendemain matin, qualité irréprochable !' },
                { name: 'Nadine L.', role: 'Achat vérifié', quote: 'Très beau packaging, parfait pour offrir.' }
              ]
            }
          },
          ftr
        ],
        support: [
          hdr,
          {
            id: 'd2c-faq',
            type: 'accordion_pro',
            name: 'FAQ Livraison',
            data: {
              headline: 'Livraison & Retours',
              items: [
                { question: 'Quels sont les délais de livraison ?', answer: 'Sous 24h en capitale et 48h-72h en régions.' },
                { question: 'Comment contacter le service client ?', answer: 'Directement via WhatsApp ou le formulaire ci-dessous.' }
              ]
            }
          },
          ftr
        ]
      };
    })()
  },
  {
    id: 'clinique-medicale',
    name: 'Clinique Horizon — Santé & Précision',
    category: 'Santé & Médical',
    badge: '4 PAGES • RDV + MOMO',
    description: 'Clinique internationale d’excellence : Pôles médicaux, Check-Up Exécutif, Corps Médical & Réservation connectée à WhatsApp et Mobile Money.',
    previewGradient: 'from-teal-700 via-teal-500 to-emerald-400',
    themeMeta: {
      title: 'CLINIQUE HORIZON',
      subtitle: 'L’alliance absolue de la science médicale et du soin humain.',
      primaryColor: '#0d9488',
      accentColor: '#071923',
      bgColor: '#f8fafc',
      surfaceColor: '#ffffff',
      textColor: '#071923',
      mutedColor: '#475569',
      designPreset: 'clinical_light',
      heroImage: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?auto=format&fit=crop&w=900&q=80'
    },
    pages: [
      { id: 'sales', name: 'Accueil', slug: 'accueil', isCustom: false },
      { id: 'specialites', name: 'Spécialités & Soins', slug: 'specialites', isCustom: true },
      { id: 'equipe', name: 'Équipe Médicale', slug: 'equipe', isCustom: true },
      { id: 'rendez-vous', name: 'Prendre RDV', slug: 'rendez-vous', isCustom: true }
    ],
    stepsData: (() => {
      const pages: ExportablePage[] = [
        { id: 'sales', name: 'Accueil', isCustom: false },
        { id: 'specialites', name: 'Spécialités & Soins', isCustom: true },
        { id: 'equipe', name: 'Équipe Médicale', isCustom: true },
        { id: 'rendez-vous', name: 'Prendre RDV', isCustom: true }
      ];
      const hdr = makeHeader('CLINIQUE HORIZON', pages, 'Prendre Rendez-vous');
      const ftr = makeFooter('CLINIQUE HORIZON INSTITUTE', 'Urgences & Consultations 24/7 • Paiements Stripe & Mobile Money • conciergerie@cliniquehorizon.example', pages);
      return {
        sales: [
          hdr,
          {
            id: 'med-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Clinique Précision',
            data: {
              promoBadge: 'GENÈVE • ABIDJAN • OUAGADOUGOU • PARIS • DUBAÏ',
              headline: 'L’alliance absolue de la science médicale et du soin humain.',
              subheadline: 'Chirurgiens spécialisés, imagerie prédictive assistée par intelligence artificielle et prise en charge privée d’exception.',
              buttonText: 'Consulter un Spécialiste →',
              image: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'med-stats',
            type: 'stats_counters_pro',
            name: 'Indicateurs Cliniques',
            data: {
              headline: 'Excellence Clinique Mesurée',
              items: [
                { value: '99.4', suffix: '%', label: 'Taux de réussite chirurgicale' },
                { value: '140', suffix: '+', label: 'Professeurs & Chirurgiens' },
                { value: '15', suffix: ' min', label: 'Délai Diagnostic IA' }
              ]
            }
          },
          {
            id: 'med-poles',
            type: 'bento_grid_pro',
            name: 'Pôles d’Excellence Médicale',
            data: {
              eyebrow: '01 // Départements Cliniques',
              headline: 'Spécialités de Pointe',
              subheadline: 'Chaque département fonctionne en synergie pluridisciplinaire pour offrir un diagnostic précis dès la première consultation.',
              cards: [
                {
                  id: 'pole-1',
                  span: 7,
                  badge: 'CARDIOLOGIE',
                  title: 'Cardiologie Interventionnelle',
                  description: 'Chirurgie cardiaque mini-invasive, cartographie électrophysiologique 3D et prévention cardiovasculaire personnalisée.',
                  tags: ['ECG 4D', 'Biomarqueurs', 'Soins Intensifs']
                },
                {
                  id: 'pole-2',
                  span: 5,
                  badge: 'NEUROLOGIE',
                  title: 'Neurochirurgie & Neurosciences',
                  description: 'Neuronavigation haute précision et réhabilitation cognitive assistée par neuro-imagerie.',
                  tags: ['IRM 7 Tesla', 'Ultrasons']
                },
                {
                  id: 'pole-3',
                  span: 5,
                  badge: 'ONCOLOGIE',
                  title: 'Oncologie de Précision',
                  description: 'Séquençage génomique tumoral complet et immunothérapies ciblées sur-mesure.',
                  tags: ['Génomique', 'Immunothérapie']
                },
                {
                  id: 'pole-4',
                  span: 7,
                  badge: 'LONGÉVITÉ & MATERNITÉ',
                  title: 'Médecine Régénérative, Orthopédie & Maternité Privée',
                  description: 'Thérapies cellulaires, chirurgie robotisée et suites familiales haute sécurité avec néonatologie.',
                  tags: ['Check-Up VIP', 'Pédiatrie', 'Robotique']
                }
              ]
            }
          },
          {
            id: 'med-checkup',
            type: 'protocol_steps_pro',
            name: 'Parcours Check-Up Exécutif',
            data: {
              eyebrow: '02 // Protocole Exclusif (1 Journée)',
              headline: 'Votre Bilan Executive Check-Up en 4 Étapes',
              steps: [
                { id: 'chk-1', stepLabel: '08:30', title: 'Accueil Privé & Génomique', description: 'Suite privée panoramique et bilan biologique complet.' },
                { id: 'chk-2', stepLabel: '10:00', title: 'Imagerie Corps Entier', description: 'IRM haute résolution sans radiation et Doppler 4D.' },
                { id: 'chk-3', stepLabel: '14:30', title: 'Synthèse Collégiale', description: 'Remise de votre passeport santé numérique chiffré.' },
                { id: 'chk-4', stepLabel: 'SUIVI 24/7', title: 'Conciergerie WhatsApp', description: 'Accompagnement continu et téléconsultation dédiée.' }
              ]
            }
          },
          {
            id: 'med-specialists',
            type: 'specialists_grid_pro',
            name: 'Comité Scientifique',
            data: {
              eyebrow: '03 // Comité Scientifique',
              headline: 'Dirigé par des sommités mondiales',
              subheadline: 'Nos chefs de département sont issus des plus prestigieux centres hospitalo-universitaires.',
              members: [
                {
                  id: 'doc-1',
                  badge: 'CHEF DE PÔLE',
                  role: 'Cardiologie & Chirurgie',
                  name: 'Pr. Marc Delacroix',
                  bio: 'Pionnier de la réparation valvulaire robotisée avec plus de 3 200 interventions réalisées.',
                  languages: 'FR • EN • DE',
                  ctaText: 'Téléconsultation →',
                  image: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=800&q=80'
                },
                {
                  id: 'doc-2',
                  badge: 'DIRECTRICE IA & IMAGERIE',
                  role: 'Neurosciences & Diagnostic',
                  name: 'Dr. Aminata Kourouma',
                  bio: 'Spécialiste en neuro-imagerie prédictive et médecine de précision internationale.',
                  languages: 'FR • EN',
                  ctaText: 'Téléconsultation →',
                  image: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=800&q=80'
                },
                {
                  id: 'doc-3',
                  badge: 'ONCOLOGIE GÉNOMIQUE',
                  role: 'Immunothérapie & Cellules',
                  name: 'Dr. Moussa Traoré',
                  bio: 'Chercheur reconnu dans les thérapies cellulaires ciblées et la médecine régénérative.',
                  languages: 'FR • EN',
                  ctaText: 'Téléconsultation →',
                  image: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80'
                }
              ]
            }
          },
          {
            id: 'med-booking',
            type: 'booking_whatsapp_momo',
            name: 'Réservation WhatsApp & Mobile Money',
            data: {
              eyebrow: '04 // Coordination Médicale Confidentielle',
              headline: 'Planifier une Consultation',
              subheadline: 'Réservez sur place ou en téléconsultation et réglez par Mobile Money ou Carte Bancaire avec confirmation WhatsApp.',
              whatsappNumber: '2250700000000',
              consultationFee: '25 000 FCFA',
              momoLabel: 'Mobile Money (Orange / Wave / MTN / Moov)',
              specialties: [
                'Bilan Médical Complet',
                'Cardiologie Interventionnelle',
                'Neurochirurgie & Neurosciences',
                'Oncologie de Précision',
                'Check-Up Exécutif (1 Journée)',
                'Second Avis International'
              ],
              timeSlots: ['08:30', '10:00', '14:30', '16:30'],
              buttonText: 'Confirmer & Payer via Mobile Money / WhatsApp →'
            }
          },
          ftr
        ],
        specialites: [
          hdr,
          {
            id: 'med-tabs',
            type: 'tabs_toggle_pro',
            name: 'Spécialités & Tarifs',
            data: {
              headline: 'Nos Spécialités & Consultations',
              tabs: [
                { label: '🩺 Médecine Générale', content: 'Consultation standard (15 000 FCFA) • Bilan annuel complet (35 000 FCFA) • Visite à domicile disponible.' },
                { label: '❤️ Cardiologie & Neurologie', content: 'Consultation spécialiste (25 000 FCFA) • Électrocardiogramme & Imagerie IRM sur rendez-vous.' },
                { label: '🧪 Laboratoire & Imagerie IA', content: 'Prélèvements sans rendez-vous de 7h à 11h • Résultats chiffrés envoyés par portail patient & WhatsApp.' }
              ]
            }
          },
          ftr
        ],
        equipe: [
          hdr,
          {
            id: 'med-team-page',
            type: 'specialists_grid_pro',
            name: 'Corps Médical',
            data: {
              eyebrow: 'Comité Scientifique',
              headline: 'Nos Chefs de Département',
              members: [
                { id: 'doc-p1', badge: 'CHEF DE PÔLE', role: 'Cardiologie', name: 'Pr. Marc Delacroix', bio: '3 200+ interventions valvulaires robotisées.', languages: 'FR • EN • DE', image: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=800&q=80' },
                { id: 'doc-p2', badge: 'DIRECTRICE IA', role: 'Neurosciences', name: 'Dr. Aminata Kourouma', bio: 'Experte en neuro-imagerie prédictive.', languages: 'FR • EN', image: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=800&q=80' },
                { id: 'doc-p3', badge: 'ONCOLOGIE', role: 'Immunothérapie', name: 'Dr. Moussa Traoré', bio: 'Thérapies cellulaires & médecine régénérative.', languages: 'FR • EN', image: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=800&q=80' }
              ]
            }
          },
          ftr
        ],
        'rendez-vous': [
          hdr,
          {
            id: 'med-rdv-page',
            type: 'booking_whatsapp_momo',
            name: 'Réservation WhatsApp & Mobile Money',
            data: {
              eyebrow: 'Coordination Confidentielle',
              headline: 'Prendre Rendez-vous en Ligne',
              subheadline: 'Confirmation immédiate sur WhatsApp et règlement sécurisé Mobile Money / Stripe.',
              whatsappNumber: '2250700000000',
              consultationFee: '25 000 FCFA',
              momoLabel: 'Mobile Money (Orange / Wave / MTN / Moov)',
              specialties: ['Bilan Médical Complet', 'Cardiologie', 'Neurosciences', 'Téléconsultation'],
              timeSlots: ['08:30', '10:00', '14:30', '16:30'],
              buttonText: 'Confirmer & Payer via Mobile Money / WhatsApp →'
            }
          },
          {
            id: 'med-faq',
            type: 'accordion_pro',
            name: 'Infos Pratiques',
            data: {
              headline: 'Questions pratiques',
              items: [
                { question: 'Acceptez-vous les paiements Mobile Money et Stripe ?', answer: 'Oui, vous pouvez régler par Orange Money, Wave, MTN MoMo, Moov Money ou Carte Bancaire (Stripe).' },
                { question: 'Comment se déroule la téléconsultation ?', answer: 'Un lien vidéo chiffré et votre confirmation vous sont envoyés directement sur WhatsApp.' }
              ]
            }
          },
          ftr
        ]
      };
    })()
  }
];

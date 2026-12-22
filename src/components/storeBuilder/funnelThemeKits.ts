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
            type: 'flagship_centered_hero',
            name: 'Hero Architectural Centré & 4 KPIs',
            data: {
              promoBadge: 'ENTERPRISE DIGITAL ENGINEERING • PARIS • LONDRES • ABIDJAN • DUBAÏ',
              headline: 'Nous forgeons les infrastructures digitales des leaders mondiaux.',
              subheadline: 'De la conception de plateformes SaaS multi-tenants au déploiement d’agents IA autonomes et d’écosystèmes Fintech haute fréquence. Zéro compromis sur la vitesse, la sécurité et l’esthétique.',
              buttonText: 'Planifier un Audit Stratégique →',
              secondaryText: 'Explorer nos Études de Cas',
              secondaryHref: '#realisations',
              modalTitle: 'Initier une collaboration',
              modalSubtitle: 'Un Directeur Technique vous répondra sous 12h ouvrées avec une première analyse architecturale.',
              modalCta: 'Transmettre le Brief au Comité Technique',
              kpis: [
                { value: '$420M+', label: 'Volume transactionnel généré' },
                { value: '99.98%', label: 'SLA Disponibilité Cloud Edge' },
                { value: '< 45ms', label: 'Latence moyenne mondiale' },
                { value: '3.8x', label: 'ROI moyen à 12 mois' }
              ]
            }
          },
          {
            id: 'orb-marquee',
            type: 'marquee_partners',
            name: 'Bandeau Infrastructures',
            data: {
              items: [
                'CLOUDFLARE ENTERPRISE',
                'AWS ARCHITECTURE',
                'STRIPE & MOBILE MONEY',
                'LLM ORCHESTRATION',
                'VERCEL EDGE NETWORK',
                'ZERO-TRUST CLOUD'
              ]
            }
          },
          {
            id: 'orb-bento',
            type: 'bento_grid_pro',
            name: 'Expertises Bento Asymétrique',
            data: {
              eyebrow: '01 // Capacités d’Ingénierie',
              headline: 'Conçu pour dominer votre marché.',
              subheadline: 'Nous fusionnons design produit de classe mondiale et ingénierie distribuée pour transformer vos idées complexes en actifs numériques rentables.',
              cards: [
                {
                  id: 'bento-1',
                  span: 7,
                  badge: 'SAAS & CLOUD',
                  title: 'Plateformes SaaS & Cloud Multi-Tenants',
                  description: 'Architecture complète de logiciels B2B/B2C scalables : sous-domaines dynamiques, isolation des données, facturation récurrente et déploiement Edge.',
                  tags: ['Next.js / Remix', 'Edge Workers', 'Microservices', 'Zero-Trust Auth']
                },
                {
                  id: 'bento-4',
                  span: 5,
                  rowSpan: 2,
                  badge: 'DESIGN SYSTEM',
                  title: 'Design System & Expériences E-Commerce Flagship',
                  description: 'Interfaces sur-mesure à haute conversion, tunnels de vente ultra-rapides, Live Shopping intégré et direction artistique de prestige pour positionner votre marque au sommet.',
                  tags: ['UI/UX Sur-Mesure', 'Lighthouse 99+', 'CRO & Analytics']
                },
                {
                  id: 'bento-2',
                  span: 4,
                  badge: 'AGENTS IA',
                  title: 'Agents IA & Automatisation',
                  description: 'Pipelines RAG propriétaires, assistants commerciaux autonomes et orchestration LLM.',
                  tags: ['LLM', 'Vector DB']
                },
                {
                  id: 'bento-3',
                  span: 3,
                  badge: 'FINTECH',
                  title: 'Fintech & Séquestre',
                  description: 'Passerelles hybrides (Cartes, Mobile Money) et réconciliation temps réel.',
                  tags: ['Mobile Money', 'Escrow']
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
    name: 'Table d’Or — Haute Gastronomie',
    category: 'Restauration & Food',
    badge: '3 PAGES • CLAIR & OR',
    description: 'Table d’auteur Fond Clair Ivoire & Or : Service 12h–00h, Carte interactive 6 plats + panier WhatsApp, Brigade, Menu Dégustation & Salons Privés.',
    previewGradient: 'from-amber-400 via-amber-500 to-yellow-600',
    themeMeta: {
      title: 'TABLE D’OR',
      subtitle: 'L’émotion brute du feu, des épices et de la haute table.',
      primaryColor: '#b45309',
      accentColor: '#d4af37',
      bgColor: '#faf6f0',
      surfaceColor: '#ffffff',
      textColor: '#1c1612',
      mutedColor: '#5c4f45',
      designPreset: 'editorial_bistro',
      heroImage: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80'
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
      const hdr = {
        ...makeHeader('TABLE D’OR', pages, 'Réserver une Table'),
        data: {
          ...makeHeader('TABLE D’OR', pages, 'Réserver une Table').data,
          topBarText: 'Service Ouvert • Déjeuner 12h–15h & Dîner 19h–00h | Abidjan • Paris • Dubaï',
          topBarWhatsapp: '2250700000000',
          topBarRightText: 'Ligne Directe : +225 27 00 00 00'
        }
      };
      const ftr = makeFooter('TABLE D’OR GASTRONOMIE', 'Déjeuner 12h–15h & Dîner 19h–00h • Paiements Stripe & Mobile Money • conciergerie@tabledor.example', pages);
      return {
        sales: [
          hdr,
          {
            id: 'rest-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Haute Gastronomie',
            data: {
              promoBadge: 'TERROIRS D’AFRIQUE & HAUTE TECHNIQUE FRANÇAISE',
              headline: 'L’émotion brute du feu, des épices et de la haute table.',
              subheadline: 'Une cuisine d’auteur contemporaine sublimant les produits nobles des terroirs ouest-africains et européens, accompagnée d’une cave de grands crus.',
              buttonText: 'Réserver votre Table →',
              image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'rest-stats',
            type: 'stats_counters_pro',
            name: 'Distinctions Maison',
            data: {
              headline: 'Une Table d’Exception',
              items: [
                { value: '4.9', suffix: '/5', label: 'Note Clients & Guides' },
                { value: '7', suffix: ' Temps', label: 'Menu Dégustation Signature' },
                { value: '320', suffix: '+', label: 'Références Cave & Millésimes' }
              ]
            }
          },
          {
            id: 'rest-menu-home',
            type: 'gastro_menu_cart',
            name: 'Carte Interactive & Commande',
            data: {
              eyebrow: '01 // Carte de Saison',
              headline: 'Créations Signatures & Cave',
              whatsappNumber: '2250700000000',
              currencyLabel: 'FCFA',
              dishes: [
                {
                  id: 'dish-1',
                  category: 'entrees',
                  badge: 'SANS GLUTEN',
                  name: 'Carpaccio de Saint-Jacques & Bissap Blanc',
                  price: 18500,
                  description: 'Noix de Saint-Jacques snackées minute, émulsion acidulée à l’hibiscus blanc, huile de moringa et caviar.',
                  image: 'https://images.unsplash.com/photo-1551218808-94e220e084d2?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'dish-2',
                  category: 'plats',
                  badge: 'CRÉATION DU SOIR',
                  name: 'Filet de Bœuf Wagyu & Jus au Soumbala Noir',
                  price: 38000,
                  description: 'Mousseline d’igname rôtie au beurre noisette, réduction corsée aux épices torréfiées et éclats de truffe noire.',
                  image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'dish-3',
                  category: 'entrees',
                  badge: 'TERROIR',
                  name: 'Foie Gras Mi-Cuit & Chutney de Mangue',
                  price: 22000,
                  description: 'Brioche feuilletée tiède au beurre de karité affiné et poivre sauvage.',
                  image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'dish-4',
                  category: 'plats',
                  badge: 'ATLANTIQUE',
                  name: 'Bar Sauvage Rôti & Beurre au Poivre de Penja',
                  price: 32000,
                  description: 'Fonio ancien crémeux, asperges vertes grillées et émulsion citronnelle.',
                  image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'dish-5',
                  category: 'desserts',
                  badge: 'SOMMELLERIE',
                  name: 'Sphère Chocolat Grand Cru & Mangue Rôtie',
                  price: 12500,
                  description: 'Cacao d’origine torréfié, sorbet mangue-passion et caramel au poivre de Penja.',
                  image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'dish-6',
                  category: 'desserts',
                  badge: 'CAVE PRIVÉE',
                  name: 'Accord Grands Crus & Millésimes (5 Verres)',
                  price: 35000,
                  description: 'Sélection commentée par notre Cheffe Sommelière pour accompagner votre dîner.',
                  image: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=700&q=80'
                }
              ]
            }
          },
          {
            id: 'rest-degustation-home',
            type: 'tabs_toggle_pro',
            name: 'Menu Dégustation « Odyssée »',
            data: {
              headline: 'Menu Dégustation « Odyssée » — 72 000 FCFA',
              tabs: [
                { label: '✨ 7 Temps Signature', content: '1. Amuse-bouches des terroirs • 2. Carpaccio de Saint-Jacques & Bissap • 3. Bar Sauvage au Poivre de Penja • 4. Filet Wagyu & Soumbala Noir • 5. Sphère Grand Cru.' },
                { label: '🍷 Accord Grands Crus', content: 'Sélection de 5 verres commentés par notre Cheffe Sommelière (+35 000 FCFA).' },
                { label: '🥂 Table du Chef (6 couverts)', content: 'Expérience privée face aux fourneaux sur réservation anticipée.' }
              ]
            }
          },
          {
            id: 'rest-salons-home',
            type: 'international_desk_banner',
            name: 'Salons Privés & Événements',
            data: {
              eyebrow: 'Salons Privés • 6 à 24 Convives',
              headline: 'Salons Privés pour vos Dîners d’Affaires & Réceptions',
              subheadline: 'Menu personnalisé par le Chef, sommelier dédié et privatisation discrète avec règlement sécurisé Mobile Money ou Stripe.',
              whatsappText: 'Conciergerie WhatsApp',
              whatsappNumber: '2250700000000',
              ctaText: 'Privatiser un Salon →'
            }
          },
          {
            id: 'rest-brigade',
            type: 'specialists_grid_pro',
            name: 'La Brigade',
            data: {
              eyebrow: '02 // Manifeste Culinaire',
              headline: 'Quatre Mains Afro-Européen',
              subheadline: 'Deux continents dans l’assiette, une seule exigence d’excellence.',
              members: [
                {
                  id: 'chef-1',
                  badge: 'CHEF EXÉCUTIF',
                  role: 'Fondateur & Cuisine d’Auteur',
                  name: 'Chef Karim Diallo',
                  bio: 'Sublime le fonio ancien, le poivre de Penja et les poissons nobles de l’Atlantique.',
                  languages: 'FR • EN',
                  ctaText: 'Table du Chef →',
                  image: 'https://images.unsplash.com/photo-1583394293214-28ded15ee548?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'chef-2',
                  badge: 'HAUTE PÂTISSERIE',
                  role: 'Pâtisserie & Sommellerie',
                  name: 'Cheffe Camille Moreau',
                  bio: 'Accords mets & grands vins commentés et créations sucrées haute précision.',
                  languages: 'FR • EN',
                  ctaText: 'Découvrir la Cave →',
                  image: 'https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=700&q=80'
                },
                {
                  id: 'chef-3',
                  badge: 'SALONS PRIVÉS',
                  role: 'Hospitalité Cosmopolite',
                  name: 'Table Privée & Dégustation',
                  bio: '6 couverts exclusifs face aux fourneaux ou salons privés pour dîners d’affaires.',
                  languages: 'Sur Réservation',
                  ctaText: 'Réserver →',
                  image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=700&q=80'
                }
              ]
            }
          },
          {
            id: 'rest-booking-home',
            type: 'booking_whatsapp_momo',
            name: 'Réservation Table & Salons',
            data: {
              eyebrow: '03 // Conciergerie de Table',
              headline: 'Réserver votre Table ou Salon Privé',
              subheadline: 'Confirmation immédiate sur WhatsApp et acompte sécurisé par Mobile Money ou Carte.',
              whatsappNumber: '2250700000000',
              consultationFee: 'Acompte 15 000 FCFA',
              momoLabel: 'Mobile Money (Orange / Wave / MTN / Moov)',
              specialties: [
                'Dîner Gastronomique (2-4 pers.)',
                'Menu Dégustation 7 Temps',
                'Table du Chef (6 couverts max)',
                'Salon Privé Affaires / VIP',
                'Déjeuner d’Affaires (12h–15h)'
              ],
              timeSlots: ['12:30', '13:30', '19:30', '21:00'],
              buttonText: 'Confirmer ma Table sur WhatsApp & Mobile Money →'
            }
          },
          ftr
        ],
        carte: [
          hdr,
          {
            id: 'rest-carte-page',
            type: 'gastro_menu_cart',
            name: 'Carte Complète',
            data: {
              eyebrow: 'Carte de Saison',
              headline: 'Commander ou Pré-sélectionner vos Plats',
              whatsappNumber: '2250700000000',
              currencyLabel: 'FCFA',
              dishes: [
                { id: 'dp1', category: 'entrees', badge: 'SANS GLUTEN', name: 'Carpaccio de Saint-Jacques & Bissap Blanc', price: 18500, description: 'Émulsion hibiscus blanc, huile de moringa & caviar.', image: 'https://images.unsplash.com/photo-1551218808-94e220e084d2?auto=format&fit=crop&w=700&q=80' },
                { id: 'dp2', category: 'plats', badge: 'SIGNATURE', name: 'Filet de Bœuf Wagyu & Jus au Soumbala Noir', price: 38000, description: 'Mousseline d’igname rôtie & truffe noire.', image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=700&q=80' },
                { id: 'dp3', category: 'desserts', badge: 'CAVE', name: 'Sphère Chocolat Grand Cru & Mangue Rôtie', price: 12500, description: 'Sorbet mangue-passion & poivre de Penja.', image: 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=700&q=80' }
              ]
            }
          },
          {
            id: 'rest-menu-tabs',
            type: 'tabs_toggle_pro',
            name: 'Menu Dégustation 7 Temps',
            data: {
              headline: 'Formules Dégustation & Accords',
              tabs: [
                { label: '✨ Dégustation 7 Temps', content: 'Menu complet 7 séquences (65 000 FCFA / convive) : Amuse-bouches, 2 Entrées marines, Poisson noble, Wagyu au Soumbala, Pré-dessert & Grand Cru.' },
                { label: '🍷 Accord Grands Crus', content: 'Sélection de 5 verres commentés par notre Cheffe Sommelière (+35 000 FCFA).' },
                { label: '🥂 Table du Chef (VIP)', content: 'Expérience privée face aux fourneaux pour 2 à 6 convives sur réservation.' }
              ]
            }
          },
          ftr
        ],
        reservation: [
          hdr,
          {
            id: 'rest-book-page',
            type: 'booking_whatsapp_momo',
            name: 'Réservation Table',
            data: {
              eyebrow: 'Conciergerie de Table',
              headline: 'Réservez votre Table en 30 Secondes',
              subheadline: 'Confirmation directe sur WhatsApp et règlement sécurisé Mobile Money / Stripe.',
              whatsappNumber: '2250700000000',
              consultationFee: 'Acompte 15 000 FCFA',
              momoLabel: 'Mobile Money (Orange / Wave / MTN / Moov)',
              specialties: ['Dîner Gastronomique', 'Menu Dégustation 7 Temps', 'Table du Chef', 'Salon Privé VIP'],
              timeSlots: ['12:30', '13:30', '19:30', '21:00'],
              buttonText: 'Confirmer ma Table sur WhatsApp & Mobile Money →'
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
      const hdr = {
        ...makeHeader('CLINIQUE HORIZON', pages, 'Prendre Rendez-vous'),
        data: {
          ...makeHeader('CLINIQUE HORIZON', pages, 'Prendre Rendez-vous').data,
          topBarText: 'Urgences Vitales & Évacuation Sanitaire 24/7 | Accréditation Internationale JCI & ISO-9001',
          topBarWhatsapp: '2250700000000',
          topBarRightText: 'Ligne Directe : +225 27 00 00 00'
        }
      };
      const ftr = makeFooter('CLINIQUE HORIZON INSTITUTE', 'Urgences & Consultations 24/7 • Paiements Stripe & Mobile Money • conciergerie@cliniquehorizon.example', pages);
      return {
        sales: [
          hdr,
          {
            id: 'med-hero',
            type: 'clinical_telemetry_hero',
            name: 'Hero Télémétrie ECG & KPIs',
            data: {
              promoBadge: 'GENÈVE • ABIDJAN • OUAGADOUGOU • PARIS • DUBAÏ',
              headline: 'L’alliance absolue de la science médicale et du soin humain.',
              subheadline: 'Clinique Horizon réunit les plus grands chirurgiens, l’imagerie prédictive assistée par intelligence artificielle et une hospitalité hospitalière privée d’exception.',
              buttonText: 'Consulter un Spécialiste →',
              whatsappText: 'WhatsApp Médical',
              whatsappNumber: '2250700000000',
              telemetryEyebrow: 'Télémétrie Clinique Live',
              telemetryTitle: 'Unité de Diagnostic Prédictif',
              photo1: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=600&q=80',
              photo1Label: 'Équipe Internationale',
              photo2: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?auto=format&fit=crop&w=600&q=80',
              photo2Label: 'Pôle Afro-Européen',
              status1Label: 'IRM 7 Tesla & Scanner Spectral',
              status1Value: 'Disponible',
              status2Label: 'Paiement Stripe & Mobile Money',
              status2Value: 'Actif',
              telemetryCta: 'Réserver un Bilan Complet',
              awardTitle: 'Top 3 Mondial 2026',
              awardSubtitle: 'Innovation Chirurgicale & IA',
              kpis: [
                { value: '99.4 %', label: 'Taux de réussite chirurgicale' },
                { value: '140', label: 'Professeurs & Chirurgiens' },
                { value: '15 Min.', label: 'Délai Diagnostic IA' }
              ]
            }
          },
          {
            id: 'med-poles',
            type: 'bento_grid_pro',
            name: '6 Spécialités de Pointe (3×2)',
            data: {
              eyebrow: '01 // Départements Cliniques',
              headline: 'Spécialités de Pointe',
              subheadline: 'Chaque département fonctionne en synergie pluridisciplinaire pour offrir un diagnostic précis dès la première consultation.',
              cards: [
                {
                  id: 'pole-1',
                  span: 4,
                  badge: '❤️ CARDIOLOGIE',
                  title: 'Cardiologie Interventionnelle',
                  description: 'Chirurgie cardiaque mini-invasive, cartographie électrophysiologique 3D et prévention cardiovasculaire.',
                  tags: ['Consulter le pôle →']
                },
                {
                  id: 'pole-2',
                  span: 4,
                  badge: '🧠 NEUROLOGIE',
                  title: 'Neurochirurgie & Neurosciences',
                  description: 'Neuronavigation haute précision, traitement par ultrasons focalisés et réhabilitation cognitive.',
                  tags: ['Consulter le pôle →']
                },
                {
                  id: 'pole-3',
                  span: 4,
                  badge: '🧬 ONCOLOGIE',
                  title: 'Oncologie de Précision',
                  description: 'Séquençage génomique tumoral complet, immunothérapies ciblées et radiothérapie adaptative.',
                  tags: ['Consulter le pôle →']
                },
                {
                  id: 'pole-4',
                  span: 4,
                  badge: '✨ LONGÉVITÉ',
                  title: 'Médecine Régénérative & Longévité',
                  description: 'Thérapies cellulaires, bilan épigénétique complet et optimisation métabolique personnalisée.',
                  tags: ['Consulter le pôle →']
                },
                {
                  id: 'pole-5',
                  span: 4,
                  badge: '🦴 ORTHOPÉDIE',
                  title: 'Chirurgie Orthopédique Robotisée',
                  description: 'Prothèses sur-mesure imprimées en 3D, chirurgie arthroscopique robotisée et médecine du sport.',
                  tags: ['Consulter le pôle →']
                },
                {
                  id: 'pole-6',
                  span: 4,
                  badge: '👶 MATERNITÉ',
                  title: 'Maternité Privée & Pédiatrie',
                  description: 'Suites familiales haute sécurité, médecine fœtale de pointe, néonatologie niveau III et suivi pédiatrique.',
                  tags: ['Consulter le pôle →']
                }
              ]
            }
          },
          {
            id: 'med-checkup',
            type: 'clinical_plateau_pro',
            name: 'Plateau Technique & Check-Up (Sombre)',
            data: {
              eyebrow: '02 // Plateau Technique de Pointe',
              headline: 'Voir l’invisible pour agir avant l’apparition des symptômes.',
              subheadline: 'Nos blocs opératoires hybrides et nos centres d’imagerie réduisent de 65% le temps de récupération post-opératoire.',
              checkupEyebrow: 'Protocole Exclusif',
              checkupTitle: 'Horizon Executive Check-Up',
              checkupDuration: '1 Journée',
              checkupNote: 'Accompagnement VIP & Traducteur',
              checkupCta: 'Planifier',
              equipments: [
                { title: 'Blocs Opératoires Robotisés Da Vinci Xi', badge: 'Précision 0.1 mm', description: 'Vision 3D haute définition magnifiée 10x et micro-instruments articulés.' },
                { title: 'IRM 7 Tesla & Intelligence Artificielle', badge: 'Détection Précoce', description: 'Analyse algorithmique croisée de 4 000 biomarqueurs pour une médecine prédictive.' }
              ],
              schedule: [
                { time: '08:30', title: 'Accueil Privé & Bilan Biologique Génomique', description: 'Suite privée avec vue panoramique et petit-déjeuner personnalisé.' },
                { time: '10:00', title: 'Imagerie Corps Entier & Exploration Cardiaque', description: 'IRM haute résolution sans radiation et échographie Doppler 4D.' },
                { time: '14:30', title: 'Synthèse Collégiale & Plan de Longévité', description: 'Remise de votre passeport santé numérique chiffré.' }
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
            id: 'med-intl',
            type: 'international_desk_banner',
            name: 'Bannière Patients Internationaux',
            data: {
              eyebrow: 'International Patient Desk • Stripe & Mobile Money',
              headline: 'Vous résidez à l’étranger ? Nous organisons l’intégralité de votre parcours.',
              subheadline: 'Second avis médical sous 48h, assistance visa médical, transfert privé depuis l’aéroport, règlement sécurisé par Stripe ou Mobile Money, et suivi direct via WhatsApp.',
              whatsappText: 'WhatsApp Conciergerie',
              whatsappNumber: '2250700000000',
              ctaText: 'Demander un Second Avis'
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

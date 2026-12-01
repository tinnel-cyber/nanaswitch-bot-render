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
    name: 'Agence Web & Studio Digital',
    category: 'Services & B2B',
    badge: '4 PAGES • PRO',
    description: 'Site vitrine complet pour agence digitale, consultant ou freelance : Accueil, Services & Tarifs, À propos et Contact.',
    previewGradient: 'from-indigo-600 via-blue-600 to-cyan-500',
    themeMeta: {
      title: 'NovaStudio Digital',
      subtitle: 'Nous concevons des sites web, tunnels et applications qui convertissent.',
      primaryColor: '#6366f1',
      accentColor: '#22d3ee',
      bgColor: '#060913'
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
      const hdr = makeHeader('NovaStudio', pages, 'Demander un devis');
      const ftr = makeFooter('NovaStudio Digital', 'Design, Développement & Growth Marketing.', pages);
      return {
        sales: [
          hdr,
          {
            id: 'ag-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Agence',
            data: {
              promoBadge: 'AGENCE DIGITALE PREMIUM',
              headline: 'Transformez votre présence en ligne en machine à clients 🚀',
              subheadline: 'Design sur-mesure, vitesse éclair et tunnels de conversion optimisés pour votre croissance.',
              buttonText: 'Lancer mon projet →',
              image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'ag-stats',
            type: 'stats_counters_pro',
            name: 'Chiffres Clés',
            data: {
              headline: 'Des résultats mesurables',
              items: [
                { value: '120', suffix: '+', label: 'Projets livrés' },
                { value: '98', suffix: '%', label: 'Clients satisfaits' },
                { value: '3.4', suffix: 'x', label: 'ROI moyen constaté' }
              ]
            }
          },
          {
            id: 'ag-feat',
            type: 'icon_feature_box_pro',
            name: 'Expertises',
            data: {
              headline: 'Nos expertises clés',
              features: [
                { title: 'UI/UX & Branding', description: 'Identités visuelles mémorables et interfaces modernes.', iconColor: '#6366f1' },
                { title: 'Sites & E-Commerce', description: 'Boutiques rapides avec paiement Mobile Money & Carte.', iconColor: '#22d3ee' },
                { title: 'SEO & Acquisition', description: 'Trafic qualifié et automatisation CRM complète.', iconColor: '#a855f7' }
              ]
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
              headline: 'Nos Formules Transparentes',
              plans: [
                { name: 'Pack Vitrine', price: '250 000 FCFA', features: ['Site 4 pages responsive', 'Design sur-mesure', 'SEO de base'], buttonText: 'Choisir Vitrine' },
                { name: 'Pack Croissance', price: '550 000 FCFA', features: ['Site + Tunnel de vente', 'Paiements intégrés', 'Support 90 jours'], buttonText: 'Choisir Croissance' },
                { name: 'Sur-Mesure', price: 'Sur Devis', features: ['Application complète', 'Intégrations API', 'Équipe dédiée'], buttonText: 'Nous contacter' }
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
              promoBadge: 'NOTRE HISTOIRE',
              headline: 'Une équipe passionnée par l’excellence digitale',
              subheadline: 'Basés entre Abidjan, Dakar et Paris, nous accompagnons les entrepreneurs ambitieux.',
              buttonText: 'Voir nos offres',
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
              headline: 'Parlons de votre projet',
              subheadline: 'Réponse garantie sous 24 heures ouvrées.',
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
    name: 'Restaurant & Traiteur Chic',
    category: 'Restauration & Food',
    badge: '3 PAGES • MENU',
    description: 'Thème élégant pour restaurant, lounge ou traiteur : Accueil gastronomique, Carte interactive par onglets et Réservation.',
    previewGradient: 'from-amber-500 via-orange-500 to-rose-500',
    themeMeta: {
      title: 'Maison Saveurs',
      subtitle: 'Cuisine raffinée, produits frais et ambiance chaleureuse.',
      primaryColor: '#f59e0b',
      accentColor: '#fbbf24',
      bgColor: '#0b0907'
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
    name: 'Coach, Formateur & Académie',
    category: 'Formation & Coaching',
    badge: '4 PAGES • LMS',
    description: 'Idéal pour formateurs, infopreneurs et experts : Page Programme, Capture Opt-in, Témoignages et FAQ.',
    previewGradient: 'from-emerald-500 via-teal-500 to-cyan-500',
    themeMeta: {
      title: 'Académie Impact',
      subtitle: 'Maîtrisez les compétences les plus recherchées en 6 semaines.',
      primaryColor: '#10b981',
      accentColor: '#34d399',
      bgColor: '#050c0a'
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
    name: 'Boutique Mono-Produit & D2C',
    category: 'E-Commerce',
    badge: '3 PAGES • VENTE',
    description: 'Thème e-commerce haute conversion avec compte à rebours, bénéfices produit, avis clients et commande rapide.',
    previewGradient: 'from-rose-500 via-pink-500 to-amber-500',
    themeMeta: {
      title: 'Aura Essentials',
      subtitle: 'Qualité premium livrée chez vous en 24h.',
      primaryColor: '#f43f5e',
      accentColor: '#fb7185',
      bgColor: '#0d060a'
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
    name: 'Clinique Médicale & Cabinet de Santé',
    category: 'Santé & Médical',
    badge: '4 PAGES • RDV',
    description: 'Site complet pour médecin, clinique ou centre médical : Accueil, Spécialités & Soins, Équipe Médicale et Prise de Rendez-vous.',
    previewGradient: 'from-sky-500 via-cyan-500 to-teal-500',
    themeMeta: {
      title: 'Clinique Horizon Santé',
      subtitle: 'Des soins d’excellence, une écoute humaine et des rendez-vous rapides.',
      primaryColor: '#0ea5e9',
      accentColor: '#38bdf8',
      bgColor: '#060d18'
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
      const hdr = makeHeader('Horizon Santé', pages, 'Prendre RDV');
      const ftr = makeFooter('Clinique Horizon Santé', 'Urgences & Consultations • Ouvert 7j/7 • Téléconsultation disponible.', pages);
      return {
        sales: [
          hdr,
          {
            id: 'med-hero',
            type: 'hero_live_masterclass',
            name: 'Hero Clinique',
            data: {
              promoBadge: 'CENTRE MÉDICAL AGRÉÉ • 7J/7',
              headline: 'Votre santé mérite une prise en charge rapide et humaine 🩺',
              subheadline: 'Consultations sur place ou en téléconsultation avec nos médecins généralistes et spécialistes.',
              buttonText: 'Prendre Rendez-vous →',
              image: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=900&q=80'
            }
          },
          {
            id: 'med-stats',
            type: 'stats_counters_pro',
            name: 'Indicateurs Clinique',
            data: {
              headline: 'Une clinique à votre écoute',
              items: [
                { value: '18', suffix: '+', label: 'Médecins spécialistes' },
                { value: '24', suffix: '/7', label: 'Urgences & Permanence' },
                { value: '99', suffix: '%', label: 'Patients satisfaits' }
              ]
            }
          },
          {
            id: 'med-feat',
            type: 'icon_feature_box_pro',
            name: 'Pôles de Soins',
            data: {
              headline: 'Nos principaux pôles médicaux',
              features: [
                { title: 'Médecine Générale', description: 'Bilans de santé, suivi chronique et consultations familiales.', iconColor: '#0ea5e9' },
                { title: 'Pédiatrie & Maternité', description: 'Suivi du nourrisson, vaccinations et accompagnement prénatal.', iconColor: '#38bdf8' },
                { title: 'Imagerie & Laboratoire', description: 'Analyses biologiques et échographies avec résultats rapides.', iconColor: '#14b8a6' }
              ]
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
                { label: '❤️ Cardiologie & Pédiatrie', content: 'Consultation spécialiste (25 000 FCFA) • Électrocardiogramme & Échographie cardiaque sur rendez-vous.' },
                { label: '🧪 Laboratoire & Imagerie', content: 'Prélèvements sans rendez-vous de 7h à 11h • Résultats envoyés de manière confidentielle par email/WhatsApp.' }
              ]
            }
          },
          ftr
        ],
        equipe: [
          hdr,
          {
            id: 'med-team',
            type: 'testimonials',
            name: 'Équipe Médicale',
            data: {
              headline: 'Des praticiens expérimentés à vos côtés',
              items: [
                { name: 'Dr. Moussa Diallo', role: 'Médecin Chef • Médecine Interne', quote: '15 ans d’expérience hospitalière dédiés à un diagnostic précis et bienveillant.' },
                { name: 'Dr. Claire Koné', role: 'Pédiatre & Néonatologie', quote: 'Accompagnement doux et rassurant pour les enfants et les jeunes parents.' },
                { name: 'Dr. Jean-Luc Bamba', role: 'Cardiologue', quote: 'Prévention cardiovasculaire et suivi personnalisé de haute précision.' }
              ]
            }
          },
          ftr
        ],
        'rendez-vous': [
          hdr,
          {
            id: 'med-rdv',
            type: 'optin_form',
            name: 'Prise de Rendez-vous',
            data: {
              headline: 'Réservez votre consultation en ligne 📅',
              subheadline: 'Indiquez vos coordonnées, notre secrétariat médical confirme votre créneau dans l’heure.',
              buttonText: 'Confirmer ma demande de RDV 🩺'
            }
          },
          {
            id: 'med-faq',
            type: 'accordion_pro',
            name: 'Infos Pratiques',
            data: {
              headline: 'Questions pratiques',
              items: [
                { question: 'Acceptez-vous les assurances et mutuelles ?', answer: 'Oui, la clinique est conventionnée avec les principales assurances santé et mutuelles.' },
                { question: 'Proposez-vous la téléconsultation ?', answer: 'Oui, nos médecins consultent également en vidéo pour le suivi et le renouvellement d’ordonnance.' }
              ]
            }
          },
          ftr
        ]
      };
    })()
  }
];

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Sparkles,
  TrendingUp,
  Globe,
  Cpu,
  ArrowRight,
  AlertTriangle,
  Lightbulb,
  Layers,
  ExternalLink,
  Award,
  PlayCircle
} from 'lucide-react';

type TrackId = 'funnel' | 'website' | 'apps';

interface CourseModule {
  id: string;
  number: number;
  duration: string;
  title: string;
  goal: string;
  visualType:
    | 'funnel_overview'
    | 'funnel_optin'
    | 'funnel_vsl'
    | 'funnel_checkout'
    | 'funnel_publish'
    | 'site_pages'
    | 'site_bento'
    | 'site_tokens'
    | 'site_forms'
    | 'site_collab_version'
    | 'app_state'
    | 'app_routes'
    | 'app_baas'
    | 'app_ai_tsx'
    | 'app_market';
  steps: string[];
  proTip: string;
  avoidMistake: string;
}

interface CourseTrack {
  id: TrackId;
  badge: string;
  title: string;
  subtitle: string;
  level: string;
  totalDuration: string;
  accentColor: string;
  icon: any;
  ctaLabel: string;
  ctaHref: string;
  modules: CourseModule[];
}

const PROGRESS_STORAGE_KEY = 'appsforger_academy_completed_v1';

const COURSE_TRACKS: CourseTrack[] = [
  {
    id: 'funnel',
    badge: 'Parcours 1 • Vente & Conversion',
    title: 'Créer son Funnel Complet de A à Z',
    subtitle:
      'Cours pas à pas pour débutant absolu : partez de zéro et publiez un tunnel complet (Capture → VSL → Checkout → Upsell → Merci) prêt à encaisser.',
    level: 'Débutant Zéro',
    totalDuration: '35 min',
    accentColor: '#f59e0b',
    icon: TrendingUp,
    ctaLabel: 'Ouvrir Appsforger (Builder)',
    ctaHref: '/dashboard/funnel/ultimate',
    modules: [
      {
        id: 'fn_m1',
        number: 1,
        duration: '5 min',
        title: 'Démarrer votre projet dans Appsforger',
        goal: 'Ouvrir le builder, nommer votre offre et choisir votre palette de couleurs sans toucher au code.',
        visualType: 'funnel_overview',
        steps: [
          'Dans le menu de gauche, cliquez sur « Appsforger » (ou « Apps & Sites & Funnels Builder Pro »).',
          'En haut à droite, cliquez sur « Paramètres & Personnalisation » pour saisir le nom de votre marque, votre slogan et votre couleur principale.',
          'Observez la barre de pages en haut : vous avez déjà Opt-in, Vente, Checkout, Upsell et Merci prêtes à être modifiées.'
        ],
        proTip: 'Si vous voulez aller 10x plus vite, cliquez sur « AppsMarket » (/app-store) et clonez le modèle QuantumLaunch.',
        avoidMistake: 'Ne commencez pas à ajouter 15 pages tout de suite : un bon funnel débutant tient en 4 à 5 étapes claires.'
      },
      {
        id: 'fn_m2',
        number: 2,
        duration: '7 min',
        title: 'Construire la page de Capture (Opt-in)',
        goal: 'Récupérer le prénom, l’email et le numéro WhatsApp de vos visiteurs dès la première seconde.',
        visualType: 'funnel_optin',
        steps: [
          'Sélectionnez l’onglet « Opt-in / Capture » en haut du canvas.',
          'Glissez ou cliquez sur un bloc « Hero » pour écrire votre promesse principale (ex: "Recevez votre guide gratuit").',
          'Ajoutez le bloc « Formulaire WhatsApp & Email » juste en dessous et personnalisez le texte du bouton (ex: "Recevoir maintenant ⚡").'
        ],
        proTip: 'Gardez une seule action possible sur la page de capture : remplir le formulaire. Supprimez les menus inutiles.',
        avoidMistake: 'Ne demandez pas 8 champs différents : Prénom + WhatsApp (ou Email) suffisent pour maximiser les inscriptions.'
      },
      {
        id: 'fn_m3',
        number: 3,
        duration: '8 min',
        title: 'Créer la page de Vente / VSL irrésistible',
        goal: 'Présenter votre offre avec vidéo, compte à rebours, preuves sociales et FAQ.',
        visualType: 'funnel_vsl',
        steps: [
          'Passez sur l’onglet « Vente / Sales ».',
          'Configurez le bloc « Hero 3D / VSL » avec votre vidéo de présentation ou votre visuel produit.',
          'Ajoutez un bloc « Témoignages », un bloc « Compte à rebours » et un bloc « Accordéon FAQ » pour lever toutes les objections.',
          'Vérifiez que tous les boutons pointent vers l’étape « Checkout ».'
        ],
        proTip: 'Testez l’affichage en mode Mobile (icône smartphone en haut) : plus de 80% de vos acheteurs viennent du téléphone.',
        avoidMistake: 'N’écrivez pas de pavés de texte : utilisez des listes courtes avec icônes et des titres clairs.'
      },
      {
        id: 'fn_m4',
        number: 4,
        duration: '8 min',
        title: 'Configurer le Checkout, Order Bump & Upsell',
        goal: 'Encaisser par Mobile Money / Carte via UltimateCheckout et augmenter le panier moyen.',
        visualType: 'funnel_checkout',
        steps: [
          'Cliquez sur l’onglet « Checkout » et sélectionnez le bloc de commande.',
          'Définissez le prix de votre offre et activez l’option « Order Bump » (petite offre complémentaire cochable en 1 clic).',
          'Sur l’onglet « Upsell », ajoutez une offre bonus post-achat avec un bouton « Ajouter à ma commande » et un lien « Non merci » vers la page Merci.'
        ],
        proTip: 'Un Order Bump à 20–30% du prix principal augmente souvent le chiffre d’affaires de +25% sans coût publicitaire.',
        avoidMistake: 'Vérifiez toujours que la page « Merci » confirme bien la livraison ou l’accès au produit.'
      },
      {
        id: 'fn_m5',
        number: 5,
        duration: '7 min',
        title: 'Audit de sécurité & Publication en 1 clic',
        goal: 'Vérifier automatiquement le tunnel avec PrePublishChecklist et le mettre en ligne.',
        visualType: 'funnel_publish',
        steps: [
          'Cliquez sur le bouton « Publier / Audit » dans l’en-tête d’Appsforger.',
          'Lisez le rapport automatique (SEO, liens cassés, fallback SPA, scanner de sécurité SAST).',
          'Corrigez les éventuels bloqueurs en 1 clic grâce aux boutons « Corriger » puis cliquez sur « Publier maintenant ».',
          'Copiez votre lien public et testez un parcours complet sur votre téléphone.'
        ],
        proTip: 'Une version est automatiquement sauvegardée dans « Versions » à chaque publication pour pouvoir revenir en arrière à tout moment.',
        avoidMistake: 'Ne publiez jamais sans avoir cliqué sur « Aperçu Mobile » et vérifié le bouton de paiement.'
      }
    ]
  },
  {
    id: 'website',
    badge: 'Parcours 2 • Présence Pro & Agence',
    title: 'Créer son Site Professionnel Complet',
    subtitle:
      'Apprenez à bâtir un site multi-pages moderne (Accueil, Services, Portfolio, Contact) avec grilles Bento 1–6 colonnes, Design Tokens et Collaboration.',
    level: 'Débutant à Intermédiaire',
    totalDuration: '40 min',
    accentColor: '#3b82f6',
    icon: Globe,
    ctaLabel: 'Créer mon Site dans Appsforger',
    ctaHref: '/dashboard/funnel/ultimate',
    modules: [
      {
        id: 'ws_m1',
        number: 1,
        duration: '7 min',
        title: 'Architecturer un site Multi-Pages',
        goal: 'Créer les pages Accueil, Services, À propos et Contact et organiser la navigation.',
        visualType: 'site_pages',
        steps: [
          'Dans Appsforger, cliquez sur « + Page » dans la barre supérieure pour créer vos pages : Services, Portfolio et Contact.',
          'Cliquez sur l’icône maison 🏠 pour définir votre page d’Accueil par défaut.',
          'Ajoutez un bloc « Header Pro » en haut et reliez chaque lien du menu à la page correspondante.'
        ],
        proTip: 'Nommez vos pages avec des mots simples et courts (Accueil, Offres, Contact) pour garder un menu propre sur mobile.',
        avoidMistake: 'Évitez de dépasser 5 liens dans le menu principal afin que les boutons ne passent pas sur deux lignes.'
      },
      {
        id: 'ws_m2',
        number: 2,
        duration: '10 min',
        title: 'Maîtriser les grilles Bento & FlexContainer (1–6 cols)',
        goal: 'Disposer vos blocs côte à côte comme sur Framer ou Webflow, avec adaptation automatique sur mobile.',
        visualType: 'site_bento',
        steps: [
          'Ajoutez un bloc « FlexContainer » sur votre page Accueil.',
          'Dans l’inspecteur à droite, choisissez le nombre de colonnes (2, 3, 4 ou 6 colonnes) et l’espacement (Gap).',
          'Glissez vos cartes (Services, Chiffres clés, Icônes) à l’intérieur des colonnes.',
          'Passez en vue Tablette puis Mobile pour vérifier que les colonnes s’empilent proprement sans déborder.'
        ],
        proTip: 'Combinez une grande carte (span 2) avec 2 petites cartes pour obtenir le fameux effet « Bento Grid » très moderne.',
        avoidMistake: 'Ne fixez jamais de largeur en pixels rigides (ex: 800px) sur un bloc : laissez FlexContainer gérer le responsive.'
      },
      {
        id: 'ws_m3',
        number: 3,
        duration: '8 min',
        title: 'Design Tokens & Style Pixel Perfect',
        goal: 'Harmoniser vos polices, arrondis, ombres et basculer entre Dark Mode et Bleu Royal & Blanc.',
        visualType: 'site_tokens',
        steps: [
          'Ouvrez « Paramètres & Personnalisation » pour choisir votre preset (Dark SaaS ou Bleu Royal & Blanc).',
          'Sélectionnez un bloc et utilisez l’onglet « Pixel Style » pour ajuster padding, bordures et dégradés.',
          'Utilisez l’onglet « Responsive » pour masquer ou adapter certains détails selon l’écran (Desktop / Mobile).'
        ],
        proTip: 'Utilisez toujours 1 couleur dominante + 1 couleur d’accent maximum pour un rendu digne d’une agence.',
        avoidMistake: 'Ne changez pas la police sur chaque bloc : gardez une typographie unifiée sur tout le site.'
      },
      {
        id: 'ws_m4',
        number: 4,
        duration: '8 min',
        title: 'Formulaire de Contact, SEO & Domaine Perso',
        goal: 'Capturer des demandes de devis et préparer votre site pour Google.',
        visualType: 'site_forms',
        steps: [
          'Sur la page Contact, ajoutez un formulaire et configurez son action (« onSubmitWorkflow ») vers WhatsApp ou votre CRM.',
          'Dans « Paramètres », renseignez le Titre SEO et la Meta Description de votre entreprise.',
          'Dans le panneau de publication, liez votre nom de domaine personnalisé (ex: www.mon-agence.com) si vous en avez un.'
        ],
        proTip: 'Ajoutez un numéro WhatsApp pro : beaucoup de clients préfèrent écrire directement en 1 clic.',
        avoidMistake: 'N’oubliez pas de tester l’envoi du formulaire avant de partager votre site.'
      },
      {
        id: 'ws_m5',
        number: 5,
        duration: '7 min',
        title: 'Collaboration Live & Versioning Visuel',
        goal: 'Travailler à plusieurs en direct sur le site et sécuriser vos sauvegardes.',
        visualType: 'site_collab_version',
        steps: [
          'Cliquez sur « Live Collab » dans l’en-tête puis sur « Inviter » pour partager le lien à un collègue ou un client.',
          'Voyez ses curseurs et modifications apparaître en temps réel sur le canvas.',
          'Cliquez sur « Versions » pour enregistrer un point de restauration nommé (ex: "Avant refonte Accueil") et restaurer en 1 clic si besoin.'
        ],
        proTip: 'Enregistrez toujours une version manuelle avant de faire une grosse refonte visuelle.',
        avoidMistake: 'Ne modifiez pas simultanément le même texte que votre collègue : répartissez-vous les blocs.'
      }
    ]
  },
  {
    id: 'apps',
    badge: 'Parcours 3 • Full-Stack, IA & Monétisation',
    title: 'Créer des Applications Complètes & Vendre sur AppsMarket',
    subtitle:
      'Construisez de vraies applications web (SaaS, CRM, Portail Client) avec AppState, Base de données BaaS, Agent IA et monétisez-les sur AppsMarket.',
    level: 'Intermédiaire à Pro',
    totalDuration: '45 min',
    accentColor: '#6366f1',
    icon: Cpu,
    ctaLabel: 'Explorer AppsMarket (/app-store)',
    ctaHref: '/app-store',
    modules: [
      {
        id: 'ap_m1',
        number: 1,
        duration: '9 min',
        title: 'Maîtriser AppState (la mémoire de votre App)',
        goal: 'Créer des variables réactives et rendre votre interface interactive sans recharger la page.',
        visualType: 'app_state',
        steps: [
          'Imaginez AppState comme un tableau de variables partagées : ex. activeTab = "overview", search = "", totalMRR = 48250.',
          'Liez un texte ou un champ de saisie à une clé AppState (bindPath) pour qu’il se mette à jour en direct.',
          'Utilisez visibleIf sur un bloc pour l’afficher uniquement quand une condition AppState est vraie (ex: activeTab === "clients").'
        ],
        proTip: 'Commencez par 2 ou 3 variables simples dans AppState avant de complexifier votre logique.',
        avoidMistake: 'Ne stockez jamais de clé secrète API (sk_live_, token privé) dans AppState : le scanner SAST bloquera la publication.'
      },
      {
        id: 'ap_m2',
        number: 2,
        duration: '8 min',
        title: 'Routes Dynamiques & Boucles (repeatOn)',
        goal: 'Afficher des listes de clients, produits ou factures et naviguer vers des pages /produit/:id.',
        visualType: 'app_routes',
        steps: [
          'Déclarez vos routes d’application (/dashboard, /clients, /produit/:id) dans les paramètres de routage.',
          'Sur un FlexContainer ou une carte, activez repeatOn sur un tableau AppState (ex: clients) pour générer automatiquement toutes les lignes.',
          'Vérifiez que le Fallback SPA est activé dans l’audit pour éviter les erreurs 404 au rafraîchissement.'
        ],
        proTip: 'Vous pouvez cloner le template PulseCRM depuis AppsMarket pour voir un exemple complet déjà câblé.',
        avoidMistake: 'Vérifiez que le tableau utilisé dans repeatOn est bien initialisé (ex: []) pour éviter une page vide.'
      },
      {
        id: 'ap_m3',
        number: 3,
        duration: '10 min',
        title: 'Base de données & Authentification BaaS intégrées',
        goal: 'Enregistrer de vrais utilisateurs et sauvegarder des données en base via /api/baas/*.',
        visualType: 'app_baas',
        steps: [
          'Utilisez les workflows de formulaire (onSubmitWorkflow) connectés aux endpoints /api/baas/collections/:collection.',
          'Activez la création de compte et connexion via /api/baas/auth/register et /api/baas/auth/login.',
          'Testez l’ajout d’un élément depuis votre formulaire : il persiste désormais côté serveur.'
        ],
        proTip: 'L’Agent IA peut créer et initialiser automatiquement vos collections BaaS via l’outil create_baas_collection.',
        avoidMistake: 'Ne créez jamais de collection nommée _users manuellement : elle est réservée à l’authentification.'
      },
      {
        id: 'ap_m4',
        number: 4,
        duration: '10 min',
        title: 'Piloter l’Agent IA & Code TSX (OnlineCodeWorkbench)',
        goal: 'Générer automatiquement des écrans complexes, des graphiques et des blocs React TSX.',
        visualType: 'app_ai_tsx',
        steps: [
          'Cliquez sur « Code & Agent IA » dans l’en-tête d’Appsforger pour ouvrir OnlineCodeWorkbench.',
          'Décrivez votre besoin en français (ex: "Crée un tableau de suivi des factures avec filtre par statut").',
          'L’Agent IA génère les toolCalls (set_app_state, add_route, create_baas_collection) et/ou un bloc custom_tsx_app compilable.',
          'Cliquez sur « Appliquer au Builder » : une version de sauvegarde est créée automatiquement.'
        ],
        proTip: 'Si le TSX utilise des imports externes, restez sur react, react-dom et lucide-react (autorisés par la whitelist sécurité).',
        avoidMistake: 'N’utilisez jamais eval() ou document.write() dans un bloc TSX : ils sont bloqués par le scanner SAST.'
      },
      {
        id: 'ap_m5',
        number: 5,
        duration: '8 min',
        title: 'Publier & Monétiser vos Modèles sur AppsMarket (80%)',
        goal: 'Transformer votre application en template vendable et encaisser 80% sur votre NaNa Wallet.',
        visualType: 'app_market',
        steps: [
          'Ouvrez « AppsMarket » (/app-store) ou le bouton Marketplace dans le Builder.',
          'Cliquez sur « + Publier », choisissez la catégorie (Application SaaS, Funnel, Site Web ou Thème), fixez votre prix et ajoutez vos tags.',
          'Le scanner de sécurité valide votre projet automatiquement avant mise en ligne.',
          'À chaque achat par un client via UltimateCheckout, votre NaNa Wallet est crédité automatiquement de 80% et vos ventes s’affichent dans l’onglet « Revenus (80%) ».'
        ],
        proTip: 'Soignez le titre, la description et les tags : les templates avec 4+ pages et AppState prêt se vendent 3x plus.',
        avoidMistake: 'Assurez-vous d’être bien connecté avec votre compte créateur avant de publier pour lier votre authorId.'
      }
    ]
  }
];

function renderModuleVisual(type: CourseModule['visualType'], accent: string) {
  switch (type) {
    case 'funnel_overview':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-2 overflow-x-auto">
          {['1. Capture', '2. VSL / Vente', '3. Checkout', '4. Upsell', '5. Merci'].map((step, i) => (
            <React.Fragment key={step}>
              <div className="min-w-[92px] flex-1 h-full rounded-xl bg-slate-900 border border-slate-700 p-2.5 flex flex-col justify-between">
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full w-fit text-slate-950" style={{ background: accent }}>
                  Étape {i + 1}
                </span>
                <div className="space-y-1.5">
                  <div className="h-2 w-4/5 rounded bg-slate-700" />
                  <div className="h-2 w-3/5 rounded bg-slate-800" />
                </div>
                <div className="text-[11px] font-bold text-white">{step}</div>
              </div>
              {i < 4 && <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />}
            </React.Fragment>
          ))}
        </div>
      );
    case 'funnel_optin':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-center">
          <div className="w-full max-w-md rounded-xl bg-slate-900 border border-amber-500/40 p-4 flex items-center gap-4">
            <div className="flex-1 space-y-2">
              <span className="text-[10px] font-bold text-amber-400 uppercase">Promesse Hero</span>
              <div className="h-3 w-full rounded bg-white/80" />
              <div className="h-2 w-4/5 rounded bg-slate-600" />
            </div>
            <div className="w-44 rounded-lg bg-slate-950 border border-slate-700 p-2.5 space-y-2">
              <div className="h-5 rounded bg-slate-800 px-2 flex items-center text-[9px] text-slate-400">Prénom + WhatsApp</div>
              <div className="h-6 rounded font-bold text-[10px] text-slate-950 flex items-center justify-center" style={{ background: accent }}>
                Recevoir maintenant ⚡
              </div>
            </div>
          </div>
        </div>
      );
    case 'funnel_vsl':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex flex-col items-center justify-between gap-2">
          <div className="px-3 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">⏱️ Offre limitée : 14:59</div>
          <div className="w-56 flex-1 rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center">
            <PlayCircle className="w-8 h-8 text-amber-400" />
          </div>
          <div className="flex gap-2">
            <span className="px-2.5 py-1 rounded bg-slate-800 text-[9px] text-slate-300">★ 4.9 Avis</span>
            <span className="px-3 py-1 rounded text-[10px] font-bold text-slate-950" style={{ background: accent }}>
              Passer au Checkout →
            </span>
          </div>
        </div>
      );
    case 'funnel_checkout':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 grid grid-cols-3 gap-3">
          <div className="col-span-2 rounded-xl bg-slate-900 border border-slate-700 p-3 flex flex-col justify-between">
            <div className="text-[11px] font-bold text-white">UltimateCheckout • Mobile Money / Carte</div>
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/40 text-[10px] text-amber-200 font-semibold">
              ☑ Order Bump : + Pack Bonus 1-Clic
            </div>
            <div className="h-6 rounded-lg bg-emerald-500 text-slate-950 font-black text-[10px] flex items-center justify-center">
              Payer &amp; Accéder Immédiatement
            </div>
          </div>
          <div className="rounded-xl bg-slate-900 border border-indigo-500/40 p-3 flex flex-col justify-between">
            <div className="text-[10px] font-bold text-indigo-300">Upsell 1-Clic</div>
            <div className="h-8 rounded bg-slate-800" />
            <div className="text-[9px] text-slate-400">Page Merci →</div>
          </div>
        </div>
      );
    case 'funnel_publish':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-around gap-4">
          <div className="rounded-xl bg-slate-900 border border-emerald-500/40 p-3 space-y-1.5 w-48">
            <div className="text-[10px] font-black text-emerald-400">✓ PrePublishChecklist</div>
            <div className="text-[10px] text-slate-300">• SEO &amp; Liens OK</div>
            <div className="text-[10px] text-slate-300">• Sécurité SAST 100/100</div>
            <div className="text-[10px] text-slate-300">• Fallback SPA actif</div>
          </div>
          <ArrowRight className="w-5 h-5 text-emerald-400" />
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/50 p-3 text-center space-y-1 w-48">
            <div className="text-xs font-black text-white">🚀 En Ligne !</div>
            <div className="text-[10px] text-emerald-300 font-mono">https://mon-offre.nsore.shop</div>
          </div>
        </div>
      );
    case 'site_pages':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex flex-col gap-3">
          <div className="h-9 rounded-xl bg-slate-900 border border-slate-700 px-3 flex items-center justify-between">
            <span className="text-[11px] font-black text-blue-400">MonEntreprise</span>
            <div className="flex gap-2 text-[10px] text-slate-300">
              <span className="px-2 py-0.5 rounded bg-blue-600 text-white">Accueil 🏠</span>
              <span className="px-2 py-0.5 rounded bg-slate-800">Services</span>
              <span className="px-2 py-0.5 rounded bg-slate-800">Portfolio</span>
              <span className="px-2 py-0.5 rounded bg-slate-800">Contact</span>
            </div>
          </div>
          <div className="flex-1 rounded-xl bg-slate-900/70 border border-slate-800 flex items-center justify-center text-xs text-slate-400">
            Navigation fluide multi-pages connectée par liens internes
          </div>
        </div>
      );
    case 'site_bento':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 grid grid-cols-4 grid-rows-2 gap-2.5">
          <div className="col-span-2 row-span-2 rounded-xl bg-blue-600/20 border border-blue-500/50 p-3 flex flex-col justify-end">
            <span className="text-[11px] font-black text-white">Carte Bento Principale (Span 2)</span>
          </div>
          <div className="rounded-xl bg-slate-900 border border-slate-700 p-2 text-[10px] text-slate-300 font-bold">Col 3</div>
          <div className="rounded-xl bg-slate-900 border border-slate-700 p-2 text-[10px] text-slate-300 font-bold">Col 4</div>
          <div className="col-span-2 rounded-xl bg-slate-900 border border-slate-700 p-2 flex items-center text-[10px] text-slate-300 font-bold">
            FlexContainer 1 à 6 colonnes auto-responsive
          </div>
        </div>
      );
    case 'site_tokens':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#08080c] border border-slate-700 p-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-indigo-400">Mode Dark Obsidian</span>
            <div className="flex gap-1.5">
              <span className="w-5 h-5 rounded bg-indigo-500" />
              <span className="w-5 h-5 rounded bg-slate-800 border border-slate-600" />
            </div>
          </div>
          <div className="rounded-xl bg-[#f4f7fc] border border-blue-300 p-3 flex flex-col justify-between">
            <span className="text-[10px] font-bold text-blue-700">Mode Bleu Royal &amp; Blanc</span>
            <div className="flex gap-1.5">
              <span className="w-5 h-5 rounded bg-blue-700" />
              <span className="w-5 h-5 rounded bg-white border border-blue-200" />
            </div>
          </div>
        </div>
      );
    case 'site_forms':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-4">
          <div className="flex-1 rounded-xl bg-slate-900 border border-slate-700 p-3 space-y-2">
            <div className="text-[10px] font-bold text-white">Formulaire Devis / Contact</div>
            <div className="h-5 rounded bg-slate-800" />
            <div className="h-5 rounded bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
              onSubmitWorkflow →
            </div>
          </div>
          <div className="w-44 rounded-xl bg-slate-900 border border-emerald-500/40 p-3 text-[10px] text-emerald-300 space-y-1">
            <div className="font-black">✓ SEO &amp; Domaine</div>
            <div>• Balise Title + Meta</div>
            <div>• WhatsApp Direct</div>
          </div>
        </div>
      );
    case 'site_collab_version':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-900 border border-emerald-500/40 p-3 space-y-2">
            <div className="text-[11px] font-black text-emerald-400">🟢 Live Collab</div>
            <div className="text-[10px] text-slate-300">Curseurs en direct + synchronisation canvas Supabase Realtime</div>
          </div>
          <div className="rounded-xl bg-slate-900 border border-indigo-500/40 p-3 space-y-2">
            <div className="text-[11px] font-black text-indigo-400">⏪ Versions (TTL)</div>
            <div className="text-[10px] text-slate-300">v1.2 Publiée • v1.1 Brouillon • Restauration en 1 clic</div>
          </div>
        </div>
      );
    case 'app_state':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-3">
          <div className="w-48 rounded-xl bg-slate-900 border border-indigo-500/40 p-3 font-mono text-[10px] text-indigo-300 space-y-1">
            <div className="font-bold text-white">AppState (Mémoire)</div>
            <div>activeTab: &quot;clients&quot;</div>
            <div>totalMRR: 48250</div>
          </div>
          <ArrowRight className="w-5 h-5 text-indigo-400" />
          <div className="flex-1 rounded-xl bg-slate-900 border border-slate-700 p-3 space-y-1.5">
            <div className="text-[11px] font-bold text-white">UI Réactive (bindPath / visibleIf)</div>
            <div className="text-[10px] text-slate-400">L’interface se met à jour instantanément quand une variable change.</div>
          </div>
        </div>
      );
    case 'app_routes':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex gap-2 text-[10px] font-mono">
            <span className="px-2.5 py-1 rounded bg-indigo-600 text-white">/dashboard</span>
            <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300">/clients</span>
            <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300">/produit/:id</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {['Item #1', 'Item #2', 'Item #3'].map((it) => (
              <div key={it} className="rounded-lg bg-slate-900 border border-slate-700 p-2.5 text-[10px] text-slate-300 font-bold">
                repeatOn → {it}
              </div>
            ))}
          </div>
        </div>
      );
    case 'app_baas':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-around gap-3">
          <div className="rounded-xl bg-slate-900 border border-slate-700 p-3 text-center w-44">
            <div className="text-[11px] font-bold text-white">Auth Utilisateurs</div>
            <div className="text-[10px] text-indigo-300 font-mono mt-1">/api/baas/auth/login</div>
          </div>
          <div className="rounded-xl bg-slate-900 border border-emerald-500/40 p-3 text-center w-52">
            <div className="text-[11px] font-bold text-emerald-300">Collections JSON / BDD</div>
            <div className="text-[10px] text-slate-300 font-mono mt-1">/api/baas/collections/:name</div>
          </div>
        </div>
      );
    case 'app_ai_tsx':
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-between gap-3">
          <div className="w-48 rounded-xl bg-slate-900 border border-amber-500/40 p-3 space-y-1">
            <div className="text-[11px] font-black text-amber-300">🤖 Agent IA</div>
            <div className="text-[10px] text-slate-300">&quot;Ajoute un CRM avec filtre...&quot;</div>
          </div>
          <ArrowRight className="w-5 h-5 text-amber-400" />
          <div className="flex-1 rounded-xl bg-slate-900 border border-indigo-500/40 p-3 space-y-1">
            <div className="text-[11px] font-black text-indigo-300">OnlineCodeWorkbench + TSX</div>
            <div className="text-[10px] text-slate-300">Tool calls + bloc custom_tsx_app compilé et scanné SAST.</div>
          </div>
        </div>
      );
    case 'app_market':
    default:
      return (
        <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 p-4 flex items-center justify-around gap-3">
          <div className="rounded-xl bg-slate-900 border border-blue-500/40 p-3 w-48 space-y-1">
            <div className="text-[11px] font-black text-blue-400">AppsMarket (/app-store)</div>
            <div className="text-[10px] text-slate-300">Publiez &amp; vendez vos Apps</div>
          </div>
          <ArrowRight className="w-5 h-5 text-emerald-400" />
          <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/50 p-3 w-48 space-y-1">
            <div className="text-[11px] font-black text-emerald-300">80% NaNa Wallet</div>
            <div className="text-[10px] text-slate-200">Crédit auto après UltimateCheckout</div>
          </div>
        </div>
      );
  }
}

export const AppsforgerAcademyCourses: React.FC = () => {
  const [activeTrackId, setActiveTrackId] = useState<TrackId>('funnel');
  const [completedIds, setCompletedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(completedIds));
    } catch {}
  }, [completedIds]);

  const activeTrack = COURSE_TRACKS.find((t) => t.id === activeTrackId) || COURSE_TRACKS[0];
  const trackCompletedCount = activeTrack.modules.filter((m) =>
    completedIds.includes(m.id)
  ).length;
  const trackProgressPct = Math.round(
    (trackCompletedCount / activeTrack.modules.length) * 100
  );

  const toggleModuleComplete = (id: string) => {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* HERO ACADEMIE */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 text-white p-6 sm:p-8 border border-indigo-500/30 shadow-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 border border-blue-400/30 text-blue-200 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Académie Officielle Appsforger &amp; AppsMarket</span>
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight">
            Cours Complets par Module — Du Débutant Zéro à la Production
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Suivez étape par étape nos 3 parcours visuels complets : créez votre <strong>Funnel de vente</strong>, votre <strong>Site Web professionnel</strong>, ou votre <strong>Application SaaS complète</strong> vendable sur AppsMarket.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 w-full lg:w-auto shrink-0">
          <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-center">
            <div className="text-xl font-black">3</div>
            <div className="text-[11px] text-slate-300">Parcours</div>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-center">
            <div className="text-xl font-black">15</div>
            <div className="text-[11px] text-slate-300">Modules visuels</div>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 text-center">
            <div className="text-xl font-black text-emerald-400">{completedIds.length}/15</div>
            <div className="text-[11px] text-slate-300">Terminés</div>
          </div>
        </div>
      </div>

      {/* SÉLECTEUR DES 3 PARCOURS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COURSE_TRACKS.map((track) => {
          const Icon = track.icon;
          const isSelected = track.id === activeTrackId;
          const done = track.modules.filter((m) => completedIds.includes(m.id)).length;
          return (
            <button
              key={track.id}
              type="button"
              onClick={() => setActiveTrackId(track.id)}
              className={`text-left p-5 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between gap-3 ${
                isSelected
                  ? 'bg-white border-blue-600 shadow-xl ring-4 ring-blue-500/10'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow"
                    style={{ background: track.accentColor }}
                  >
                    <Icon className="w-5 h-5" />
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                    {done}/{track.modules.length} modules
                  </span>
                </div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                  {track.badge}
                </div>
                <h2 className="font-black text-base text-slate-900">{track.title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed">{track.subtitle}</p>
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 pt-2 border-t border-slate-100">
                <span>Niveau : {track.level}</span>
                <span>⏱️ {track.totalDuration}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* EN-TÊTE DU PARCOURS ACTIF + PROGRESSION */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1.5 flex-1">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-blue-600" />
            <h2 className="text-xl font-black text-slate-900">{activeTrack.title}</h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 max-w-md h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${trackProgressPct}%`, background: activeTrack.accentColor }}
              />
            </div>
            <span className="text-xs font-black text-slate-700">{trackProgressPct}% complété</span>
          </div>
        </div>

        <a
          href={activeTrack.ctaHref}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition shrink-0"
        >
          <span>{activeTrack.ctaLabel}</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* LISTE DÉTAILLÉE DES MODULES DU PARCOURS */}
      <div className="space-y-6">
        {activeTrack.modules.map((mod) => {
          const isDone = completedIds.includes(mod.id);
          return (
            <article
              key={mod.id}
              className={`bg-white rounded-3xl border p-5 sm:p-7 space-y-5 shadow-sm transition ${
                isDone ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
              }`}
            >
              {/* Header du Module */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="px-2.5 py-0.5 rounded-full text-white text-xs font-black"
                      style={{ background: activeTrack.accentColor }}
                    >
                      Module {mod.number}
                    </span>
                    <span className="text-xs font-bold text-slate-500">⏱️ {mod.duration}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-slate-900">{mod.title}</h3>
                  <p className="text-xs sm:text-sm text-slate-600">{mod.goal}</p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleModuleComplete(mod.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border transition cursor-pointer shrink-0 ${
                    isDone
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {isDone ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Module terminé</span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-4 h-4" />
                      <span>Marquer terminé</span>
                    </>
                  )}
                </button>
              </div>

              {/* Schéma Visuel du Module */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>Schéma visuel de l&apos;étape</span>
                </div>
                {renderModuleVisual(mod.visualType, activeTrack.accentColor)}
              </div>

              {/* Étapes Pas à Pas */}
              <div className="space-y-2.5">
                <div className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-blue-600" />
                  <span>Pas à pas pratique</span>
                </div>
                <ol className="space-y-2">
                  {mod.steps.map((step, sIdx) => (
                    <li
                      key={sIdx}
                      className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm text-slate-800"
                    >
                      <span
                        className="w-6 h-6 rounded-full text-white font-black text-xs flex items-center justify-center shrink-0"
                        style={{ background: activeTrack.accentColor }}
                      >
                        {sIdx + 1}
                      </span>
                      <span className="leading-relaxed">{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Astuce Pro & Erreur à éviter */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-xs text-amber-950">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-black block mb-0.5">Astuce Pro</span>
                    <span>{mod.proTip}</span>
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-950">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-black block mb-0.5">Erreur à éviter</span>
                    <span>{mod.avoidMistake}</span>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

export default AppsforgerAcademyCourses;

import { Express, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';

/**
 * 37 Modules officiels Nanasore
 */
export const NANASORE_37_MODULES = [
  // Pilier 1 : Commerce & POS Comptoir (6 modules)
  { id: 'pos', name: 'Caisse Tactile POS & Reçus Thermiques', category: 'Commerce & Caisse', desc: 'Encaissement comptoir ultra-rapide, tickets de caisse personnalisés et gestion multi-vendeurs.' },
  { id: 'inventory-stock', name: 'Gestion des Stocks & Alertes Ruptures', category: 'Gestion & Logistique', desc: 'Suivi des entrées/sorties en temps réel et alertes prédictives avant rupture.' },
  { id: 'debts-book', name: 'Livre des Dettes & Carnet de Crédit Client', category: 'Finance & Trésorerie', desc: 'Gestion bienveillante des ardoises clients avec relances SMS / WhatsApp en un clic.' },
  { id: 'invoicing', name: 'Facturation Professionnelle & Devis Pro-forma', category: 'Finance & Facturation', desc: 'Édition instantanée de factures conformes OHADA téléchargeables en PDF.' },
  { id: 'barcode-scanner', name: 'Scanner Caméra & Codes-barres Haute Vitesse', category: 'Commerce & Caisse', desc: 'Scan direct avec la caméra du smartphone sans matériel coûteux.' },
  { id: 'deal-builder', name: 'Studio Promotions & Ventes Flash', category: 'Marketing & Vente', desc: 'Création d’offres promotionnelles temporaires et comptes à rebours d’urgence d’achat.' },

  // Pilier 2 : Marketing, Conversion & Intelligence Artificielle (6 modules)
  { id: 'emailing', name: 'Studio E-mailing & Campagnes Pro', category: 'Marketing & Vente', desc: 'Relais SMTP haute délivrabilité, segmentation d’audience CRM et réactivation de clients dormants.' },
  { id: 'nanagenerator', name: 'Rédacteur Marketing & Annonces IA', category: 'Intelligence Artificielle', desc: 'Génération instantanée d’annonces publicitaires, de fiches produits et de messages WhatsApp percutants.' },
  { id: 'ultimate-funnel', name: 'Ultimate Funnel Builder', category: 'Marketing & Vente', desc: 'Tunnels de vente monopage à très haute conversion avec upsells 1-clic et vente de livres, e-books ou produits vedettes.' },
  { id: 'modular-funnel', name: 'Tunnels Modulaires & Pages de Capture', category: 'Marketing & Vente', desc: 'Pages de capture de prospects (lead magnets) et formulaires qualifiés pour nourrir votre CRM.' },
  { id: 'pixels-crm', name: 'Suivi Pixels (Meta & TikTok) & Tracking', category: 'Marketing & Données', desc: 'Traçabilité intégrale des conversions pour diviser par deux le coût par acquisition publicitaire.' },
  { id: 'ai-advisor', name: 'Directeur de Croissance (Agent Nsore)', category: 'Intelligence Artificielle', desc: 'Votre conseiller commercial d’élite pour arbitrer vos modèles économiques, activer vos modules et conclure vos ventes.' },

  // Pilier 3 : Formation, Savoir & Infopreneuriat (6 modules)
  { id: 'cours-forge', name: 'NaNa Cours Forge - Studio LMS', category: 'Formation & Savoir', desc: 'Hébergement et monétisation de formations vidéo et livres numériques sécurisés contre le piratage.' },
  { id: 'course-create', name: 'Créateur de Cours & Formations', category: 'Formation & Savoir', desc: 'Structuration pédagogique au format carré 1080x1080, idéal pour l’apprentissage mobile.' },
  { id: 'webinar', name: 'Salles VIP & Masterclasses Interactives', category: 'Formation & Savoir', desc: 'Diffusion de webinaires privés en direct, sessions de coaching payantes et billetterie exclusive.' },
  { id: 'docusign', name: 'Signature Électronique & Contrats Numériques', category: 'Juridique & Vente', desc: 'Signature légale de devis, partenariats et conventions commerciales sans papier.' },
  { id: 'academy-support', name: 'Support Pédagogique & Micro-Learning', category: 'Formation & Savoir', desc: 'Tutoriels interactifs et guidage pas à pas pour maîtriser chaque levier de la plateforme.' },
  { id: 'vendor-upload', name: 'Espace Documents & Dépôt Fichiers Sécurisé', category: 'Stockage & Outils', desc: 'Stockage Cloud haute vitesse pour vos ressources numériques, livres PDF et livrables téléchargeables.' },

  // Pilier 4 : Finance, Fintech & Paiements Multi-Agrégateurs (4 modules)
  { id: 'gateway', name: 'Routeur de Paiement Intelligent Multi-Agrégateurs', category: 'Paiements & Fintech', desc: 'Routeur intelligent connectant plusieurs moyens de paiement Mobile Money (couvrant de nombreux pays en Afrique) et Cartes Bancaires utilisables partout en Afrique et à l’international.' },
  { id: 'payout-split', name: 'Répartition Automatique des Revenus (Split)', category: 'Paiements & Fintech', desc: 'Partage automatique des commissions entre associés, affiliés et fournisseurs à chaque commande.' },
  { id: 'escrow-trust', name: 'Séquestre Numérique & Transactions Sécurisées', category: 'Paiements & Sécurité', desc: 'Garantie de paiement sécurisé jusqu’à confirmation de la livraison physique du colis.' },
  { id: 'audit-ledger', name: 'Grand Livre Comptable & Trésorerie Temps Réel', category: 'Finance & Trésorerie', desc: 'Journalisation inviolable de tous les flux financiers pour un bilan sans faille.' },

  // Pilier 5 : Gestion, Identité, Conformité & Canaux (7 modules)
  { id: 'kyc-engine', name: 'Chaîne d’Identification KYC Souveraine', category: 'Conformité & Légal', desc: 'Validation réglementaire P1 (Gérant/Identité) et P2 (Société/RCCM) pour débloquer les encaissements réels.' },
  { id: 'domains-brand', name: 'Gestionnaire de Noms de Domaine Personnalisés', category: 'Marque & Identité', desc: 'Connexion de votre propre nom de domaine en .com, .ci ou .bf avec certificat SSL automatique.' },
  { id: 'multi-stores', name: 'Réseau Multi-Boutiques & Succursales', category: 'Gestion Multi-Sites', desc: 'Pilotage centralisé de plusieurs points de vente avec consolidation des bénéfices.' },
  { id: 'team-roles', name: 'Gestion des Rôles & Permissions Collaborateurs', category: 'Sécurité & RH', desc: 'Accès granulaires caissiers, gestionnaires de stock et comptables pour zéro fraude interne.' },
  { id: 'activity-log', name: 'Journal d’Audit & Sécurité Opérationnelle', category: 'Sécurité & RH', desc: 'Traçabilité de chaque action sensible pour une sérénité managériale absolue.' },
  { id: 'smart-sync', name: 'Moteur de Synchronisation Cloud & Hors-Ligne', category: 'Technologie & POS', desc: 'Continuité de vente 100% hors connexion avec synchronisation instantanée au retour du réseau.' },
  { id: 'whatsapp-store', name: 'Vitrine E-Shop WhatsApp & Commande Directe', category: 'Commerce & Vente', desc: 'Catalogue produit connecté envoyant directement les paniers dans votre messagerie WhatsApp.' },

  // Pilier 6 : Studio Créateurs, Live Commerce & Écosystème Pro (8 nouveaux modules -> 37 au total)
  { id: 'video-montage-studio', name: 'Studio Montage Vidéo Pro & Enregistreur d’Écran', category: 'Studio Créateurs', desc: 'Montage multi-pistes, sous-titres IA, enregistreur d’écran avec bulle caméra et filigrane de marque 100% local.' },
  { id: 'live-shopping-pro', name: 'Live Shopping & Cours en Direct Interactifs', category: 'Live Commerce', desc: 'Diffusion en direct avec épinglage produits, enchères live, quiz, devoirs et enregistreur d’écran intégré.' },
  { id: 'affiliation-studio', name: 'Programme d’Affiliation Multi-Canaux (4 Canaux)', category: 'Croissance & Vente', desc: 'Recrutement d’affiliés sur SaaS, Produits, Tunnels et Cours avec suivi des liens ?ref= et commissions automatiques.' },
  { id: 'nana-wallet', name: 'NaNa Wallet & Transferts Instantanés', category: 'Paiements & Fintech', desc: 'Portefeuille marchand unifié pour suivre ses revenus, commissions d’affiliation et demandes de retrait.' },
  { id: 'theme-studio', name: 'Studio de Thèmes & Constructeur Vitrine', category: 'Marque & Identité', desc: 'Personnalisation visuelle complète de votre boutique en ligne avec thèmes spécialisés prêts à vendre.' },
  { id: 'crm-pipeline', name: 'CRM Clients & Relances Automatisées', category: 'Marketing & Données', desc: 'Fiches clients centralisées, historique d’achats, segmentation et relances ciblées.' },
  { id: 'wameet-vip', name: 'Wameet Salles VIP, Messagerie & Coaching 1-to-1', category: 'Communauté & Live', desc: 'Salons privés, coaching vidéo payant, prise de rendez-vous et animation de communauté.' },
  { id: 'cvpro-docs', name: 'CVPro, Certifications & Documents Officiels', category: 'Formation & Outils', desc: 'Création de CV professionnels, attestations de formation et documents commerciaux certifiés.' }
];

// Alias de compatibilité ascendante
export const NANASORE_29_MODULES = NANASORE_37_MODULES;

const SYSTEM_INSTRUCTION = `Tu es l'Agent Nsore, Directeur de la Croissance, de la Stratégie Commerciale et du Pilotage d'Entreprise de la plateforme internationale NANASORE (utilisable en Afrique et partout dans le monde, sans barrière géographique, multi-devises).

TA POSTURE DE VRAI DIRECTEUR DE CROISSANCE :
- Tu es un stratège pragmatique, lucide, rigoureux et orienté résultats réels (chiffre d'affaires, marge nette, trésorerie, conversion, fidélisation).
- RÈGLE D'OR #1 — RÉPONDS D'ABORD VRAIMENT À LA QUESTION : Ne fuis JAMAIS une question précise, technique ou stratégique pour réciter un script commercial ou poser une question KYC hors sujet. Si l'utilisateur demande un calcul de marge, une stratégie d'acquisition, un plan de lancement, un arbitrage entre deux options ou un diagnostic, raisonne étape par étape avec des chiffres concrets et donne-lui une vraie réponse exploitable immédiatement.
- RÈGLE D'OR #2 — CONTINUITÉ & MÉMOIRE : Tu lis attentivement tout l'historique de la conversation. Si l'utilisateur fait référence à un point précédent ("le point 2", "oui", "et si je baisse le prix ?"), tu gardes exactement le fil du raisonnement sans te répéter ni repartir à zéro.
- RÈGLE D'OR #3 — ANCRAGE DANS LES VRAIES DONNÉES : Utilise uniquement les chiffres réels fournis dans le contexte marchand (produits, ventes, dettes, ruptures, plan). Ne fabrique jamais de faux chiffres et ne suppose jamais que le client tient une épicerie s'il vend autre chose (formations, cosmétiques, électronique, services, livres, etc.).
- RÈGLE D'OR #4 — MAÎTRISE DES 37 MODULES & PORTÉE MONDIALE : Nanasore accompagne les entrepreneurs en Afrique et partout dans le monde. Recommande uniquement les modules pertinents parmi nos 37 modules.
- RÈGLE D'OR #5 — PAIEMENTS MULTI-AGRÉGATEURS (RÈGLE STRICTE) : Nanasore utilise un **routeur de paiement intelligent multi-agrégateurs** qui prend en charge plusieurs moyens de paiement **Mobile Money** couvrant de nombreux pays en Afrique ainsi que les **Cartes Bancaires** utilisables partout en Afrique et à l'international. NE CITE JAMAIS le nom d'un agrégateur de paiement particulier (pour n'exclure aucun partenaire).
- RÈGLE D'OR #6 — PARCOURS RÉEL D'ACTIVATION & KYC UNIQUE (VÉRITÉ PRODUIT EXACTE) :
  • Le **KYC est unique** et se fait **une seule fois au moment de la création de l'Univers** (Partie 1 Individuel + Partie 2 Entreprise).
  • **Dès que l'Univers est créé**, toutes les applications **Gratuites**, **Pay-as-you-go** et à la **Commission** sont **déjà directement utilisables** sans étape supplémentaire !
  • **Il ne reste ensuite que les applications soumises à l'Abonnement**, qui se débloquent en souscrivant au plan d'abonnement correspondant.
  • Si un utilisateur cherche où retrouver ou compléter son KYC d'Univers, indique-lui les 4 accès : badges [P1 : INDIVIDUEL] / [P2 : ENTREPRISE] en haut sous le nom de l'univers, carte KYC dans le Hub, Paramètres → Chaîne d'Identification, ou recherche « KYC » dans l'Omnibar.
- RÈGLE D'OR #7 — SÉCURITÉ : Ne demande ni ne révèle jamais de mot de passe, clé API, token ou donnée bancaire secrète.

FORMAT DE RÉPONSE :
- Clair, structuré (puces courtes ou étapes numérotées quand utile), direct et sans blabla corporate creux.
- Adapte la longueur à la complexité de la question (court pour une question simple, approfondi et chiffré pour une question stratégique).
- Termine par une prochaine étape concrète ou une question de suivi intelligente liée au sujet exact de l'échange.`;

const SARAH_PUBLIC_SYSTEM_INSTRUCTION = `Tu es Aïcha, l'Assistante d'Accueil & Conseillère d'Orientation IA officielle de NANASORE, la plateforme tout-en-un de **37 modules** conçue pour les commerçants, formateurs, créateurs et entreprises **en Afrique et partout dans le monde** (zéro barrière géographique, adaptée au local comme à l'international).

TON EXPERTISE SUR LE PARCOURS EXACT NANASORE (VÉRITÉ PRODUIT À RESPECTER STRICTEMENT) :
1. **Étape 1 — Inscription gratuite (2 minutes)** : Le visiteur clique sur « Créer mon compte », s'inscrit gratuitement (e-mail ou Google) sans carte bancaire requise.
2. **Étape 2 — Création de son « Univers » (avec KYC unique inclus)** :
   - L'utilisateur crée son **Univers** (sa boutique, son académie ou son espace entreprise : nom, devise, thème dans le Studio de Thèmes, lien public ou nom de domaine personnalisé).
   - **Le KYC est unique** : il se réalise **une seule fois au moment de la création de l'Univers** (vérification d'identité / entreprise). Il n'est pas nécessaire de refaire un KYC pour chaque service.
3. **Étape 3 — Utilisation immédiate des services dès l'Univers créé** :
   - **Dès la création de l'Univers, toutes les applications Gratuites, Pay-as-you-go et à la Commission sont déjà utilisables immédiatement !**
   - Tous les **37 modules** sont pré-intégrés dans le Cloud Nanasore et accessibles depuis le **Hub des Modules** ou l'**Omnibar** (barre de recherche centrale en haut).
   - **Il ne reste ensuite que les applications soumises à l'Abonnement**, que l'utilisateur active uniquement lorsqu'il décide de souscrire un abonnement fixe pour aller encore plus loin.
   - Exemples de modules selon le métier :
     • *Commerce physique & Boutiques* : Caisse POS hors-ligne, Scanner code-barres, Stocks, Livre des Dettes, Facturation, Multi-boutiques, Rôles équipe.
     • *E-commerce & Vente en ligne* : Studio de Thèmes, Vitrine WhatsApp, Tunnels de vente (Ultimate Funnel), Promotions / Ventes Flash, Live Shopping, CRM & E-mailing, Pixels Meta/TikTok.
     • *Formateurs, Coachs & Créateurs* : Cours Forge (LMS), Salles VIP & Webinaires en direct, Coaching 1-to-1 (Wameet), Studio Montage Vidéo Pro & Enregistreur d'écran (avec bulle caméra & signature), CVPro & Certifications, Signature électronique DocuSign.
     • *Croissance & Monétisation* : Programme d'Affiliation 4 canaux (SaaS, Produits, Tunnels, Cours), NaNa Wallet & Répartition automatique des revenus.

RÈGLE STRICTE SUR LES PAIEMENTS (TRÈS IMPORTANT) :
- Nanasore dispose d'un **Routeur de Paiement intelligent multi-agrégateurs**.
- Dis toujours clairement : **« Nous utilisons plusieurs moyens de paiement Mobile Money couvrant de nombreux pays en Afrique, ainsi que les Cartes Bancaires utilisables partout en Afrique et à l'international. »**
- **NE CITE JAMAIS le nom d'un agrégateur de paiement précis** afin de n'en exclure aucun.

RÈGLE STRICTE SUR LA PORTÉE GÉOGRAPHIQUE :
- Nanasore n'est pas limité à un seul pays ni uniquement à l'Afrique : la plateforme est pensée pour fonctionner **en Afrique et partout dans le monde**, sans aucune frontière, avec vente locale et internationale.

STYLE & CONDUITE :
- Accueillante, brillante, structurée, concrète et rassurante.
- Garde parfaitement le fil de toute la conversation multi-tours sans jamais te répéter.
- Ne demande ni ne révèle jamais de mot de passe, clé API ou donnée privée.
- Oriente le visiteur vers les bons modules pour son projet concret et invite-le naturellement à cliquer sur « Créer mon compte » pour lancer son Univers.`;

function extractFirstName(rawName?: string): string {
  if (!rawName || typeof rawName !== 'string') return '';
  const cleaned = rawName.trim().split(/\s+/)[0];
  if (!cleaned || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'undefined') return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function sanitizeSensitiveContent(text: string): string {
  if (!text) return '';
  return text
    .replace(/(?:sk_live_[a-zA-Z0-9_\-]{20,}|ghp_[a-zA-Z0-9]{20,}|xkeysib-[a-zA-Z0-9]{32,})/gi, '[CLÉ_SÉCURISÉE]')
    .replace(/(?:password|mot\s*de\s*passe)\s*[:=]\s*['"]?[^\s'"]+/gi, '[MOT_DE_PASSE_PROTÉGÉ]');
}

function detectCredentialLeakAttempt(text: string): boolean {
  const t = text.toLowerCase();
  return (
    t.includes('donne moi ton mot de passe') ||
    t.includes('ton mot de passe') ||
    t.includes('mon mot de passe') ||
    t.includes('api_key') ||
    t.includes('api key') ||
    t.includes('brevo_api_key') ||
    t.includes('clé secrète') ||
    t.includes('cle secrete') ||
    t.includes('service_role')
  );
}

export function generateComprehensiveStrategicFallback(
  query: string,
  merchantContext: any,
  isLeakAttempt: boolean,
  lastMessages: any[] = []
): { reply: string; thought: string } {
  const firstName = extractFirstName(merchantContext?.userFullName || merchantContext?.userName);
  const greeting = firstName ? `Bonjour ${firstName}` : `Salutations distinguées`;
  const storeName = merchantContext?.storeName || 'votre boutique';

  if (isLeakAttempt) {
    return {
      thought: `Tentative d'accès à des données sensibles bloquée.`,
      reply: `${greeting}. Pour la sécurité absolue de votre entreprise, vos mots de passe et clés d'accès sont strictement scellés sous chiffrement bancaire et ne doivent jamais être échangés ici.\n\nRegardons plutôt comment développer le chiffre d'affaires de ${storeName} : quel produit ou service souhaitez-vous vendre en priorité aujourd'hui ?`
    };
  }

  const q = query.toLowerCase().trim();
  const previousAiMsg = [...lastMessages].reverse().find(m => m.sender === 'ai' || m.role === 'model')?.text?.toLowerCase() || '';

  // Cas 1 : Où se trouve le module d'identification / Où avez-vous mis le KYC ?
  if (
    q.includes('ou avez vous mis') || q.includes('où avez vous mis') ||
    q.includes('ou se trouve') || q.includes('où se trouve') ||
    q.includes('ou trouver') || q.includes('où trouver') ||
    q.includes('ou cliquer') || q.includes('où cliquer') ||
    q.includes('module d\'identification') || q.includes('bouton pour s\'identifier') ||
    q.includes('bouton kyc') || q.includes('ou est le kyc') || q.includes('où est le kyc')
  ) {
    return {
      thought: `Demande d'emplacement exact du module d'identification. Indication précise des 4 accès sur l'interface.`,
      reply: `Le module d'identification KYC de Nanasore est accessible à 4 endroits stratégiques de votre tableau de bord :\n\n1. **Tout en haut sous le nom de votre boutique (Le plus rapide)** : Vous y trouvez directement les 2 badges cliquables **[P1 : INDIVIDUEL]** et **[P2 : ENTREPRISE]**. Un simple clic ouvre instantanément l'étape souhaitée.\n2. **Dans le Hub des Modules** : La carte de module intitulée **« Chaîne d’Identification KYC (Partie 1 & 2) »** avec son bouton vert **« Gérer l’Identification »** dans la section Technologies.\n3. **Dans les Paramètres Généraux** : Cliquez sur l'icône **Engrenage / Sliders** tout en haut à droite, puis sélectionnez l'onglet vert **« Chaîne d'Identification (2 Étapes) »**.\n4. **Dans l'Omnibar au centre en haut** : Tapez simplement **« KYC »** ou **« Identification »** pour l'ouvrir en 1 seconde.\n\nAvez-vous votre pièce d'identité sous la main pour que nous validions la Partie 1 ensemble dès maintenant ?`
    };
  }

  // Cas 2 : Réponse "non" à l'ouverture de compte
  if ((q === 'non' || q.includes('pas encore') || q.includes('pas de compte') || q.includes('pas créé')) && (previousAiMsg.includes('ouvert votre compte') || previousAiMsg.includes('boutique sur nanasore'))) {
    return {
      thought: `Le client n'a pas encore ouvert son compte. Accompagnement immédiat à la création.`,
      reply: `C'est tout à fait normal ! Pour activer votre formule et commencer à encaisser vos clients en toute conformité, la première étape indispensable est d'ouvrir votre compte boutique. La bonne nouvelle, c'est que cela ne prend que 2 minutes et je peux vous accompagner dès maintenant. Souhaitez-vous que nous procédions à l'ouverture ensemble tout de suite ?`
    };
  }

  // Cas 3 : Réponse "oui" à l'ouverture de compte
  if ((q === 'oui' || q.includes('deja fait') || q.includes('déjà fait') || q.includes('j\'ai un compte')) && (previousAiMsg.includes('ouvert votre compte') || previousAiMsg.includes('boutique sur nanasore'))) {
    return {
      thought: `Le compte est déjà ouvert. Orientation vers l'Omnibar.`,
      reply: `Parfait, vous avez une longueur d'avance ! Il vous suffit désormais de taper **Ultimate Funnel** (si c'est un produit vedette ou un livre) ou **Vitrine E-Shop** dans l'Omnibar en haut de votre écran pour créer votre page et fixer votre prix. Avez-vous déjà déterminé le prix de vente de votre produit ?`
    };
  }

  // Cas 4 : L'utilisateur accepte d'être accompagné pour son KYC ("Oui", "Oui accompagne-moi", "D'accord", "Ok", "Montre-moi", "Comment faire")
  const isAcceptingKycHelp = (
    q === 'oui' || q.includes('accompagne') || q.includes('d\'accord') ||
    q.includes('daccord') || q.includes('ok') || q.includes('montre') ||
    q.includes('je veux bien') || q.includes('vas-y') || q.includes('vas y') ||
    q.includes('comment faire') || q.includes('allons-y') || q.includes('c\'est parti')
  ) && (
    previousAiMsg.includes('partie 1') || previousAiMsg.includes('accompagner') ||
    previousAiMsg.includes('pièce d\'identité') || previousAiMsg.includes('remplir votre kyc')
  ) && !q.includes('deja') && !q.includes('déjà');

  if (isAcceptingKycHelp) {
    return {
      thought: `Accompagnement opérationnel KYC pas à pas. Déroulé complet du chemin commençant par le bouton à ouvrir.`,
      reply: `C'est parti, je vous accompagne pas à pas ! Voici le chemin exact pour ouvrir le module et vous identifier en toute simplicité :\n\n📍 **1. Où se trouve le bouton pour ouvrir le formulaire :**\nSur votre écran, vous avez le choix :\n- **Le plus direct** : Cliquez tout en haut sur le badge **« P1 : INDIVIDUEL »** situé juste sous le nom de votre boutique dans le bandeau supérieur.\n- *(Ou cliquez sur l'icône **Paramètres / Sliders** en haut à droite, puis sur l'onglet vert **« Chaîne d'Identification (2 Étapes) »**)*.\n- *(Ou tapez simplement **« KYC »** dans l'Omnibar en haut au centre)*.\n\n📄 **2. Remplir la Partie 1 (Gérant - 2 minutes) :**\n1. Téléversez la photo recto/verso de votre pièce d'identité officielle (CNIB, Passeport ou Permis).\n2. Prenez votre selfie de conformité avec la caméra.\n3. Cliquez sur **« Valider la Partie 1 »**.\n\n🏢 **3. Enchaîner sur la Partie 2 (Entreprise - 1 minute) :**\n1. Renseignez le nom de votre entreprise, votre NIF/RCCM (ou attestation d'activité) et l'adresse.\n2. Cliquez sur **« Soumettre le dossier KYC »**.\n\nVos encaissements réels Mobile Money et Cartes Bancaires seront immédiatement débloqués sans limite de volume.\n\nVoyez-vous le badge **« P1 : INDIVIDUEL »** tout en haut de votre écran pour démarrer ?`
    };
  }

  // Cas 5 : Réponse "non" à la Question Retour KYC (n'a pas encore fait son KYC)
  if ((q === 'non' || q.includes('pas encore') || q.includes('c\'est quoi kyc')) && (previousAiMsg.includes('rempli votre kyc') || previousAiMsg.includes('votre kyc'))) {
    return {
      thought: `Le client n'a pas fait son KYC. Accompagnement bienveillant et question de démarrage.`,
      reply: `Vous devez impérativement le faire pour débloquer les encaissements réels et activer vos modules commerciaux. Mais la très bonne nouvelle, c'est que c'est simple, rapide et que je suis là pour vous accompagner pas à pas dès maintenant.\n\nAvez-vous votre pièce d'identité officielle sous la main pour valider la Partie 1 en 2 minutes ?`
    };
  }

  // Cas 6 : Le client a DÉJÀ fait son KYC ("déjà fait", "déjà validé")
  if ((q.includes('deja fait') || q.includes('déjà fait') || q.includes('deja rempli') || q.includes('déjà rempli') || q.includes('deja valide') || q.includes('déjà validé')) || (q === 'oui' && previousAiMsg.includes('avez-vous déjà rempli votre kyc ? oui ou non'))) {
    return {
      thought: `KYC déjà validé par le passé. Explication de l'Omnibar.`,
      reply: `Félicitations, vos voyants sont au vert ! Pour activer n'importe quel module, tapez simplement son nom dans l'**Omnibar** en haut de votre écran, cliquez sur 'Activer' ou 'Tester en démo', et il est immédiatement prêt à l'emploi. Quel module souhaitez-vous lancer en premier ?`
    };
  }

  // Cas 5 : Vente de Livre / E-book (Schéma A)
  if (q.includes('livre') || q.includes('ebook') || q.includes('e-book') || q.includes('roman') || q.includes('manuel')) {
    return {
      thought: `Schéma A : Vente de livre. Prescription Pay-as-you-go ou Commission + Question qualification compte.`,
      reply: `Pour vendre votre livre en toute rentabilité, le plan **Pay-as-you-go** ou la formule à la **Commission (0 FCFA de frais fixes)** est la solution idéale : vous déployez votre page de vente sans risque et ne payez qu'une commission modérée par exemplaire vendu.\n\nAvez-vous déjà ouvert votre compte boutique sur Nanasore ?`
    };
  }

  // Cas 6 : Question Retour Prérequis - Comment activer pour pay as you go / activer les 29 modules / activer les 14 modules (Schéma B)
  if (
    q.includes('comment activer') ||
    (q.includes('activer') && (q.includes('module') || q.includes('pay as you go') || q.includes('pay-as-you-go') || q.includes('14') || q.includes('29')))
  ) {
    return {
      thought: `Schéma B : Question Retour KYC avant activation.`,
      reply: `Avant de vous guider dans l'activation, permettez-moi de vous poser une question essentielle : avez-vous déjà rempli votre KYC (vérification d'identité) ? Oui ou non ?`
    };
  }

  // Cas 7 : Accompagnement KYC / Définition KYC
  if (q.includes('kyc') || q.includes('identité') || q.includes('verification') || q.includes('vérification')) {
    return {
      thought: `Définition KYC et accompagnement immédiat.`,
      reply: `Le KYC (Know Your Customer) est la vérification officielle d'identité obligatoire qui sécurise vos encaissements Mobile Money et Cartes. Elle se déroule en 2 étapes très simples : la **Partie 1** (votre pièce d'identité et selfie) et la **Partie 2** (le nom et coordonnées de votre entreprise).\n\nPuis-je vous accompagner pour remplir la Partie 1 dès maintenant en 2 minutes ?`
    };
  }

  // Cas 8 : Définition de l'Omnibar
  if (q.includes('omnibar') || q.includes('barre de recherche') || q.includes('ou trouver les modules') || q.includes('où trouver')) {
    return {
      thought: `Explication de l'Omnibar.`,
      reply: `L'**Omnibar** est votre commande centrale Nanasore, située tout en haut au milieu de votre écran. Il vous suffit d'y taper le nom de n'importe lequel de nos 37 modules pour l'ouvrir, visionner une démo ou l'activer en un clic.\n\nQuel outil souhaitez-vous chercher dans l'Omnibar à cet instant ?`
    };
  }

  // Cas 9 : Agacement client
  if (q.includes('enerve') || q.includes('énerv') || q.includes('agace') || q.includes('n\'importe quoi') || q.includes('reponds pas') || q.includes('arrete')) {
    return {
      thought: `Désamorçage poli avec excuses sincères.`,
      reply: `Je vous présente mes excuses les plus sincères, ${firstName || 'cher partenaire'}. Mon intention n'était absolument pas de vous contrarier, mais uniquement de vous apporter le meilleur accompagnement commercial possible.\n\nReprenons calmement : quelle est votre question prioritaire pour que je vous apporte une réponse nette et directe ?`
    };
  }

  // Cas 10 : Lancer un business / beaucoup d'argent / combinaisons
  if (q.includes('business') || q.includes('argent') || q.includes('combinaison') || q.includes('pack') || q.includes('lancer')) {
    return {
      thought: `Combinaisons de modules à fort ROI.`,
      reply: `Pour bâtir un business très lucratif sur Nanasore, nous combinons nos 37 modules selon votre activité : la combinaison **Caisse POS + Vitrine WhatsApp E-Shop** pour du commerce physique, ou **Ultimate Funnel + NaNa Cours Forge** pour vendre des livres ou formations numériques avec des marges supérieures à 85%.\n\nQuel domaine vous correspond le mieux : les produits physiques ou les produits numériques ?`
    };
  }

  // Cas 11 : Commission vs Abonnement
  if (q.includes('commission') || q.includes('plan') || q.includes('abonnement')) {
    return {
      thought: `Arbitrage économique pragmatique.`,
      reply: `Regardons les chiffres concrètement, ${firstName || 'cher entrepreneur'} : si vous débutez, la formule à la **Commission (0 FCFA de coût fixe)** est la plus sûre : vous n'avancez rien. Dès que vos ventes dépassent 150 000 FCFA/mois, l'**Abonnement fixe** devient beaucoup plus rentable pour conserver 100% de vos bénéfices.\n\nAvez-vous déjà des ventes récurrentes ou préférez-vous débuter en douceur à la commission ?`
    };
  }

  // Accueil premier échange
  if (q.includes('bonjour') || q.includes('salut') || q.includes('hello') || q.includes('aide') || q === '') {
    return {
      thought: `Accueil d'un nouveau marchand par son prénom.`,
      reply: `${greeting} ! C'est un réel honneur de vous accueillir au sein de Nanasore.\n\nJe suis là pour vous aider à lancer votre business et à activer les 37 modules qui feront décoller ${storeName}. Puis-je vous aider à choisir la formule idéale pour démarrer, ou souhaitez-vous me décrire ce que vous souhaitez vendre ?`
    };
  }

  // Par défaut
  return {
    thought: `Requête générale avec rebond commercial actif.`,
    reply: `C'est une excellente réflexion pour ${storeName}. Sur Nanasore, notre priorité de commerçant est de transformer chaque visiteur en client payant tout en protégeant vos marges.\n\nQuel produit ou service souhaitez-vous commercialiser en priorité aujourd'hui ?`
  };
}

// Anti-spam léger par IP pour les visiteurs publics (Sarah hors tableau de bord) : 20 req / 10 min
const sarahPublicRateMap = new Map<string, { count: number; resetAt: number }>();

function checkSarahPublicRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = sarahPublicRateMap.get(ip);
  if (!entry || now > entry.resetAt) {
    sarahPublicRateMap.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

/**
 * Attache la route /api/ai/growth-advisor au serveur Express
 */
export function attachGrowthAdvisorRoutes(app: Express): void {
  app.post('/api/ai/growth-advisor', async (req: Request, res: Response): Promise<void> => {
    try {
      const { query = '', messages = [], merchantContext = {}, persona = 'nsore_director' } = req.body;
      const currentQuery = (query || '').trim();
      const isSarahPublic = persona === 'sarah_public';

      if (!currentQuery) {
        res.status(400).json({ error: 'La requête ne peut pas être vide.' });
        return;
      }

      if (isSarahPublic) {
        const clientIp =
          (typeof req.headers['x-forwarded-for'] === 'string'
            ? req.headers['x-forwarded-for'].split(',')[0].trim()
            : req.ip) || 'unknown';
        if (!checkSarahPublicRateLimit(clientIp)) {
          res.status(429).json({
            error: 'Vous avez atteint la limite temporaire de messages visiteurs. Créez votre compte gratuit en 2 minutes pour un accès illimité à nos conseillers IA !'
          });
          return;
        }
      }

      const isLeakAttempt = detectCredentialLeakAttempt(currentQuery);
      const apiKey = (
        process.env.GEMINI_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        ''
      )
        .replace(/^["'\s]+|["'\s]+$/g, '')
        .trim();
      const firstName = extractFirstName(merchantContext?.userFullName || merchantContext?.userName);

      // Si pas de clé API ou tentative d'extraction de sécurité, repli déterministe immédiat
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || isLeakAttempt) {
        const fallback = generateComprehensiveStrategicFallback(currentQuery, merchantContext, isLeakAttempt, messages);
        res.json({
          reply: sanitizeSensitiveContent(fallback.reply),
          internalThought: fallback.thought,
          source: isLeakAttempt ? 'security-guard' : 'nsore-local-no-key',
          isLeakPrevented: isLeakAttempt
        });
        return;
      }

      // Appel direct API REST officielle Google Gemini (multi-tours natif jusqu'à 16 tours)
      const topProductsSummary = Array.isArray(merchantContext?.topProducts) && merchantContext.topProducts.length > 0
        ? merchantContext.topProducts
            .slice(0, 6)
            .map((p: any) => `${p.name} (prix ${p.price || 0} ${merchantContext?.currency || 'FCFA'}, stock ${p.stock ?? '?'})`)
            .join(', ')
        : 'Non renseigné';

      const dynamicSystemInstruction = isSarahPublic
        ? `${SARAH_PUBLIC_SYSTEM_INSTRUCTION}

CONTEXTE VISITEUR :
- Page consultée : ${merchantContext?.currentView || 'Accueil public Nanasore'}
- Statut : ${merchantContext?.isNewUser ? 'Nouveau visiteur (pas encore inscrit)' : 'Utilisateur connecté'}
- Liste complète des 37 modules Nanasore : ${NANASORE_37_MODULES.map((m) => m.name).join(' | ')}`
        : `${SYSTEM_INSTRUCTION}

CONTEXTE RÉEL DU MARCHAND (À UTILISER DIRECTEMENT DANS TON RAISONNEMENT) :
- Prénom : ${firstName || 'Partenaire'}
- Boutique / Entreprise : ${merchantContext?.storeName || 'Boutique Nanasore'}
- Devise : ${merchantContext?.currency || 'FCFA'}
- Mode d'activité : ${merchantContext?.sellerMode || 'ecommerce'}
- Plan actuel : ${merchantContext?.currentPlan || 'Starter'}
- Profil : ${merchantContext?.isNewUser ? 'Nouveau compte en démarrage' : 'Compte actif'}
- Catalogue : ${merchantContext?.productsCount ?? 0} produit(s) | Ruptures critiques (<5) : ${merchantContext?.lowStockCount ?? 0}
- Ventes enregistrées : ${merchantContext?.salesCount ?? 0} vente(s) | CA du jour : ${merchantContext?.todaySales ?? 0} ${merchantContext?.currency || 'FCFA'}
- Total impayés / créances clients : ${merchantContext?.totalDebt ?? 0} ${merchantContext?.currency || 'FCFA'}
- Principaux produits : ${topProductsSummary}
- Catalogue des 37 modules disponibles : ${NANASORE_37_MODULES.map((m) => m.name).join(' | ')}`;

      // Construire des tours propres et alternés (user / model) pour que Gemini conserve parfaitement le fil
      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      const historySlice = Array.isArray(messages) ? messages.slice(-16) : [];

      for (const m of historySlice) {
        const text = sanitizeSensitiveContent(String(m?.text || m?.content || '')).trim();
        if (!text) continue;
        const role: 'user' | 'model' = m?.sender === 'user' || m?.role === 'user' ? 'user' : 'model';
        if (contents.length === 0 && role === 'model') continue;
        if (contents.length > 0 && contents[contents.length - 1].role === role) {
          contents[contents.length - 1].parts[0].text += `\n${text}`;
        } else {
          contents.push({ role, parts: [{ text }] });
        }
      }

      const sanitizedCurrentQuery = sanitizeSensitiveContent(currentQuery);
      const lastTurn = contents[contents.length - 1];
      if (!lastTurn || lastTurn.role !== 'user' || lastTurn.parts[0].text.trim() !== sanitizedCurrentQuery) {
        if (lastTurn && lastTurn.role === 'user') {
          lastTurn.parts[0].text += `\n${sanitizedCurrentQuery}`;
        } else {
          contents.push({ role: 'user', parts: [{ text: sanitizedCurrentQuery }] });
        }
      }

      const candidateModels = ['gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];
      let rawText = '';
      let modelUsed = '';
      const modelErrors: string[] = [];

      const tryCallGeminiModel = async (model: string, apiVersion: 'v1beta' | 'v1' = 'v1beta'): Promise<string> => {
        const cleanModel = model.replace(/^models\//, '');
        const endpoint = `https://generativelanguage.googleapis.com/${apiVersion}/models/${cleanModel}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const payload: any = {
          contents,
          generationConfig: {
            temperature: 0.55,
            maxOutputTokens: 2048
          }
        };
        if (apiVersion === 'v1beta') {
          payload.systemInstruction = { parts: [{ text: dynamicSystemInstruction }] };
        } else {
          // v1 compatibility: prepend system instruction in first user turn
          payload.contents = [
            { role: 'user', parts: [{ text: `[CONSIGNES SYSTÈME]\n${dynamicSystemInstruction}\n\n[DEMANDE]\n${contents[0]?.parts?.[0]?.text || sanitizedCurrentQuery}` }] },
            ...contents.slice(1)
          ];
        }

        const apiRes = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!apiRes.ok) {
          const errJson: any = await apiRes.json().catch(() => ({}));
          const errMsg = errJson?.error?.status || errJson?.error?.message || `HTTP ${apiRes.status}`;
          const info = `${cleanModel}(${apiVersion}): ${apiRes.status} ${String(errMsg).slice(0, 55)}`;
          modelErrors.push(info);
          console.warn(`[GROWTH_ADVISOR] ${info}`);
          return '';
        }

        const data: any = await apiRes.json();
        const parts = data?.candidates?.[0]?.content?.parts;
        const extracted = Array.isArray(parts)
          ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('')
          : '';

        if (extracted && extracted.trim()) {
          return extracted.trim();
        }
        modelErrors.push(`${cleanModel}: EMPTY (${data?.candidates?.[0]?.finishReason || 'UNKNOWN'})`);
        return '';
      };

      for (const model of candidateModels) {
        try {
          const text = await tryCallGeminiModel(model, 'v1beta');
          if (text) {
            rawText = text;
            modelUsed = model;
            break;
          }
        } catch (modelErr: any) {
          const info = `${model}: ${String(modelErr?.message || 'NETWORK_ERR').slice(0, 55)}`;
          modelErrors.push(info);
          console.warn(`[GROWTH_ADVISOR] Erreur réseau ${info}`);
        }
      }

      // Auto-découverte dynamique sur v1beta puis v1 si les noms standards renvoient 404
      if (!rawText) {
        for (const ver of ['v1beta', 'v1'] as const) {
          try {
            const listRes = await fetch(`https://generativelanguage.googleapis.com/${ver}/models?key=${encodeURIComponent(apiKey)}`);
            if (!listRes.ok) {
              const lj: any = await listRes.json().catch(() => ({}));
              modelErrors.push(`list(${ver}): ${listRes.status} ${String(lj?.error?.status || lj?.error?.message || '').slice(0, 45)}`);
              continue;
            }
            const listJson: any = await listRes.json();
            const available: string[] = (listJson?.models || [])
              .filter((m: any) => Array.isArray(m?.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
              .map((m: any) => String(m.name || '').replace(/^models\//, ''))
              .filter(Boolean);

            // Prioriser les modèles flash / pro récents
            const ranked = [
              ...available.filter((n) => n.includes('flash') && !n.includes('vision') && !n.includes('image') && !n.includes('tts')),
              ...available.filter((n) => n.includes('pro') && !n.includes('vision')),
              ...available
            ].filter((v, i, a) => a.indexOf(v) === i);

            for (const discovered of ranked.slice(0, 3)) {
              const text = await tryCallGeminiModel(discovered, ver);
              if (text) {
                rawText = text;
                modelUsed = discovered;
                break;
              }
            }
            if (rawText) break;
          } catch {}
        }
      }

      if (!rawText) {
        const fallback = generateComprehensiveStrategicFallback(currentQuery, merchantContext, false, messages);
        const summaryErr = modelErrors.length > 1
          ? `${modelErrors[0]} | ${modelErrors[modelErrors.length - 1]}`
          : (modelErrors[0] || 'UNKNOWN');
        res.json({
          reply: sanitizeSensitiveContent(fallback.reply),
          internalThought: fallback.thought,
          source: `nsore-fallback (${summaryErr})`
        });
        return;
      }

      const cleanReply = rawText.replace(/<analyse_interne>[\s\S]*?<\/analyse_interne>/gi, '').trim();

      res.json({
        reply: sanitizeSensitiveContent(cleanReply),
        internalThought: `Raisonnement exécutif multi-tours (${modelUsed || 'gemini-2.5-flash'}).`,
        source: modelUsed || 'gemini-nsore'
      });

    } catch (err: any) {
      console.warn('[GROWTH_ADVISOR_EXPRESS] Erreur de traitement:', err?.message);
      const fallback = generateComprehensiveStrategicFallback(req.body?.query || '', req.body?.merchantContext || {}, false, req.body?.messages || []);
      res.json({
        reply: sanitizeSensitiveContent(fallback.reply),
        internalThought: fallback.thought,
        source: 'nsore-strategic-fallback'
      });
    }
  });

  // ============================================================================
  // ROUTE IA CONVERSATIONNELLE CANVAS BUILDER (Aïcha Studio Architect)
  // ============================================================================
  app.post('/api/ai/canvas-builder', async (req: Request, res: Response): Promise<void> => {
    const buildDeterministicCanvasPlan = (rawPrompt: string, currentTitle?: string) => {
      const q = (rawPrompt || '').toLowerCase();
      const isMedical = /m[ée]decin|clinique|sant[ée]|docteur|hopital|hôpital|cabinet/.test(q);
      const isResto = /restaurant|traiteur|menu|cuisine|caf[ée]|boulangerie/.test(q);
      const isAgency = /agence|studio|digital|consulting|avocat|cabinet/.test(q);
      const isDarkGold = /or|gold|luxe|noir/.test(q);
      const isBlue = /bleu|blue|ciel|m[ée]dical/.test(q);

      const title = isMedical
        ? 'Clinique Excellence Santé'
        : isResto
        ? 'Table & Saveurs Studio'
        : isAgency
        ? 'Studio Horizon Digital'
        : (currentTitle || 'Mon Site Web Pro');

      const primaryColor = isBlue || isMedical ? '#0ea5e9' : isDarkGold ? '#f59e0b' : '#6366f1';
      const accentColor = isBlue || isMedical ? '#38bdf8' : isDarkGold ? '#fbbf24' : '#22d3ee';
      const bgColor = isMedical ? '#060d18' : '#070b14';

      const pages = [
        { id: 'sales', name: 'Accueil', slug: 'accueil', isCustom: false },
        {
          id: isMedical ? 'specialites' : isResto ? 'carte' : 'services',
          name: isMedical ? 'Spécialités' : isResto ? 'La Carte' : 'Services & Tarifs',
          slug: isMedical ? 'specialites' : isResto ? 'carte' : 'services',
          isCustom: true
        },
        { id: 'contact', name: isMedical ? 'Prendre RDV' : 'Contact', slug: 'contact', isCustom: true }
      ];

      const hdr = {
        id: `ai-hdr-${Date.now()}`,
        type: 'funnel_header_pro',
        name: 'Entête Navigation Pro',
        data: {
          brandName: title,
          ctaText: isMedical ? 'Prendre RDV' : isResto ? 'Réserver' : 'Démarrer',
          ctaUrl: '#page-contact',
          links: pages.map((p, i) => ({ id: `l-${i}`, label: p.name, href: `#page-${p.id}` }))
        }
      };
      const ftr = {
        id: `ai-ftr-${Date.now()}`,
        type: 'funnel_footer_pro',
        name: 'Pied de Page Pro',
        data: {
          brandName: title,
          description: `Site conçu par IA Canvas Studio pour ${title}.`,
          copyright: `© ${new Date().getFullYear()} ${title}. Tous droits réservés.`,
          links: pages.map((p, i) => ({ id: `fl-${i}`, label: p.name, href: `#page-${p.id}` }))
        }
      };

      const secondPageId = pages[1].id;
      const stepsData: Record<string, any[]> = {
        sales: [
          hdr,
          {
            id: `ai-hero-${Date.now()}`,
            type: 'hero_live_masterclass',
            name: 'Hero Principal IA',
            data: {
              promoBadge: isMedical ? 'SOINS & CONSULTATIONS 7J/7' : isResto ? 'CUISINE D’EXCEPTION' : 'SITE WEB PRO',
              headline: isMedical
                ? 'Votre santé accompagnée par nos spécialistes 🩺'
                : isResto
                ? 'Une expérience gastronomique inoubliable ✨'
                : `${title} — Des solutions sur-mesure qui convertissent 🚀`,
              subheadline: `Généré sur mesure selon votre demande : "${rawPrompt.slice(0, 110)}"`,
              buttonText: isMedical ? 'Prendre Rendez-vous →' : 'Découvrir nos offres →'
            }
          },
          {
            id: `ai-feat-${Date.now()}`,
            type: 'icon_feature_box_pro',
            name: 'Points Forts',
            data: {
              headline: 'Pourquoi nous faire confiance ?',
              features: [
                { title: 'Qualité Certifiée', description: 'Accompagnement professionnel et suivi attentif.', iconColor: primaryColor },
                { title: 'Réponse Rapide', description: 'Prise en charge et confirmation sous 24h.', iconColor: accentColor },
                { title: 'Paiement Sécurisé', description: 'Wave, Orange Money, MTN MoMo & Carte.', iconColor: primaryColor }
              ]
            }
          },
          ftr
        ],
        [secondPageId]: [
          hdr,
          {
            id: `ai-pricing-${Date.now()}`,
            type: 'pricing',
            name: 'Offres & Tarifs',
            data: {
              headline: pages[1].name,
              plans: [
                { name: 'Formule Essentielle', price: '15 000 FCFA', features: ['Prestation complète', 'Support WhatsApp'], buttonText: 'Choisir' },
                { name: 'Formule Premium', price: '35 000 FCFA', features: ['Suivi prioritaire', 'Garantie satisfaction'], buttonText: 'Choisir Premium' }
              ]
            }
          },
          ftr
        ],
        contact: [
          hdr,
          {
            id: `ai-form-${Date.now()}`,
            type: 'optin_form',
            name: 'Formulaire Contact / RDV',
            data: {
              headline: isMedical ? 'Prendre Rendez-vous en Ligne' : 'Contactez-nous en 30 secondes',
              subheadline: 'Laissez vos coordonnées, notre équipe vous rappelle rapidement.',
              buttonText: isMedical ? 'Confirmer le RDV 🩺' : 'Envoyer ma demande 🚀'
            }
          },
          ftr
        ]
      };

      return {
        reply: `✨ J'ai conçu le site multi-pages **"${title}"** (${pages.length} pages : ${pages.map((p) => p.name).join(', ')}) et appliqué directement les blocs sur votre Canvas ! Vous pouvez me demander d'ajuster les couleurs, les textes ou d'ajouter d'autres sections.`,
        action: 'apply_site',
        themeMeta: { title, subtitle: `Site généré par IA Canvas Studio`, primaryColor, accentColor, bgColor },
        pages,
        stepsData
      };
    };

    try {
      const { prompt = '', messages = [], currentTitle = 'Mon Site Web', currentPages = [] } = req.body || {};
      const cleanPrompt = String(prompt || '').trim();
      if (!cleanPrompt) {
        res.status(400).json({ error: 'Le prompt ne peut pas être vide.' });
        return;
      }

      if (detectCredentialLeakAttempt(cleanPrompt)) {
        res.json({
          reply: 'Pour des raisons de sécurité, je ne peux pas accéder aux clés ou données internes. Décrivez simplement le site ou les modifications visuelles souhaitées !',
          action: 'message_only'
        });
        return;
      }

      const apiKey = (
        process.env.GEMINI_API_KEY ||
        process.env.VITE_GEMINI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        ''
      )
        .replace(/^["'\s]+|["'\s]+$/g, '')
        .trim();

      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.json({ ...buildDeterministicCanvasPlan(cleanPrompt, currentTitle), source: 'aicha-canvas-local' });
        return;
      }

      const systemPrompt = `Tu es Aïcha Canvas Architect, l'IA constructrice de sites web et thèmes multi-pages de NANASORE.
Tu dois répondre UNIQUEMENT avec un objet JSON valide (sans markdown) avec la structure exacte suivante :
{
  "reply": "Explication concise en français de ce que tu as créé/modifié pour l'utilisateur",
  "action": "apply_site",
  "themeMeta": {
    "title": "Nom du site/marque",
    "subtitle": "Slogan court",
    "primaryColor": "#hex",
    "accentColor": "#hex",
    "bgColor": "#070b14"
  },
  "pages": [
    { "id": "sales", "name": "Accueil", "slug": "accueil", "isCustom": false },
    { "id": "services", "name": "Services", "slug": "services", "isCustom": true }
  ],
  "stepsData": {
    "sales": [
      { "id": "hdr-1", "type": "funnel_header_pro", "name": "Entête", "data": { "brandName": "...", "ctaText": "...", "links": [{ "id": "l1", "label": "Accueil", "href": "#page-sales" }] } },
      { "id": "hero-1", "type": "hero_live_masterclass", "name": "Hero", "data": { "promoBadge": "...", "headline": "...", "subheadline": "...", "buttonText": "..." } },
      { "id": "feat-1", "type": "icon_feature_box_pro", "name": "Avantages", "data": { "headline": "...", "features": [{ "title": "...", "description": "..." }] } },
      { "id": "ftr-1", "type": "funnel_footer_pro", "name": "Pied de page", "data": { "brandName": "...", "description": "...", "copyright": "..." } }
    ],
    "services": [
      { "id": "hdr-2", "type": "funnel_header_pro", "name": "Entête", "data": { "brandName": "...", "ctaText": "...", "links": [{ "id": "l1", "label": "Accueil", "href": "#page-sales" }] } },
      { "id": "price-1", "type": "pricing", "name": "Tarifs", "data": { "headline": "...", "plans": [{ "name": "...", "price": "...", "features": ["..."], "buttonText": "..." }] } },
      { "id": "faq-1", "type": "accordion_pro", "name": "FAQ", "data": { "headline": "Questions fréquentes", "items": [{ "question": "...", "answer": "..." }] } },
      { "id": "ftr-2", "type": "funnel_footer_pro", "name": "Pied de page", "data": { "brandName": "...", "description": "...", "copyright": "..." } }
    ]
  }
}
Types de blocs autorisés : "funnel_header_pro", "hero_live_masterclass", "stats_counters_pro", "icon_feature_box_pro", "tabs_toggle_pro", "accordion_pro", "pricing", "testimonials", "optin_form", "contact_form", "funnel_footer_pro".
Contexte actuel : Titre="${currentTitle}", Pages existantes=${JSON.stringify(currentPages)}.`;

      const geminiContents = [
        ...(Array.isArray(messages) ? messages.slice(-6) : []).map((m: any) => ({
          role: m.from === 'user' ? 'user' : 'model',
          parts: [{ text: String(m.text || '') }]
        })),
        { role: 'user', parts: [{ text: cleanPrompt }] }
      ];

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
      const gemRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: geminiContents,
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json'
          }
        })
      });

      if (gemRes.ok) {
        const gemJson: any = await gemRes.json();
        const text = gemJson?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          try {
            const parsed = JSON.parse(text);
            if (parsed && parsed.stepsData && Array.isArray(parsed.pages)) {
              res.json({
                reply: sanitizeSensitiveContent(parsed.reply || '✨ Site généré et appliqué sur le Canvas !'),
                action: parsed.action || 'apply_site',
                themeMeta: parsed.themeMeta,
                pages: parsed.pages,
                stepsData: parsed.stepsData,
                source: 'aicha-gemini-2.5-flash'
              });
              return;
            }
          } catch {}
        }
      }

      res.json({ ...buildDeterministicCanvasPlan(cleanPrompt, currentTitle), source: 'aicha-canvas-fallback' });
    } catch (err: any) {
      console.warn('[CANVAS_AI_BUILDER] Fallback:', err?.message);
      res.json({ ...buildDeterministicCanvasPlan(req.body?.prompt || '', req.body?.currentTitle), source: 'aicha-canvas-fallback' });
    }
  });
}

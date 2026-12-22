export type DiagnosticCategoryType = "cosmetic" | "course" | "digital" | "custom";

export type OptionCompatibilityFlag = "optimal" | "caution" | "incompatible";

export type DiagnosticVerdictLevel =
  | "highly_compatible"
  | "compatible_with_caution"
  | "not_recommended";

export interface DiagnosticOption {
  id: string;
  label: string;
  sublabel?: string;
  scoreDelta: number; // ex : +15, 0, -25
  flag: OptionCompatibilityFlag;
}

export interface DiagnosticQuestion {
  id: string;
  question: string;
  helperText?: string;
  options: DiagnosticOption[];
}

export interface AlternativeProductInfo {
  id: string;
  name: string;
  imageUrl?: string;
  price?: number;
}

export interface ProductDiagnosticConfig {
  id?: string;
  productId: string;
  enabled: boolean;
  categoryType: DiagnosticCategoryType;
  headline: string;
  subheadline: string;
  questions: DiagnosticQuestion[];
  highMatchTitle: string;
  highMatchAdvice: string;
  cautionMatchTitle: string;
  cautionMatchAdvice: string;
  lowMatchTitle: string;
  lowMatchAdvice: string;
  alternativeProduct?: AlternativeProductInfo | null;
}

export interface DiagnosticSelectedAnswer {
  questionId: string;
  optionId: string;
  optionLabel?: string;
}

export interface DiagnosticEvaluationResult {
  submissionId: string;
  verdict: DiagnosticVerdictLevel;
  score: number;
  title: string;
  summary: string;
  selectedLabels: string[];
  alternativeProduct?: AlternativeProductInfo | null;
}

export interface DiagnosticProductContext {
  id: string;
  name: string;
  imageUrl: string;
  price: number;
  currency?: string;
  merchantName?: string;
}

export const DIAGNOSTIC_TEMPLATES: Record<
  Exclude<DiagnosticCategoryType, "custom">,
  Omit<ProductDiagnosticConfig, "id" | "productId">
> = {
  cosmetic: {
    enabled: true,
    categoryType: "cosmetic",
    headline: "Testez la compatibilité avec votre peau en 20 secondes",
    subheadline: "Répondez à 3 questions rapides pour vérifier si ce soin répond à votre besoin.",
    questions: [
      {
        id: "q_skin_type",
        question: "Quel est votre type de peau principal ?",
        options: [
          {
            id: "opt_normal_mix",
            label: "Peau normale à mixte",
            sublabel: "Zone T légèrement brillante",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_dry",
            label: "Peau sèche ou terne",
            sublabel: "Tiraillements ou manque d'éclat",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_oily",
            label: "Peau grasse / tendance acnéique",
            sublabel: "Pores dilatés, excès de sébum",
            scoreDelta: 10,
            flag: "optimal",
          },
          {
            id: "opt_hyper_sensitive",
            label: "Peau très réactive ou allergique",
            sublabel: "Rougeurs fréquentes",
            scoreDelta: -5,
            flag: "caution",
          },
        ],
      },
      {
        id: "q_skin_goal",
        question: "Quel résultat recherchez-vous en priorité ?",
        options: [
          {
            id: "opt_glow",
            label: "Unifier le teint et donner de l'éclat",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_spots",
            label: "Atténuer les taches et cicatrices",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_hydrate",
            label: "Hydrater et réparer en profondeur",
            scoreDelta: 10,
            flag: "optimal",
          },
        ],
      },
      {
        id: "q_sun_routine",
        question: "Utilisez-vous une protection solaire en journée ?",
        options: [
          {
            id: "opt_sun_yes",
            label: "Oui, régulièrement",
            scoreDelta: 10,
            flag: "optimal",
          },
          {
            id: "opt_sun_sometimes",
            label: "Parfois / Je compte m'y mettre",
            scoreDelta: 0,
            flag: "caution",
          },
        ],
      },
    ],
    highMatchTitle: "Excellent choix pour votre type de peau",
    highMatchAdvice:
      "La formulation de ce soin cible directement votre objectif sans agresser votre barrière cutanée.",
    cautionMatchTitle: "Compatible avec une petite précaution d'usage",
    cautionMatchAdvice:
      "Ce soin vous convient, mais appliquez-le de préférence le soir et associez une crème hydratante ou solaire le matin.",
    lowMatchTitle: "Nous vous conseillons une formule plus douce",
    lowMatchAdvice:
      "Votre peau demande une formule spécifique plus adaptée pour éviter toute réaction.",
  },
  course: {
    enabled: true,
    categoryType: "course",
    headline: "Cette formation correspond-elle à votre niveau ?",
    subheadline: "3 questions rapides pour vérifier vos prérequis et votre rythme d'apprentissage.",
    questions: [
      {
        id: "q_level",
        question: "Où en êtes-vous actuellement dans ce domaine ?",
        options: [
          {
            id: "opt_beg",
            label: "Débutant complet",
            sublabel: "Je pars de zéro et je veux des bases solides",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_inter",
            label: "Intermédiaire",
            sublabel: "J'ai déjà quelques notions pratiques",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_expert",
            label: "Déjà très expérimenté",
            sublabel: "Je cherche uniquement du conseil sur-mesure",
            scoreDelta: -25,
            flag: "incompatible",
          },
        ],
      },
      {
        id: "q_time",
        question: "Combien de temps pouvez-vous y consacrer par semaine ?",
        options: [
          {
            id: "opt_3h",
            label: "3 à 5 heures par semaine",
            sublabel: "Rythme régulier",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_1h",
            label: "1 à 2 heures le week-end",
            sublabel: "Progression à mon rythme",
            scoreDelta: 10,
            flag: "optimal",
          },
          {
            id: "opt_0h",
            label: "Moins de 30 minutes",
            scoreDelta: -5,
            flag: "caution",
          },
        ],
      },
      {
        id: "q_device",
        question: "Sur quel appareil allez-vous suivre les cours ?",
        options: [
          {
            id: "opt_phone",
            label: "Smartphone Android / iPhone",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_pc",
            label: "Ordinateur portable ou bureau",
            scoreDelta: 15,
            flag: "optimal",
          },
        ],
      },
    ],
    highMatchTitle: "Parcours parfaitement adapté à votre profil",
    highMatchAdvice:
      "Les modules pas-à-pas et les exercices pratiques sont taillés pour votre niveau et votre équipement.",
    cautionMatchTitle: "Compatible avec un rythme adapté",
    cautionMatchAdvice:
      "Vous pouvez suivre cette formation sereinement en avançant module par module chaque week-end.",
    lowMatchTitle: "Un coaching individuel serait plus pertinent",
    lowMatchAdvice:
      "Vu votre niveau déjà avancé, vous gagnerez plus de temps avec un accompagnement personnalisé.",
  },
  digital: {
    enabled: true,
    categoryType: "digital",
    headline: "Vérifiez la compatibilité technique avant téléchargement",
    subheadline: "Assurez-vous que ce fichier ou outil fonctionne directement sur votre matériel.",
    questions: [
      {
        id: "q_os",
        question: "Quel appareil utilisez-vous principalement ?",
        options: [
          {
            id: "opt_win_mac",
            label: "PC Windows ou Mac",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_mobile",
            label: "Smartphone (Android / iOS)",
            scoreDelta: 10,
            flag: "optimal",
          },
          {
            id: "opt_old",
            label: "Ancien téléphone avec peu de stockage libre",
            scoreDelta: -25,
            flag: "incompatible",
          },
        ],
      },
      {
        id: "q_usage",
        question: "Quel est votre usage principal ?",
        options: [
          {
            id: "opt_biz",
            label: "Usage professionnel / Commercial",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_perso",
            label: "Usage personnel / Apprentissage",
            scoreDelta: 15,
            flag: "optimal",
          },
        ],
      },
      {
        id: "q_skill",
        question: "Avez-vous besoin d'un guide de prise en main inclus ?",
        options: [
          {
            id: "opt_guide_yes",
            label: "Oui, j'aime être guidé pas à pas",
            scoreDelta: 15,
            flag: "optimal",
          },
          {
            id: "opt_guide_no",
            label: "Non, je sais déjà l'utiliser",
            scoreDelta: 15,
            flag: "optimal",
          },
        ],
      },
    ],
    highMatchTitle: "Compatible et prêt à l'emploi",
    highMatchAdvice:
      "Ce produit digital est directement utilisable sur votre appareil avec accès immédiat après paiement.",
    cautionMatchTitle: "Compatible sous réserve d'espace libre",
    cautionMatchAdvice:
      "Vérifiez simplement que vous disposez d'au moins 500 Mo libres avant le téléchargement.",
    lowMatchTitle: "Configuration matérielle insuffisante",
    lowMatchAdvice:
      "Votre appareil actuel risque de rencontrer des ralentissements avec ce fichier.",
  },
};

export type SubmissionMode = "text_only" | "file_only" | "text_and_file" | "link_only";

export type AnimationStyle = "none" | "subtle" | "dynamic";

export interface AssignmentThemeConfig {
  presetId: string;
  primaryColor: string;     // Couleur principale (ex: #1E3A8A)
  secondaryColor: string;   // Couleur de degrade (ex: #2563EB)
  accentColor: string;      // Couleur d'accent / titre (ex: #60A5FA)
  backgroundColor: string;  // Fond de page (ex: #F7F8FC)
  cardBgColor: string;      // Fond des cartes (ex: #FFFFFF)
  gradientAngle: number;    // Angle du degrade en degres (ex: 135)
  animationStyle: AnimationStyle;
  enableTitleGradient: boolean;
  enableImageHoverZoom: boolean;
}

export interface AssignmentMediaImage {
  id: string;
  url: string;
  caption?: string;
}

export interface AssignmentResourceFile {
  id: string;
  label: string;
  type: string;
  url: string;
}

export interface AssignmentBlockData {
  id: string;
  title: string;
  subtitle?: string;
  dueDateIso: string;
  maxScore: number;
  submissionMode: SubmissionMode;
  allowLateSubmission: boolean;
  instructionsHtml: string;
  explainerVideoUrl?: string;
  slidesEmbedUrl?: string;
  images: AssignmentMediaImage[];
  resources: AssignmentResourceFile[];
  theme: AssignmentThemeConfig;
}

export interface StudentSubmissionPayload {
  assignmentId: string;
  textResponseHtml: string;
  externalLink?: string;
  attachedFiles: File[];
  submittedAtIso: string;
}

export const ASSIGNMENT_THEME_PRESETS: Record<
  string,
  { name: string; config: AssignmentThemeConfig }
> = {
  royal_blue: {
    name: "Bleu Royal & Blanc Casse",
    config: {
      presetId: "royal_blue",
      primaryColor: "#1E3A8A",
      secondaryColor: "#2563EB",
      accentColor: "#60A5FA",
      backgroundColor: "#F7F8FC",
      cardBgColor: "#FFFFFF",
      gradientAngle: 135,
      animationStyle: "dynamic",
      enableTitleGradient: true,
      enableImageHoverZoom: true,
    },
  },
  emerald_luxe: {
    name: "Emeraude Prestige",
    config: {
      presetId: "emerald_luxe",
      primaryColor: "#065F46",
      secondaryColor: "#10B981",
      accentColor: "#34D399",
      backgroundColor: "#F4FBF8",
      cardBgColor: "#FFFFFF",
      gradientAngle: 135,
      animationStyle: "dynamic",
      enableTitleGradient: true,
      enableImageHoverZoom: true,
    },
  },
  sunset_gold: {
    name: "Or & Ambre",
    config: {
      presetId: "sunset_gold",
      primaryColor: "#9A3412",
      secondaryColor: "#EA580C",
      accentColor: "#F59E0B",
      backgroundColor: "#FDF8F4",
      cardBgColor: "#FFFFFF",
      gradientAngle: 135,
      animationStyle: "dynamic",
      enableTitleGradient: true,
      enableImageHoverZoom: true,
    },
  },
  midnight_violet: {
    name: "Violet Royal",
    config: {
      presetId: "midnight_violet",
      primaryColor: "#4C1D95",
      secondaryColor: "#7C3AED",
      accentColor: "#A78BFA",
      backgroundColor: "#F8F6FE",
      cardBgColor: "#FFFFFF",
      gradientAngle: 135,
      animationStyle: "dynamic",
      enableTitleGradient: true,
      enableImageHoverZoom: true,
    },
  },
};

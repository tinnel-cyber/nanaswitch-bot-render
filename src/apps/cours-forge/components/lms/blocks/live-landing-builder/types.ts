export type LiveChannel =
  | "nana_live"
  | "youtube_live"
  | "jitsi"
  | "zoom"
  | "google_meet"
  | "google_classroom"
  | "coaching_1to1"
  | "multistreaming";

export type LiveStatus = "upcoming" | "live" | "replay";

export type AnimationStyle = "none" | "subtle" | "dynamic";

export interface LiveThemeConfig {
  presetId: string;
  primaryColor: string;     // Couleur principale (ex: #1E40AF)
  secondaryColor: string;   // Couleur de degrade (ex: #2563EB)
  accentColor: string;      // Couleur d'accent / titre (ex: #60A5FA)
  backgroundColor: string;  // Fond de page (ex: #F7F8FC)
  cardBgColor: string;      // Fond des cartes (ex: #FFFFFF)
  gradientAngle: number;    // Angle du degrade en degres (ex: 135)
  animationStyle: AnimationStyle;
  enableTitleGradient: boolean;
  enableImageHoverZoom: boolean;
}

export interface LiveBlockData {
  id: string;
  title: string;
  subtitle: string;
  bannerUrl: string;
  teaserVideoUrl?: string;
  richTextHtml: string;
  channel: LiveChannel;
  status: LiveStatus;
  startDateIso: string;
  durationMinutes: number;
  registeredCount: number;
  maxSeats?: number;
  joinUrl?: string;
  replayUrl?: string;
  theme: LiveThemeConfig;
  speaker: {
    name: string;
    role: string;
    avatarUrl: string;
    bio: string;
  };
  resources?: { id: string; label: string; size: string; url: string }[];
  coachingSlots?: { dateLabel: string; times: string[] }[];
}

export const THEME_PRESETS: Record<string, { name: string; config: LiveThemeConfig }> = {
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

export const CHANNEL_META: Record<LiveChannel, { label: string; accessText: string }> = {
  nana_live: { label: "Nana Live", accessText: "Salle interactive integree" },
  youtube_live: { label: "YouTube Live", accessText: "Lecteur YouTube & Chat integre" },
  jitsi: { label: "Jitsi Meet", accessText: "Visioconference integree" },
  zoom: { label: "Zoom", accessText: "Lien Zoom active avant le debut" },
  google_meet: { label: "Google Meet", accessText: "Lien Google Meet direct" },
  google_classroom: { label: "Google Classroom", accessText: "Session liee a Classroom" },
  coaching_1to1: { label: "Coaching 1-to-1", accessText: "Session privee sur creneau" },
  multistreaming: { label: "Multistreaming", accessText: "Diffusion simultanee multi-reseaux" },
};

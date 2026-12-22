import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Film,
  Upload,
  Download,
  Scissors,
  Type,
  Sliders,
  Music,
  Mic,
  Square,
  Share2,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Play,
  Pause,
  Smartphone,
  Monitor,
  Square as SquareIcon,
  Wand2,
  Volume2,
  AudioWaveform,
  Layers,
  Image as ImageIcon,
  Subtitles,
  Plus,
  Trash2,
  Undo2,
  Redo2,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Hand,
  Camera,
  Circle,
  Settings,
  RefreshCw,
  Paintbrush,
  Eraser,
  MousePointerClick,
  Maximize2,
  Minimize2,
  FolderInput
} from 'lucide-react';
import { encodeVideo, formatBytes, VideoEncodeResult } from '../../../services/videoEncoderService';
import {
  processVoiceWithDsp,
  VOICE_EQ_PRESETS,
  VoiceDspSettings
} from '../../../services/voiceEnhancerService';
import {
  ChromaKeyConfig,
  DEFAULT_CHROMA_CONFIG,
  STUDIO_BACKDROP_PRESETS,
  renderChromaKeyFrame,
  BackdropKeyMode
} from '../../../services/chromaKeyStudioService';
import { fetchLiveApiWithFailover, getApiBaseUrl } from '../../../config/liveStreamConfig';
import {
  SubtitleCue,
  SubtitleTemplateId,
  SUBTITLE_TEXT_TEMPLATES,
  generateTimedSubtitlesFromScript,
  exportSubtitlesToSrt,
  exportSubtitlesToVtt,
  downloadSubtitleFile,
  autoTranscribeBlobToSubtitles
} from '../../../services/subtitleStudioService';
import {
  TimelineClip,
  VisualOverlayLayer,
  getClipOutputDuration,
  getTotalTimelineDuration,
  splitClipAtTime,
  deleteClipFromTimeline,
  duplicateClipInTimeline,
  moveClipInTimeline,
  updateClipInTimeline,
  exportTimelineToVideoBlob,
  detectActiveSpeechSegments,
  autoCutSilencesOnClip
} from '../../../services/videoTimelineService';
import {
  ProScreenRecorderSession,
  captureOneShotScreenPng,
  isScreenCaptureSupported,
  listAvailableMediaDevices,
  triggerDirectDownload,
  drawBrushStrokesOnCanvas,
  drawTouchTrackingOnCanvas,
  type RecorderMode,
  type RecorderQuality,
  type CamBubbleConfig,
  type RecordedMediaResult,
  type BrushStroke,
  type TouchIndicator
} from '../../../services/screenRecorderService';
import {
  isNativePhoneRecorderReady,
  startNativePhoneScreenRecording,
  stopNativePhoneScreenRecording,
  detectMobileOs,
  isMobileViewportOrTouch
} from '../../../services/nativeScreenRecorderBridge';
import {
  loadVideoStudioSettings,
  saveVideoStudioSettings,
  resetVideoStudioSettings,
  type VideoStudioSettings,
  type CaptureAngleMode,
  type RecorderFps,
  type RecorderCountdownSec,
  type RecorderOutputFormat,
  type StudioAspectRatio,
  type SubtitleLangCode
} from '../../../services/studioSettingsService';
import { playTapBeep, playValidationBeep, playCancelSound } from '../../../utils/audio';

export interface SocialVideoMontageStudioProps {
  isOpen: boolean;
  onClose: () => void;
  initialVideoUrl?: string;
  initialHeadline?: string;
  storeName?: string;
  whatsappPhone?: string;
  publicLink?: string;
  credits?: number;
  isPaidPlan?: boolean;
  onConsumeCredits?: (amount: number, reason?: string) => Promise<boolean> | boolean | Promise<void> | void;
  onOpenRecharge?: () => void;
}

type SocialFormatId = '9:16' | '1:1' | '16:9';
type ExportResolutionId = '480p' | '720p' | '1080p';
type ExportContainerId = 'mp4' | 'webm';
type StudioPanelTab = 'RECORD' | 'EDIT' | 'SUBTITLES' | 'MOTION' | 'BACKDROP' | 'AUDIO' | 'PARTNERS' | 'PUBLISH' | 'SETTINGS';
type SocialNetworkId = 'tiktok_reels' | 'whatsapp_status' | 'facebook_youtube';
type MotionDesignId =
  | 'classic'
  | 'lower_third_glass'
  | 'promo_flash_neon'
  | 'breaking_ticker'
  | 'luxury_gold'
  | 'social_cta_pill';
type MotionAnimId =
  | 'none'
  | 'slide_up_spring'
  | 'kinetic_pop'
  | 'pulse_glow'
  | 'float_smooth'
  | 'zoom_impact';

const SOCIAL_FORMATS: Record<SocialFormatId, { label: string; subtitle: string; width: number; height: number; aspectClass: string; maxRecommendedSec: number }> = {
  '9:16': {
    label: '9:16 Vertical',
    subtitle: 'TikTok • Reels • Shorts • WhatsApp',
    width: 480,
    height: 854,
    aspectClass: 'aspect-[9/16] max-h-[430px]',
    maxRecommendedSec: 30
  },
  '1:1': {
    label: '1:1 Carré',
    subtitle: 'Instagram • Facebook Feed',
    width: 720,
    height: 720,
    aspectClass: 'aspect-square max-h-[380px]',
    maxRecommendedSec: 60
  },
  '16:9': {
    label: '16:9 Paysage',
    subtitle: 'YouTube • Facebook • Formation',
    width: 1280,
    height: 720,
    aspectClass: 'aspect-video w-full',
    maxRecommendedSec: 120
  }
};

const VIDEO_FILTERS = [
  { id: 'none', label: 'Original', css: '' },
  { id: 'vivid', label: 'Pub Éclatante', css: 'contrast(1.12) saturate(1.28) brightness(1.04)' },
  { id: 'cinema', label: 'Cinéma Chaud', css: 'contrast(1.15) sepia(0.18) saturate(1.15)' },
  { id: 'pro', label: 'Contraste Pro', css: 'contrast(1.22) brightness(1.03) saturate(1.08)' },
  { id: 'luxe_bw', label: 'Luxe N&B', css: 'grayscale(1) contrast(1.25)' }
];

const MOTION_DESIGN_PACK: Array<{
  id: MotionDesignId;
  name: string;
  badge: string;
  desc: string;
  wrapperClass: string;
  accentBar?: boolean;
  pillTag?: string;
}> = [
  {
    id: 'classic',
    name: 'Classique Épuré',
    badge: 'Standard',
    desc: 'Bandeau sombre lisible sur tous les fonds.',
    wrapperClass: 'bg-black/65 backdrop-blur-xs border border-white/10 rounded-xl px-3 py-2'
  },
  {
    id: 'lower_third_glass',
    name: 'Glassmorphism Pro',
    badge: '✨ Moderne',
    desc: 'Effet verre dépoli + barre latérale néon + badge OFFRE.',
    wrapperClass: 'bg-slate-950/55 backdrop-blur-md border border-white/25 rounded-2xl px-3.5 py-2.5 shadow-2xl',
    accentBar: true,
    pillTag: 'OFFRE'
  },
  {
    id: 'promo_flash_neon',
    name: 'Flash Promo Néon',
    badge: '🔥 TikTok / Pub',
    desc: 'Dégradé vibrant haute conversion pour ventes flash.',
    wrapperClass: 'bg-gradient-to-r from-rose-600/90 via-amber-500/90 to-orange-600/90 border border-amber-300/70 rounded-2xl px-3.5 py-2.5 shadow-xl shadow-rose-950/60',
    pillTag: 'FLASH'
  },
  {
    id: 'breaking_ticker',
    name: 'Bandeau Média / Live',
    badge: '📺 Annonce',
    desc: 'Style journal TV / annonce urgente très visible.',
    wrapperClass: 'bg-red-700/95 border-y-2 border-white/80 rounded-none px-3 py-2 shadow-lg',
    pillTag: 'EN DIRECT'
  },
  {
    id: 'luxury_gold',
    name: 'Cadre Luxe Or',
    badge: '👑 Premium',
    desc: 'Esthétique minimaliste noire & or pour produits haut de gamme.',
    wrapperClass: 'bg-black/80 backdrop-blur-md border border-amber-400/70 rounded-2xl px-4 py-2.5 shadow-2xl shadow-amber-950/40',
    pillTag: 'EXCLUSIF'
  },
  {
    id: 'social_cta_pill',
    name: 'Pilule CTA Réseaux',
    badge: '📲 Conversion',
    desc: 'Bouton pilule flottant incitant au clic / WhatsApp.',
    wrapperClass: 'bg-emerald-600/95 border-2 border-emerald-200/70 rounded-full px-4 py-2 shadow-xl shadow-emerald-950/60',
    pillTag: 'COMMANDER'
  }
];

const ANIMATION_PACK: Array<{
  id: MotionAnimId;
  name: string;
  badge: string;
  desc: string;
  animClass: string;
}> = [
  { id: 'none', name: 'Statique', badge: 'Fixe', desc: 'Sans mouvement.', animClass: '' },
  { id: 'slide_up_spring', name: 'Slide-Up Ressort', badge: 'Moderne', desc: 'Entrée dynamique fluide par le bas.', animClass: 'nana-anim-slide-up' },
  { id: 'kinetic_pop', name: 'Pop Cinétique', badge: 'TikTok', desc: 'Rebond dynamique style CapCut.', animClass: 'nana-anim-kinetic-pop' },
  { id: 'pulse_glow', name: 'Pulsation Néon', badge: 'Promo', desc: 'Pulsation lumineuse qui capte le regard.', animClass: 'nana-anim-pulse-glow' },
  { id: 'float_smooth', name: 'Flottement Doux', badge: 'Luxe', desc: 'Lévitation continue élégante.', animClass: 'nana-anim-float' },
  { id: 'zoom_impact', name: 'Zoom Impact Pub', badge: 'Punchy', desc: 'Effet coup de poing pour ventes flash.', animClass: 'nana-anim-zoom-impact' }
];

const TEXT_COLORS = [
  { id: '#FFFFFF', label: 'Blanc' },
  { id: '#FACC15', label: 'Or Promo' },
  { id: '#34D399', label: 'Émeraude' },
  { id: '#38BDF8', label: 'Cyan' }
];

const PRO_AUDIO_LIBRARY = [
  { id: 'pub_1', title: 'Rythme Pub Dynamique', category: 'Pub & Reels', duration: '2:15', url: '/api/studio/audio-proxy?trackId=pub_1' },
  { id: 'afro_1', title: 'Énergie & Lancement Viral', category: 'Afro / Énergie', duration: '2:05', url: '/api/studio/audio-proxy?trackId=afro_1' },
  { id: 'corp_1', title: 'Fond Corporate & Formation', category: 'Cours & Webinaire', duration: '1:48', url: '/api/studio/audio-proxy?trackId=corp_1' },
  { id: 'urg_1', title: 'Suspense Vente Flash', category: 'Offre Limitée', duration: '1:30', url: '/api/studio/audio-proxy?trackId=urg_1' },
  { id: 'sfx_whoosh', title: 'SFX Transition Whoosh', category: 'Transitions', duration: '0:02', url: '/api/studio/audio-proxy?trackId=sfx_whoosh' },
  { id: 'sfx_cash', title: 'SFX Encaissement / Succès', category: 'SFX Promo', duration: '0:02', url: '/api/studio/audio-proxy?trackId=sfx_cash' }
];

const PARTNER_EDITORS = [
  {
    id: 'capcut',
    name: 'CapCut Web & Mobile',
    badge: '⭐ #1 TikTok / Reels',
    desc: 'Sous-titres automatiques en français, cuts dynamiques, effets viraux et export 1080p 9:16.',
    url: 'https://www.capcut.com/editor',
    color: 'from-slate-800 to-slate-900 border-emerald-500/40'
  },
  {
    id: 'canva',
    name: 'Canva Video Editor',
    badge: '🎨 Templates & Logos',
    desc: 'Idéal pour habiller vos vidéos avec des modèles commerciaux, animations de prix et charte graphique.',
    url: 'https://www.canva.com/video-editor/',
    color: 'from-indigo-950/70 to-slate-900 border-indigo-500/40'
  },
  {
    id: 'clipchamp',
    name: 'Microsoft Clipchamp',
    badge: '🎬 Multi-Pistes Gratuit',
    desc: 'Banc de montage timeline complet dans le navigateur avec voix off IA et transitions fluides.',
    url: 'https://app.clipchamp.com/',
    color: 'from-purple-950/70 to-slate-900 border-purple-500/40'
  }
];

export const SocialVideoMontageStudio: React.FC<SocialVideoMontageStudioProps> = ({
  isOpen,
  onClose,
  initialVideoUrl = '',
  initialHeadline = '',
  storeName = 'Ma Boutique',
  whatsappPhone = '',
  publicLink = '',
  credits,
  isPaidPlan = false,
  onConsumeCredits,
  onOpenRecharge
}) => {
  const isFreeTier = !isPaidPlan;
  const [studioSettings, setStudioSettings] = useState<VideoStudioSettings>(() => loadVideoStudioSettings());
  const [activePanel, setActivePanel] = useState<StudioPanelTab>('EDIT');
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(initialVideoUrl);
  const [videoDuration, setVideoDuration] = useState<number>(30);
  const [maxDurationSec, setMaxDurationSec] = useState<number>(30);

  // Paramètres de montage, Motion Design & Animations (initialisés depuis les paramètres persistés)
  const [socialFormat, setSocialFormat] = useState<SocialFormatId>(() => loadVideoStudioSettings().defaultSocialFormat);
  const [selectedFilterId, setSelectedFilterId] = useState<string>('vivid');
  const [motionDesignId, setMotionDesignId] = useState<MotionDesignId>('lower_third_glass');
  const [motionAnimId, setMotionAnimId] = useState<MotionAnimId>('slide_up_spring');
  const [animReplayKey, setAnimReplayKey] = useState<number>(0);

  // Zéro élément superposé par défaut : l'utilisateur choisit librement quoi ajouter et retirer
  const [overlayHeadline, setOverlayHeadline] = useState<string>('');
  const [overlayPrice, setOverlayPrice] = useState<string>('');
  const [overlayContact, setOverlayContact] = useState<string>('');
  const [textPosition, setTextPosition] = useState<'top' | 'center' | 'bottom'>('bottom');
  const [textColor, setTextColor] = useState<string>('#FFFFFF');

  // Encodage via videoEncoderService (100% local, 0 stockage Cloud)
  const [isEncoding, setIsEncoding] = useState<boolean>(false);
  const [encodeProgress, setEncodeProgress] = useState<number>(0);
  const [encodeResult, setEncodeResult] = useState<VideoEncodeResult | null>(null);
  const [encodeError, setEncodeError] = useState<string | null>(null);

  // Studio Voix Off Micro + DSP Réel (Égaliseur 3 Bandes + Suppression de Bruit + Amélioration Broadcast)
  const [isRecordingVoice, setIsRecordingVoice] = useState<boolean>(false);
  const [rawVoiceBlob, setRawVoiceBlob] = useState<Blob | null>(null);
  const [rawVoiceUrl, setRawVoiceUrl] = useState<string | null>(null);
  const [enhancedVoiceUrl, setEnhancedVoiceUrl] = useState<string | null>(null);
  const [isProcessingDsp, setIsProcessingDsp] = useState<boolean>(false);
  const [dspStatusMsg, setDspStatusMsg] = useState<string | null>(null);
  const [dspSettings, setDspSettings] = useState<VoiceDspSettings>(VOICE_EQ_PRESETS.broadcast_pub.settings);
  const [activeEqPreset, setActiveEqPreset] = useState<string>('broadcast_pub');

  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceFileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);

  // Fond Vert / Fond Bleu YCbCr + Remplacement d'Arrière-Plan IA Gemini
  const [chromaConfig, setChromaConfig] = useState<ChromaKeyConfig>(DEFAULT_CHROMA_CONFIG);
  const [selectedBackdropId, setSelectedBackdropId] = useState<string>('yt_neon');
  const [customBackdropUrl, setCustomBackdropUrl] = useState<string>('');
  const [geminiBackdropPrompt, setGeminiBackdropPrompt] = useState<string>('');
  const [isGeneratingBackdrop, setIsGeneratingBackdrop] = useState<boolean>(false);
  const [backdropStatusMsg, setBackdropStatusMsg] = useState<string | null>(null);
  const videoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const chromaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageObjRef = useRef<HTMLImageElement | null>(null);

  // Kit Publication Réseaux Sociaux
  const [targetNetwork, setTargetNetwork] = useState<SocialNetworkId>('tiktok_reels');
  const [copiedPost, setCopiedPost] = useState<boolean>(false);

  // Paramètres d'Export Vidéo Complets (Résolutions 480p/720p/1080p + MP4/WebM)
  const [exportResolution, setExportResolution] = useState<ExportResolutionId>('720p');
  const [exportContainer, setExportContainer] = useState<ExportContainerId>('mp4');

  // Émetteur de Sous-Titres Automatique & Modèles de Textes Viraux
  const [subtitleScript, setSubtitleScript] = useState<string>(
    initialHeadline ? `${initialHeadline}. Commandez maintenant avec livraison rapide !` : ''
  );
  const [subtitleCues, setSubtitleCues] = useState<SubtitleCue[]>([]);
  const [subtitleTemplateId, setSubtitleTemplateId] = useState<SubtitleTemplateId>('hormozi_viral');
  const [subtitleCustomColor, setSubtitleCustomColor] = useState<string>('');
  const [currentVideoTime, setCurrentVideoTime] = useState<number>(0);
  const [isAutoTranscribing, setIsAutoTranscribing] = useState<boolean>(false);
  const [subtitleStatusMsg, setSubtitleStatusMsg] = useState<string | null>(null);

  const activeSubtitleTemplate = useMemo(
    () => SUBTITLE_TEXT_TEMPLATES.find(t => t.id === subtitleTemplateId) || SUBTITLE_TEXT_TEMPLATES[0],
    [subtitleTemplateId]
  );

  const resolvedSubtitleColor = subtitleCustomColor || activeSubtitleTemplate.textColor;

  const activeSubtitleCue = useMemo(() => {
    if (subtitleCues.length === 0) return null;
    const matched = subtitleCues.find(c => currentVideoTime >= c.startSec && currentVideoTime <= c.endSec);
    return matched || subtitleCues[0];
  }, [subtitleCues, currentVideoTime]);

  const resolvedExportDimensions = useMemo(() => {
    const baseShort = exportResolution === '480p' ? 480 : exportResolution === '720p' ? 720 : 1080;
    if (socialFormat === '9:16') {
      return { width: baseShort, height: Math.round((baseShort * 16) / 9 / 2) * 2 };
    }
    if (socialFormat === '1:1') {
      return { width: baseShort, height: baseShort };
    }
    // 16:9
    return { width: Math.round((baseShort * 16) / 9 / 2) * 2, height: baseShort };
  }, [exportResolution, socialFormat]);

  const handleGenerateSubtitlesFromScript = () => {
    const textSource = subtitleScript.trim() || [overlayHeadline, overlayPrice, overlayContact].filter(Boolean).join('. ');
    if (!textSource) {
      setEncodeError('Saisissez un script ou texte pour générer automatiquement les sous-titres horodatés.');
      return;
    }
    playValidationBeep();
    const cues = generateTimedSubtitlesFromScript(textSource, maxDurationSec || videoDuration || 30);
    setSubtitleCues(cues);
    setSubtitleStatusMsg(`✅ ${cues.length} sous-titres générés et synchronisés (${maxDurationSec}s) !`);
  };

  const [isLiveDictating, setIsLiveDictating] = useState<boolean>(false);
  const speechRecognitionRef = useRef<any>(null);

  const handleToggleLiveDictation = () => {
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setEncodeError('La dictée vocale directe n\'est pas supportée sur ce navigateur. Utilisez « Auto-Transcrire Audio » ou tapez votre texte.');
      return;
    }

    if (isLiveDictating && speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
      setIsLiveDictating(false);
      return;
    }

    playTapBeep();
    setEncodeError(null);
    const rec = new SpeechRec();
    rec.lang = 'fr-FR';
    rec.continuous = true;
    rec.interimResults = true;
    speechRecognitionRef.current = rec;

    let finalTranscript = subtitleScript.trim();
    rec.onstart = () => {
      setIsLiveDictating(true);
      setSubtitleStatusMsg('🎙️ Dictée micro en cours... Parlez clairement (cliquez sur Arrêter quand terminé).');
    };
    rec.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalTranscript = [finalTranscript, piece.trim()].filter(Boolean).join(' ');
        } else {
          interim += piece;
        }
      }
      const liveText = [finalTranscript, interim.trim()].filter(Boolean).join(' ').trim();
      setSubtitleScript(liveText);
      if (liveText) {
        const cues = generateTimedSubtitlesFromScript(liveText, videoDuration || maxDurationSec || 30);
        setSubtitleCues(cues);
      }
    };
    rec.onerror = (ev: any) => {
      setIsLiveDictating(false);
      if (ev?.error !== 'aborted') {
        setEncodeError(`Erreur dictée micro : ${ev?.error || 'autorisation micro refusée'}.`);
      }
    };
    rec.onend = () => {
      setIsLiveDictating(false);
      if (finalTranscript.trim()) {
        const cues = generateTimedSubtitlesFromScript(finalTranscript, videoDuration || maxDurationSec || 30);
        setSubtitleCues(cues);
        setSubtitleStatusMsg(`✅ ${cues.length} sous-titres dictés et synchronisés !`);
        playValidationBeep();
      }
    };
    try {
      rec.start();
    } catch {
      setIsLiveDictating(false);
    }
  };

  const handleAutoTranscribeVoice = async () => {
    let blobToTranscribe: Blob | null = rawVoiceBlob || sourceFile;
    if (!blobToTranscribe && previewUrl) {
      try {
        setIsAutoTranscribing(true);
        setSubtitleStatusMsg('Extraction de la piste audio de la vidéo...');
        const fetched = await fetch(previewUrl);
        if (fetched.ok) blobToTranscribe = await fetched.blob();
      } catch {}
    }
    if (!blobToTranscribe) {
      setIsAutoTranscribing(false);
      setEncodeError('Importez une vidéo ou enregistrez une voix off (onglet Voix DSP) pour la transcription automatique.');
      return;
    }
    setIsAutoTranscribing(true);
    setEncodeError(null);
    setSubtitleStatusMsg('Extraction audio WAV légère + Transcription automatique IA en cours...');
    try {
      const result = await autoTranscribeBlobToSubtitles(blobToTranscribe, videoDuration || maxDurationSec || 30);
      setSubtitleScript(result.text);
      setSubtitleCues(result.cues);
      playValidationBeep();
      setSubtitleStatusMsg(`✅ ${result.cues.length} sous-titres transcrits automatiquement et affichés sur la vidéo !`);
    } catch (err: any) {
      playCancelSound();
      setSubtitleStatusMsg(null);
      setEncodeError(err?.message || 'Erreur lors de la transcription automatique.');
    } finally {
      setIsAutoTranscribing(false);
    }
  };

  // =========================================================================
  // TIMELINE DE MONTAGE PRO (CUT, SUPPRESSION, MULTI-CLIPS, VITESSE, MUTE, UNDO/REDO)
  // =========================================================================
  const [timelineClips, setTimelineClips] = useState<TimelineClip[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string>('');
  const [historyPast, setHistoryPast] = useState<TimelineClip[][]>([]);
  const [historyFuture, setHistoryFuture] = useState<TimelineClip[][]>([]);
  const [timelineNotice, setTimelineNotice] = useState<string | null>(null);
  const addClipInputRef = useRef<HTMLInputElement | null>(null);

  const selectedClip = useMemo(
    () => timelineClips.find(c => c.id === selectedClipId) || timelineClips[0] || null,
    [timelineClips, selectedClipId]
  );

  const totalTimelineSec = useMemo(
    () => getTotalTimelineDuration(timelineClips),
    [timelineClips]
  );

  const pushTimelineState = (nextClips: TimelineClip[], nextSelectedId?: string, notice?: string) => {
    setHistoryPast(prev => [...prev.slice(-24), timelineClips]);
    setHistoryFuture([]);
    setTimelineClips(nextClips);
    if (nextSelectedId !== undefined) {
      setSelectedClipId(nextSelectedId);
    } else if (nextClips.length > 0 && !nextClips.some(c => c.id === selectedClipId)) {
      setSelectedClipId(nextClips[0].id);
    }
    if (notice) {
      setTimelineNotice(notice);
      setTimeout(() => setTimelineNotice(prev => (prev === notice ? null : prev)), 3000);
    }
  };

  const handleUndoTimeline = () => {
    if (historyPast.length === 0) return;
    playTapBeep();
    const previous = historyPast[historyPast.length - 1];
    setHistoryFuture(f => [timelineClips, ...f.slice(0, 24)]);
    setHistoryPast(p => p.slice(0, -1));
    setTimelineClips(previous);
    if (previous[0]) {
      setSelectedClipId(previous[0].id);
      setPreviewUrl(previous[0].sourceUrl);
      setCurrentVideoTime(previous[0].startSec);
    }
  };

  const handleRedoTimeline = () => {
    if (historyFuture.length === 0) return;
    playTapBeep();
    const next = historyFuture[0];
    setHistoryPast(p => [...p.slice(-24), timelineClips]);
    setHistoryFuture(f => f.slice(1));
    setTimelineClips(next);
    if (next[0]) {
      setSelectedClipId(next[0].id);
      setPreviewUrl(next[0].sourceUrl);
      setCurrentVideoTime(next[0].startSec);
    } else {
      setSelectedClipId('');
      setPreviewUrl('');
    }
  };

  const [isVideoPlaying, setIsVideoPlaying] = useState(false);

  const handleSelectClip = (clip: TimelineClip, autoPlay = false) => {
    playTapBeep();
    setSelectedClipId(clip.id);
    setCurrentVideoTime(clip.startSec);
    const switchingSrc = previewUrl !== clip.sourceUrl;
    if (switchingSrc) {
      setPreviewUrl(clip.sourceUrl);
    }
    const applySeek = () => {
      const v = videoPreviewRef.current;
      if (!v) return;
      try {
        v.playbackRate = clip.speed || 1;
        v.muted = clip.muted;
        v.currentTime = clip.startSec;
        if (autoPlay) {
          v.play().catch(() => {});
        }
      } catch {}
    };
    if (switchingSrc) {
      setTimeout(applySeek, 90);
    } else {
      applySeek();
    }
  };

  const handleScrubPlayhead = (targetSec: number) => {
    const clamped = Math.max(0, Number(targetSec.toFixed(2)));
    setCurrentVideoTime(clamped);
    const v = videoPreviewRef.current;
    if (v) {
      try {
        v.currentTime = clamped;
      } catch {}
    }
    // Sélectionner automatiquement le clip qui contient cette position sur la même source
    const matching = timelineClips.find(
      c => c.sourceUrl === previewUrl && clamped >= c.startSec && clamped <= c.endSec
    );
    if (matching && matching.id !== selectedClipId) {
      setSelectedClipId(matching.id);
    }
  };

  const handlePlayFullTimeline = () => {
    const v = videoPreviewRef.current;
    if (!v || timelineClips.length === 0) return;
    if (!v.paused) {
      v.pause();
      setIsVideoPlaying(false);
      return;
    }
    const first = timelineClips[0];
    handleSelectClip(first, true);
    setIsVideoPlaying(true);
    setTimelineNotice(`▶ Lecture de la timeline (${timelineClips.length} segment${timelineClips.length > 1 ? 's' : ''}, passages supprimés ignorés).`);
  };

  const handleSplitAtPlayhead = () => {
    if (!selectedClip) return;
    const rawPlayhead = videoPreviewRef.current?.currentTime ?? currentVideoTime;
    // 1. Trouver le clip sous la tête de lecture (priorité au clip sélectionné, sinon le clip contenant le playhead)
    let targetClip = selectedClip;
    if (rawPlayhead <= targetClip.startSec + 0.3 || rawPlayhead >= targetClip.endSec - 0.3) {
      const underPlayhead = timelineClips.find(
        c =>
          c.sourceUrl === previewUrl &&
          rawPlayhead > c.startSec + 0.3 &&
          rawPlayhead < c.endSec - 0.3
      );
      if (underPlayhead) {
        targetClip = underPlayhead;
      }
    }

    // 2. Si le playhead est exactement au bord (ex: 0.0s), couper intelligemment au milieu du clip sélectionné
    let cutPoint = rawPlayhead;
    let usedMidpoint = false;
    if (cutPoint <= targetClip.startSec + 0.3 || cutPoint >= targetClip.endSec - 0.3) {
      const dur = targetClip.endSec - targetClip.startSec;
      if (dur < 0.7) {
        setTimelineNotice('⚠️ Segment trop court (< 0.7s) pour être coupé davantage.');
        playCancelSound();
        return;
      }
      cutPoint = Number(((targetClip.startSec + targetClip.endSec) / 2).toFixed(2));
      usedMidpoint = true;
    }

    const { clips: nextClips, rightClipId } = splitClipAtTime(timelineClips, targetClip.id, cutPoint);
    if (!rightClipId) {
      setTimelineNotice('⚠️ Impossible de couper ici. Déplacez le curseur de lecture à l\'intérieur du clip.');
      playCancelSound();
      return;
    }
    playValidationBeep();
    setCurrentVideoTime(cutPoint);
    if (videoPreviewRef.current) {
      try {
        videoPreviewRef.current.currentTime = cutPoint;
      } catch {}
    }
    pushTimelineState(
      nextClips,
      rightClipId,
      usedMidpoint
        ? `✂️ Cut effectué au milieu (${cutPoint.toFixed(1)}s) — 2 segments créés. Cliquez sur 🗑️ pour supprimer un passage.`
        : `✂️ Cut effectué à ${cutPoint.toFixed(1)}s — 2 segments créés.`
    );
  };

  const handleDeleteSelectedClip = (clipIdToDelete?: string) => {
    const target = clipIdToDelete
      ? timelineClips.find(c => c.id === clipIdToDelete) || selectedClip
      : selectedClip;
    if (!target) return;

    const deletedIdx = timelineClips.findIndex(c => c.id === target.id);
    if (timelineClips.length <= 1) {
      // Permettre de vider le clip unique (récupérable via Annuler / Undo)
      playTapBeep();
      pushTimelineState([], '', `🗑️ Segment "${target.label}" supprimé. Cliquez sur ↩️ Annuler pour le restaurer ou importez une vidéo.`);
      setPreviewUrl('');
      setSourceFile(null);
      setCurrentVideoTime(0);
      setIsVideoPlaying(false);
      return;
    }

    playTapBeep();
    const nextClips = deleteClipFromTimeline(timelineClips, target.id);
    const nextSelected = nextClips[Math.min(deletedIdx, nextClips.length - 1)] || nextClips[0];
    pushTimelineState(
      nextClips,
      nextSelected?.id || '',
      `🗑️ Segment "${target.label}" supprimé (${nextClips.length} segment${nextClips.length > 1 ? 's' : ''} restant${nextClips.length > 1 ? 's' : ''}).`
    );
    if (nextSelected) {
      const switching = previewUrl !== nextSelected.sourceUrl;
      if (switching) setPreviewUrl(nextSelected.sourceUrl);
      setCurrentVideoTime(nextSelected.startSec);
      const seekRemaining = () => {
        const v = videoPreviewRef.current;
        if (!v) return;
        try {
          v.pause();
          v.playbackRate = nextSelected.speed || 1;
          v.muted = nextSelected.muted;
          v.currentTime = nextSelected.startSec;
        } catch {}
      };
      if (switching) setTimeout(seekRemaining, 90);
      else seekRemaining();
    }
  };

  const handleDuplicateSelectedClip = () => {
    if (!selectedClip) return;
    playTapBeep();
    const { clips: nextClips, newClipId } = duplicateClipInTimeline(timelineClips, selectedClip.id);
    if (newClipId) {
      pushTimelineState(nextClips, newClipId, `📋 Clip dupliqué sur la timeline.`);
    }
  };

  const handleMoveSelectedClip = (dir: 'left' | 'right') => {
    if (!selectedClip) return;
    playTapBeep();
    const nextClips = moveClipInTimeline(timelineClips, selectedClip.id, dir);
    pushTimelineState(nextClips, selectedClip.id);
  };

  const [isCuttingSilences, setIsCuttingSilences] = useState(false);
  const handleAutoCutSilences = async () => {
    const target = selectedClip || timelineClips[0];
    if (!target || isCuttingSilences) return;
    const source = target.sourceFile || target.sourceUrl;
    if (!source) {
      setTimelineNotice('⚠️ Aucune source vidéo détectée pour couper les silences.');
      playCancelSound();
      return;
    }

    setIsCuttingSilences(true);
    setTimelineNotice('🔍 Analyse audio en cours pour détecter les silences...');
    try {
      const { segments, removedSec } = await detectActiveSpeechSegments(source, {
        thresholdDb: -38,
        minSilenceSec: 0.45,
        paddingSec: 0.08,
        clipStartSec: target.startSec,
        clipEndSec: target.endSec,
      });

      if (removedSec < 0.3 || (segments.length <= 1 && removedSec < 0.4)) {
        setTimelineNotice('✅ Aucun silence prolongé (> 0.45s) détecté sur ce segment.');
        playTapBeep();
        return;
      }

      const { clips: nextClips, firstNewClipId } = autoCutSilencesOnClip(timelineClips, target.id, segments);
      playValidationBeep();
      pushTimelineState(
        nextClips,
        firstNewClipId,
        `⚡ ${removedSec.toFixed(1)}s de silences supprimées (${segments.length} passage${segments.length > 1 ? 's' : ''} actif${segments.length > 1 ? 's' : ''} conservé${segments.length > 1 ? 's' : ''}).`
      );
    } catch (err: any) {
      playCancelSound();
      setTimelineNotice(`⚠️ Analyse impossible : ${err?.message || 'piste audio non décodable'}`);
    } finally {
      setIsCuttingSilences(false);
    }
  };

  // =========================================================================
  // PISTE AUDIO DÉTACHABLE DE LA TIMELINE (EXTRACTION AUDIO WAV + WAVEFORM)
  // =========================================================================
  const [extractedAudioBlob, setExtractedAudioBlob] = useState<Blob | null>(null);
  const [extractedAudioUrl, setExtractedAudioUrl] = useState<string>('');
  const [extractedAudioDuration, setExtractedAudioDuration] = useState<number>(0);
  const [extractedAudioPeaks, setExtractedAudioPeaks] = useState<number[]>([]);
  const [extractedAudioMuted, setExtractedAudioMuted] = useState<boolean>(false);
  const [extractedAudioVolume, setExtractedAudioVolume] = useState<number>(1);
  const [isExtractingAudio, setIsExtractingAudio] = useState<boolean>(false);
  const [isPlayingExtractedAudio, setIsPlayingExtractedAudio] = useState<boolean>(false);
  const extractedAudioRef = useRef<HTMLAudioElement | null>(null);

  const encodeAudioBufferToWavBlob = (audioBuffer: AudioBuffer): Blob => {
    const numChannels = Math.min(2, audioBuffer.numberOfChannels || 1);
    const sampleRate = audioBuffer.sampleRate;
    const length = audioBuffer.length;
    const bytesPerSample = 2;
    const blockAlign = numChannels * bytesPerSample;
    const dataSize = length * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeStr = (off: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
    };
    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, dataSize, true);

    const channels: Float32Array[] = [];
    for (let c = 0; c < numChannels; c++) channels.push(audioBuffer.getChannelData(c));
    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let c = 0; c < numChannels; c++) {
        const s = Math.max(-1, Math.min(1, channels[c][i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    return new Blob([buffer], { type: 'audio/wav' });
  };

  const handleExtractAudioFromVideo = async () => {
    const targetClip = selectedClip || timelineClips[0];
    let mediaBlob: Blob | null = targetClip?.sourceFile || sourceFile || null;
    if (!mediaBlob && (targetClip?.sourceUrl || previewUrl)) {
      try {
        setIsExtractingAudio(true);
        const res = await fetch(targetClip?.sourceUrl || previewUrl);
        if (res.ok) mediaBlob = await res.blob();
      } catch {}
    }
    if (!mediaBlob) {
      setIsExtractingAudio(false);
      setTimelineNotice('⚠️ Importez d\'abord une vidéo pour extraire sa piste audio.');
      playCancelSound();
      return;
    }

    setIsExtractingAudio(true);
    setEncodeError(null);
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) throw new Error('Web Audio API non supportée par ce navigateur.');
      const arrBuf = await mediaBlob.arrayBuffer();
      const ctx = new AudioCtx();
      const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
      ctx.close().catch(() => {});

      // Calculer 44 barres réelles de forme d'onde (waveform)
      const ch0 = decoded.getChannelData(0);
      const barsCount = 44;
      const step = Math.max(1, Math.floor(ch0.length / barsCount));
      const peaks: number[] = [];
      for (let b = 0; b < barsCount; b++) {
        let maxAmp = 0;
        const start = b * step;
        const end = Math.min(ch0.length, start + step);
        for (let i = start; i < end; i += Math.max(1, Math.floor(step / 120))) {
          const abs = Math.abs(ch0[i]);
          if (abs > maxAmp) maxAmp = abs;
        }
        peaks.push(Math.max(0.14, Math.min(1, maxAmp)));
      }

      const wavBlob = encodeAudioBufferToWavBlob(decoded);
      const wavUrl = URL.createObjectURL(wavBlob);

      setExtractedAudioBlob(wavBlob);
      setExtractedAudioUrl(wavUrl);
      setExtractedAudioDuration(Number(decoded.duration.toFixed(1)));
      setExtractedAudioPeaks(peaks);
      setExtractedAudioMuted(false);
      setExtractedAudioVolume(1);

      // Détacher le son des clips vidéo de cette source pour éviter un double son
      const srcUrl = targetClip?.sourceUrl || previewUrl;
      if (timelineClips.length > 0) {
        const mutedClips = timelineClips.map(c =>
          c.sourceUrl === srcUrl ? { ...c, muted: true } : c
        );
        pushTimelineState(
          mutedClips,
          selectedClip?.id || mutedClips[0]?.id || '',
          `🎵 Piste audio extraite (${decoded.duration.toFixed(1)}s) et détachée de la vidéo !`
        );
        if (videoPreviewRef.current) videoPreviewRef.current.muted = true;
      }
      playValidationBeep();
    } catch (err: any) {
      playCancelSound();
      setTimelineNotice('⚠️ Cette vidéo ne contient pas de piste audio décodable.');
      console.warn('[ExtractAudio] warning:', err?.message);
    } finally {
      setIsExtractingAudio(false);
    }
  };

  const handleTogglePlayExtractedAudio = () => {
    if (!extractedAudioUrl) return;
    if (!extractedAudioRef.current) {
      extractedAudioRef.current = new Audio(extractedAudioUrl);
      extractedAudioRef.current.onended = () => setIsPlayingExtractedAudio(false);
    }
    const a = extractedAudioRef.current;
    if (a.src !== extractedAudioUrl) {
      a.src = extractedAudioUrl;
    }
    a.muted = extractedAudioMuted;
    a.volume = Math.min(1, Math.max(0, extractedAudioVolume));
    if (isPlayingExtractedAudio) {
      a.pause();
      setIsPlayingExtractedAudio(false);
    } else {
      a.play().catch(() => {});
      setIsPlayingExtractedAudio(true);
    }
  };

  const handleSendExtractedAudioToDsp = () => {
    if (!extractedAudioBlob || !extractedAudioUrl) return;
    playValidationBeep();
    setRawVoiceBlob(extractedAudioBlob);
    setRawVoiceUrl(extractedAudioUrl);
    setEnhancedVoiceUrl(null);
    setDspStatusMsg('🎵 Audio extrait chargé ! Réglez l\'Égaliseur / Anti-Bruit puis cliquez sur « Appliquer DSP Studio ».');
    setActivePanel('AUDIO');
  };

  const handleDownloadExtractedAudio = () => {
    if (!extractedAudioUrl) return;
    playTapBeep();
    const a = document.createElement('a');
    a.href = extractedAudioUrl;
    a.download = `nana-audio-extrait-${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleDeleteExtractedAudio = () => {
    playTapBeep();
    if (extractedAudioRef.current) {
      extractedAudioRef.current.pause();
    }
    setIsPlayingExtractedAudio(false);
    setExtractedAudioBlob(null);
    setExtractedAudioUrl('');
    setExtractedAudioDuration(0);
    setExtractedAudioPeaks([]);
    setTimelineNotice('🗑️ Piste audio détachée supprimée de la timeline.');
  };

  // =========================================================================
  // OUTIL MAIN (DÉPLACER CLIPS V1 & CALQUES SUR L'ÉCRAN) + IMPORT AUDIO A1
  // =========================================================================
  const [isHandToolActive, setIsHandToolActive] = useState<boolean>(false);
  const [draggedClipId, setDraggedClipId] = useState<string | null>(null);
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const videoStageRef = useRef<HTMLDivElement | null>(null);
  const timelineAudioInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportTimelineAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    playTapBeep();
    setIsExtractingAudio(true);
    try {
      const url = URL.createObjectURL(file);
      let peaks: number[] = Array(44).fill(0.45);
      let duration = 15;
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const arrBuf = await file.arrayBuffer();
          const ctx = new AudioCtx();
          const decoded = await ctx.decodeAudioData(arrBuf.slice(0));
          ctx.close().catch(() => {});
          duration = Number(decoded.duration.toFixed(1));
          const ch0 = decoded.getChannelData(0);
          const barsCount = 44;
          const step = Math.max(1, Math.floor(ch0.length / barsCount));
          peaks = [];
          for (let b = 0; b < barsCount; b++) {
            let maxAmp = 0;
            const start = b * step;
            const end = Math.min(ch0.length, start + step);
            for (let i = start; i < end; i += Math.max(1, Math.floor(step / 120))) {
              const abs = Math.abs(ch0[i]);
              if (abs > maxAmp) maxAmp = abs;
            }
            peaks.push(Math.max(0.14, Math.min(1, maxAmp)));
          }
        }
      } catch {}

      setExtractedAudioBlob(file);
      setExtractedAudioUrl(url);
      setExtractedAudioDuration(duration);
      setExtractedAudioPeaks(peaks);
      setExtractedAudioMuted(false);
      setExtractedAudioVolume(1);
      playValidationBeep();
      setTimelineNotice(`🎵 Audio "${file.name}" inséré sur la piste A1 (${duration}s).`);
    } finally {
      setIsExtractingAudio(false);
    }
  };

  const handleDropClipReorder = (fromId: string, toId: string) => {
    if (!fromId || !toId || fromId === toId) return;
    const fromIdx = timelineClips.findIndex(c => c.id === fromId);
    const toIdx = timelineClips.findIndex(c => c.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const reordered = [...timelineClips];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    playValidationBeep();
    pushTimelineState(reordered, moved.id, `✋ "${moved.label}" déplacé en position #${toIdx + 1}.`);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingLayerId || !videoStageRef.current) return;
    const rect = videoStageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.max(5, Math.min(95, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
    const yPct = Math.max(5, Math.min(95, Math.round(((e.clientY - rect.top) / rect.height) * 100)));
    handleUpdateVisualLayer(draggingLayerId, { xPct, yPct });
  };

  const handleStagePointerUp = () => {
    if (draggingLayerId) {
      setDraggingLayerId(null);
    }
  };

  // =========================================================================
  // ENREGISTREUR D'ÉCRAN & CAPTURE IMAGE PRO (BULLE CAMÉRA ROND/CARRÉ, 0 CLOUD)
  // =========================================================================
  const screenCaptureAvailable = useMemo(() => isScreenCaptureSupported(), []);
  const mobileOs = useMemo(() => detectMobileOs(), []);
  const isMobileDevice = useMemo(() => isMobileViewportOrTouch(), []);
  const [recorderMode, setRecorderMode] = useState<RecorderMode>(() => {
    if (isScreenCaptureSupported()) return studioSettings.defaultRecorderMode;
    return studioSettings.defaultRecorderMode === 'camera' ? 'camera' : 'app_screen';
  });
  const [recorderQuality, setRecorderQuality] = useState<RecorderQuality>(() => studioSettings.recorderQuality);
  const [recIncludeMic, setRecIncludeMic] = useState<boolean>(() => studioSettings.includeMic);
  const [recIncludeSystemAudio, setRecIncludeSystemAudio] = useState<boolean>(() => studioSettings.includeSystemAudio);
  const [recFacingMode, setRecFacingMode] = useState<'user' | 'environment'>('user');
  const [camBubble, setCamBubble] = useState<CamBubbleConfig>(() => ({
    enabled: studioSettings.bubbleEnabled,
    shape: studioSettings.bubbleShape,
    corner: studioSettings.bubbleCorner,
    sizePct: studioSettings.bubbleSizePct,
    mirror: studioSettings.bubbleMirror
  }));
  const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
  const [availableMics, setAvailableMics] = useState<MediaDeviceInfo[]>([]);
  const [isScanningDevices, setIsScanningDevices] = useState<boolean>(false);
  const [settingsSavedBanner, setSettingsSavedBanner] = useState<boolean>(false);
  const [recCountdownValue, setRecCountdownValue] = useState<number | null>(null);
  const [isScreenRecording, setIsScreenRecording] = useState<boolean>(false);
  const [isScreenRecPaused, setIsScreenRecPaused] = useState<boolean>(false);
  const [recElapsedSec, setRecElapsedSec] = useState<number>(0);
  const [recStatusMsg, setRecStatusMsg] = useState<string | null>(null);
  const [recErrorMsg, setRecErrorMsg] = useState<string | null>(null);
  const [lastRecordedMedia, setLastRecordedMedia] = useState<RecordedMediaResult | null>(null);
  const [lastScreenshot, setLastScreenshot] = useState<{ filename: string; dataUrl: string } | null>(null);
  const recorderSessionRef = useRef<ProScreenRecorderSession | null>(null);
  const recorderPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Enregistreur Natif du Téléphone (Capacitor Android MediaProjection + Fallback Mobile Web)
  const [nativePhoneRecAvailable, setNativePhoneRecAvailable] = useState<boolean>(false);
  const [isNativePhoneRecording, setIsNativePhoneRecording] = useState<boolean>(false);
  const [showPhoneNativeHelper, setShowPhoneNativeHelper] = useState<boolean>(false);
  const nativeVideoInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraCaptureRef = useRef<HTMLInputElement | null>(null);

  // Pinceau Multicolore & Suivi des Touchés du Doigt
  const [brushEnabled, setBrushEnabled] = useState<boolean>(true);
  const [brushColor, setBrushColor] = useState<string>(() => studioSettings.brushDefaultColor || 'rainbow');
  const [brushSize, setBrushSize] = useState<number>(() => studioSettings.brushDefaultSize || 8);
  const [brushLaserFade, setBrushLaserFade] = useState<boolean>(() => Boolean(studioSettings.brushLaserFade));
  const [touchTrackingEnabled, setTouchTrackingEnabled] = useState<boolean>(() =>
    studioSettings.touchTrackingEnabled !== false
  );
  const [brushStrokeCount, setBrushStrokeCount] = useState<number>(0);
  const [isSemiCircleMenuOpen, setIsSemiCircleMenuOpen] = useState<boolean>(false);
  const [isDrawingActiveOnScreen, setIsDrawingActiveOnScreen] = useState<boolean>(false);
  const brushStrokesRef = useRef<BrushStroke[]>([]);
  const activeStrokeIdRef = useRef<string | null>(null);
  const rainbowHueRef = useRef<number>(0);
  const previewTouchIndicatorsRef = useRef<TouchIndicator[]>([]);
  const previewOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fullScreenDrawCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    isNativePhoneRecorderReady().then((ready) => setNativePhoneRecAvailable(ready));
  }, []);

  const updateStudioSetting = <K extends keyof VideoStudioSettings>(key: K, value: VideoStudioSettings[K]) => {
    setStudioSettings((prev) => {
      const next = { ...prev, [key]: value };
      saveVideoStudioSettings(next);
      return next;
    });
    // Synchronisation immédiate avec les contrôles actifs du studio
    if (key === 'defaultRecorderMode') setRecorderMode(value as RecorderMode);
    if (key === 'recorderQuality') setRecorderQuality(value as RecorderQuality);
    if (key === 'includeMic') setRecIncludeMic(Boolean(value));
    if (key === 'includeSystemAudio') setRecIncludeSystemAudio(Boolean(value));
    if (key === 'bubbleEnabled') setCamBubble((b) => ({ ...b, enabled: Boolean(value) }));
    if (key === 'bubbleShape') setCamBubble((b) => ({ ...b, shape: value as any }));
    if (key === 'bubbleCorner') setCamBubble((b) => ({ ...b, corner: value as any }));
    if (key === 'bubbleSizePct') setCamBubble((b) => ({ ...b, sizePct: Number(value) }));
    if (key === 'bubbleMirror') setCamBubble((b) => ({ ...b, mirror: Boolean(value) }));
    if (key === 'defaultSocialFormat') setSocialFormat(value as SocialFormatId);
    if (key === 'defaultExportResolution') setExportResolution(value as ExportResolutionId);
    if (key === 'defaultExportContainer') setExportContainer(value as ExportContainerId);

    setSettingsSavedBanner(true);
    setTimeout(() => setSettingsSavedBanner(false), 1800);
  };

  const handleResetAllStudioSettings = () => {
    playTapBeep();
    const fresh = resetVideoStudioSettings();
    setStudioSettings(fresh);
    setRecorderMode(isScreenCaptureSupported() ? fresh.defaultRecorderMode : 'app_screen');
    setRecorderQuality(fresh.recorderQuality);
    setRecIncludeMic(fresh.includeMic);
    setRecIncludeSystemAudio(fresh.includeSystemAudio);
    setCamBubble({
      enabled: fresh.bubbleEnabled,
      shape: fresh.bubbleShape,
      corner: fresh.bubbleCorner,
      sizePct: fresh.bubbleSizePct,
      mirror: fresh.bubbleMirror
    });
    setSocialFormat(fresh.defaultSocialFormat);
    setExportResolution(fresh.defaultExportResolution);
    setExportContainer(fresh.defaultExportContainer);
    playValidationBeep();
    setSettingsSavedBanner(true);
    setTimeout(() => setSettingsSavedBanner(false), 2000);
  };

  const handleScanMediaDevices = async (requestPermission = true) => {
    setIsScanningDevices(true);
    try {
      const lists = await listAvailableMediaDevices(requestPermission);
      setAvailableCameras(lists.cameras);
      setAvailableMics(lists.microphones);
    } finally {
      setIsScanningDevices(false);
    }
  };

  // Détection initiale silencieuse des périphériques audio/vidéo à l'ouverture des Paramètres
  useEffect(() => {
    if (activePanel === 'SETTINGS' && availableCameras.length === 0 && availableMics.length === 0) {
      handleScanMediaDevices(false);
    }
  }, [activePanel]);

  // Mise à jour live de la bulle caméra (rond/carré, coin, taille, ON/OFF) même pendant l'enregistrement + persistance
  useEffect(() => {
    recorderSessionRef.current?.updateBubbleConfig(camBubble);
    setStudioSettings((prev) => {
      if (
        prev.bubbleEnabled === camBubble.enabled &&
        prev.bubbleShape === camBubble.shape &&
        prev.bubbleCorner === camBubble.corner &&
        prev.bubbleSizePct === camBubble.sizePct &&
        prev.bubbleMirror === camBubble.mirror
      ) {
        return prev;
      }
      const next = {
        ...prev,
        bubbleEnabled: camBubble.enabled,
        bubbleShape: camBubble.shape,
        bubbleCorner: camBubble.corner,
        bubbleSizePct: camBubble.sizePct,
        bubbleMirror: camBubble.mirror
      };
      saveVideoStudioSettings(next);
      return next;
    });
  }, [camBubble]);

  // Chronomètre REC
  useEffect(() => {
    if (!isScreenRecording || isScreenRecPaused) return;
    const id = window.setInterval(() => setRecElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isScreenRecording, isScreenRecPaused]);

  // Nettoyage strict des flux caméra/écran si le studio est fermé
  useEffect(() => {
    return () => {
      recorderSessionRef.current?.stop();
      recorderSessionRef.current = null;
    };
  }, []);

  const formatRecTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleStartScreenRecording = async () => {
    setRecErrorMsg(null);
    setRecStatusMsg(null);
    playTapBeep();

    // Compte à rebours configurable (0s / 3s / 5s)
    if (studioSettings.countdownSec > 0) {
      for (let c = studioSettings.countdownSec; c >= 1; c--) {
        setRecCountdownValue(c);
        playTapBeep();
        await new Promise((r) => setTimeout(r, 850));
      }
      setRecCountdownValue(null);
    }

    try {
      const session = new ProScreenRecorderSession({
        mode: recorderMode,
        quality: recorderQuality,
        aspectRatio: studioSettings.recorderAspectRatio,
        fps: studioSettings.recorderFps,
        outputFormat: studioSettings.recorderOutputFormat,
        hideBrowserAddressBar: studioSettings.hideBrowserAddressBar,
        captureAngle: studioSettings.captureAngle,
        autoDownload: studioSettings.autoDownloadOnStop,
        includeMic: recIncludeMic,
        includeSystemAudio: recIncludeSystemAudio,
        cameraDeviceId: studioSettings.selectedCameraDeviceId || undefined,
        micDeviceId: studioSettings.selectedMicDeviceId || undefined,
        facingMode: recFacingMode,
        bubble: camBubble,
        watermark: {
          enabled: studioSettings.watermarkEnabled,
          text: studioSettings.watermarkText,
          logoDataUrl: studioSettings.watermarkLogoDataUrl || undefined,
          corner: studioSettings.watermarkCorner,
          opacity: studioSettings.watermarkOpacity,
          color: studioSettings.watermarkColor,
          sizePct: studioSettings.watermarkSizePct
        },
        touchTrackingEnabled,
        initialBrushStrokes: brushStrokesRef.current,
        previewCanvas: recorderPreviewCanvasRef.current,
        onStop: (result) => {
          setIsScreenRecording(false);
          setIsScreenRecPaused(false);
          setIsSemiCircleMenuOpen(false);
          setIsDrawingActiveOnScreen(false);
          setLastRecordedMedia(result);
          recorderSessionRef.current = null;
          playValidationBeep();
          setRecStatusMsg(
            studioSettings.autoDownloadOnStop
              ? `✅ Enregistrement terminé (${result.durationSec}s) et téléchargé directement sur votre appareil !`
              : `✅ Enregistrement terminé (${result.durationSec}s) — prêt à télécharger ou monter.`
          );
          if (studioSettings.autoLoadIntoTimeline) {
            setSourceFile(result.file);
            setEncodeResult(null);
            setEncodeError(null);
            setTimelineClips([]);
            setSelectedClipId('');
            setHistoryPast([]);
            setHistoryFuture([]);
            setCurrentVideoTime(0);
            setPreviewUrl(result.url);
            setActivePanel('EDIT');
          }
        },
        onError: (msg) => {
          setRecErrorMsg(msg);
          setIsScreenRecording(false);
          setIsScreenRecPaused(false);
          setIsSemiCircleMenuOpen(false);
          setIsDrawingActiveOnScreen(false);
          recorderSessionRef.current = null;
        }
      });
      recorderSessionRef.current = session;
      await session.start({
        includeMic: recIncludeMic,
        includeSystemAudio: recIncludeSystemAudio,
        facingMode: recFacingMode
      });
      setRecElapsedSec(0);
      setIsScreenRecording(true);
      setIsScreenRecPaused(false);
      setIsSemiCircleMenuOpen(false);
      setIsDrawingActiveOnScreen(false);
      setRecStatusMsg(
        `🔴 Enregistrement ${studioSettings.recorderAspectRatio} (${recorderQuality} • ${studioSettings.recorderFps}fps) en cours... Glissez le doigt vers le bord gauche pour ouvrir le demi-cercle pinceau.`
      );
    } catch (err: any) {
      recorderSessionRef.current?.stop();
      recorderSessionRef.current = null;
      setIsScreenRecording(false);
      setIsSemiCircleMenuOpen(false);
      setIsDrawingActiveOnScreen(false);
      setRecCountdownValue(null);
      setRecErrorMsg(err?.message || 'Partage d\'écran annulé ou autorisation caméra/micro refusée.');
      playCancelSound();
    }
  };

  // Synchronisation live du suivi des touchés du doigt
  useEffect(() => {
    recorderSessionRef.current?.setTouchTrackingEnabled(touchTrackingEnabled);
    updateStudioSetting('touchTrackingEnabled', touchTrackingEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [touchTrackingEnabled]);

  // Détection du glisser du doigt vers/depuis l'extrémité gauche de l'écran pendant l'enregistrement + suivi passif des touchés
  useEffect(() => {
    if (!isScreenRecording) return;
    let swipeStartX: number | null = null;
    let swipeStartY: number | null = null;
    let swipeTriggered = false;

    const getNorm = (clientX: number, clientY: number) => ({
      nx: Math.max(0, Math.min(1, clientX / Math.max(1, window.innerWidth))),
      ny: Math.max(0, Math.min(1, clientY / Math.max(1, window.innerHeight)))
    });

    const onPointerDown = (e: PointerEvent) => {
      swipeStartX = e.clientX;
      swipeStartY = e.clientY;
      swipeTriggered = false;
      if (touchTrackingEnabled && !isDrawingActiveOnScreen) {
        const { nx, ny } = getNorm(e.clientX, e.clientY);
        recorderSessionRef.current?.pushTouchEvent('start', e.pointerId, nx, ny);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (touchTrackingEnabled && !isDrawingActiveOnScreen && (e.buttons > 0 || e.pointerType === 'touch')) {
        const { nx, ny } = getNorm(e.clientX, e.clientY);
        recorderSessionRef.current?.pushTouchEvent('move', e.pointerId, nx, ny);
      }
      if (swipeStartX === null || swipeStartY === null || swipeTriggered) return;
      const dx = e.clientX - swipeStartX;
      const dy = Math.abs(e.clientY - swipeStartY);
      if (dy > 90) return;

      // Ouverture du demi-cercle : glisser vers l'extrémité gauche OU depuis le bord gauche vers la droite
      const swipedTowardLeftEdge = dx <= -45 && e.clientX <= 120;
      const swipedFromLeftEdge = swipeStartX <= 48 && dx >= 28;
      if (swipedTowardLeftEdge || swipedFromLeftEdge) {
        swipeTriggered = true;
        playTapBeep();
        setIsSemiCircleMenuOpen(true);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (touchTrackingEnabled && !isDrawingActiveOnScreen) {
        const { nx, ny } = getNorm(e.clientX, e.clientY);
        recorderSessionRef.current?.pushTouchEvent('end', e.pointerId, nx, ny);
      }
      swipeStartX = null;
      swipeStartY = null;
      swipeTriggered = false;
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [isScreenRecording, touchTrackingEnabled, isDrawingActiveOnScreen]);

  // Boucle d'aperçu temps réel pour le Pinceau Multicolore & Suivi du Doigt (avant enregistrement + overlay plein écran)
  useEffect(() => {
    const needsFullScreenCanvas = isScreenRecording && (isDrawingActiveOnScreen || brushStrokeCount > 0 || touchTrackingEnabled);
    if (activePanel !== 'RECORD' && !needsFullScreenCanvas) return;
    let rafId = 0;
    const renderOverlay = () => {
      const now = Date.now();
      // Nettoyer les tracés laser expirés & anciens touchés
      if (brushStrokesRef.current.some((s) => s.laserFade && now - s.createdAt > 2650)) {
        brushStrokesRef.current = brushStrokesRef.current.filter((s) => !s.laserFade || now - s.createdAt <= 2650);
        setBrushStrokeCount(brushStrokesRef.current.length);
      }
      previewTouchIndicatorsRef.current = previewTouchIndicatorsRef.current.filter(
        (t) => t.active || now - t.lastMovedAt < 650
      );

      // Dessin sur l'overlay de prévisualisation quand pas d'enregistrement en cours
      if (!isScreenRecording && previewOverlayCanvasRef.current) {
        const c = previewOverlayCanvasRef.current;
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, c.width, c.height);
          drawBrushStrokesOnCanvas(ctx, c.width, c.height, brushStrokesRef.current, now);
          if (touchTrackingEnabled) {
            drawTouchTrackingOnCanvas(ctx, c.width, c.height, previewTouchIndicatorsRef.current, now);
          }
        }
      }

      // Dessin sur le canvas plein écran transparent pendant l'enregistrement
      if (isScreenRecording && fullScreenDrawCanvasRef.current) {
        const fc = fullScreenDrawCanvasRef.current;
        if (fc.width !== window.innerWidth || fc.height !== window.innerHeight) {
          fc.width = window.innerWidth;
          fc.height = window.innerHeight;
        }
        const fctx = fc.getContext('2d');
        if (fctx) {
          fctx.clearRect(0, 0, fc.width, fc.height);
          drawBrushStrokesOnCanvas(fctx, fc.width, fc.height, brushStrokesRef.current, now);
          if (touchTrackingEnabled) {
            drawTouchTrackingOnCanvas(fctx, fc.width, fc.height, previewTouchIndicatorsRef.current, now);
          }
        }
      }

      rafId = requestAnimationFrame(renderOverlay);
    };
    rafId = requestAnimationFrame(renderOverlay);
    return () => cancelAnimationFrame(rafId);
  }, [activePanel, isScreenRecording, isDrawingActiveOnScreen, brushStrokeCount, touchTrackingEnabled]);

  const pushPreviewTouch = (type: 'start' | 'move' | 'end', pointerId: number, normX: number, normY: number) => {
    recorderSessionRef.current?.pushTouchEvent(type, pointerId, normX, normY);
    if (!touchTrackingEnabled) return;
    const now = Date.now();
    const x = Math.max(0, Math.min(1, normX));
    const y = Math.max(0, Math.min(1, normY));
    const list = previewTouchIndicatorsRef.current;
    if (type === 'start') {
      const ex = list.find((t) => t.id === pointerId);
      if (ex) {
        ex.x = x; ex.y = y; ex.startedAt = now; ex.lastMovedAt = now; ex.active = true; ex.trail = [{ x, y, t: now }];
      } else {
        list.push({ id: pointerId, x, y, startedAt: now, lastMovedAt: now, active: true, trail: [{ x, y, t: now }] });
      }
    } else if (type === 'move') {
      const ex = list.find((t) => t.id === pointerId);
      if (ex) {
        ex.x = x; ex.y = y; ex.lastMovedAt = now;
        ex.trail.push({ x, y, t: now });
        if (ex.trail.length > 24) ex.trail = ex.trail.slice(-24);
      }
    } else if (type === 'end') {
      const ex = list.find((t) => t.id === pointerId);
      if (ex) {
        ex.x = x; ex.y = y; ex.lastMovedAt = now; ex.active = false;
      }
    }
  };

  const getNormalizedCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handleDrawPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const { x, y } = getNormalizedCanvasPos(e);
    pushPreviewTouch('start', e.pointerId, x, y);

    if (!brushEnabled) return;
    const now = Date.now();
    const strokeId = `stroke-${now}-${Math.random().toString(36).slice(2, 6)}`;
    activeStrokeIdRef.current = strokeId;
    const isRainbow = brushColor === 'rainbow';
    rainbowHueRef.current = (rainbowHueRef.current + 12) % 360;
    const newStroke: BrushStroke = {
      id: strokeId,
      points: [{ x, y, hue: rainbowHueRef.current, t: now }],
      color: isRainbow ? '#EC4899' : brushColor,
      isRainbow,
      lineWidth: brushSize,
      laserFade: brushLaserFade,
      createdAt: now
    };
    brushStrokesRef.current = [...brushStrokesRef.current, newStroke];
    setBrushStrokeCount(brushStrokesRef.current.length);
    recorderSessionRef.current?.setBrushStrokes(brushStrokesRef.current);
  };

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getNormalizedCanvasPos(e);
    if (e.buttons > 0 || e.pointerType === 'touch') {
      pushPreviewTouch('move', e.pointerId, x, y);
    }

    if (!brushEnabled || !activeStrokeIdRef.current) return;
    const now = Date.now();
    const target = brushStrokesRef.current.find((s) => s.id === activeStrokeIdRef.current);
    if (!target) return;
    rainbowHueRef.current = (rainbowHueRef.current + 8) % 360;
    target.points.push({ x, y, hue: rainbowHueRef.current, t: now });
    recorderSessionRef.current?.setBrushStrokes([...brushStrokesRef.current]);
  };

  const handleDrawPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { x, y } = getNormalizedCanvasPos(e);
    pushPreviewTouch('end', e.pointerId, x, y);
    activeStrokeIdRef.current = null;
  };

  const handleUndoBrush = () => {
    playTapBeep();
    brushStrokesRef.current = brushStrokesRef.current.slice(0, -1);
    setBrushStrokeCount(brushStrokesRef.current.length);
    recorderSessionRef.current?.setBrushStrokes(brushStrokesRef.current);
  };

  const handleClearBrush = () => {
    playTapBeep();
    brushStrokesRef.current = [];
    setBrushStrokeCount(0);
    recorderSessionRef.current?.setBrushStrokes([]);
  };

  const handleStartNativePhoneRecorder = async () => {
    setRecErrorMsg(null);
    setRecStatusMsg(null);
    playTapBeep();

    if (nativePhoneRecAvailable) {
      try {
        await startNativePhoneScreenRecording({
          quality: recorderQuality,
          includeMic: recIncludeMic
        });
        setIsNativePhoneRecording(true);
        setRecElapsedSec(0);
        setRecStatusMsg('📱 Enregistreur natif du téléphone actif ! Naviguez sur votre téléphone puis revenez ici pour arrêter.');
      } catch (err: any) {
        setRecErrorMsg(err?.message || 'Impossible de démarrer l\'enregistreur natif du téléphone.');
        playCancelSound();
      }
      return;
    }

    // Sur navigateur mobile web : ouvrir le lanceur / importateur natif du téléphone
    setShowPhoneNativeHelper(true);
  };

  const handleStopNativePhoneRecording = async () => {
    playTapBeep();
    try {
      const result = await stopNativePhoneScreenRecording();
      setIsNativePhoneRecording(false);
      setLastRecordedMedia(result);
      playValidationBeep();
      setRecStatusMsg(`✅ Enregistrement téléphone terminé (${result.durationSec}s) — prêt à télécharger ou monter !`);
      if (studioSettings.autoLoadIntoTimeline) {
        setSourceFile(result.file);
        setEncodeResult(null);
        setEncodeError(null);
        setTimelineClips([]);
        setSelectedClipId('');
        setHistoryPast([]);
        setHistoryFuture([]);
        setCurrentVideoTime(0);
        setPreviewUrl(result.url);
        setActivePanel('EDIT');
      }
    } catch (err: any) {
      setIsNativePhoneRecording(false);
      setRecErrorMsg(err?.message || 'Erreur lors de la récupération de la vidéo du téléphone.');
      playCancelSound();
    }
  };

  const handleImportNativePhoneVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const url = URL.createObjectURL(file);
    const result: RecordedMediaResult = {
      file,
      blob: file,
      url,
      mimeType: file.type || 'video/mp4',
      durationSec: 0,
      sizeBytes: file.size
    };
    setLastRecordedMedia(result);
    setShowPhoneNativeHelper(false);
    playValidationBeep();
    setRecStatusMsg(`✅ Vidéo du téléphone importée (${file.name}) ! Cliquez sur « Monter dans la Timeline » ou téléchargez-la.`);
  };

  const watermarkLogoInputRef = useRef<HTMLInputElement | null>(null);

  // Mise à jour live de la signature / filigrane même pendant l'enregistrement
  useEffect(() => {
    recorderSessionRef.current?.updateWatermarkConfig({
      enabled: studioSettings.watermarkEnabled,
      text: studioSettings.watermarkText,
      logoDataUrl: studioSettings.watermarkLogoDataUrl || undefined,
      corner: studioSettings.watermarkCorner,
      opacity: studioSettings.watermarkOpacity,
      color: studioSettings.watermarkColor,
      sizePct: studioSettings.watermarkSizePct
    });
  }, [
    studioSettings.watermarkEnabled,
    studioSettings.watermarkText,
    studioSettings.watermarkLogoDataUrl,
    studioSettings.watermarkCorner,
    studioSettings.watermarkOpacity,
    studioSettings.watermarkColor,
    studioSettings.watermarkSizePct
  ]);

  const handleImportWatermarkLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Redimensionner proprement (max 220px) pour persistance légère dans localStorage
        const maxSide = 220;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, c.width, c.height);
          const dataUrl = c.toDataURL('image/png');
          updateStudioSetting('watermarkLogoDataUrl', dataUrl);
          if (!studioSettings.watermarkEnabled) {
            updateStudioSetting('watermarkEnabled', true);
          }
          playValidationBeep();
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handlePauseResumeScreenRecording = () => {
    const s = recorderSessionRef.current;
    if (!s || !isScreenRecording) return;
    playTapBeep();
    if (isScreenRecPaused) {
      s.resume();
      setIsScreenRecPaused(false);
      setRecStatusMsg('🔴 Enregistrement repris.');
    } else {
      s.pause();
      setIsScreenRecPaused(true);
      setRecStatusMsg('⏸️ Enregistrement en pause.');
    }
  };

  const handleStopScreenRecording = () => {
    playValidationBeep();
    recorderSessionRef.current?.stop();
  };

  const handleTakeScreenScreenshot = async () => {
    setRecErrorMsg(null);
    playTapBeep();
    try {
      if (recorderSessionRef.current && isScreenRecording) {
        const filename = await recorderSessionRef.current.takeScreenshotPng();
        playValidationBeep();
        setRecStatusMsg(`📸 Capture d'image téléchargée : ${filename}`);
      } else {
        const shot = await captureOneShotScreenPng(camBubble, {
          enabled: studioSettings.watermarkEnabled,
          text: studioSettings.watermarkText,
          logoDataUrl: studioSettings.watermarkLogoDataUrl || undefined,
          corner: studioSettings.watermarkCorner,
          opacity: studioSettings.watermarkOpacity,
          color: studioSettings.watermarkColor,
          sizePct: studioSettings.watermarkSizePct
        });
        setLastScreenshot(shot);
        playValidationBeep();
        setRecStatusMsg(`📸 Capture d'écran téléchargée directement : ${shot.filename}`);
      }
    } catch (err: any) {
      playCancelSound();
      setRecErrorMsg(err?.message || 'Capture d\'image annulée ou non supportée sur cet appareil.');
    }
  };

  const handleLoadRecordedIntoTimeline = () => {
    if (!lastRecordedMedia) return;
    playValidationBeep();
    setSourceFile(lastRecordedMedia.file);
    setEncodeResult(null);
    setEncodeError(null);
    setTimelineClips([]);
    setSelectedClipId('');
    setHistoryPast([]);
    setHistoryFuture([]);
    setCurrentVideoTime(0);
    setPreviewUrl(lastRecordedMedia.url);
    setActivePanel('EDIT');
  };

  const handleAddExtraClip = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playValidationBeep();
    const url = URL.createObjectURL(file);
    const probe = document.createElement('video');
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const dur = Math.max(1, Number((probe.duration || 10).toFixed(2)));
      const newId = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const newClip: TimelineClip = {
        id: newId,
        label: `Clip ${timelineClips.length + 1}`,
        sourceUrl: url,
        sourceFile: file,
        startSec: 0,
        endSec: dur,
        sourceDurationSec: dur,
        speed: 1,
        muted: false
      };
      pushTimelineState([...timelineClips, newClip], newId, `➕ "${file.name}" ajouté à la timeline (${dur}s).`);
    };
    probe.src = url;
    e.target.value = '';
  };

  // Initialise automatiquement le Clip 1 quand une vidéo source arrive
  useEffect(() => {
    if (previewUrl && timelineClips.length === 0) {
      const initDur = Math.max(1, videoDuration || 30);
      const id = `clip_main_${Date.now()}`;
      setTimelineClips([
        {
          id,
          label: 'Clip 1',
          sourceUrl: previewUrl,
          sourceFile,
          startSec: 0,
          endSec: initDur,
          sourceDurationSec: initDur,
          speed: 1,
          muted: false
        }
      ]);
      setSelectedClipId(id);
    }
  }, [previewUrl, sourceFile, videoDuration, timelineClips.length]);

  // =========================================================================
  // CALQUES VISUELS SUPERPOSÉS (LOGOS, IMAGES PiP, STICKERS REDIMENSIONNABLES)
  // =========================================================================
  const [visualLayers, setVisualLayers] = useState<VisualOverlayLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('');
  const overlayImageInputRef = useRef<HTMLInputElement | null>(null);

  const selectedVisualLayer = useMemo(
    () => visualLayers.find(l => l.id === selectedLayerId) || visualLayers[0] || null,
    [visualLayers, selectedLayerId]
  );

  const handleImportOverlayImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playValidationBeep();
    const url = URL.createObjectURL(file);
    const id = `layer_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const newLayer: VisualOverlayLayer = {
      id,
      kind: 'image',
      label: file.name.replace(/\.[^/.]+$/, '').slice(0, 18) || 'Logo / Image',
      imageUrl: url,
      xPct: 82, // Coin Haut-Droite par défaut (style logo YouTubeur / TV)
      yPct: 14,
      sizePct: 24,
      opacity: 1,
      shape: 'rounded',
      rotationDeg: 0
    };
    setVisualLayers(prev => [...prev, newLayer]);
    setSelectedLayerId(id);
    e.target.value = '';
  };

  const handleAddPresetSticker = (badgeText: string, badgeBg: string) => {
    playTapBeep();
    const id = `badge_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const newLayer: VisualOverlayLayer = {
      id,
      kind: 'badge',
      label: badgeText,
      badgeText,
      badgeBg,
      xPct: 24, // Coin Haut-Gauche par défaut
      yPct: 14,
      sizePct: 32,
      opacity: 1,
      shape: 'rounded',
      rotationDeg: 0
    };
    setVisualLayers(prev => [...prev, newLayer]);
    setSelectedLayerId(id);
  };

  const handleUpdateVisualLayer = (layerId: string, patch: Partial<VisualOverlayLayer>) => {
    setVisualLayers(prev => prev.map(l => (l.id === layerId ? { ...l, ...patch } : l)));
  };

  const handleDeleteVisualLayer = (layerId: string) => {
    playTapBeep();
    setVisualLayers(prev => {
      const next = prev.filter(l => l.id !== layerId);
      if (selectedLayerId === layerId) {
        setSelectedLayerId(next[0]?.id || '');
      }
      return next;
    });
  };

  const activeBackdropUrl = useMemo(() => {
    if (customBackdropUrl) return customBackdropUrl;
    const preset = STUDIO_BACKDROP_PRESETS.find(p => p.id === selectedBackdropId);
    return preset?.type === 'image' ? preset.value : '';
  }, [customBackdropUrl, selectedBackdropId]);

  const activeBackdropGradient = useMemo(() => {
    if (customBackdropUrl) return '';
    const preset = STUDIO_BACKDROP_PRESETS.find(p => p.id === selectedBackdropId);
    return preset?.type === 'gradient' ? preset.value : '';
  }, [customBackdropUrl, selectedBackdropId]);

  // Chargement image d'arrière-plan pour le canvas Chroma Key (avec proxy CORS Northflank automatique en repli)
  useEffect(() => {
    if (!activeBackdropUrl) {
      bgImageObjRef.current = null;
      return;
    }
    let cancelled = false;
    let triedProxy = false;

    const loadImg = (urlToLoad: string) => {
      const img = new Image();
      if (!urlToLoad.startsWith('data:') && !urlToLoad.startsWith('blob:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => {
        if (cancelled) return;
        bgImageObjRef.current = img;
        setBackdropStatusMsg(prev => (prev && prev.includes('CORS') ? null : prev));
      };
      img.onerror = () => {
        if (cancelled) return;
        if (!triedProxy && /^https?:\/\//i.test(urlToLoad)) {
          triedProxy = true;
          const proxyUrl = `${getApiBaseUrl()}/api/ai/backdrop-proxy?url=${encodeURIComponent(urlToLoad)}`;
          loadImg(proxyUrl);
          return;
        }
        bgImageObjRef.current = null;
        setBackdropStatusMsg('⚠️ Image de décor bloquée par CORS ou inaccessible. Importez une image locale ou choisissez un décor dégradé.');
      };
      img.src = urlToLoad;
    };

    loadImg(activeBackdropUrl);
    return () => {
      cancelled = true;
    };
  }, [activeBackdropUrl]);

  // Boucle de rendu Live Chroma Key YCbCr + Anti-Spill sur le Canvas quand activé
  useEffect(() => {
    if (chromaConfig.mode === 'none' || !previewUrl) return;
    let rafId = 0;
    let reportedTaintError = false;
    const offscreen = document.createElement('canvas');
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true });

    const loop = () => {
      const video = videoPreviewRef.current;
      const canvas = chromaCanvasRef.current;
      if (video && canvas && offCtx && video.readyState >= 2) {
        const fmt = SOCIAL_FORMATS[socialFormat];
        const renderW = Math.min(480, fmt.width);
        const renderH = Math.round(renderW * (fmt.height / fmt.width));
        if (canvas.width !== renderW || canvas.height !== renderH) {
          canvas.width = renderW;
          canvas.height = renderH;
          offscreen.width = renderW;
          offscreen.height = renderH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          try {
            renderChromaKeyFrame(
              ctx,
              offCtx,
              video,
              renderW,
              renderH,
              chromaConfig,
              bgImageObjRef.current,
              activeBackdropGradient,
              VIDEO_FILTERS.find(f => f.id === selectedFilterId)?.css || ''
            );
          } catch (err: any) {
            if (!reportedTaintError && (err?.name === 'SecurityError' || /tainted|cross-origin/i.test(err?.message || ''))) {
              reportedTaintError = true;
              setBackdropStatusMsg('⚠️ Vidéo distante bloquée par CORS pour le Fond Vert. Importez le fichier vidéo depuis votre appareil.');
            }
          }
        }
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [chromaConfig, previewUrl, socialFormat, activeBackdropGradient, selectedFilterId]);

  const handleGenerateGeminiBackdrop = async () => {
    if (!geminiBackdropPrompt.trim()) {
      setEncodeError('Décrivez le décor d\'arrière-plan souhaité (ex: Studio YouTube néon bleu).');
      return;
    }
    if (typeof credits === 'number' && credits < 2) {
      playCancelSound();
      setEncodeError('Crédits insuffisants : 2 crédits requis pour générer un Décor IA Gemini.');
      onOpenRecharge?.();
      return;
    }
    setIsGeneratingBackdrop(true);
    setEncodeError(null);
    setBackdropStatusMsg('Gemini IA prépare le décor Studio photoréaliste...');
    try {
      const res = await fetchLiveApiWithFailover(
        '/api/ai/backdrop-generate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: geminiBackdropPrompt.trim(),
            aspectRatio: socialFormat
          })
        },
        { timeoutMs: 25000 }
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json.imageUrl) {
        throw new Error(json?.error || 'Impossible de générer le décor IA.');
      }
      if (onConsumeCredits) {
        await onConsumeCredits(2, 'Décor IA Gemini (Studio Vidéo)');
      }
      setCustomBackdropUrl(json.imageUrl);
      if (chromaConfig.mode === 'none') {
        setChromaConfig(c => ({ ...c, mode: 'green_screen' }));
      }
      playValidationBeep();
      setBackdropStatusMsg('✅ Décor généré par Gemini IA et appliqué en direct !');
    } catch (err: any) {
      playCancelSound();
      setEncodeError(err?.message || 'Erreur lors de la génération du décor IA.');
      setBackdropStatusMsg(null);
    } finally {
      setIsGeneratingBackdrop(false);
    }
  };

  const handleCustomBgImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playTapBeep();
    setCustomBackdropUrl(URL.createObjectURL(file));
    if (chromaConfig.mode === 'none') {
      setChromaConfig(c => ({ ...c, mode: 'green_screen' }));
    }
    setBackdropStatusMsg(`✅ Photo de fond chargée : ${file.name}`);
  };

  useEffect(() => {
    if (initialVideoUrl && !sourceFile) {
      setPreviewUrl(initialVideoUrl);
    }
  }, [initialVideoUrl, sourceFile]);

  useEffect(() => {
    return () => {
      if (audioPreviewRef.current) {
        audioPreviewRef.current.pause();
      }
    };
  }, []);

  const activeFilterCss = useMemo(
    () => VIDEO_FILTERS.find(f => f.id === selectedFilterId)?.css || '',
    [selectedFilterId]
  );

  const activeMotionPack = useMemo(
    () => MOTION_DESIGN_PACK.find(m => m.id === motionDesignId) || MOTION_DESIGN_PACK[0],
    [motionDesignId]
  );

  const activeAnimationPack = useMemo(
    () => ANIMATION_PACK.find(a => a.id === motionAnimId) || ANIMATION_PACK[0],
    [motionAnimId]
  );

  const combinedOverlayText = useMemo(() => {
    const tagPrefix = activeMotionPack.pillTag ? `[${activeMotionPack.pillTag}] ` : '';
    const main = [overlayHeadline.trim(), overlayPrice.trim(), overlayContact.trim()]
      .filter(Boolean)
      .join(' • ');
    return main ? `${tagPrefix}${main}` : '';
  }, [activeMotionPack.pillTag, overlayHeadline, overlayPrice, overlayContact]);

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playTapBeep();
    setSourceFile(file);
    setEncodeResult(null);
    setEncodeError(null);
    const localUrl = URL.createObjectURL(file);
    setTimelineClips([]);
    setSelectedClipId('');
    setHistoryPast([]);
    setHistoryFuture([]);
    setCurrentVideoTime(0);
    setPreviewUrl(localUrl);
  };

  const handleAudioFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    playTapBeep();
    setRawVoiceBlob(file);
    setRawVoiceUrl(URL.createObjectURL(file));
    setEnhancedVoiceUrl(null);
    setDspStatusMsg(`Fichier audio importé : ${file.name}. Cliquez sur « Appliquer DSP Studio » pour nettoyer et égaliser.`);
  };

  // Encodage final via videoEncoderService.ts -> téléchargement direct local (0 stockage Cloud)
  const handleCompileAndDownload = async () => {
    setEncodeError(null);
    setEncodeResult(null);

    const needsHdExportCredits = isFreeTier && exportResolution === '1080p';
    if (needsHdExportCredits && typeof credits === 'number' && credits < 2) {
      playCancelSound();
      setEncodeError(
        'Crédits insuffisants : 2 crédits requis pour l\'Export HD 1080p sur Plan Gratuit (480p/720p gratuits ou passez à un plan payant).'
      );
      onOpenRecharge?.();
      return;
    }

    let inputBlob: File | Blob | null = sourceFile;
    if (!inputBlob && previewUrl) {
      try {
        setIsEncoding(true);
        setEncodeProgress(5);
        const res = await fetch(previewUrl);
        if (!res.ok) throw new Error('Impossible de charger la vidéo distante pour encodage local.');
        inputBlob = await res.blob();
      } catch {
        setIsEncoding(false);
        setEncodeError(
          'Cette vidéo distante bloque la lecture directe (CORS). Téléchargez-la d\'abord puis importez le fichier ici avec « Importer Vidéo ».'
        );
        return;
      }
    }

    if (!inputBlob) {
      setEncodeError('Importez d\'abord une vidéo depuis votre appareil (ou générez-en une dans le studio).');
      return;
    }

    setIsEncoding(true);
    setEncodeProgress(10);

    // Si incrustation Fond Vert / Décor IA active sans clips timeline : enregistrer le Canvas composé (YCbCr + Anti-Spill + Décor + AudioContext mix)
    if (chromaConfig.mode !== 'none' && timelineClips.length === 0 && videoPreviewRef.current && chromaCanvasRef.current && typeof MediaRecorder !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = AudioCtx ? new AudioCtx() : null;
      const extraAudioEls: HTMLAudioElement[] = [];
      try {
        const videoEl = videoPreviewRef.current;
        const canvasEl = chromaCanvasRef.current;
        const targetSec = Math.min(maxDurationSec, Math.max(2, Math.round(videoEl.duration || maxDurationSec)));

        if (audioCtx && audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        const audioDest = audioCtx ? audioCtx.createMediaStreamDestination() : null;

        const canvasStream = canvasEl.captureStream(24);
        const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

        if (audioCtx && audioDest) {
          try {
            const vStream = (videoEl as any).captureStream?.() || (videoEl as any).mozCaptureStream?.();
            if (vStream && vStream.getAudioTracks().length > 0) {
              const vSrc = audioCtx.createMediaStreamSource(new MediaStream(vStream.getAudioTracks()));
              vSrc.connect(audioDest);
            }
          } catch {}

          const attachExtraAudio = (url: string | undefined, vol: number, loop: boolean) => {
            if (!url) return;
            try {
              const aEl = document.createElement('audio');
              aEl.crossOrigin = 'anonymous';
              aEl.src = url;
              aEl.loop = loop;
              const src = audioCtx.createMediaElementSource(aEl);
              const gain = audioCtx.createGain();
              gain.gain.value = vol;
              src.connect(gain);
              gain.connect(audioDest);
              extraAudioEls.push(aEl);
            } catch {}
          };

          const selectedMusicUrl = PRO_AUDIO_LIBRARY.find((t) => t.id === playingTrackId)?.url;
          attachExtraAudio(enhancedVoiceUrl || rawVoiceUrl || undefined, 1, false);
          attachExtraAudio(selectedMusicUrl || undefined, 0.35, true);

          tracks.push(...audioDest.stream.getAudioTracks());
        } else {
          try {
            const vStream = (videoEl as any).captureStream?.() || (videoEl as any).mozCaptureStream?.();
            if (vStream) {
              vStream.getAudioTracks().forEach((t: MediaStreamTrack) => tracks.push(t));
            }
          } catch {}
        }

        const combinedStream = new MediaStream(tracks);
        const mp4Chroma = exportContainer === 'mp4'
          ? ['video/mp4;codecs=avc1,mp4a', 'video/mp4;codecs=avc1', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m))
          : undefined;
        const webmChroma = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
        const preferredChromaMime = mp4Chroma || webmChroma;
        const recorder = preferredChromaMime
          ? new MediaRecorder(combinedStream, { mimeType: preferredChromaMime, videoBitsPerSecond: 1_800_000 })
          : new MediaRecorder(combinedStream, { videoBitsPerSecond: 1_800_000 });
        const mimeType = recorder.mimeType || preferredChromaMime || 'video/mp4';
        const chromaExt = mimeType.toLowerCase().includes('webm') ? 'webm' : 'mp4';
        const chunks: Blob[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        const recordedBlob = await new Promise<Blob>((resolve, reject) => {
          recorder.onerror = () => reject(new Error('Erreur enregistrement vidéo Fond Vert.'));
          recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));

          videoEl.currentTime = 0;
          recorder.start(250);
          videoEl.play().catch(() => {});
          for (const extraEl of extraAudioEls) {
            extraEl.play().catch(() => {});
          }

          const startTime = Date.now();
          const tick = setInterval(() => {
            const elapsed = (Date.now() - startTime) / 1000;
            setEncodeProgress(Math.min(98, Math.round((elapsed / targetSec) * 100)));
            if (elapsed >= targetSec || videoEl.ended) {
              clearInterval(tick);
              videoEl.pause();
              if (recorder.state !== 'inactive') recorder.stop();
            }
          }, 150);
        });

        const outFile = new File([recordedBlob], `nana-chroma-${socialFormat.replace(':', 'x')}-${Date.now()}.${chromaExt}`, { type: mimeType });
        if (needsHdExportCredits && onConsumeCredits) {
          await onConsumeCredits(2, 'Export HD 1080p (Plan Gratuit)');
        }
        setEncodeProgress(100);
        setEncodeResult({
          file: outFile,
          originalSizeBytes: inputBlob.size,
          encodedSizeBytes: outFile.size,
          savingsPercent: 0,
          durationSec: targetSec,
          width: canvasEl.width,
          height: canvasEl.height,
          elapsedMs: targetSec * 1000,
          engine: 'webcodecs-hardware'
        });
        playValidationBeep();

        const dlUrl = URL.createObjectURL(outFile);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = outFile.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(dlUrl), 15000);
        setIsEncoding(false);
        return;
      } catch (chromaErr: any) {
        playCancelSound();
        setEncodeError(chromaErr?.message || 'Erreur lors de la compilation Fond Vert.');
        setIsEncoding(false);
        return;
      } finally {
        for (const extraEl of extraAudioEls) {
          try {
            extraEl.pause();
            extraEl.src = '';
          } catch {}
        }
        if (audioCtx) {
          audioCtx.close().catch(() => {});
        }
      }
    }

    // Si la timeline, un texte, des sous-titres, un filtre ou des calques visuels sont actifs -> rendu Canvas complet (couleurs & textes garantis)
    const isTimelineEdited =
      visualLayers.length > 0 ||
      Boolean(combinedOverlayText) ||
      subtitleCues.length > 0 ||
      Boolean(activeFilterCss) ||
      timelineClips.length > 1 ||
      (timelineClips.length === 1 &&
        (timelineClips[0].startSec > 0.1 ||
          timelineClips[0].endSec < timelineClips[0].sourceDurationSec - 0.1 ||
          timelineClips[0].speed !== 1 ||
          timelineClips[0].muted));

    const hasActiveStudioEffects =
      isTimelineEdited ||
      subtitleCues.length > 0 ||
      visualLayers.length > 0 ||
      Boolean(combinedOverlayText) ||
      chromaConfig.mode !== 'none' ||
      Boolean(enhancedVoiceUrl || rawVoiceUrl) ||
      Boolean(playingTrackId);

    // Wake Lock pour éviter que l'écran du téléphone ne s'éteigne pendant l'export
    let wakeLockSentinel: any = null;
    try {
      if (typeof navigator !== 'undefined' && (navigator as any).wakeLock?.request) {
        wakeLockSentinel = await (navigator as any).wakeLock.request('screen').catch(() => null);
      }
    } catch {}

    if (hasActiveStudioEffects && timelineClips.length > 0) {
      try {
        const selectedMusicUrl = PRO_AUDIO_LIBRARY.find((t) => t.id === playingTrackId)?.url;
        const assembled = await exportTimelineToVideoBlob(timelineClips, {
          width: resolvedExportDimensions.width,
          height: resolvedExportDimensions.height,
          filterCss: activeFilterCss || undefined,
          overlayText: combinedOverlayText || undefined,
          overlayPosition: textPosition,
          overlayColor: textColor,
          subtitles: subtitleCues,
          subtitleColor: resolvedSubtitleColor,
          visualLayers,
          chromaKey: {
            ...chromaConfig,
            backdropImageUrl: activeBackdropUrl || undefined,
            backdropGradient: activeBackdropGradient || undefined,
          },
          voiceOverUrl: enhancedVoiceUrl || rawVoiceUrl || undefined,
          bgMusicUrl: selectedMusicUrl || undefined,
          preferMp4: exportContainer === 'mp4',
          onProgress: (pct) => setEncodeProgress(pct)
        });

        const ext = assembled.extension;
        const outFile = new File(
          [assembled.blob],
          `nana-timeline-${socialFormat.replace(':', 'x')}-${exportResolution}-${Date.now()}.${ext}`,
          { type: assembled.mimeType }
        );
        if (needsHdExportCredits && onConsumeCredits) {
          await onConsumeCredits(2, 'Export HD 1080p (Plan Gratuit)');
        }
        setEncodeProgress(100);
        setEncodeResult({
          file: outFile,
          originalSizeBytes: inputBlob.size,
          encodedSizeBytes: outFile.size,
          savingsPercent: 0,
          durationSec: assembled.durationSec,
          width: resolvedExportDimensions.width,
          height: resolvedExportDimensions.height,
          elapsedMs: Math.round(assembled.durationSec * 1000),
          engine: 'webcodecs-hardware'
        });
        playValidationBeep();

        const dlUrl = URL.createObjectURL(outFile);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = outFile.name;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(dlUrl), 15000);
        setIsEncoding(false);
        wakeLockSentinel?.release?.().catch(() => {});
        return;
      } catch (tlErr: any) {
        playCancelSound();
        setEncodeError(tlErr?.message || 'Erreur lors de l\'assemblage de la timeline.');
        setIsEncoding(false);
        wakeLockSentinel?.release?.().catch(() => {});
        return;
      }
    }

    try {
      const overlayTextForExport =
        combinedOverlayText ||
        (activeSubtitleCue?.text ? activeSubtitleCue.text : undefined);

      const result = await encodeVideo(inputBlob, {
        preset: exportResolution === '480p' ? 'chat' : 'reel',
        targetWidth: resolvedExportDimensions.width,
        targetHeight: resolvedExportDimensions.height,
        maxDurationSec,
        overlay: {
          filterCss: activeFilterCss || undefined,
          text: overlayTextForExport,
          textPosition,
          textColor: activeSubtitleCue && !combinedOverlayText ? resolvedSubtitleColor : textColor
        },
        onProgress: (pct) => setEncodeProgress(Math.min(99, Math.max(10, Math.round(pct))))
      });

      if (needsHdExportCredits && onConsumeCredits) {
        await onConsumeCredits(2, 'Export HD 1080p (Plan Gratuit)');
      }
      setEncodeProgress(100);
      setEncodeResult(result);
      playValidationBeep();

      const ext = exportContainer === 'webm' ? 'webm' : 'mp4';
      const dlUrl = URL.createObjectURL(result.file);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = `nana-montage-${socialFormat.replace(':', 'x')}-${exportResolution}-${Date.now()}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(dlUrl), 15000);
    } catch (err: any) {
      playCancelSound();
      setEncodeError(err?.message || 'Erreur lors de la compilation vidéo locale.');
    } finally {
      wakeLockSentinel?.release?.().catch(() => {});
      setIsEncoding(false);
    }
  };

  // Enregistrement Voix Off Micro (avec réduction de bruit matérielle activée à la capture)
  const handleToggleVoiceRecord = async () => {
    if (isRecordingVoice && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          noiseSuppression: dspSettings.noiseReduction,
          echoCancellation: true,
          autoGainControl: dspSettings.voiceEnhance
        }
      });
      const mr = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setRawVoiceBlob(blob);
        setRawVoiceUrl(URL.createObjectURL(blob));
        setEnhancedVoiceUrl(null);
        setDspStatusMsg('Voix enregistrée ! Cliquez sur « Appliquer DSP Studio » pour lancer l\'égaliseur, la suppression de bruit et l\'amélioration.');
        stream.getTracks().forEach(t => t.stop());
        playValidationBeep();
      };
      mr.start();
      mediaRecorderRef.current = mr;
      setIsRecordingVoice(true);
      playTapBeep();
    } catch {
      setEncodeError('Accès au microphone refusé. Autorisez le micro dans votre navigateur pour enregistrer une voix off.');
    }
  };

  // Exécution réelle du moteur DSP Web Audio API (Suppression de bruit + EQ 3 Bandes + Broadcast Enhance)
  const handleRunVoiceDsp = async () => {
    if (!rawVoiceBlob) {
      setEncodeError('Enregistrez d\'abord votre voix au micro ou importez un fichier audio.');
      return;
    }
    setIsProcessingDsp(true);
    setEncodeError(null);
    try {
      const result = await processVoiceWithDsp(rawVoiceBlob, dspSettings);
      setEnhancedVoiceUrl(result.wavUrl);
      playValidationBeep();
      setDspStatusMsg(
        `✅ Voix traitée (${result.durationSec.toFixed(1)}s) : ${dspSettings.noiseReduction ? 'Bruit supprimé • ' : ''}${dspSettings.voiceEnhance ? 'Amélioration Broadcast • ' : ''}EQ (${dspSettings.eqBassDb >= 0 ? '+' : ''}${dspSettings.eqBassDb}/${dspSettings.eqMidDb >= 0 ? '+' : ''}${dspSettings.eqMidDb}/${dspSettings.eqTrebleDb >= 0 ? '+' : ''}${dspSettings.eqTrebleDb} dB).`
      );
    } catch (err: any) {
      playCancelSound();
      setEncodeError(err?.message || 'Erreur lors du traitement DSP de la voix.');
    } finally {
      setIsProcessingDsp(false);
    }
  };

  const handleToggleAudioTrack = (track: typeof PRO_AUDIO_LIBRARY[number]) => {
    if (playingTrackId === track.id && audioPreviewRef.current) {
      audioPreviewRef.current.pause();
      setPlayingTrackId(null);
      return;
    }
    if (audioPreviewRef.current) {
      audioPreviewRef.current.pause();
    }
    const audio = new Audio(track.url);
    audio.onended = () => setPlayingTrackId(null);
    audio.play().catch(() => {});
    audioPreviewRef.current = audio;
    setPlayingTrackId(track.id);
  };

  const generatedSocialPost = useMemo(() => {
    const title = overlayHeadline.trim() || storeName;
    const priceLine = overlayPrice.trim() ? `💰 ${overlayPrice.trim()}` : '';
    const phoneLine = overlayContact.trim() ? overlayContact.trim() : (whatsappPhone ? `📲 WhatsApp : ${whatsappPhone}` : '');
    const linkLine = publicLink ? `🔗 Commander ici : ${publicLink}` : '';

    if (targetNetwork === 'whatsapp_status') {
      return [
        `${title}`,
        priceLine,
        `✅ Disponible immédiatement • Qualité vérifiée`,
        phoneLine,
        linkLine
      ].filter(Boolean).join('\n');
    }
    if (targetNetwork === 'facebook_youtube') {
      return [
        `🚀 ${title} — ${storeName}`,
        '',
        priceLine,
        `Découvrez notre offre exclusive conçue pour vous livrer le meilleur rapport qualité/prix.`,
        phoneLine,
        linkLine,
        '',
        `#BusinessAfrique #Ecommerce #UEMOA #MobileMoney #Promo #${storeName.replace(/\s+/g, '')}`
      ].filter(Boolean).join('\n');
    }
    return [
      `${title} 🔥`,
      priceLine,
      `👇 Commandez en 1 clic ou écrivez-nous sur WhatsApp !`,
      phoneLine,
      linkLine,
      '',
      `#TikTokAfrique #ReelsBusiness #BonPlan #Burkina #CoteDIvoire #Senegal #FYP #Promo`
    ].filter(Boolean).join('\n');
  }, [targetNetwork, overlayHeadline, overlayPrice, overlayContact, storeName, whatsappPhone, publicLink]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100000] bg-slate-950 text-slate-100 flex flex-col min-h-[100dvh] overflow-hidden">
      {/* Keyframes CSS du Pack Animations Modernes */}
      <style>{`
        @keyframes nanaSlideUpSpring {
          0% { opacity: 0; transform: translateY(28px) scale(0.95); }
          70% { opacity: 1; transform: translateY(-4px) scale(1.02); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes nanaKineticPop {
          0% { opacity: 0; transform: scale(0.6); }
          60% { opacity: 1; transform: scale(1.08); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes nanaPulseGlow {
          0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.35); }
          50% { transform: scale(1.03); box-shadow: 0 0 22px 4px rgba(250, 204, 21, 0.55); }
        }
        @keyframes nanaFloatSmooth {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes nanaZoomImpact {
          0% { opacity: 0; transform: scale(1.45); filter: blur(4px); }
          100% { opacity: 1; transform: scale(1); filter: blur(0); }
        }
        .nana-anim-slide-up { animation: nanaSlideUpSpring 0.65s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .nana-anim-kinetic-pop { animation: nanaKineticPop 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }
        .nana-anim-pulse-glow { animation: nanaPulseGlow 1.8s ease-in-out infinite; }
        .nana-anim-float { animation: nanaFloatSmooth 2.6s ease-in-out infinite; }
        .nana-anim-zoom-impact { animation: nanaZoomImpact 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>

      {/* Header Studio Pro */}
      <header className="px-4 py-3 bg-slate-900/95 border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-500 flex items-center justify-center text-white shadow-lg shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-black text-white truncate">Studio de Montage Vidéo Pro</h2>
            <p className="text-[11px] text-slate-400 truncate">
              Motion Design • Animations • Voix DSP (EQ + Anti-Bruit) • Zéro stockage Cloud
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {typeof credits === 'number' && (
            <div className="flex items-center gap-1 bg-amber-500/15 border border-amber-500/40 rounded-xl px-2.5 py-1 text-xs font-black text-amber-300">
              <span>⚡ {credits} crédits</span>
              {onOpenRecharge && (
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onOpenRecharge();
                  }}
                  className="ml-1 px-1.5 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer transition"
                  title="Recharger mes crédits Studio"
                >
                  +
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setActivePanel('RECORD');
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer border transition ${
              isScreenRecording
                ? 'bg-rose-600 text-white border-rose-400 animate-pulse shadow-lg shadow-rose-900/50'
                : activePanel === 'RECORD'
                  ? 'bg-rose-600/25 text-rose-200 border-rose-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-rose-300 border-rose-500/40'
            }`}
            title="Enregistreur d'écran & Capture d'image avec bulle caméra (téléchargement direct)"
          >
            <Circle className="w-3 h-3 fill-current" />
            <span className="hidden sm:inline">
              {isScreenRecording
                ? studioSettings.showLiveTimerBadge
                  ? `REC ${formatRecTimer(recElapsedSec)}`
                  : 'REC'
                : 'Enregistrer Écran'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setActivePanel('SETTINGS');
            }}
            className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border transition ${
              activePanel === 'SETTINGS'
                ? 'bg-indigo-600 text-white border-indigo-400 shadow-md'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
            title="Paramètres persistants du Studio, Monteur Pro & Enregistreur"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden md:inline">Paramètres</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">Importer Vidéo</span>
          </button>
          <input ref={fileInputRef} type="file" accept="video/*" onChange={handleFileImport} className="hidden" />
          <input ref={overlayImageInputRef} type="file" accept="image/*" onChange={handleImportOverlayImage} className="hidden" />
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
            title="Fermer le Studio de Montage"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Corps Principal Responsive */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-5 pb-12">
          {/* COLONNE GAUCHE : APERÇU VIDÉO LIVE & EXPORT */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(['9:16', '1:1', '16:9'] as SocialFormatId[]).map((fmt) => {
                const isSelected = socialFormat === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setSocialFormat(fmt);
                      setMaxDurationSec(SOCIAL_FORMATS[fmt].maxRecommendedSec);
                    }}
                    className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600/20 border-indigo-400 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1 text-xs font-black">
                      {fmt === '9:16' ? <Smartphone className="w-3.5 h-3.5" /> : fmt === '1:1' ? <SquareIcon className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
                      <span>{fmt}</span>
                    </div>
                    <span className="block text-[9.5px] text-slate-400 mt-0.5 truncate">
                      {SOCIAL_FORMATS[fmt].subtitle.split('•')[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Écran de Prévisualisation Live avec Motion Design & Animation */}
            <div className="rounded-3xl bg-slate-900 border border-slate-800 p-4 flex flex-col items-center justify-center min-h-[330px] relative">
              {previewUrl ? (
                <div
                  ref={videoStageRef}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  onPointerLeave={handleStagePointerUp}
                  className={`relative w-full ${SOCIAL_FORMATS[socialFormat].aspectClass} bg-black rounded-2xl overflow-hidden border border-slate-700 shadow-2xl mx-auto flex items-center justify-center touch-none`}
                >
                  <video
                    ref={videoPreviewRef}
                    src={previewUrl}
                    crossOrigin="anonymous"
                    controls
                    playsInline
                    onLoadedMetadata={(e) => {
                      const d = Math.max(1, Number((e.currentTarget.duration || 30).toFixed(2)));
                      setVideoDuration(Math.round(d));
                      setMaxDurationSec(Math.min(Math.round(d), SOCIAL_FORMATS[socialFormat].maxRecommendedSec));
                      setTimelineClips(prev =>
                        prev.map(c => {
                          if (c.sourceUrl !== previewUrl) return c;
                          const wasDefaultEnd = Math.abs(c.endSec - c.sourceDurationSec) < 0.05;
                          return {
                            ...c,
                            sourceDurationSec: d,
                            endSec: wasDefaultEnd ? d : Math.min(c.endSec, d),
                          };
                        })
                      );
                    }}
                    onPlay={(e) => {
                      setIsVideoPlaying(true);
                      if (selectedClip) {
                        const t = e.currentTarget.currentTime;
                        if (t < selectedClip.startSec - 0.15 || t >= selectedClip.endSec - 0.08) {
                          e.currentTarget.currentTime = selectedClip.startSec;
                          setCurrentVideoTime(selectedClip.startSec);
                        }
                        e.currentTarget.playbackRate = selectedClip.speed || 1;
                        e.currentTarget.muted = selectedClip.muted;
                      }
                    }}
                    onPause={() => setIsVideoPlaying(false)}
                    onTimeUpdate={(e) => {
                      const t = e.currentTarget.currentTime;
                      setCurrentVideoTime(t);
                      if (selectedClip && !e.currentTarget.paused) {
                        if (t < selectedClip.startSec - 0.15) {
                          e.currentTarget.currentTime = selectedClip.startSec;
                          return;
                        }
                        if (t >= selectedClip.endSec - 0.06) {
                          const idx = timelineClips.findIndex(c => c.id === selectedClip.id);
                          const nextClip = idx >= 0 && idx + 1 < timelineClips.length ? timelineClips[idx + 1] : null;
                          if (nextClip) {
                            handleSelectClip(nextClip, true);
                          } else if (timelineClips.length > 1 || selectedClip.endSec < selectedClip.sourceDurationSec - 0.1) {
                            e.currentTarget.pause();
                            setIsVideoPlaying(false);
                          }
                        }
                      }
                    }}
                    style={{ filter: chromaConfig.mode === 'none' ? activeFilterCss : undefined }}
                    className={`w-full h-full object-cover ${chromaConfig.mode !== 'none' ? 'opacity-[0.01] pointer-events-none' : ''}`}
                  />
                  {chromaConfig.mode !== 'none' && (
                    <canvas
                      ref={chromaCanvasRef}
                      onClick={() => {
                        const v = videoPreviewRef.current;
                        if (!v) return;
                        if (v.paused) v.play().catch(() => {});
                        else v.pause();
                      }}
                      className="absolute inset-0 z-10 w-full h-full object-cover cursor-pointer"
                      title="Cliquez pour Lecture / Pause (Fond Vert YCbCr + Anti-Spill actif)"
                    />
                  )}

                  {/* Calques Visuels Superposés Live (Logos, Images PiP, Stickers redimensionnables) */}
                  {visualLayers.map((layer) => {
                    const isSelectedLayer = selectedVisualLayer?.id === layer.id;
                    const shapeClass =
                      layer.shape === 'circle'
                        ? 'rounded-full aspect-square object-cover'
                        : layer.shape === 'rounded'
                          ? 'rounded-xl object-contain'
                          : 'rounded-none object-contain';
                    return (
                      <div
                        key={layer.id}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedLayerId(layer.id);
                          setDraggingLayerId(layer.id);
                          try {
                            e.currentTarget.setPointerCapture(e.pointerId);
                          } catch {}
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedLayerId(layer.id);
                        }}
                        style={{
                          left: `${layer.xPct}%`,
                          top: `${layer.yPct}%`,
                          width: `${layer.sizePct}%`,
                          opacity: layer.opacity,
                          transform: `translate(-50%, -50%) rotate(${layer.rotationDeg}deg)`
                        }}
                        className={`group absolute z-20 transition-shadow select-none ${
                          draggingLayerId === layer.id ? 'cursor-grabbing scale-[1.03]' : 'cursor-grab'
                        } ${
                          isSelectedLayer ? 'ring-2 ring-indigo-400 ring-offset-1 ring-offset-black/40 rounded-xl' : ''
                        }`}
                        title="Glissez à la main pour déplacer sur la vidéo • × pour retirer"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteVisualLayer(layer.id);
                          }}
                          className="absolute -top-2 -right-2 z-30 w-5 h-5 rounded-full bg-rose-600 hover:bg-rose-500 text-white shadow-md flex items-center justify-center border border-white/40 cursor-pointer transition-transform active:scale-90"
                          title={`Retirer "${layer.label}" de la vidéo`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                        {layer.kind === 'image' && layer.imageUrl ? (
                          <img
                            src={layer.imageUrl}
                            alt={layer.label}
                            className={`w-full h-auto shadow-lg pointer-events-none ${shapeClass}`}
                          />
                        ) : (
                          <div
                            style={{ backgroundColor: layer.badgeBg || '#EF4444' }}
                            className={`w-full px-2.5 py-1 text-center text-[10px] sm:text-xs font-black text-white shadow-lg whitespace-nowrap overflow-hidden text-ellipsis ${
                              layer.shape === 'square' ? 'rounded-sm' : 'rounded-full'
                            }`}
                          >
                            {layer.badgeText}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Sous-Titres Live Synchronisés (Modèle Viral sélectionné + Couleur personnalisée) */}
                  {activeSubtitleCue && (
                    <div className="pointer-events-none absolute inset-x-4 bottom-24 flex justify-center text-center z-20">
                      <div className="pointer-events-auto relative inline-flex items-center">
                        <span
                          className={`inline-block max-w-full ${activeSubtitleTemplate.previewClass}`}
                          style={{ color: resolvedSubtitleColor }}
                        >
                          {activeSubtitleCue.text}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playTapBeep();
                            setSubtitleCues([]);
                            setSubtitleStatusMsg('Sous-titres retirés de la vidéo.');
                          }}
                          className="ml-1.5 w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow-md border border-white/30 cursor-pointer shrink-0"
                          title="Retirer les sous-titres de la vidéo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Motion Design & Animation Live Overlay */}
                  {(overlayHeadline.trim() || overlayPrice.trim() || overlayContact.trim()) && (
                    <div
                      key={`${motionDesignId}_${motionAnimId}_${animReplayKey}`}
                      className={`pointer-events-none absolute inset-x-3 z-20 ${
                        textPosition === 'top' ? 'top-3' : textPosition === 'center' ? 'top-1/2 -translate-y-1/2' : 'bottom-12'
                      }`}
                    >
                      <div className={`pointer-events-auto relative ${activeMotionPack.wrapperClass} ${activeAnimationPack.animClass} flex items-center gap-2.5`}>
                        {activeMotionPack.accentBar && (
                          <span className="w-1 self-stretch rounded-full bg-gradient-to-b from-amber-400 via-emerald-400 to-indigo-400 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1 text-left">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {activeMotionPack.pillTag && (
                              <span className="px-1.5 py-0.5 rounded bg-white text-slate-950 text-[9px] font-black uppercase tracking-wider shrink-0">
                                {activeMotionPack.pillTag}
                              </span>
                            )}
                            {overlayHeadline.trim() && (
                              <span className="font-black text-xs sm:text-sm leading-tight truncate" style={{ color: textColor }}>
                                {overlayHeadline.trim()}
                              </span>
                            )}
                          </div>
                          {(overlayPrice.trim() || overlayContact.trim()) && (
                            <p className="text-[10.5px] font-bold mt-0.5 truncate opacity-95" style={{ color: textColor }}>
                              {[overlayPrice.trim(), overlayContact.trim()].filter(Boolean).join(' • ')}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            playTapBeep();
                            setOverlayHeadline('');
                            setOverlayPrice('');
                            setOverlayContact('');
                          }}
                          className="w-5 h-5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow-md border border-white/30 cursor-pointer shrink-0"
                          title="Retirer ce bandeau texte de la vidéo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-12 px-6 rounded-2xl border-2 border-dashed border-slate-700 hover:border-indigo-500 text-center space-y-2 cursor-pointer transition"
                >
                  <Upload className="w-8 h-8 text-indigo-400 mx-auto" />
                  <p className="text-xs font-black text-white">Importer votre vidéo (Flow, Replicate ou téléphone)</p>
                  <p className="text-[11px] text-slate-400">
                    Traitement 100 % local sur votre appareil • Aucun fichier stocké sur le serveur
                  </p>
                </button>
              )}
            </div>

            {encodeError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{encodeError}</span>
              </div>
            )}

            {encodeResult && (
              <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-200 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-black text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Vidéo compilée et téléchargée !</span>
                </div>
                <p className="text-[11px] text-emerald-200/80">
                  Format {encodeResult.width}×{encodeResult.height} • Taille finale : {formatBytes(encodeResult.encodedSizeBytes)} ({encodeResult.engine})
                </p>
              </div>
            )}

            {/* CONTRÔLES D'EXPORT MULTI-QUALITÉ & MULTI-FORMATS */}
            <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-slate-300 uppercase tracking-wider">Qualité &amp; Format d'Export</span>
                <span className="text-[10px] font-mono text-indigo-300 font-bold">
                  {resolvedExportDimensions.width}×{resolvedExportDimensions.height}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: '480p', label: '480p Éco', sub: 'WhatsApp' },
                  { id: '720p', label: '720p HD', sub: 'TikTok/Reels' },
                  { id: '1080p', label: '1080p Full HD', sub: 'YouTube Pro' }
                ] as Array<{ id: ExportResolutionId; label: string; sub: string }>).map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setExportResolution(r.id);
                    }}
                    className={`py-1.5 px-2 rounded-xl border text-center cursor-pointer transition ${
                      exportResolution === r.id
                        ? 'bg-indigo-600/25 border-indigo-400 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    <span className="block text-[11px] font-black">{r.label}</span>
                    <span className="block text-[9px] opacity-75">{r.sub}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {([
                  { id: 'mp4', label: 'MP4 (H.264 Universel)' },
                  { id: 'webm', label: 'WebM (VP9 / Web HD)' }
                ] as Array<{ id: ExportContainerId; label: string }>).map(c => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setExportContainer(c.id)}
                    className={`py-1.5 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer transition ${
                      exportContainer === c.id
                        ? 'bg-emerald-600/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleCompileAndDownload}
                disabled={isEncoding || !previewUrl}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 disabled:opacity-50 text-white text-xs sm:text-sm font-black shadow-xl flex items-center justify-center gap-2 cursor-pointer transition"
              >
                {isEncoding ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Encodage vidéo optimisé... ({encodeProgress}%)</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Exporter {exportContainer.toUpperCase()} ({socialFormat} • {exportResolution})</span>
                  </>
                )}
              </button>

              {/* Exports Annexes Rapides : .SRT, .VTT, .WAV */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={subtitleCues.length === 0}
                  onClick={() => {
                    downloadSubtitleFile(exportSubtitlesToSrt(subtitleCues), `sous-titres-${Date.now()}.srt`);
                    playValidationBeep();
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-[10.5px] font-bold text-slate-200 cursor-pointer"
                >
                  📝 Export .SRT
                </button>
                <button
                  type="button"
                  disabled={subtitleCues.length === 0}
                  onClick={() => {
                    downloadSubtitleFile(exportSubtitlesToVtt(subtitleCues), `sous-titres-${Date.now()}.vtt`, 'text/vtt;charset=utf-8');
                    playValidationBeep();
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-[10.5px] font-bold text-slate-200 cursor-pointer"
                >
                  🌐 Export .VTT
                </button>
                {enhancedVoiceUrl && (
                  <a
                    href={enhancedVoiceUrl}
                    download={`voix-studio-${Date.now()}.wav`}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/40 text-[10.5px] font-bold text-emerald-300 text-center"
                  >
                    🎙️ Audio .WAV
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* COLONNE DROITE : 7 ONGLETS COMPLETS */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1 bg-slate-900 p-1.5 rounded-2xl border border-slate-800">
              {[
                { id: 'RECORD' as StudioPanelTab, label: 'Enreg.', icon: Camera },
                { id: 'EDIT' as StudioPanelTab, label: 'Montage', icon: Scissors },
                { id: 'SUBTITLES' as StudioPanelTab, label: 'Sous-titres', icon: Subtitles },
                { id: 'MOTION' as StudioPanelTab, label: 'Motion', icon: Layers },
                { id: 'BACKDROP' as StudioPanelTab, label: 'Fond / IA', icon: ImageIcon },
                { id: 'AUDIO' as StudioPanelTab, label: 'Voix DSP', icon: AudioWaveform },
                { id: 'PARTNERS' as StudioPanelTab, label: 'CapCut', icon: Wand2 },
                { id: 'PUBLISH' as StudioPanelTab, label: 'Publier', icon: Share2 }
              ].map((t) => {
                const Icon = t.icon;
                const active = activePanel === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setActivePanel(t.id);
                    }}
                    className={`py-2 px-1 rounded-xl text-[10px] font-black flex items-center justify-center gap-1 transition cursor-pointer ${
                      active
                        ? t.id === 'RECORD'
                          ? 'bg-rose-600 text-white shadow-md'
                          : 'bg-indigo-600 text-white shadow-md'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* PANNEAU PARAMÈTRES DÉDIÉ : STUDIO, MONTEUR PRO & ENREGISTREUR (PERSISTANT) */}
            {activePanel === 'SETTINGS' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Settings className="w-4 h-4 text-amber-400" />
                      <span>Paramètres du Studio, Monteur Pro &amp; Enregistreur</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Tous vos réglages sont sauvegardés automatiquement sur votre appareil et appliqués dès la prochaine ouverture.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {settingsSavedBanner && (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-[10.5px] font-black text-emerald-300">
                        ✓ Sauvegardé
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleResetAllStudioSettings}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      ↺ Réinitialiser
                    </button>
                  </div>
                </div>

                {/* 1. CAMÉRA, MICRO & PÉRIPHÉRIQUES RÉELS */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">1. Caméras &amp; Microphones (Périphériques)</span>
                    <button
                      type="button"
                      onClick={() => handleScanMediaDevices(true)}
                      disabled={isScanningDevices}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/40 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isScanningDevices ? 'animate-spin' : ''}`} />
                      <span>{isScanningDevices ? 'Détection...' : 'Détecter mes caméras & micros'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Caméra à utiliser (Webcam / USB / Virtuelle)</label>
                      <select
                        value={studioSettings.selectedCameraDeviceId}
                        onChange={(e) => updateStudioSetting('selectedCameraDeviceId', e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">Caméra par défaut du système</option>
                        {availableCameras.map((cam, idx) => (
                          <option key={cam.deviceId || idx} value={cam.deviceId}>
                            {cam.label || `Caméra #${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Microphone à utiliser (Intégré / USB / Casque)</label>
                      <select
                        value={studioSettings.selectedMicDeviceId}
                        onChange={(e) => updateStudioSetting('selectedMicDeviceId', e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                      >
                        <option value="">Microphone par défaut du système</option>
                        {availableMics.map((mic, idx) => (
                          <option key={mic.deviceId || idx} value={mic.deviceId}>
                            {mic.label || `Microphone #${idx + 1}`}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => updateStudioSetting('bubbleEnabled', !studioSettings.bubbleEnabled)}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        studioSettings.bubbleEnabled
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {studioSettings.bubbleEnabled ? '✓ Activer la caméra (Bulle ON)' : 'Caméra désactivée (OFF)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStudioSetting('includeMic', !studioSettings.includeMic)}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        studioSettings.includeMic
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {studioSettings.includeMic ? '🎙️ Micro actif par défaut' : '🔇 Micro coupé par défaut'}
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStudioSetting('includeSystemAudio', !studioSettings.includeSystemAudio)}
                      className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer ${
                        studioSettings.includeSystemAudio
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400'
                      }`}
                    >
                      {studioSettings.includeSystemAudio ? '🔊 Audio écran inclus' : '🔇 Audio écran coupé'}
                    </button>
                  </div>
                </div>

                {/* 2. CAPTURE D'ÉCRAN, BARRE D'ADRESSE, ANGLE & BULLE */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3.5">
                  <span className="text-xs font-black text-white block">2. Cadrage Écran, Barre d&apos;adresse, Angle &amp; Bulle Caméra</span>

                  {/* Barre d'adresse navigateur */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                    <div>
                      <div className="text-xs font-bold text-white">Capturer sans la barre d&apos;adresse &amp; onglets</div>
                      <div className="text-[10.5px] text-slate-400">
                        Rogne proprement le bandeau supérieur (~10%) pour une vidéo de formation plus professionnelle.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateStudioSetting('hideBrowserAddressBar', !studioSettings.hideBrowserAddressBar)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer shrink-0 ${
                        studioSettings.hideBrowserAddressBar
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                          : 'bg-slate-950 text-slate-400 border-slate-700'
                      }`}
                    >
                      {studioSettings.hideBrowserAddressBar ? 'Sans barre d\'adresse' : 'Avec barre d\'adresse'}
                    </button>
                  </div>

                  {/* Angle de capture */}
                  <div className="space-y-1.5">
                    <span className="text-[10.5px] font-bold text-slate-400">Angle / Zone de capture :</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {([
                        { id: 'full', label: '🖥️ Écran complet' },
                        { id: 'zoom_center', label: '🔍 Zoom Centre' },
                        { id: 'left_half', label: '◧ Moitié Gauche' },
                        { id: 'right_half', label: '◨ Moitié Droite' }
                      ] as Array<{ id: CaptureAngleMode; label: string }>).map((ang) => (
                        <button
                          key={ang.id}
                          type="button"
                          onClick={() => updateStudioSetting('captureAngle', ang.id)}
                          className={`py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                            studioSettings.captureAngle === ang.id
                              ? 'bg-indigo-600/30 border-indigo-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          {ang.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Réglages Bulle Caméra */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Forme de la bulle :</span>
                      <div className="grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => updateStudioSetting('bubbleShape', 'circle')}
                          className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            studioSettings.bubbleShape === 'circle'
                              ? 'bg-indigo-600/30 border-indigo-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          ⚪ Rond
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStudioSetting('bubbleShape', 'square')}
                          className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            studioSettings.bubbleShape === 'square'
                              ? 'bg-indigo-600/30 border-indigo-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          🟦 Carré
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Coin par défaut :</span>
                      <select
                        value={studioSettings.bubbleCorner}
                        onChange={(e) => updateStudioSetting('bubbleCorner', e.target.value as any)}
                        className="w-full p-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="bottom-right">↘ Bas-Droite</option>
                        <option value="bottom-left">↙ Bas-Gauche</option>
                        <option value="top-right">↗ Haut-Droite</option>
                        <option value="top-left">↖ Haut-Gauche</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="font-bold text-slate-400">Taille bulle</span>
                        <span className="font-mono font-bold text-indigo-300">{studioSettings.bubbleSizePct}%</span>
                      </div>
                      <input
                        type="range"
                        min={14}
                        max={34}
                        step={1}
                        value={studioSettings.bubbleSizePct}
                        onChange={(e) => updateStudioSetting('bubbleSizePct', Number(e.target.value))}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. FORMAT D'ENREGISTREMENT, SORTIE, COMPTE À REBOURS & COMPTEUR */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3.5">
                  <span className="text-xs font-black text-white block">3. Format (16:9 / 9:16 / 1:1), Sortie, Démarrage &amp; Compteur</span>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Format Enregistrement :</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['16:9', '9:16', '1:1'] as StudioAspectRatio[]).map((ratio) => (
                          <button
                            key={ratio}
                            type="button"
                            onClick={() => updateStudioSetting('recorderAspectRatio', ratio)}
                            className={`py-1.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                              studioSettings.recorderAspectRatio === ratio
                                ? 'bg-amber-500 text-slate-950 border-amber-300'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            {ratio}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Images / sec (FPS) :</span>
                      <div className="grid grid-cols-3 gap-1">
                        {([24, 30, 60] as RecorderFps[]).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => updateStudioSetting('recorderFps', f)}
                            className={`py-1.5 rounded-lg border text-[11px] font-black cursor-pointer ${
                              studioSettings.recorderFps === f
                                ? 'bg-indigo-600 text-white border-indigo-400'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            {f}fps
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Format de sortie :</span>
                      <div className="grid grid-cols-3 gap-1">
                        {(['auto', 'mp4', 'webm'] as RecorderOutputFormat[]).map((fmt) => (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => updateStudioSetting('recorderOutputFormat', fmt)}
                            className={`py-1.5 rounded-lg border text-[10.5px] font-black uppercase cursor-pointer ${
                              studioSettings.recorderOutputFormat === fmt
                                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            {fmt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Démarrage : Compte à rebours + Compteur REC + Auto-actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Compte à rebours au démarrage :</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([
                          { v: 0, label: 'Aucun (0s)' },
                          { v: 3, label: '3 sec' },
                          { v: 5, label: '5 sec' }
                        ] as Array<{ v: RecorderCountdownSec; label: string }>).map((cd) => (
                          <button
                            key={cd.v}
                            type="button"
                            onClick={() => updateStudioSetting('countdownSec', cd.v)}
                            className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              studioSettings.countdownSec === cd.v
                                ? 'bg-rose-600/30 border-rose-400 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            {cd.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10.5px] font-bold text-slate-400">Compteur &amp; Automatisation :</span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateStudioSetting('showLiveTimerBadge', !studioSettings.showLiveTimerBadge)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                            studioSettings.showLiveTimerBadge
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {studioSettings.showLiveTimerBadge ? '⏱️ Compteur REC ON' : '⏱️ Compteur OFF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStudioSetting('autoDownloadOnStop', !studioSettings.autoDownloadOnStop)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                            studioSettings.autoDownloadOnStop
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {studioSettings.autoDownloadOnStop ? '⬇️ Téléch. auto ON' : '⬇️ Manuel'}
                        </button>
                        <button
                          type="button"
                          onClick={() => updateStudioSetting('autoLoadIntoTimeline', !studioSettings.autoLoadIntoTimeline)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                            studioSettings.autoLoadIntoTimeline
                              ? 'bg-indigo-600/30 border-indigo-400 text-indigo-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {studioSettings.autoLoadIntoTimeline ? '🎬 Ouvrir auto Timeline' : '🎬 Timeline manuelle'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. PRÉFÉRENCES MONTEUR PRO & EXPORT PAR DÉFAUT */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
                  <span className="text-xs font-black text-white block">4. Monteur Pro &amp; Export par défaut</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Format Montage par défaut</label>
                      <select
                        value={studioSettings.defaultSocialFormat}
                        onChange={(e) => updateStudioSetting('defaultSocialFormat', e.target.value as StudioAspectRatio)}
                        className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="9:16">9:16 Vertical (TikTok / Reels)</option>
                        <option value="16:9">16:9 Paysage (YouTube / Cours)</option>
                        <option value="1:1">1:1 Carré (Instagram / FB)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Qualité Export par défaut</label>
                      <select
                        value={studioSettings.defaultExportResolution}
                        onChange={(e) => updateStudioSetting('defaultExportResolution', e.target.value as ExportResolutionId)}
                        className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="480p">480p Éco (WhatsApp)</option>
                        <option value="720p">720p HD (Standard Pro)</option>
                        <option value="1080p">1080p Full HD (YouTube)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Langue Sous-Titres IA</label>
                      <select
                        value={studioSettings.defaultSubtitleLanguage}
                        onChange={(e) => updateStudioSetting('defaultSubtitleLanguage', e.target.value as SubtitleLangCode)}
                        className="w-full p-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="fr">🇫🇷 Français</option>
                        <option value="en">🇬🇧 Anglais</option>
                        <option value="es">🇪🇸 Espagnol</option>
                        <option value="ar">🇸🇦 Arabe</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* 5. SIGNATURE & MARQUE SUR LA VIDÉO PENDANT L'ENREGISTREMENT (FILIGRANE LIVE) */}
                <div className="p-4 rounded-2xl bg-slate-950 border border-amber-500/30 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black text-white block">
                        5. Signature &amp; Marque sur la vidéo (Filigrane pendant l&apos;enregistrement)
                      </span>
                      <p className="text-[10.5px] text-slate-400">
                        Apposez automatiquement votre signature texte et/ou votre logo sur chaque vidéo enregistrée et capture `.PNG`.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateStudioSetting('watermarkEnabled', !studioSettings.watermarkEnabled)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer shrink-0 ${
                        studioSettings.watermarkEnabled
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                          : 'bg-slate-900 text-slate-400 border-slate-700'
                      }`}
                    >
                      {studioSettings.watermarkEnabled ? '✓ Signature ON' : 'Signature OFF'}
                    </button>
                  </div>

                  {/* Texte de signature + Import Logo */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Texte de signature / Marque</label>
                      <input
                        type="text"
                        value={studioSettings.watermarkText}
                        onChange={(e) => updateStudioSetting('watermarkText', e.target.value)}
                        placeholder={`Ex: © ${storeName} • @MonCompte`}
                        className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Logo de marque (PNG/JPG)</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => watermarkLogoInputRef.current?.click()}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-amber-300 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{studioSettings.watermarkLogoDataUrl ? 'Changer le logo' : '+ Importer mon logo'}</span>
                        </button>
                        {studioSettings.watermarkLogoDataUrl && (
                          <div className="relative shrink-0">
                            <img
                              src={studioSettings.watermarkLogoDataUrl}
                              alt="Logo marque"
                              className="w-9 h-9 rounded-lg object-contain bg-slate-900 border border-slate-700 p-0.5"
                            />
                            <button
                              type="button"
                              onClick={() => updateStudioSetting('watermarkLogoDataUrl', '')}
                              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                              title="Retirer le logo"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        )}
                        <input
                          ref={watermarkLogoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleImportWatermarkLogo}
                          className="hidden"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Coin, Taille, Opacité & Couleur */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-800/80">
                    <div className="space-y-1">
                      <label className="text-[10.5px] font-bold text-slate-400 block">Position sur la vidéo</label>
                      <select
                        value={studioSettings.watermarkCorner}
                        onChange={(e) => updateStudioSetting('watermarkCorner', e.target.value as any)}
                        className="w-full p-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                      >
                        <option value="top-left">↖ Haut-Gauche</option>
                        <option value="top-right">↗ Haut-Droite</option>
                        <option value="bottom-left">↙ Bas-Gauche</option>
                        <option value="bottom-right">↘ Bas-Droite</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="font-bold text-slate-400">Opacité</span>
                        <span className="font-mono font-bold text-amber-300">
                          {Math.round(studioSettings.watermarkOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={studioSettings.watermarkOpacity}
                        onChange={(e) => updateStudioSetting('watermarkOpacity', Number(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10.5px]">
                        <span className="font-bold text-slate-400">Taille</span>
                        <span className="font-mono font-bold text-indigo-300">{studioSettings.watermarkSizePct}%</span>
                      </div>
                      <input
                        type="range"
                        min={8}
                        max={22}
                        step={1}
                        value={studioSettings.watermarkSizePct}
                        onChange={(e) => updateStudioSetting('watermarkSizePct', Number(e.target.value))}
                        className="w-full accent-indigo-500 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Couleur de la signature + Aperçu en direct */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10.5px] font-bold text-slate-400 mr-1">Couleur :</span>
                      {['#FFFFFF', '#FDE047', '#34D399', '#38BDF8', '#FB7185', '#F97316'].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateStudioSetting('watermarkColor', hex)}
                          style={{ backgroundColor: hex }}
                          className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                            studioSettings.watermarkColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-slate-700'
                          }`}
                          title={hex}
                        />
                      ))}
                      <input
                        type="color"
                        value={studioSettings.watermarkColor}
                        onChange={(e) => updateStudioSetting('watermarkColor', e.target.value)}
                        className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer"
                        title="Couleur personnalisée"
                      />
                    </div>

                    {(studioSettings.watermarkText.trim() || studioSettings.watermarkLogoDataUrl) && (
                      <div
                        style={{ opacity: studioSettings.watermarkOpacity }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-white/20"
                      >
                        {studioSettings.watermarkLogoDataUrl && (
                          <img src={studioSettings.watermarkLogoDataUrl} alt="" className="w-4 h-4 object-contain" />
                        )}
                        {studioSettings.watermarkText.trim() && (
                          <span
                            className="text-[11px] font-black"
                            style={{ color: studioSettings.watermarkColor }}
                          >
                            {studioSettings.watermarkText.trim()}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* PANNEAU 0 : ENREGISTREUR D'ÉCRAN & CAPTURE IMAGE PRO (BULLE CAMÉRA ROND/CARRÉ, 0 CLOUD) */}
            {activePanel === 'RECORD' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Camera className="w-4 h-4 text-rose-400" />
                      <span>Enregistreur d&apos;Écran &amp; Capture Image Pro</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Format actif : <strong className="text-amber-300">{studioSettings.recorderAspectRatio}</strong> • {recorderQuality} • {studioSettings.recorderFps}fps {studioSettings.hideBrowserAddressBar ? '• Sans barre d\'adresse' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActivePanel('SETTINGS')}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Settings className="w-3 h-3" />
                      <span>Paramètres</span>
                    </button>
                    {isScreenRecording && studioSettings.showLiveTimerBadge && (
                      <span className="px-2.5 py-1 rounded-full bg-rose-600 text-white text-xs font-mono font-black flex items-center gap-1.5 animate-pulse">
                        <span className="w-2 h-2 rounded-full bg-white" />
                        {isScreenRecPaused ? 'PAUSE' : 'REC'} {formatRecTimer(recElapsedSec)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Sélecteur rapide Format Écran : Téléphone (9:16) / PC (16:9) / Carré (1:1) */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-slate-950 border border-slate-800">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">Format d&apos;écran :</span>
                  <div className="flex items-center gap-1.5">
                    {([
                      { id: '9:16', label: '📱 9:16 Téléphone' },
                      { id: '16:9', label: '🖥️ 16:9 PC' },
                      { id: '1:1', label: '⬛ 1:1 Carré' }
                    ] as const).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        disabled={isScreenRecording}
                        onClick={() => updateStudioSetting('recorderAspectRatio', fmt.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-black cursor-pointer disabled:opacity-50 transition ${
                          studioSettings.recorderAspectRatio === fmt.id
                            ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aperçu Live de l'Enregistrement (+ Pinceau & Touchés du doigt interactifs + Compte à rebours) */}
                <div
                  className={`relative rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center ${
                    studioSettings.recorderAspectRatio === '9:16'
                      ? 'aspect-[9/16] max-h-[420px] mx-auto'
                      : studioSettings.recorderAspectRatio === '1:1'
                        ? 'aspect-square max-h-[360px] mx-auto'
                        : 'aspect-video w-full'
                  }`}
                >
                  {recCountdownValue !== null && (
                    <div className="absolute inset-0 z-30 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                      <span className="text-6xl font-black text-amber-400 animate-ping">{recCountdownValue}</span>
                      <span className="text-xs font-bold text-slate-300">Préparez votre écran...</span>
                    </div>
                  )}
                  <canvas
                    ref={recorderPreviewCanvasRef}
                    width={640}
                    height={360}
                    onPointerDown={handleDrawPointerDown}
                    onPointerMove={handleDrawPointerMove}
                    onPointerUp={handleDrawPointerUp}
                    onPointerCancel={handleDrawPointerUp}
                    className={`w-full h-full object-contain touch-none ${isScreenRecording ? 'block cursor-crosshair' : 'hidden'}`}
                  />
                  {!isScreenRecording && (
                    <>
                      <div className="p-5 text-center space-y-2.5 pointer-events-none select-none">
                        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center mx-auto text-rose-400">
                          {recorderMode === 'app_screen' || studioSettings.recorderAspectRatio === '9:16' ? (
                            <Smartphone className="w-6 h-6" />
                          ) : (
                            <Monitor className="w-6 h-6" />
                          )}
                        </div>
                        <p className="text-xs font-bold text-white">
                          Prêt à enregistrer (
                          {recorderMode === 'screen'
                            ? 'Écran PC + Bulle Caméra'
                            : recorderMode === 'app_screen'
                              ? 'Écran Téléphone + Pinceau & Touchés'
                              : 'Caméra directe'}
                          )
                        </p>
                        <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                          {brushEnabled || touchTrackingEnabled
                            ? 'Tracez directement ici avec le doigt ou la souris pour tester le pinceau multicolore et le suivi de mouvement !'
                            : 'Cliquez sur « Démarrer » pour lancer la capture.'}
                        </p>
                      </div>
                      <canvas
                        ref={previewOverlayCanvasRef}
                        width={640}
                        height={360}
                        onPointerDown={handleDrawPointerDown}
                        onPointerMove={handleDrawPointerMove}
                        onPointerUp={handleDrawPointerUp}
                        onPointerCancel={handleDrawPointerUp}
                        className="absolute inset-0 w-full h-full touch-none cursor-crosshair z-10"
                      />
                    </>
                  )}
                </div>

                {/* Barre Pinceau Multicolore & Suivi des Touchés du Doigt (masquée pendant l'enregistrement — accessible par glisser bord gauche) */}
                {!isScreenRecording && (
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-indigo-500/30 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setBrushEnabled((v) => !v);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black flex items-center gap-1.5 cursor-pointer ${
                            brushEnabled
                              ? 'bg-gradient-to-r from-pink-600/30 via-amber-500/30 to-cyan-500/30 border-pink-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          <Paintbrush className="w-3.5 h-3.5 text-pink-300" />
                          <span>Pinceau {brushEnabled ? 'ON' : 'OFF'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setTouchTrackingEnabled((v) => !v);
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-black flex items-center gap-1.5 cursor-pointer ${
                            touchTrackingEnabled
                              ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          <MousePointerClick className="w-3.5 h-3.5" />
                          <span>Touchés du doigt {touchTrackingEnabled ? 'ON' : 'OFF'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setBrushLaserFade((v) => {
                              const next = !v;
                              updateStudioSetting('brushLaserFade', next);
                              return next;
                            });
                          }}
                          className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                            brushLaserFade
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                          title="Les traits disparaissent automatiquement après 2.5 secondes comme un pointeur laser"
                        >
                          ✨ Laser {brushLaserFade ? 'ON' : 'OFF'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={brushStrokeCount === 0}
                          onClick={handleUndoBrush}
                          className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Annuler</span>
                        </button>
                        <button
                          type="button"
                          disabled={brushStrokeCount === 0}
                          onClick={handleClearBrush}
                          className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 text-rose-300 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <Eraser className="w-3 h-3" />
                          <span>Effacer</span>
                        </button>
                      </div>
                    </div>

                    {brushEnabled && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setBrushColor('rainbow');
                              updateStudioSetting('brushDefaultColor', 'rainbow');
                            }}
                            className={`px-2 py-1 rounded-full text-[10.5px] font-black border cursor-pointer ${
                              brushColor === 'rainbow'
                                ? 'border-white bg-gradient-to-r from-rose-500 via-amber-400 via-emerald-400 to-cyan-400 text-slate-950 shadow'
                                : 'border-slate-700 bg-slate-900 text-slate-300'
                            }`}
                          >
                            🌈 Multicolore
                          </button>
                          {[
                            { hex: '#EF4444', label: 'Rouge' },
                            { hex: '#FACC15', label: 'Jaune' },
                            { hex: '#22C55E', label: 'Vert' },
                            { hex: '#06B6D4', label: 'Cyan' },
                            { hex: '#EC4899', label: 'Rose' },
                            { hex: '#A855F7', label: 'Violet' },
                            { hex: '#FFFFFF', label: 'Blanc' }
                          ].map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              title={c.label}
                              onClick={() => {
                                setBrushColor(c.hex);
                                updateStudioSetting('brushDefaultColor', c.hex);
                              }}
                              style={{ backgroundColor: c.hex }}
                              className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                                brushColor === c.hex ? 'border-white scale-110 ring-2 ring-indigo-400' : 'border-slate-700 opacity-85 hover:opacity-100'
                              }`}
                            />
                          ))}
                        </div>

                        <div className="flex items-center gap-1">
                          {[
                            { size: 4, label: 'Fin' },
                            { size: 8, label: 'Moyen' },
                            { size: 16, label: 'Épais' }
                          ].map((sz) => (
                            <button
                              key={sz.size}
                              type="button"
                              onClick={() => {
                                setBrushSize(sz.size);
                                updateStudioSetting('brushDefaultSize', sz.size);
                              }}
                              className={`px-2 py-1 rounded-lg border text-[10px] font-bold cursor-pointer ${
                                brushSize === sz.size
                                  ? 'bg-indigo-600/30 border-indigo-400 text-white'
                                  : 'bg-slate-900 border-slate-800 text-slate-400'
                              }`}
                            >
                              {sz.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Boutons principaux : Démarrer / Pause / Stop / Enregistreur Natif Téléphone / Capture Image PNG */}
                <div className="flex flex-wrap items-center gap-2">
                  {!isScreenRecording && !isNativePhoneRecording ? (
                    <button
                      type="button"
                      onClick={handleStartScreenRecording}
                      className="flex-1 min-w-[180px] py-3 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-red-500 hover:from-rose-500 hover:to-red-400 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-rose-950/50 cursor-pointer"
                    >
                      <Circle className="w-4 h-4 fill-current" />
                      <span>Démarrer l&apos;Enregistrement</span>
                    </button>
                  ) : isNativePhoneRecording ? (
                    <button
                      type="button"
                      onClick={handleStopNativePhoneRecording}
                      className="flex-1 min-w-[180px] py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      <span>Arrêter Enregistreur Téléphone</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={handlePauseResumeScreenRecording}
                        className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {isScreenRecPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                        <span>{isScreenRecPaused ? 'Reprendre' : 'Pause'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleStopScreenRecording}
                        className="flex-1 py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg"
                      >
                        <Square className="w-3.5 h-3.5 fill-current" />
                        <span>Arrêter &amp; Télécharger</span>
                      </button>
                    </>
                  )}

                  {!isScreenRecording && !isNativePhoneRecording && (
                    <button
                      type="button"
                      onClick={handleStartNativePhoneRecorder}
                      className="py-3 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white border border-indigo-400/50 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                      title="Démarrer l'enregistreur d'écran intégré du téléphone ou importer une capture mobile"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Enregistreur Téléphone</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleTakeScreenScreenshot}
                    className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/40 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Capturer une image haute définition (.PNG) et la télécharger immédiatement"
                  >
                    <Camera className="w-4 h-4 text-cyan-400" />
                    <span>Capture (.PNG)</span>
                  </button>
                </div>

                {/* Inputs cachés pour Enregistreur / Importateur Natif du Téléphone */}
                <input
                  ref={nativeVideoInputRef}
                  type="file"
                  accept="video/*"
                  className="hidden"
                  onChange={handleImportNativePhoneVideo}
                />
                <input
                  ref={nativeCameraCaptureRef}
                  type="file"
                  accept="video/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleImportNativePhoneVideo}
                />

                {/* Panneau Assistant Enregistreur Intégré du Téléphone (si navigateur mobile sans getDisplayMedia) */}
                {showPhoneNativeHelper && (
                  <div className="p-4 rounded-2xl bg-indigo-950/60 border border-indigo-400/50 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                          <Smartphone className="w-4 h-4 text-indigo-300" />
                          <span>Enregistreur d&apos;Écran Intégré du Téléphone ({mobileOs === 'ios' ? 'iPhone / iOS' : 'Android'})</span>
                        </h4>
                        <p className="text-[11px] text-indigo-200/80 mt-0.5">
                          {mobileOs === 'ios'
                            ? 'Sur iPhone : balayez le Centre de contrôle et appuyez sur ● Enregistrement, ou utilisez notre enregistreur intégré ci-dessous.'
                            : 'Sur Android : ouvrez le volet rapide → « Enregistreur d\'écran » pour filmer tout le téléphone, ou démarrez directement notre enregistreur intégré ci-dessous.'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowPhoneNativeHelper(false)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowPhoneNativeHelper(false);
                          setRecorderMode('app_screen');
                          updateStudioSetting('recorderAspectRatio', '9:16');
                          setTimeout(() => handleStartScreenRecording(), 80);
                        }}
                        className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Circle className="w-3.5 h-3.5 fill-current" />
                        <span>Démarrer Écran App (9:16)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => nativeCameraCaptureRef.current?.click()}
                        className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Camera className="w-3.5 h-3.5 text-amber-300" />
                        <span>Lancer Caméra Téléphone</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => nativeVideoInputRef.current?.click()}
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <FolderInput className="w-3.5 h-3.5" />
                        <span>Importer Vidéo Enregistrée</span>
                      </button>
                    </div>
                  </div>
                )}

                {recErrorMsg && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{recErrorMsg}</span>
                  </div>
                )}

                {recStatusMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                    {recStatusMsg}
                  </div>
                )}

                {/* Paramètres Source, Qualité & Audio */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-950 border border-slate-800">
                  <div className="space-y-2">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">Source &amp; Qualité</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={isScreenRecording || !screenCaptureAvailable}
                        onClick={() => setRecorderMode('screen')}
                        className={`py-2 px-1.5 rounded-xl border text-[10.5px] font-bold cursor-pointer disabled:opacity-40 ${
                          recorderMode === 'screen'
                            ? 'bg-indigo-600/25 border-indigo-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        🖥️ Écran PC
                      </button>
                      <button
                        type="button"
                        disabled={isScreenRecording}
                        onClick={() => {
                          setRecorderMode('app_screen');
                          if (studioSettings.recorderAspectRatio !== '9:16') {
                            updateStudioSetting('recorderAspectRatio', '9:16');
                          }
                        }}
                        className={`py-2 px-1.5 rounded-xl border text-[10.5px] font-bold cursor-pointer disabled:opacity-50 ${
                          recorderMode === 'app_screen'
                            ? 'bg-rose-600/25 border-rose-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        📱 Écran Mobile
                      </button>
                      <button
                        type="button"
                        disabled={isScreenRecording}
                        onClick={() => setRecorderMode('camera')}
                        className={`py-2 px-1.5 rounded-xl border text-[10.5px] font-bold cursor-pointer disabled:opacity-50 ${
                          recorderMode === 'camera'
                            ? 'bg-indigo-600/25 border-indigo-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        📷 Caméra
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['720p', '1080p'] as RecorderQuality[]).map((q) => (
                        <button
                          key={q}
                          type="button"
                          disabled={isScreenRecording}
                          onClick={() => setRecorderQuality(q)}
                          className={`flex-1 py-1.5 rounded-lg border text-[10.5px] font-black cursor-pointer disabled:opacity-50 ${
                            recorderQuality === q
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {q === '720p' ? '720p HD (Léger)' : '1080p Full HD'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-400">Audio &amp; Caméra</span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={isScreenRecording}
                        onClick={() => setRecIncludeMic((v) => !v)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                          recIncludeMic
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400'
                        }`}
                      >
                        {recIncludeMic ? '🎙️ Micro ON' : '🔇 Micro OFF'}
                      </button>
                      {recorderMode === 'screen' && (
                        <button
                          type="button"
                          disabled={isScreenRecording}
                          onClick={() => setRecIncludeSystemAudio((v) => !v)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                            recIncludeSystemAudio
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-slate-900 border-slate-800 text-slate-400'
                          }`}
                        >
                          {recIncludeSystemAudio ? '🔊 Son écran ON' : '🔇 Son écran OFF'}
                        </button>
                      )}
                      {recorderMode === 'camera' && (
                        <button
                          type="button"
                          disabled={isScreenRecording}
                          onClick={() => setRecFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                          className="px-2.5 py-1.5 rounded-lg border bg-slate-900 border-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {recFacingMode === 'user' ? '🤳 Caméra Face' : '📸 Caméra Arrière'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* BULLE CAMÉRA INCRUSTÉE (ROND / CARRÉ, ACTIVABLE EN DIRECT) */}
                {(recorderMode === 'screen' || recorderMode === 'app_screen') && (
                  <div className="p-4 rounded-2xl bg-slate-950 border border-indigo-500/30 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-black text-white">Bulle Caméra Formateur (Incrustation PiP)</span>
                        <p className="text-[10.5px] text-slate-400">
                          Activable ou désactivable à tout moment, même pendant l&apos;enregistrement.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setCamBubble((b) => ({ ...b, enabled: !b.enabled }));
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer border transition ${
                          camBubble.enabled
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                            : 'bg-slate-900 text-slate-400 border-slate-700'
                        }`}
                      >
                        {camBubble.enabled ? '✓ Caméra ON' : 'Caméra OFF'}
                      </button>
                    </div>

                    {camBubble.enabled && (
                      <div className="space-y-3 pt-2 border-t border-slate-800">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <span className="text-[10.5px] font-bold text-slate-400">Forme de la vue :</span>
                            <div className="grid grid-cols-2 gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCamBubble((b) => ({ ...b, shape: 'circle' }))}
                                className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                  camBubble.shape === 'circle'
                                    ? 'bg-indigo-600/30 border-indigo-400 text-white'
                                    : 'bg-slate-900 border-slate-800 text-slate-400'
                                }`}
                              >
                                ⚪ Rond
                              </button>
                              <button
                                type="button"
                                onClick={() => setCamBubble((b) => ({ ...b, shape: 'square' }))}
                                className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                                  camBubble.shape === 'square'
                                    ? 'bg-indigo-600/30 border-indigo-400 text-white'
                                    : 'bg-slate-900 border-slate-800 text-slate-400'
                                }`}
                              >
                                🟦 Carré arrondi
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[10.5px] font-bold text-slate-400">Coin d&apos;affichage :</span>
                            <div className="grid grid-cols-2 gap-1">
                              {([
                                { id: 'top-left', label: '↖ Haut-G' },
                                { id: 'top-right', label: '↗ Haut-D' },
                                { id: 'bottom-left', label: '↙ Bas-G' },
                                { id: 'bottom-right', label: '↘ Bas-D' }
                              ] as const).map((c) => (
                                <button
                                  key={c.id}
                                  type="button"
                                  onClick={() => setCamBubble((b) => ({ ...b, corner: c.id }))}
                                  className={`py-1 px-2 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                                    camBubble.corner === c.id
                                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                                      : 'bg-slate-900 border-slate-800 text-slate-400'
                                  }`}
                                >
                                  {c.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex-1 min-w-[160px] space-y-1">
                            <div className="flex justify-between text-[10.5px]">
                              <span className="text-slate-400">Taille de la bulle</span>
                              <span className="font-mono font-bold text-indigo-300">{camBubble.sizePct}%</span>
                            </div>
                            <input
                              type="range"
                              min={14}
                              max={34}
                              step={1}
                              value={camBubble.sizePct}
                              onChange={(e) => setCamBubble((b) => ({ ...b, sizePct: Number(e.target.value) }))}
                              className="w-full accent-indigo-500 cursor-pointer"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setCamBubble((b) => ({ ...b, mirror: !b.mirror }))}
                            className={`px-2.5 py-1.5 rounded-lg border text-[10.5px] font-bold cursor-pointer ${
                              camBubble.mirror
                                ? 'bg-slate-800 border-indigo-400/50 text-indigo-200'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                          >
                            🪞 Effet Miroir : {camBubble.mirror ? 'ON' : 'OFF'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Dernier Enregistrement Vidéo -> Télécharger ou Charger dans la Timeline */}
                {lastRecordedMedia && (
                  <div className="p-3.5 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-emerald-300 truncate">
                        🎬 {lastRecordedMedia.file.name}
                      </div>
                      <div className="text-[11px] text-emerald-200/80">
                        Durée : {lastRecordedMedia.durationSec}s • Taille : {formatBytes(lastRecordedMedia.sizeBytes)} • Téléchargé localement
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => triggerDirectDownload(lastRecordedMedia.blob, lastRecordedMedia.file.name)}
                        className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Télécharger</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleLoadRecordedIntoTimeline}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-md"
                      >
                        <Scissors className="w-3.5 h-3.5" />
                        <span>Monter dans la Timeline</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Dernière Capture Image (.PNG) */}
                {lastScreenshot && (
                  <div className="p-3 rounded-2xl bg-slate-950 border border-cyan-500/30 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={lastScreenshot.dataUrl}
                        alt="Capture"
                        className="w-16 h-10 object-cover rounded-lg border border-slate-700 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-cyan-200 truncate">{lastScreenshot.filename}</div>
                        <div className="text-[10.5px] text-slate-400">Capture .PNG enregistrée sur votre appareil</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => triggerDirectDownload(lastScreenshot.dataUrl, lastScreenshot.filename)}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 text-cyan-200 border border-cyan-400/40 text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      Télécharger
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* PANNEAU ÉMETTEUR DE SOUS-TITRES AUTOMATIQUE & TOP 8 MODÈLES DE TEXTES VIRAUX */}
            {activePanel === 'SUBTITLES' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                {/* 1. Émetteur Automatique (Transcription IA ou Script) */}
                <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/35 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                        <Subtitles className="w-4 h-4 text-amber-400" />
                        <span>Émetteur de Sous-Titres Automatique (Auto-Captions)</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Transcrivez automatiquement votre voix off par IA ou découpez votre script en sous-titres synchronisés (.SRT / .VTT + incrustation live).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={handleToggleLiveDictation}
                        className={`px-3 py-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                          isLiveDictating
                            ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                            : 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-emerald-500/40'
                        }`}
                        title="Dicter directement vos sous-titres au micro en français (instantané)"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        <span>{isLiveDictating ? 'Arrêter dictée' : 'Dicter au micro'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAutoTranscribeVoice}
                        disabled={isAutoTranscribing}
                        className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-60 text-slate-950 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {isAutoTranscribing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                        <span>{isAutoTranscribing ? 'Transcription...' : 'Auto-Transcrire Audio'}</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={subtitleScript}
                    onChange={(e) => setSubtitleScript(e.target.value)}
                    placeholder="Collez votre texte parlé ici (ex: Découvrez notre offre exceptionnelle aujourd'hui seulement à 15 000 FCFA avec livraison rapide partout...)"
                    className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={handleGenerateSubtitlesFromScript}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Générer &amp; Synchroniser les Sous-Titres</span>
                    </button>
                    {subtitleCues.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            downloadSubtitleFile(exportSubtitlesToSrt(subtitleCues), `sous-titres-${Date.now()}.srt`);
                            playValidationBeep();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          Télécharger .SRT
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            downloadSubtitleFile(exportSubtitlesToVtt(subtitleCues), `sous-titres-${Date.now()}.vtt`, 'text/vtt;charset=utf-8');
                            playValidationBeep();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/40 text-blue-300 border border-blue-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          Télécharger .VTT
                        </button>
                      </div>
                    )}
                  </div>

                  {subtitleStatusMsg && (
                    <p className="text-[11px] text-emerald-300 font-semibold">{subtitleStatusMsg}</p>
                  )}
                </div>

                {/* 2. Top 8 Modèles de Textes & Sous-Titres les Plus Utilisés */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                    <Type className="w-4 h-4 text-indigo-400" />
                    <span>Modèles de Textes &amp; Sous-Titres les Plus Utilisés (Top 8 Viral)</span>
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SUBTITLE_TEXT_TEMPLATES.map((tpl) => {
                      const active = subtitleTemplateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setSubtitleTemplateId(tpl.id);
                            if (subtitleCues.length === 0) {
                              const sampleText =
                                subtitleScript.trim() ||
                                overlayHeadline.trim() ||
                                'Votre sous-titre viral ici !';
                              if (!subtitleScript.trim()) setSubtitleScript(sampleText);
                              setSubtitleCues(
                                generateTimedSubtitlesFromScript(sampleText, videoDuration || maxDurationSec || 30)
                              );
                            }
                          }}
                          className={`text-left p-3 rounded-2xl border transition cursor-pointer space-y-1.5 ${
                            active
                              ? 'bg-indigo-950/60 border-indigo-400 shadow-lg'
                              : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-white">{tpl.name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9.5px] font-bold text-amber-300">
                              {tpl.badge}
                            </span>
                          </div>
                          <p className="text-[10.5px] text-slate-400">{tpl.desc}</p>
                          <div className="pt-1">
                            <span
                              className={`inline-block text-[11px] ${tpl.previewClass}`}
                              style={active && subtitleCustomColor ? { color: subtitleCustomColor } : undefined}
                            >
                              EXEMPLE VIRAL
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Personnalisation de la couleur du texte des sous-titres */}
                  <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-300">Couleur du texte :</span>
                      {['#FFFFFF', '#FDE047', '#34D399', '#38BDF8', '#FB7185', '#F97316', '#C084FC', '#000000'].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setSubtitleCustomColor(hex);
                            if (subtitleCues.length === 0 && subtitleScript.trim()) {
                              setSubtitleCues(
                                generateTimedSubtitlesFromScript(subtitleScript.trim(), videoDuration || maxDurationSec || 30)
                              );
                            }
                          }}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                            resolvedSubtitleColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-white scale-115 shadow-md'
                              : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                      <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10.5px] font-bold text-slate-200 cursor-pointer hover:border-indigo-400">
                        <input
                          type="color"
                          value={resolvedSubtitleColor}
                          onChange={(e) => {
                            setSubtitleCustomColor(e.target.value);
                            if (subtitleCues.length === 0 && subtitleScript.trim()) {
                              setSubtitleCues(
                                generateTimedSubtitlesFromScript(subtitleScript.trim(), videoDuration || maxDurationSec || 30)
                              );
                            }
                          }}
                          className="w-4 h-4 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                        <span>Libre</span>
                      </label>
                    </div>

                    {subtitleCustomColor && (
                      <button
                        type="button"
                        onClick={() => setSubtitleCustomColor('')}
                        className="text-[10.5px] font-bold text-indigo-300 hover:text-white cursor-pointer"
                      >
                        ↺ Couleur du modèle
                      </button>
                    )}
                  </div>
                </div>

                {/* 3. Éditeur de segments horodatés */}
                {subtitleCues.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-black text-white">Timeline des Sous-Titres ({subtitleCues.length})</h4>
                      <button
                        type="button"
                        onClick={() => {
                          const lastEnd = subtitleCues[subtitleCues.length - 1]?.endSec || 0;
                          setSubtitleCues(prev => [
                            ...prev,
                            { id: `cue_${Date.now()}`, startSec: lastEnd, endSec: lastEnd + 3, text: 'Nouveau sous-titre' }
                          ]);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-indigo-300 flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Ajouter</span>
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {subtitleCues.map((cue, idx) => (
                        <div key={cue.id} className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800">
                          <span className="text-[10px] font-mono text-indigo-300 shrink-0 w-20">
                            {cue.startSec.toFixed(1)}s–{cue.endSec.toFixed(1)}s
                          </span>
                          <input
                            type="text"
                            value={cue.text}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSubtitleCues(prev => prev.map((c, i) => (i === idx ? { ...c, text: val } : c)));
                            }}
                            className="flex-1 bg-transparent text-xs text-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setSubtitleCues(prev => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PANNEAU FOND VERT / FOND BLEU YCbCr + DÉCOR IA GEMINI (SECRET YOUTUBEURS) */}
            {activePanel === 'BACKDROP' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-emerald-400" />
                      <span>Suppression &amp; Remplacement d'Arrière-Plan (Chroma Key YCbCr + Gemini IA)</span>
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Méthode plateau TV / YouTubeurs : découpe chromatique YCbCr + suppression du reflet vert sur la peau (Anti-Spill) pour remplacer votre fond par un décor généré par <strong>Gemini IA</strong> sans jamais dénaturer le présentateur.
                  </p>

                  {/* Sélection du mode Chroma Key */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                    {([
                      { id: 'none', label: 'Désactivé', desc: 'Fond original' },
                      { id: 'green_screen', label: '🟩 Fond Vert', desc: 'Standard YouTube' },
                      { id: 'blue_screen', label: '🟦 Fond Bleu', desc: 'Plateau TV' },
                      { id: 'custom_color', label: '🎨 Couleur Mur', desc: 'Mur uni perso' }
                    ] as Array<{ id: BackdropKeyMode; label: string; desc: string }>).map(m => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setChromaConfig(c => ({ ...c, mode: m.id }));
                        }}
                        className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                          chromaConfig.mode === m.id
                            ? 'bg-emerald-600/20 border-emerald-400 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="block text-xs font-black">{m.label}</span>
                        <span className="block text-[10px] text-slate-400">{m.desc}</span>
                      </button>
                    ))}
                  </div>

                  {chromaConfig.mode === 'custom_color' && (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
                      <label className="text-xs font-bold text-slate-300">Couleur exacte à supprimer :</label>
                      <input
                        type="color"
                        value={chromaConfig.keyColorHex}
                        onChange={(e) => setChromaConfig(c => ({ ...c, keyColorHex: e.target.value }))}
                        className="w-10 h-8 rounded cursor-pointer bg-transparent border-0"
                      />
                      <span className="text-xs font-mono text-slate-400">{chromaConfig.keyColorHex}</span>
                    </div>
                  )}
                </div>

                {/* Réglages précis YCbCr + Anti-Spill + Bokeh */}
                {chromaConfig.mode !== 'none' && (
                  <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Tolérance Chroma</span>
                        <span className="font-mono font-bold text-emerald-300">{Math.round(chromaConfig.similarity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={0.65}
                        step={0.01}
                        value={chromaConfig.similarity}
                        onChange={(e) => setChromaConfig(c => ({ ...c, similarity: Number(e.target.value) }))}
                        className="w-full accent-emerald-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Douceur contours / cheveux</span>
                        <span className="font-mono font-bold text-indigo-300">{Math.round(chromaConfig.smoothness * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.02}
                        max={0.30}
                        step={0.01}
                        value={chromaConfig.smoothness}
                        onChange={(e) => setChromaConfig(c => ({ ...c, smoothness: Number(e.target.value) }))}
                        className="w-full accent-indigo-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Anti-Spill (zéro halo vert)</span>
                        <span className="font-mono font-bold text-amber-300">{Math.round(chromaConfig.spillSuppression * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={chromaConfig.spillSuppression}
                        onChange={(e) => setChromaConfig(c => ({ ...c, spillSuppression: Number(e.target.value) }))}
                        className="w-full accent-amber-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-slate-400">Flou Bokeh du décor</span>
                        <span className="font-mono font-bold text-sky-300">{chromaConfig.bgBlurPx} px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={12}
                        step={1}
                        value={chromaConfig.bgBlurPx}
                        onChange={(e) => setChromaConfig(c => ({ ...c, bgBlurPx: Number(e.target.value) }))}
                        className="w-full accent-sky-500"
                      />
                    </div>
                  </div>
                )}

                {/* Générateur de Décor d'Arrière-Plan par IA Gemini */}
                <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-400" />
                      <span>Générer un Arrière-Plan sur-mesure avec Gemini IA</span>
                    </h4>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={geminiBackdropPrompt}
                      onChange={(e) => setGeminiBackdropPrompt(e.target.value)}
                      placeholder="Ex: Studio YouTube moderne avec néons bleus, étagères design et éclairage doux..."
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleGenerateGeminiBackdrop}
                      disabled={isGeneratingBackdrop}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 disabled:opacity-60 text-white text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {isGeneratingBackdrop ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{isGeneratingBackdrop ? 'Création...' : 'Générer Décor IA'}</span>
                    </button>
                  </div>
                  {backdropStatusMsg && (
                    <p className="text-[11px] text-emerald-300 font-semibold">{backdropStatusMsg}</p>
                  )}
                </div>

                {/* Décors Studio prêts en 1 clic + Import Photo Perso */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-white">Décors YouTubeurs &amp; Studio Prêts en 1 Clic</h4>
                    <button
                      type="button"
                      onClick={() => bgFileInputRef.current?.click()}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" />
                      <span>Ma photo</span>
                    </button>
                    <input ref={bgFileInputRef} type="file" accept="image/*" onChange={handleCustomBgImport} className="hidden" />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {STUDIO_BACKDROP_PRESETS.map(preset => {
                      const active = !customBackdropUrl && selectedBackdropId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setBackdropStatusMsg(null);
                            setCustomBackdropUrl('');
                            setSelectedBackdropId(preset.id);
                            if (chromaConfig.mode === 'none') {
                              setChromaConfig(c => ({ ...c, mode: 'green_screen' }));
                            }
                          }}
                          className={`p-2.5 rounded-xl border text-left transition cursor-pointer space-y-1 ${
                            active
                              ? 'bg-indigo-950/60 border-indigo-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <span className="block text-[10px] font-bold text-amber-300">{preset.badge}</span>
                          <span className="block text-xs font-black truncate">{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PANNEAU 1 : MONTAGE (TIMELINE PRO MULTI-CLIPS, CUT, SUPPRESSION, TRIM, TEXTE, FILTRES) */}
            {activePanel === 'EDIT' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                {/* TIMELINE PRO MULTI-CLIPS */}
                <div className="p-4 rounded-2xl bg-slate-950/95 border border-indigo-500/30 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Scissors className="w-4 h-4 text-emerald-400" />
                      <h3 className="text-xs font-black text-white uppercase tracking-wider">
                        Timeline Multi-Clips ({timelineClips.length} segment{timelineClips.length > 1 ? 's' : ''})
                      </h3>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-600/25 border border-indigo-500/40 text-[10px] font-mono font-black text-indigo-200">
                        Total : {totalTimelineSec}s
                      </span>
                    </div>

                    {/* Undo / Redo + Ajouter Clip */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleUndoTimeline}
                        disabled={historyPast.length === 0}
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-slate-200 border border-slate-800 cursor-pointer"
                        title="Annuler (Undo)"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={handleRedoTimeline}
                        disabled={historyFuture.length === 0}
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-slate-200 border border-slate-800 cursor-pointer"
                        title="Rétablir (Redo)"
                      >
                        <Redo2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => addClipInputRef.current?.click()}
                        className="px-2 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
                        title="Insérer un morceau de vidéo sur la piste V1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Vidéo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => timelineAudioInputRef.current?.click()}
                        className="px-2 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
                        title="Insérer un fichier audio (MP3, WAV, M4A) sur la piste A1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Audio</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => overlayImageInputRef.current?.click()}
                        className="px-2 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
                        title="Insérer un logo ou une image en calque sur la vidéo (piste T1)"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Calque</span>
                      </button>
                      <input
                        ref={addClipInputRef}
                        type="file"
                        accept="video/*"
                        onChange={handleAddExtraClip}
                        className="hidden"
                      />
                      <input
                        ref={timelineAudioInputRef}
                        type="file"
                        accept="audio/*"
                        onChange={handleImportTimelineAudio}
                        className="hidden"
                      />
                    </div>
                  </div>

                  {/* Barre d'actions principales : Lire, Main (Déplacer), Cut, Supprimer, Dupliquer, Extraire l'audio, Déplacer */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePlayFullTimeline}
                      disabled={timelineClips.length === 0}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-sm"
                      title="Lire le montage assemblé (ignore les segments supprimés)"
                    >
                      {isVideoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isVideoPlaying ? 'Pause' : 'Lire'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        const next = !isHandToolActive;
                        setIsHandToolActive(next);
                        if (next) {
                          setTimelineNotice('✋ Mode Main actif : glissez les segments V1 pour les réordonner ou glissez vos logos directement sur la vidéo.');
                        }
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer border transition ${
                        isHandToolActive
                          ? 'bg-sky-500 text-slate-950 border-sky-300 shadow-sm'
                          : 'bg-slate-900 hover:bg-slate-800 text-sky-300 border-sky-500/40'
                      }`}
                      title="Activer l'outil Main pour déplacer librement les clips V1 et les calques sur la vidéo"
                    >
                      <Hand className="w-3.5 h-3.5" />
                      <span>Main</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSplitAtPlayhead}
                      disabled={!selectedClip}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-sm"
                      title="Couper le clip à la ligne rouge de la timeline (ou au milieu si à 0.0s)"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>Cut ({currentVideoTime.toFixed(1)}s)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSelectedClip()}
                      disabled={!selectedClip}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600/25 hover:bg-rose-600/45 disabled:opacity-35 text-rose-200 border border-rose-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Supprimer le segment sélectionné"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Supprimer</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDuplicateSelectedClip}
                      disabled={!selectedClip}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-slate-200 border border-slate-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Dupliquer</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExtractAudioFromVideo}
                      disabled={isExtractingAudio || timelineClips.length === 0}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 disabled:opacity-35 text-cyan-200 border border-cyan-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Extraire et détacher la piste audio de la vidéo sur la timeline"
                    >
                      {isExtractingAudio ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <AudioWaveform className="w-3.5 h-3.5" />}
                      <span>{isExtractingAudio ? 'Extraction...' : 'Extraire l\'audio'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAutoCutSilences}
                      disabled={isCuttingSilences || timelineClips.length === 0}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 disabled:opacity-35 text-amber-200 border border-amber-500/40 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      title="Détecter et supprimer automatiquement les silences (> 0.45s)"
                    >
                      {isCuttingSilences ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{isCuttingSilences ? 'Analyse...' : 'Couper silences'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSelectedClip('left')}
                      disabled={!selectedClip || timelineClips.findIndex(c => c.id === selectedClip.id) <= 0}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-slate-200 border border-slate-700 cursor-pointer"
                      title="Déplacer à gauche"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveSelectedClip('right')}
                      disabled={!selectedClip || timelineClips.findIndex(c => c.id === selectedClip.id) >= timelineClips.length - 1}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-35 text-slate-200 border border-slate-700 cursor-pointer"
                      title="Déplacer à droite"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {timelineNotice && (
                    <p
                      className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                        timelineNotice.startsWith('⚠️')
                          ? 'bg-amber-500/15 border-amber-500/30 text-amber-200'
                          : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                      }`}
                    >
                      {timelineNotice}
                    </p>
                  )}

                  {/* VRAIE TIMELINE PLATE MULTI-PISTES (STYLE CAPCUT / PREMIERE PRO) */}
                  {timelineClips.length > 0 ? (() => {
                    const safeTotal = Math.max(0.5, totalTimelineSec);
                    // Calcul de la position exacte (%) de la tête de lecture sur la timeline plate
                    let timelinePlayheadSec = 0;
                    const selIdx = selectedClip ? timelineClips.findIndex(c => c.id === selectedClip.id) : 0;
                    for (let i = 0; i < Math.max(0, selIdx); i++) {
                      timelinePlayheadSec += getClipOutputDuration(timelineClips[i]);
                    }
                    if (selectedClip) {
                      const localOffset = Math.max(0, Math.min(selectedClip.endSec - selectedClip.startSec, currentVideoTime - selectedClip.startSec));
                      timelinePlayheadSec += localOffset / (selectedClip.speed || 1);
                    }
                    const playheadPct = Math.max(0, Math.min(100, (timelinePlayheadSec / safeTotal) * 100));
                    const tickCount = 6;
                    const rulerTicks = Array.from({ length: tickCount + 1 }, (_, i) => Number(((safeTotal / tickCount) * i).toFixed(1)));

                    const handleScrubFlatTimeline = (timelineTargetSec: number) => {
                      let acc = 0;
                      for (const clip of timelineClips) {
                        const outDur = getClipOutputDuration(clip);
                        if (timelineTargetSec <= acc + outDur + 0.01 || clip.id === timelineClips[timelineClips.length - 1].id) {
                          const offsetOut = Math.max(0, Math.min(outDur, timelineTargetSec - acc));
                          const sourceTime = Number((clip.startSec + offsetOut * (clip.speed || 1)).toFixed(2));
                          if (selectedClipId !== clip.id) setSelectedClipId(clip.id);
                          if (previewUrl !== clip.sourceUrl) setPreviewUrl(clip.sourceUrl);
                          handleScrubPlayhead(sourceTime);
                          return;
                        }
                        acc += outDur;
                      }
                    };

                    return (
                      <div className="space-y-2">
                        <div className="rounded-xl bg-[#070B14] border border-slate-800 overflow-hidden select-none shadow-inner">
                          {/* Règle graduée Timecode (cliquable et glissable pour déplacer la ligne rouge) */}
                          <div className="flex items-stretch h-7 bg-slate-950 border-b border-slate-800">
                            <div className="w-16 sm:w-20 shrink-0 border-r border-slate-800 flex items-center justify-center px-1">
                              <span className="text-[10px] font-mono font-black text-amber-400">
                                {timelinePlayheadSec.toFixed(1)}s
                              </span>
                            </div>
                            <div className="flex-1 relative">
                              {/* Graduations */}
                              <div className="absolute inset-0 flex items-end justify-between px-1.5 pb-1 pointer-events-none">
                                {rulerTicks.map((t, i) => (
                                  <div key={i} className="flex flex-col items-center">
                                    <span className="text-[9px] font-mono text-slate-500 leading-none">{t}s</span>
                                    <span className="w-px h-1.5 bg-slate-700 mt-0.5" />
                                  </div>
                                ))}
                              </div>
                              {/* Input range transparent par-dessus la règle pour glisser au doigt ou à la souris */}
                              <input
                                type="range"
                                min={0}
                                max={safeTotal}
                                step={0.1}
                                value={Math.min(safeTotal, timelinePlayheadSec)}
                                onChange={(e) => handleScrubFlatTimeline(Number(e.target.value))}
                                className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize z-30"
                                title="Glissez pour déplacer la tête de lecture sur la timeline"
                              />
                              {/* Poignée triangle rouge en haut de la tête de lecture */}
                              <div
                                style={{ left: `${playheadPct}%` }}
                                className="absolute bottom-0 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center"
                              >
                                <div className="w-2.5 h-2.5 bg-rose-500 rotate-45 translate-y-1 shadow" />
                              </div>
                            </div>
                          </div>

                          {/* Corps Multi-Pistes Plat avec Ligne Rouge Verticale Continue */}
                          <div className="relative">
                            {/* Ligne verticale de la tête de lecture traversant TOUTES les pistes */}
                            <div className="pointer-events-none absolute inset-y-0 left-16 sm:left-20 right-0 z-20">
                              <div
                                style={{ left: `${playheadPct}%` }}
                                className="absolute top-0 bottom-0 w-[2px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)] -translate-x-1/2"
                              />
                            </div>

                            {/* PISTE V1 : VIDÉO (barres plates horizontales proportionnelles) */}
                            <div className="flex items-stretch h-11 border-b border-slate-800/80">
                              <div className="w-16 sm:w-20 shrink-0 border-r border-slate-800 bg-slate-950/90 flex items-center justify-center gap-1 text-[10px] font-black text-indigo-300">
                                <Film className="w-3 h-3" />
                                <span>V1</span>
                              </div>
                              <div className="flex-1 flex items-center bg-[#0B1020] p-1 gap-[2px] overflow-hidden">
                                {timelineClips.map((clip, idx) => {
                                  const isSel = selectedClip?.id === clip.id;
                                  const outDur = getClipOutputDuration(clip);
                                  const widthPct = Math.max(8, (outDur / safeTotal) * 100);
                                  return (
                                    <div
                                      key={clip.id}
                                      draggable
                                      onDragStart={() => setDraggedClipId(clip.id)}
                                      onDragOver={(e) => e.preventDefault()}
                                      onDrop={(e) => {
                                        e.preventDefault();
                                        if (draggedClipId) handleDropClipReorder(draggedClipId, clip.id);
                                        setDraggedClipId(null);
                                      }}
                                      onDragEnd={() => setDraggedClipId(null)}
                                      onClick={() => handleSelectClip(clip)}
                                      role="button"
                                      tabIndex={0}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') handleSelectClip(clip);
                                      }}
                                      style={{ width: `${widthPct}%` }}
                                      className={`h-full rounded-[3px] px-2 flex items-center justify-between gap-1 transition-colors overflow-hidden border-y border-x ${
                                        isHandToolActive ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                                      } ${
                                        draggedClipId === clip.id ? 'opacity-50 ring-2 ring-sky-400' : ''
                                      } ${
                                        isSel
                                          ? 'bg-indigo-600/80 border-amber-300 text-white shadow-sm'
                                          : 'bg-indigo-950/80 border-indigo-500/40 text-indigo-100 hover:bg-indigo-900/70'
                                      }`}
                                      title={`${clip.label} (${clip.startSec.toFixed(1)}s → ${clip.endSec.toFixed(1)}s) — Glissez pour déplacer`}
                                    >
                                      <div className="min-w-0 flex items-center gap-1.5">
                                        <span className="text-[10px] font-black truncate">
                                          #{idx + 1} {clip.label}
                                        </span>
                                        <span className="text-[9px] font-mono opacity-80 hidden sm:inline shrink-0">
                                          {outDur}s
                                        </span>
                                        {clip.speed !== 1 && (
                                          <span className="px-1 rounded bg-amber-400/25 text-amber-200 text-[8.5px] font-black shrink-0">
                                            {clip.speed}x
                                          </span>
                                        )}
                                        {clip.muted && <VolumeX className="w-2.5 h-2.5 text-rose-300 shrink-0" />}
                                      </div>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleDeleteSelectedClip(clip.id);
                                        }}
                                        className="p-0.5 rounded hover:bg-rose-500 text-white/70 hover:text-white transition-colors cursor-pointer shrink-0 z-10"
                                        title={`Supprimer ${clip.label}`}
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* PISTE A1 : AUDIO (barre plate verte continue avec forme d'onde PCM) */}
                            <div className="flex items-stretch h-10 border-b border-slate-800/80">
                              <div className="w-16 sm:w-20 shrink-0 border-r border-slate-800 bg-slate-950/90 flex items-center justify-center gap-1 text-[10px] font-black text-emerald-300">
                                <Music className="w-3 h-3" />
                                <span>A1</span>
                              </div>
                              <div className="flex-1 flex items-center bg-[#091318] p-1">
                                {extractedAudioUrl ? (
                                  <div className="relative w-full h-full rounded-[3px] bg-emerald-700/35 border border-emerald-400/70 px-1.5 flex items-end gap-[2px] overflow-hidden">
                                    {(extractedAudioPeaks.length > 0 ? extractedAudioPeaks : Array(40).fill(0.45)).map((peak, i) => (
                                      <div
                                        key={i}
                                        style={{ height: `${Math.round(peak * 85)}%` }}
                                        className={`flex-1 rounded-t-[1px] ${
                                          extractedAudioMuted ? 'bg-slate-600/50' : 'bg-emerald-400/85'
                                        }`}
                                      />
                                    ))}
                                    <span className="absolute left-1.5 top-0.5 text-[9px] font-black text-emerald-100 bg-slate-950/70 px-1 rounded pointer-events-none">
                                      🎵 Audio extrait ({extractedAudioDuration}s)
                                    </span>
                                  </div>
                                ) : (
                                  <div className="w-full h-full rounded-[3px] bg-emerald-950/60 border border-emerald-500/35 px-2 flex items-center justify-between gap-2 overflow-hidden">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      <AudioWaveform className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                      <span className="text-[10px] font-bold text-emerald-200 truncate">
                                        {selectedClip?.muted
                                          ? 'Audio vidéo coupé (Muet)'
                                          : `Audio vidéo intégré (${safeTotal.toFixed(1)}s)`}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={handleExtractAudioFromVideo}
                                      disabled={isExtractingAudio}
                                      className="px-2 py-0.5 rounded bg-cyan-500/25 hover:bg-cyan-500/40 text-cyan-200 border border-cyan-400/40 text-[9.5px] font-black shrink-0 cursor-pointer z-10"
                                    >
                                      {isExtractingAudio ? '...' : 'Extraire'}
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* PISTE T1 : TEXTE / SOUS-TITRES / CALQUES (barre plate compacte) */}
                            <div className="flex items-stretch h-8">
                              <div className="w-16 sm:w-20 shrink-0 border-r border-slate-800 bg-slate-950/90 flex items-center justify-center gap-1 text-[10px] font-black text-amber-300">
                                <Type className="w-3 h-3" />
                                <span>T1</span>
                              </div>
                              <div className="flex-1 flex items-center bg-[#0D0E1A] p-1 gap-1 overflow-hidden">
                                {subtitleCues.length > 0 || combinedOverlayText || visualLayers.length > 0 ? (
                                  <>
                                    {combinedOverlayText && (
                                      <div className="h-full flex-1 rounded-[3px] bg-amber-500/30 border border-amber-400/60 px-2 flex items-center justify-between text-[9.5px] font-bold text-amber-100 truncate">
                                        <span className="truncate">T: {combinedOverlayText}</span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOverlayHeadline('');
                                            setOverlayPrice('');
                                            setOverlayContact('');
                                          }}
                                          className="ml-1 hover:text-rose-300 cursor-pointer shrink-0 z-10"
                                          title="Retirer le texte"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    )}
                                    {subtitleCues.length > 0 && (
                                      <div className="h-full flex-1 rounded-[3px] bg-fuchsia-600/30 border border-fuchsia-400/60 px-2 flex items-center justify-between text-[9.5px] font-bold text-fuchsia-100 truncate">
                                        <span className="truncate">CC: {subtitleCues.length} sous-titre(s)</span>
                                        <button
                                          type="button"
                                          onClick={() => setSubtitleCues([])}
                                          className="ml-1 hover:text-rose-300 cursor-pointer shrink-0 z-10"
                                          title="Retirer les sous-titres"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    )}
                                    {visualLayers.length > 0 && (
                                      <div className="h-full flex-1 rounded-[3px] bg-sky-600/30 border border-sky-400/60 px-2 flex items-center justify-between text-[9.5px] font-bold text-sky-100 truncate">
                                        <span className="truncate">🖼️ {visualLayers.length} calque(s)</span>
                                        <button
                                          type="button"
                                          onClick={() => setVisualLayers([])}
                                          className="ml-1 hover:text-rose-300 cursor-pointer shrink-0 z-10"
                                          title="Retirer les calques"
                                        >
                                          <X className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-[9.5px] text-slate-600 px-2 italic">
                                    Aucun texte, sous-titre ou logo — ajoutez-les depuis les onglets ci-dessus
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Barre de contrôle compacte de l'audio extrait (uniquement quand A1 est détaché) */}
                        {extractedAudioUrl && (
                          <div className="p-2 rounded-xl bg-emerald-950/35 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={handleTogglePlayExtractedAudio}
                                className="px-2 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10.5px] font-black flex items-center gap-1 cursor-pointer"
                              >
                                {isPlayingExtractedAudio ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                <span>{isPlayingExtractedAudio ? 'Pause' : 'Écouter A1'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = !extractedAudioMuted;
                                  setExtractedAudioMuted(next);
                                  if (extractedAudioRef.current) extractedAudioRef.current.muted = next;
                                }}
                                className={`px-2 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer border ${
                                  extractedAudioMuted
                                    ? 'bg-rose-600/25 text-rose-200 border-rose-500/40'
                                    : 'bg-slate-900 text-slate-200 border-slate-700'
                                }`}
                              >
                                {extractedAudioMuted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                                <span>{extractedAudioMuted ? 'Muet' : `${Math.round(extractedAudioVolume * 100)}%`}</span>
                              </button>
                              <input
                                type="range"
                                min={0}
                                max={1}
                                step={0.05}
                                value={extractedAudioVolume}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  setExtractedAudioVolume(v);
                                  if (extractedAudioRef.current) extractedAudioRef.current.volume = v;
                                }}
                                className="w-20 accent-emerald-400 cursor-pointer"
                                title="Volume piste audio A1"
                              />
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={handleSendExtractedAudioToDsp}
                                className="px-2 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/40 text-[10.5px] font-bold cursor-pointer"
                              >
                                🎛️ Voix DSP
                              </button>
                              <button
                                type="button"
                                onClick={handleDownloadExtractedAudio}
                                className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-emerald-300 border border-slate-700 text-[10.5px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                <span>.WAV</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleDeleteExtractedAudio}
                                className="p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-300 border border-rose-500/40 cursor-pointer"
                                title="Supprimer la piste audio A1"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })() : (
                    <div className="p-3 rounded-xl border border-dashed border-slate-800 text-center text-[11px] text-slate-400">
                      Importez une vidéo pour activer la timeline multi-clips.
                    </div>
                  )}

                  {/* Contrôles Fins du Clip Sélectionné : Trim In/Out, Vitesse & Muet */}
                  {selectedClip && (
                    <div className="pt-2.5 border-t border-slate-800/90 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-400">Début (In)</span>
                            <span className="font-mono font-bold text-indigo-300">{selectedClip.startSec.toFixed(1)}s</span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={Math.max(0.5, selectedClip.endSec - 0.3)}
                            step={0.1}
                            value={selectedClip.startSec}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setTimelineClips(prev => updateClipInTimeline(prev, selectedClip.id, { startSec: v }));
                              if (videoPreviewRef.current) videoPreviewRef.current.currentTime = v;
                            }}
                            className="w-full accent-indigo-500"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-400">Fin (Out)</span>
                            <span className="font-mono font-bold text-emerald-300">{selectedClip.endSec.toFixed(1)}s</span>
                          </div>
                          <input
                            type="range"
                            min={selectedClip.startSec + 0.3}
                            max={Math.max(selectedClip.startSec + 0.5, selectedClip.sourceDurationSec)}
                            step={0.1}
                            value={selectedClip.endSec}
                            onChange={(e) => {
                              const v = Number(e.target.value);
                              setTimelineClips(prev => updateClipInTimeline(prev, selectedClip.id, { endSec: v }));
                            }}
                            className="w-full accent-emerald-500"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1 flex-wrap">
                          <span className="text-[10.5px] text-slate-400 mr-1">Vitesse :</span>
                          {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => (
                            <button
                              key={spd}
                              type="button"
                              onClick={() => {
                                playTapBeep();
                                pushTimelineState(updateClipInTimeline(timelineClips, selectedClip.id, { speed: spd }), selectedClip.id);
                                if (videoPreviewRef.current) videoPreviewRef.current.playbackRate = spd;
                              }}
                              className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                                selectedClip.speed === spd
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white'
                              }`}
                            >
                              {spd}x
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            const nextMuted = !selectedClip.muted;
                            pushTimelineState(updateClipInTimeline(timelineClips, selectedClip.id, { muted: nextMuted }), selectedClip.id);
                            if (videoPreviewRef.current) videoPreviewRef.current.muted = nextMuted;
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer border ${
                            selectedClip.muted
                              ? 'bg-rose-600/20 text-rose-300 border-rose-500/40'
                              : 'bg-slate-900 text-slate-200 border-slate-700'
                          }`}
                        >
                          {selectedClip.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                          <span>{selectedClip.muted ? 'Muet' : 'Son Actif'}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                      <Scissors className="w-4 h-4 text-indigo-400" />
                      <span>Durée maximale à exporter (Trim)</span>
                    </span>
                    <span className="font-mono font-black text-emerald-400">{maxDurationSec}s / {videoDuration}s</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={Math.max(10, videoDuration)}
                    value={maxDurationSec}
                    onChange={(e) => setMaxDurationSec(Number(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                  {socialFormat === '9:16' && maxDurationSec > 30 && (
                    <p className="text-[11px] text-amber-300">
                      💡 Astuce Statut WhatsApp : limitez à 30 secondes pour éviter une coupure automatique.
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-800">
                  <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                    <Type className="w-4 h-4 text-amber-400" />
                    <span>Habillage Commercial incrusté dans la vidéo</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={overlayHeadline}
                      onChange={(e) => setOverlayHeadline(e.target.value)}
                      placeholder="Accroche (ex: 🔥 PROMO FLASH -30%)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      type="text"
                      value={overlayPrice}
                      onChange={(e) => setOverlayPrice(e.target.value)}
                      placeholder="Prix FCFA (ex: 15 000 FCFA)"
                      className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  </div>
                  <input
                    type="text"
                    value={overlayContact}
                    onChange={(e) => setOverlayContact(e.target.value)}
                    placeholder="Contact / WhatsApp (ex: 📲 +226 70 00 00 00)"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] text-slate-400">Position :</span>
                      {(['top', 'center', 'bottom'] as const).map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setTextPosition(pos)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            textPosition === pos ? 'bg-indigo-600 text-white' : 'bg-slate-950 text-slate-400 border border-slate-800'
                          }`}
                        >
                          {pos === 'top' ? 'Haut' : pos === 'center' ? 'Centre' : 'Bas'}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] text-slate-400">Couleur :</span>
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setTextColor(c.id)}
                          className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                            textColor.toLowerCase() === c.id.toLowerCase() ? 'border-white scale-110' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: c.id }}
                          title={c.label}
                        />
                      ))}
                      <label className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-700 text-[10.5px] font-bold text-slate-200 cursor-pointer hover:border-indigo-400">
                        <input
                          type="color"
                          value={textColor}
                          onChange={(e) => setTextColor(e.target.value)}
                          className="w-4 h-4 rounded cursor-pointer bg-transparent border-0 p-0"
                        />
                        <span>Libre</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-slate-800">
                  <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-emerald-400" />
                    <span>Filtre Visuel Pro</span>
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {VIDEO_FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSelectedFilterId(f.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                          selectedFilterId === f.id
                            ? 'bg-emerald-600/20 border-emerald-400 text-emerald-200'
                            : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* PANNEAU 2 : SUPERPOSITION LOGO/IMAGES + PACK MOTION DESIGN + ANIMATIONS */}
            {activePanel === 'MOTION' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                {/* SUPERPOSITION D'ÉLÉMENTS VISUELS (LOGO, IMAGES PiP, STICKERS REDIMENSIONNABLES) */}
                <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/35 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                        <ImageIcon className="w-4 h-4 text-emerald-400" />
                        <span>Superposition Logo, Images &amp; Badges ({visualLayers.length})</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Ajoutez votre logo, une photo produit ou un QR Code dans un coin et redimensionnez-le librement.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => overlayImageInputRef.current?.click()}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0 shadow-md"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>+ Logo / Image</span>
                    </button>
                  </div>

                  {/* Stickers / Badges Rapides */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { text: '🔥 PROMO', bg: '#DC2626' },
                      { text: '✅ LIVRAISON RAPIDE', bg: '#059669' },
                      { text: '⭐ NOUVEAU', bg: '#D97706' },
                      { text: '💎 AUTHENTIQUE', bg: '#4F46E5' },
                      { text: '📲 COMMANDEZ ICI', bg: '#0284C7' }
                    ].map(st => (
                      <button
                        key={st.text}
                        type="button"
                        onClick={() => handleAddPresetSticker(st.text, st.bg)}
                        className="px-2.5 py-1 rounded-full text-[10px] font-black text-white border border-white/15 cursor-pointer hover:scale-105 transition"
                        style={{ backgroundColor: st.bg }}
                      >
                        + {st.text}
                      </button>
                    ))}
                  </div>

                  {/* Liste des calques actifs */}
                  {visualLayers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {visualLayers.map(layer => {
                        const isSel = selectedVisualLayer?.id === layer.id;
                        return (
                          <div
                            key={layer.id}
                            onClick={() => setSelectedLayerId(layer.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold cursor-pointer ${
                              isSel
                                ? 'bg-indigo-600/30 border-indigo-400 text-white'
                                : 'bg-slate-950 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="truncate max-w-[110px]">{layer.label}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteVisualLayer(layer.id);
                              }}
                              className="text-slate-400 hover:text-rose-400 cursor-pointer"
                              title="Supprimer cet élément"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Contrôles Position, 4 Coins, Taille, Opacité, Forme & Rotation du calque sélectionné */}
                  {selectedVisualLayer && (
                    <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-black text-indigo-300">
                          Réglages : {selectedVisualLayer.label}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {[
                            { label: '↖ Haut-G', x: 18, y: 14 },
                            { label: '↗ Haut-D', x: 82, y: 14 },
                            { label: '↙ Bas-G', x: 18, y: 78 },
                            { label: '↘ Bas-D', x: 82, y: 78 },
                            { label: '◎ Centre', x: 50, y: 50 }
                          ].map(pos => (
                            <button
                              key={pos.label}
                              type="button"
                              onClick={() => {
                                playTapBeep();
                                handleUpdateVisualLayer(selectedVisualLayer.id, { xPct: pos.x, yPct: pos.y });
                              }}
                              className="px-2 py-0.5 rounded-lg bg-slate-900 hover:bg-indigo-600 text-[10px] font-bold text-slate-200 border border-slate-700 cursor-pointer"
                            >
                              {pos.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-400">Taille (Redimensionner)</span>
                            <span className="font-mono font-bold text-emerald-300">{selectedVisualLayer.sizePct}%</span>
                          </div>
                          <input
                            type="range"
                            min={8}
                            max={65}
                            value={selectedVisualLayer.sizePct}
                            onChange={(e) => handleUpdateVisualLayer(selectedVisualLayer.id, { sizePct: Number(e.target.value) })}
                            className="w-full accent-emerald-500"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-400">Opacité</span>
                            <span className="font-mono font-bold text-sky-300">{Math.round(selectedVisualLayer.opacity * 100)}%</span>
                          </div>
                          <input
                            type="range"
                            min={0.2}
                            max={1}
                            step={0.05}
                            value={selectedVisualLayer.opacity}
                            onChange={(e) => handleUpdateVisualLayer(selectedVisualLayer.id, { opacity: Number(e.target.value) })}
                            className="w-full accent-sky-500"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-400">Position Horizontale (X)</span>
                            <span className="font-mono font-bold text-indigo-300">{selectedVisualLayer.xPct}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={95}
                            value={selectedVisualLayer.xPct}
                            onChange={(e) => handleUpdateVisualLayer(selectedVisualLayer.id, { xPct: Number(e.target.value) })}
                            className="w-full accent-indigo-500"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10.5px]">
                            <span className="text-slate-400">Position Verticale (Y)</span>
                            <span className="font-mono font-bold text-amber-300">{selectedVisualLayer.yPct}%</span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={92}
                            value={selectedVisualLayer.yPct}
                            onChange={(e) => handleUpdateVisualLayer(selectedVisualLayer.id, { yPct: Number(e.target.value) })}
                            className="w-full accent-amber-500"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10.5px] text-slate-400">Forme :</span>
                          {([
                            { id: 'square', label: 'Carré' },
                            { id: 'rounded', label: 'Arrondi' },
                            { id: 'circle', label: 'Cercle' }
                          ] as const).map(sh => (
                            <button
                              key={sh.id}
                              type="button"
                              onClick={() => handleUpdateVisualLayer(selectedVisualLayer.id, { shape: sh.id })}
                              className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                                selectedVisualLayer.shape === sh.id
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-slate-900 text-slate-400 border border-slate-800'
                              }`}
                            >
                              {sh.label}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10.5px] text-slate-400">Rotation : {selectedVisualLayer.rotationDeg}°</span>
                          <input
                            type="range"
                            min={-45}
                            max={45}
                            value={selectedVisualLayer.rotationDeg}
                            onChange={(e) => handleUpdateVisualLayer(selectedVisualLayer.id, { rotationDeg: Number(e.target.value) })}
                            className="w-24 accent-amber-500"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Pack Motion Design */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-indigo-400" />
                      <span>Pack Motion Design Moderne (6 Habillages Pro)</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setAnimReplayKey(k => k + 1);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10.5px] font-bold text-indigo-300 cursor-pointer"
                    >
                      ▶ Rejouer l'animation
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {MOTION_DESIGN_PACK.map((pack) => {
                      const active = motionDesignId === pack.id;
                      return (
                        <button
                          key={pack.id}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setMotionDesignId(pack.id);
                            setAnimReplayKey(k => k + 1);
                          }}
                          className={`text-left p-3.5 rounded-2xl border transition cursor-pointer space-y-1 ${
                            active
                              ? 'bg-indigo-950/60 border-indigo-400 shadow-lg'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-white">{pack.name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[9.5px] font-bold text-slate-200">
                              {pack.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{pack.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pack Animations Modernes */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Pack Animations Modernes (Entrées &amp; Effets Live)</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ANIMATION_PACK.map((anim) => {
                      const active = motionAnimId === anim.id;
                      return (
                        <button
                          key={anim.id}
                          type="button"
                          onClick={() => {
                            playTapBeep();
                            setMotionAnimId(anim.id);
                            setAnimReplayKey(k => k + 1);
                          }}
                          className={`text-left p-3 rounded-2xl border transition cursor-pointer space-y-1 ${
                            active
                              ? 'bg-amber-500/15 border-amber-400 text-white'
                              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-black truncate">{anim.name}</span>
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 shrink-0">
                              {anim.badge}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 leading-snug">{anim.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PANNEAU 3 : AUDIO & VOIX DSP (ÉGALISEUR 3 BANDES + SUPPRESSION DE BRUIT + AMÉLIORATION VOIX) */}
            {activePanel === 'AUDIO' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-5">
                {/* Enregistreur / Import Voix Off */}
                <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                        <Mic className="w-4 h-4 text-rose-400" />
                        <span>Studio Voix Off &amp; Traitement DSP Réel</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Enregistrez votre voix ou importez un audio, puis appliquez l'anti-bruit, l'EQ 3 bandes et l'amélioration Broadcast.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => voiceFileInputRef.current?.click()}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Audio</span>
                      </button>
                      <input ref={voiceFileInputRef} type="file" accept="audio/*" onChange={handleAudioFileImport} className="hidden" />
                      <button
                        type="button"
                        onClick={handleToggleVoiceRecord}
                        className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                          isRecordingVoice
                            ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                      >
                        {isRecordingVoice ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                        <span>{isRecordingVoice ? 'Arrêter' : 'Enregistrer'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Préréglages Studio */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-indigo-500/20">
                    {Object.entries(VOICE_EQ_PRESETS).map(([key, preset]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setActiveEqPreset(key);
                          setDspSettings(preset.settings);
                        }}
                        className={`p-2 rounded-xl text-left border transition cursor-pointer ${
                          activeEqPreset === key
                            ? 'bg-indigo-600/30 border-indigo-400 text-white'
                            : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span className="block text-[10.5px] font-black truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Toggles Suppression de bruit & Amélioration de Voix */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDspSettings(s => ({ ...s, noiseReduction: !s.noiseReduction }))}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                        dspSettings.noiseReduction
                          ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div>
                        <span className="text-xs font-black block">🔇 Suppression de Bruit</span>
                        <span className="text-[10px] opacity-80">Coupe souffle, vent 85Hz &amp; Noise Gate</span>
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-black/30">
                        {dspSettings.noiseReduction ? 'ON' : 'OFF'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDspSettings(s => ({ ...s, voiceEnhance: !s.voiceEnhance }))}
                      className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 cursor-pointer transition ${
                        dspSettings.voiceEnhance
                          ? 'bg-amber-500/15 border-amber-500/50 text-amber-200'
                          : 'bg-slate-950 border-slate-800 text-slate-400'
                      }`}
                    >
                      <div>
                        <span className="text-xs font-black block">✨ Amélioration Voix Studio</span>
                        <span className="text-[10px] opacity-80">Compresseur Broadcast + Présence 3.2kHz</span>
                      </div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-black/30">
                        {dspSettings.voiceEnhance ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  </div>

                  {/* Égaliseur de Voix 3 Bandes (Graves / Médiums / Aigus) */}
                  <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-black text-white">
                      <Volume2 className="w-4 h-4 text-indigo-400" />
                      <span>Égaliseur de Voix 3 Bandes (EQ Studio)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Graves (180Hz)</span>
                          <span className="font-mono font-bold text-indigo-300">{dspSettings.eqBassDb >= 0 ? '+' : ''}{dspSettings.eqBassDb} dB</span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={dspSettings.eqBassDb}
                          onChange={(e) => setDspSettings(s => ({ ...s, eqBassDb: Number(e.target.value) }))}
                          className="w-full accent-indigo-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Médiums (1.8kHz)</span>
                          <span className="font-mono font-bold text-emerald-300">{dspSettings.eqMidDb >= 0 ? '+' : ''}{dspSettings.eqMidDb} dB</span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={dspSettings.eqMidDb}
                          onChange={(e) => setDspSettings(s => ({ ...s, eqMidDb: Number(e.target.value) }))}
                          className="w-full accent-emerald-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-slate-400">Aigus (5.5kHz)</span>
                          <span className="font-mono font-bold text-amber-300">{dspSettings.eqTrebleDb >= 0 ? '+' : ''}{dspSettings.eqTrebleDb} dB</span>
                        </div>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={dspSettings.eqTrebleDb}
                          onChange={(e) => setDspSettings(s => ({ ...s, eqTrebleDb: Number(e.target.value) }))}
                          className="w-full accent-amber-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Bouton Traitement DSP + Comparaison Original vs Améliorée */}
                  {rawVoiceBlob && (
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleRunVoiceDsp}
                        disabled={isProcessingDsp}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-emerald-600 hover:from-indigo-500 hover:to-emerald-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {isProcessingDsp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        <span>{isProcessingDsp ? 'Traitement DSP en cours...' : 'Appliquer DSP Studio (Anti-Bruit + EQ + Broadcast)'}</span>
                      </button>

                      {dspStatusMsg && (
                        <p className="text-[11px] text-emerald-300 font-semibold">{dspStatusMsg}</p>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {rawVoiceUrl && (
                          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Voix Originale</span>
                            <audio controls src={rawVoiceUrl} className="h-8 w-full" />
                          </div>
                        )}
                        {enhancedVoiceUrl && (
                          <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/40 space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black text-emerald-300 uppercase">Voix Améliorée (WAV Studio)</span>
                              <a
                                href={enhancedVoiceUrl}
                                download={`voix-studio-dsp-${Date.now()}.wav`}
                                className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-black flex items-center gap-1"
                              >
                                <Download className="w-3 h-3" />
                                <span>WAV</span>
                              </a>
                            </div>
                            <audio controls src={enhancedVoiceUrl} className="h-8 w-full" />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Bibliothèque Audio */}
                <div className="space-y-2">
                  <h3 className="text-xs font-black text-white flex items-center gap-1.5">
                    <Music className="w-4 h-4 text-emerald-400" />
                    <span>Pistes Musiques &amp; Effets Sonores (Libres de droits)</span>
                  </h3>
                  <div className="space-y-2">
                    {PRO_AUDIO_LIBRARY.map((track) => (
                      <div key={track.id} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleAudioTrack(track)}
                            className="w-8 h-8 rounded-xl bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600 hover:text-white flex items-center justify-center shrink-0 cursor-pointer transition"
                          >
                            {playingTrackId === track.id ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          </button>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{track.title}</p>
                            <p className="text-[10px] text-slate-400">{track.category} • {track.duration}</p>
                          </div>
                        </div>
                        <a
                          href={track.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 shrink-0"
                        >
                          <Download className="w-3 h-3" />
                          <span>MP3</span>
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* PANNEAU 4 : PASSERELLES PARTENAIRES (CAPCUT + CANVA + CLIPCHAMP) */}
            {activePanel === 'PARTNERS' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>Éditeurs Partenaires Multi-Pistes</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    Téléchargez vos essais vidéo + votre voix off WAV améliorée, puis ouvrez directement votre éditeur favori.
                  </p>
                </div>

                <div className="space-y-3">
                  {PARTNER_EDITORS.map((partner) => (
                    <div
                      key={partner.id}
                      className={`p-4 rounded-2xl bg-gradient-to-r ${partner.color} border flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-black text-white">{partner.name}</h4>
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold text-slate-200">
                            {partner.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed">{partner.desc}</p>
                      </div>
                      <a
                        href={partner.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          playTapBeep();
                          if (combinedOverlayText) {
                            navigator.clipboard?.writeText(combinedOverlayText).catch(() => {});
                          }
                        }}
                        className="px-4 py-2.5 rounded-xl bg-white text-slate-950 hover:bg-slate-200 text-xs font-black flex items-center justify-center gap-1.5 shrink-0 transition"
                      >
                        <span>Ouvrir</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PANNEAU 5 : KIT PUBLICATION RÉSEAUX SOCIAUX */}
            {activePanel === 'PUBLISH' && (
              <div className="p-5 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'tiktok_reels' as SocialNetworkId, label: 'TikTok / Reels' },
                    { id: 'whatsapp_status' as SocialNetworkId, label: 'WhatsApp Statut' },
                    { id: 'facebook_youtube' as SocialNetworkId, label: 'Facebook / YouTube' }
                  ].map((net) => (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => setTargetNetwork(net.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border cursor-pointer ${
                        targetNetwork === net.id
                          ? 'bg-indigo-600 text-white border-indigo-400'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {net.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-300">Légende &amp; Hashtags prêts à publier</label>
                  <textarea
                    readOnly
                    rows={7}
                    value={generatedSocialPost}
                    className="w-full p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-sans leading-relaxed focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(generatedSocialPost).catch(() => {});
                      playValidationBeep();
                      setCopiedPost(true);
                      setTimeout(() => setCopiedPost(false), 2500);
                    }}
                    className="py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copiedPost ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedPost ? 'Légende copiée ✓' : 'Copier toute la légende'}</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(generatedSocialPost)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-2"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Partager sur WhatsApp</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CANVAS PLEIN ÉCRAN TRANSPARENT PENDANT L'ENREGISTREMENT (non-bloquant sauf si mode dessin activé) */}
      {isScreenRecording && (isDrawingActiveOnScreen || brushStrokeCount > 0 || touchTrackingEnabled) && (
        <div
          className={`fixed inset-0 z-[120] ${
            isDrawingActiveOnScreen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <canvas
            ref={fullScreenDrawCanvasRef}
            onPointerDown={isDrawingActiveOnScreen ? handleDrawPointerDown : undefined}
            onPointerMove={isDrawingActiveOnScreen ? handleDrawPointerMove : undefined}
            onPointerUp={isDrawingActiveOnScreen ? handleDrawPointerUp : undefined}
            onPointerCancel={isDrawingActiveOnScreen ? handleDrawPointerUp : undefined}
            className={`w-full h-full block ${isDrawingActiveOnScreen ? 'touch-none cursor-crosshair' : ''}`}
          />
        </div>
      )}

      {/* CONTENEUR DEMI-CERCLE SUR LE BORD GAUCHE (INVISIBLE PAR DÉFAUT — S'OUVRE AU GLISSER DU DOIGT VERS LE BORD GAUCHE) */}
      {isScreenRecording && isSemiCircleMenuOpen && (
        <div
          data-nana-recorder-ignore="true"
          className="fixed left-0 top-1/2 -translate-y-1/2 z-[140] w-[184px] h-[348px] rounded-r-full bg-slate-950/92 backdrop-blur-xl border-y-2 border-r-2 border-indigo-400/55 shadow-[0_0_45px_rgba(2,6,23,0.9)] flex flex-col justify-between py-5 pl-2.5 pr-6 text-white select-none"
        >
          {/* Bouton CROIX (✕) pour décrocher / fermer le conteneur des fonctionnalités */}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              setIsSemiCircleMenuOpen(false);
            }}
            title="Décrocher / Fermer le panneau"
            className="absolute right-2 top-5 w-8 h-8 rounded-full bg-rose-600 hover:bg-rose-500 text-white border border-white/40 flex items-center justify-center shadow-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Haut du demi-cercle : Chronomètre REC + Mode Dessin / Navigation */}
          <div className="space-y-1.5 pr-4">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[10px] font-mono font-black animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
              {isScreenRecPaused ? 'PAUSE' : 'REC'} {formatRecTimer(recElapsedSec)}
            </span>

            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setBrushEnabled(true);
                setIsDrawingActiveOnScreen((v) => !v);
              }}
              className={`w-full py-1.5 px-2.5 rounded-r-full rounded-l-lg border text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition ${
                isDrawingActiveOnScreen
                  ? 'bg-gradient-to-r from-pink-600 via-amber-500 to-cyan-500 text-slate-950 border-white shadow-md'
                  : 'bg-slate-900/90 border-indigo-400/40 text-white hover:bg-slate-800'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5 shrink-0" />
              <span>{isDrawingActiveOnScreen ? 'Dessin ACTIF' : 'Pinceau'}</span>
            </button>
          </div>

          {/* Milieu du demi-cercle : Couleurs Multicolores + Laser + Touchés */}
          <div className="space-y-2 pr-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                title="Pinceau Multicolore"
                onClick={() => {
                  playTapBeep();
                  setBrushColor('rainbow');
                  setBrushEnabled(true);
                  setIsDrawingActiveOnScreen(true);
                }}
                className={`w-6 h-6 rounded-full text-[11px] flex items-center justify-center border-2 cursor-pointer ${
                  brushColor === 'rainbow'
                    ? 'border-white bg-gradient-to-tr from-rose-500 via-amber-400 to-cyan-400 scale-110'
                    : 'border-slate-600 bg-slate-800'
                }`}
              >
                🌈
              </button>
              {['#EF4444', '#FACC15', '#22C55E', '#06B6D4', '#FFFFFF'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    setBrushColor(hex);
                    setBrushEnabled(true);
                    setIsDrawingActiveOnScreen(true);
                  }}
                  style={{ backgroundColor: hex }}
                  className={`w-5 h-5 rounded-full border-2 cursor-pointer transition ${
                    brushColor === hex && isDrawingActiveOnScreen ? 'border-white scale-115 ring-2 ring-indigo-400' : 'border-slate-700'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setBrushLaserFade((v) => !v);
                }}
                className={`px-2 py-1 rounded-full border text-[10px] font-bold cursor-pointer ${
                  brushLaserFade ? 'bg-amber-500/25 border-amber-400 text-amber-200' : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
                title="Pointeur Laser (disparaît après 2.5s)"
              >
                ✨ Laser
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setTouchTrackingEnabled((v) => !v);
                }}
                className={`px-2 py-1 rounded-full border text-[10px] font-bold cursor-pointer ${
                  touchTrackingEnabled ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
                title="Afficher les touchés du doigt"
              >
                👆 Doigt
              </button>
            </div>
          </div>

          {/* Bas du demi-cercle : Annuler / Effacer + Pause / Stop */}
          <div className="space-y-1.5 pr-4">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndoBrush}
                className="flex-1 py-1 px-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                title="Annuler le dernier trait"
              >
                <Undo2 className="w-3 h-3" />
                <span>↩</span>
              </button>
              <button
                type="button"
                onClick={handleClearBrush}
                className="flex-1 py-1 px-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 text-[10.5px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                title="Effacer les tracés"
              >
                <Eraser className="w-3 h-3" />
                <span>Effacer</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handlePauseResumeScreenRecording}
                className="flex-1 py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                {isScreenRecPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              </button>
              <button
                type="button"
                onClick={handleStopScreenRecording}
                className="flex-1 py-1.5 px-2 rounded-r-full rounded-l-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[10.5px] font-black flex items-center justify-center gap-1 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialVideoMontageStudio;

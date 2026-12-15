import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  MiniMap,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  Node,
  Edge,
  Connection,
  OnNodesChange,
  OnEdgesChange,
  OnConnect,
  BackgroundVariant,
  MarkerType
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import {
  Rocket,
  Cpu,
  Plus,
  Play,
  Brain,
  Video,
  Radio,
  FileText,
  Save,
  RotateCcw,
  Layers,
  Award,
  BookOpen,
  GitBranch,
  ChevronRight,
  CheckCircle2,
  Sliders,
  HelpCircle,
  Clock,
  ShieldCheck,
  Download,
  Upload,
  Settings,
  HardDrive,
  Paperclip,
  LayoutGrid,
  ListOrdered,
  Mic,
  Crown,
  UploadCloud,
  Globe,
  X,
  Menu,
  ArrowLeft,
  Maximize2,
  Minimize2
} from 'lucide-react';

import { CourseNodeData, CourseNodeType, AdaptiveQuizQuestion, VideoLessonNodeConfig, CourseModule, CourseLesson, LessonResource, LiveSessionConfig, StoreSubscription, StoreUser } from '../../../../../types';
import { isFreePlan, triggerProFeatureUpsell } from '../../../../../utils/planFeatures';
import { VideoLessonNode } from './nodes/VideoLessonNode';
import { InteractiveQuizNode } from './nodes/InteractiveQuizNode';
import { DailyLiveNode } from './nodes/DailyLiveNode';
import { PdfResourceNode } from './nodes/PdfResourceNode';
import { VoiceSimulationNode } from './nodes/VoiceSimulationNode';
import { DocumentToCourseModal, GeneratedGraphData } from './DocumentToCourseModal';
import { AdaptiveQuizModal } from './AdaptiveQuizModal';
import { VideoEngineModal } from './VideoEngineModal';
import { LiveSessionConfigModal } from './LiveSessionConfigModal';
import { VoiceSimulationConfigModal } from './VoiceSimulationConfigModal';
import { CurriculumDndBuilder } from './CurriculumDndBuilder';
import { ContentBankDrawer } from './ContentBankDrawer';
import { ModuleDeliverySettingsModal } from './ModuleDeliverySettingsModal';
import { AdvancedCourseSettingsModal } from './AdvancedCourseSettingsModal';
import { exportCourseToJson, parseAndValidateCourseJson } from '../../../../../services/courseImportExport';
import { updateModuleBranding, saveCourseStructure, saveCourseGlobalSettings, publishCourseToStorefront } from '../../../../../services/lmsService';
import { CourseDestinationSelectorModal } from './CourseDestinationSelectorModal';

// Module initial propre sans données fictives (prêt à être complété ou généré par l'IA)
const INITIAL_MODULES: CourseModule[] = [
  {
    id: 'mod-1',
    title: 'Module 1 : Démarrage de la formation',
    sectionTitle: 'Phase 1 — Fondations',
    order: 0,
    hideBranding: true,
    dripSettings: { enabled: false, type: 'DAYS_AFTER_ENROLLMENT', unlockDays: 0 },
    strictLinearProgression: false,
    prerequisiteType: 'none',
    lessons: [
      {
        id: 'node-intro-video',
        moduleId: 'mod-1',
        title: 'Bienvenue & Objectifs du programme',
        durationMinutes: 10,
        type: 'VIDEO',
        hideBranding: true,
        isFreePreview: true,
        contentBlocks: [],
        videoChapters: [],
        attachments: [],
      }
    ]
  }
];

// Graphe initial de référence
const INITIAL_NODES: Node[] = [
  {
    id: 'node-intro-video',
    type: 'videoLesson',
    position: { x: 250, y: 50 },
    data: {
      id: 'node-intro-video',
      type: 'videoLesson',
      title: 'Module 1 : Introduction aux Systèmes Hybrides',
      subtitle: 'Fondamentaux de la synchronisation déconnectée',
      durationMinutes: 14,
      isRemedial: false,
      videoConfig: {
        mode: 'MANUAL_UPLOAD',
        title: 'Module 1 : Introduction aux Systèmes Hybrides',
        durationMinutes: 14,
        manualFileName: 'cours_intro_hybride_pos.mp4',
        isUploaded: true,
        uploadProgress: 100
      }
    }
  },
  {
    id: 'node-arch-video',
    type: 'videoLesson',
    position: { x: 250, y: 220 },
    data: {
      id: 'node-arch-video',
      type: 'videoLesson',
      title: 'Module 2 : Architecture POS & Transactions Offline',
      subtitle: 'IndexedDB, batching des requêtes et idempotence',
      durationMinutes: 22,
      isRemedial: false,
      videoConfig: {
        mode: 'AI_AVATAR',
        title: 'Module 2 : Architecture POS & Transactions Offline',
        durationMinutes: 22,
        aiAvatarModel: 'ibrahim_konkobo_hd',
        aiVoiceTone: 'PROFESSIONAL',
        aiRenderStatus: 'READY'
      }
    }
  },
  {
    id: 'node-quiz-checkpoint',
    type: 'interactiveQuiz',
    position: { x: 250, y: 400 },
    data: {
      id: 'node-quiz-checkpoint',
      type: 'interactiveQuiz',
      title: 'Évaluation Adaptative IRT : Protocoles & Résilience',
      subtitle: 'Algorithme adaptatif multi-niveaux N1 à N5',
      quizPassingScore: 70
    }
  },
  {
    id: 'node-remedial-video',
    type: 'videoLesson',
    position: { x: 620, y: 400 },
    data: {
      id: 'node-remedial-video',
      type: 'videoLesson',
      title: 'Remédiation : Consolidation des Notions Fondamentales',
      subtitle: 'Vidéo ciblée pour consolider les notions clés du quiz',
      durationMinutes: 10,
      isRemedial: true,
      videoConfig: {
        mode: 'AI_AVATAR',
        title: 'Remédiation : Consolidation des Notions Fondamentales',
        durationMinutes: 10,
        aiAvatarModel: 'fintech_instructor_female',
        aiVoiceTone: 'DYNAMIC',
        aiRenderStatus: 'READY'
      }
    }
  },
  {
    id: 'node-daily-live',
    type: 'dailyLive',
    position: { x: 250, y: 590 },
    data: {
      id: 'node-daily-live',
      type: 'dailyLive',
      title: 'Atelier Direct NaNa Live : Pratique Caisse POS & Q&A',
      subtitle: 'Webinaire interactif avec M. Ibrahim Konkobo',
      dailyScheduledDate: 'Jeudi 16h00 GMT'
    }
  },
  {
    id: 'node-pdf-guide',
    type: 'pdfResource',
    position: { x: 620, y: 590 },
    data: {
      id: 'node-pdf-guide',
      type: 'pdfResource',
      title: 'Manuel Technique & Spécifications API Télécom',
      subtitle: 'Guide officiel remis aux étudiants certifiés',
      pdfFileName: 'Manuel_Architecture_Konkobo_Telecom.pdf',
      pdfFileSize: '4.8 MB'
    }
  }
];

const INITIAL_EDGES: Edge[] = [
  {
    id: 'edge-1-2',
    source: 'node-intro-video',
    target: 'node-arch-video',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#6366f1', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' }
  },
  {
    id: 'edge-2-3',
    source: 'node-arch-video',
    target: 'node-quiz-checkpoint',
    type: 'smoothstep',
    animated: true,
    style: { stroke: '#6366f1', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' }
  },
  {
    id: 'edge-3-live-pass',
    source: 'node-quiz-checkpoint',
    sourceHandle: 'pass',
    target: 'node-daily-live',
    type: 'smoothstep',
    animated: true,
    label: 'Réussite ≥ 70%',
    labelStyle: { fill: '#10b981', fontWeight: 700, fontSize: 10 },
    labelBgStyle: { fill: '#0f172a', stroke: '#10b981', strokeWidth: 1, rx: 6, ry: 6 },
    style: { stroke: '#10b981', strokeWidth: 2.5 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' }
  },
  {
    id: 'edge-3-remedial-fail',
    source: 'node-quiz-checkpoint',
    sourceHandle: 'fail',
    target: 'node-remedial-video',
    type: 'smoothstep',
    animated: true,
    label: 'Échec < 70% (Rattrapage)',
    labelStyle: { fill: '#f59e0b', fontWeight: 700, fontSize: 10 },
    labelBgStyle: { fill: '#0f172a', stroke: '#f59e0b', strokeWidth: 1, rx: 6, ry: 6 },
    style: { stroke: '#f59e0b', strokeWidth: 2.5, strokeDasharray: '5 5' },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#f59e0b' }
  },
  {
    id: 'edge-remedial-to-live',
    source: 'node-remedial-video',
    target: 'node-daily-live',
    type: 'smoothstep',
    animated: false,
    label: 'Reprise',
    labelStyle: { fill: '#94a3b8', fontWeight: 600, fontSize: 9 },
    labelBgStyle: { fill: '#0f172a', stroke: '#334155', rx: 4, ry: 4 },
    style: { stroke: '#64748b', strokeWidth: 1.5, strokeDasharray: '4 4' },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#64748b' }
  },
  {
    id: 'edge-live-to-pdf',
    source: 'node-daily-live',
    target: 'node-pdf-guide',
    type: 'smoothstep',
    animated: false,
    style: { stroke: '#6366f1', strokeWidth: 2 },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' }
  }
];

export interface CourseForgeCanvasProps {
  courseId?: string;
  courseTitle?: string;
  currentUser?: StoreUser | null;
  subscription?: StoreSubscription | null;
  isFreeAccount?: boolean;
  onSaveSuccess?: (courseId: string) => void;
  onBack?: () => void;
}

export const CourseForgeCanvas: React.FC<CourseForgeCanvasProps> = ({
  courseId,
  courseTitle = 'Nouveau Cours de Formation Professionnelle',
  currentUser,
  subscription,
  isFreeAccount = false,
  onSaveSuccess,
  onBack
}) => {
  const isFree = isFreeAccount || isFreePlan(subscription || currentUser);
  const [isFullscreen, setIsFullscreen] = useState(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeCourseId, setActiveCourseId] = useState<string>(() => {
    return courseId || `course_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  });
  const [activeCourseTitle, setActiveCourseTitle] = useState<string>(courseTitle);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [nodes, setNodes] = useState<Node[]>(INITIAL_NODES);
  const [edges, setEdges] = useState<Edge[]>(INITIAL_EDGES);

  // Mode d'affichage : Graphe Visuel (Canvas) vs Constructeur Glisser-Déposer (Dnd)
  // Par défaut DND_BUILDER si compte Free, CANVAS sinon
  const [viewMode, setViewMode] = useState<'CANVAS' | 'DND_BUILDER'>(() => isFree ? 'DND_BUILDER' : 'CANVAS');

  // Modules hiérarchiques pour le Drag-and-Drop & Drip
  const [modules, setModules] = useState<CourseModule[]>(INITIAL_MODULES);
  const [courseBuilderMeta, setCourseBuilderMeta] = useState<import('../../../../../types').CourseBuilderV2Metadata>({
    category: 'Formation Professionnelle',
    difficultyLevel: 'Tous niveaux',
    pricingType: 'one_time',
    priceXof: 15000,
    enableQa: true,
    enableNotebook: true,
    enableGamification: true,
    xpPerLesson: 50,
    xpPerQuiz: 120,
    certificateConfig: {
      enabled: true,
      minCompletion: 80,
      signatureName: currentUser?.name || '',
      organizationName: 'Nanasore Académie',
    },
  });

  // Modales et Tiroirs Avancés
  const [isContentBankOpen, setIsContentBankOpen] = useState(false);
  const [targetLessonForAttachment, setTargetLessonForAttachment] = useState<CourseLesson | null>(null);
  const [selectedModuleForDelivery, setSelectedModuleForDelivery] = useState<CourseModule | null>(null);
  const [isAdvancedSettingsOpen, setIsAdvancedSettingsOpen] = useState(false);
  const [courseSettings, setCourseSettings] = useState<{
    prerequisiteCourseIds?: string[];
    isPasswordProtected?: boolean;
    accessPassword?: string;
    strictLinearProgression?: boolean;
  }>({
    prerequisiteCourseIds: [],
    isPasswordProtected: false,
    accessPassword: '',
    strictLinearProgression: false
  });

  const jsonFileInputRef = useRef<HTMLInputElement>(null);

  // Modales
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [activeEditingNodeId, setActiveEditingNodeId] = useState<string | null>(null);

  // Masquage global du branding YouTube pour tout le cours / module
  const [globalHideBranding, setGlobalHideBranding] = useState<boolean>(true);

  // Toast de confirmation
  const [savedNotification, setSavedNotification] = useState<string | null>(null);

  // Modale de diffusion directe du cours vers Campus Social (Salons/Rooms) & Salles VIP
  const [isSocialPublishOpen, setIsSocialPublishOpen] = useState(false);
  const [socialTargets, setSocialTargets] = useState<{ channels: any[]; vipRooms: any[] }>({ channels: [], vipRooms: [] });
  const [selectedSocialChannels, setSelectedSocialChannels] = useState<string[]>([]);
  const [selectedVipRooms, setSelectedVipRooms] = useState<string[]>([]);
  const [socialAnnouncementText, setSocialAnnouncementText] = useState('');
  const [isPublishingToSocial, setIsPublishingToSocial] = useState(false);

  const handleOpenSocialPublish = async () => {
    setIsSocialPublishOpen(true);
    try {
      const res = await fetch(`/api/lms/social/publish-targets?courseId=${encodeURIComponent(activeCourseId || 'global')}`);
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setSocialTargets({
          channels: Array.isArray(json.channels) ? json.channels : [],
          vipRooms: Array.isArray(json.vipRooms) ? json.vipRooms : []
        });
      }
    } catch {}
  };

  const handleConfirmPublishToSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSocialChannels.length === 0 && selectedVipRooms.length === 0) return;
    setIsPublishingToSocial(true);
    try {
      const res = await fetch('/api/lms/courses/publish-to-social', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          courseId: activeCourseId,
          courseTitle: activeCourseTitle,
          description: (courseSettings as any)?.description || '',
          price: Number((courseSettings as any)?.price) || 15000,
          thumbnailUrl: (courseSettings as any)?.coverImage || '',
          instructorId: currentUser?.id || 'instructor',
          instructorName: currentUser?.name || currentUser?.storeName || 'Formateur',
          announcementText: socialAnnouncementText.trim(),
          targetChannelIds: selectedSocialChannels,
          targetVipRoomIds: selectedVipRooms
        })
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setIsSocialPublishOpen(false);
        setSelectedSocialChannels([]);
        setSelectedVipRooms([]);
        setSocialAnnouncementText('');
        setSavedNotification(
          `📢 "${activeCourseTitle}" diffusé dans ${json.publishedChannelsCount} salon(s) Campus Social et ${json.publishedVipRoomsCount} Salle(s) VIP !`
        );
        setTimeout(() => setSavedNotification(null), 5000);
      }
    } finally {
      setIsPublishingToSocial(false);
    }
  };

  // Modale de Publication & Choix du Modèle de Tarification (À vie / Abonnement / Cours Live Direct)
  const [isPublishPricingOpen, setIsPublishPricingOpen] = useState(false);
  const [isDestinationsModalOpen, setIsDestinationsModalOpen] = useState(false);
  const [activeDestinationsCount, setActiveDestinationsCount] = useState<number>(0);

  useEffect(() => {
    if (!activeCourseId) return;
    fetch(`/api/lms/courses/${encodeURIComponent(activeCourseId)}/destinations`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && json.summary) {
          setActiveDestinationsCount(Number(json.summary.activeCount) || 0);
        }
      })
      .catch(() => {});
  }, [activeCourseId]);
  const [publishPrice, setPublishPrice] = useState<string>('15000');
  const [publishPricingModel, setPublishPricingModel] = useState<'lifetime' | 'subscription' | 'live_event'>('lifetime');
  const [publishBillingInterval, setPublishBillingInterval] = useState<'day' | 'week' | 'month' | 'year'>('month');
  const [publishLiveEndsAt, setPublishLiveEndsAt] = useState<string>(
    new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16)
  );
  const [isPublishingCourse, setIsPublishingCourse] = useState(false);

  const handleConfirmPublishWithPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPublishingCourse(true);
    try {
      const res = await publishCourseToStorefront({
        courseId: activeCourseId,
        title: activeCourseTitle,
        price: Math.max(0, Number(publishPrice ?? courseBuilderMeta.priceXof) || 0),
        description: courseBuilderMeta.descriptionHtml || (courseSettings as any)?.description || '',
        thumbnailUrl: courseBuilderMeta.bannerUrl || (courseSettings as any)?.coverImage || '',
        category: courseBuilderMeta.category || 'Formation',
        tenantId: currentUser?.storeId || '',
        pricingModel: publishPricingModel,
        billingInterval: publishPricingModel === 'subscription' ? publishBillingInterval : undefined,
        liveEndsAt: publishPricingModel === 'live_event' ? publishLiveEndsAt : undefined,
        v2Meta: courseBuilderMeta,
        modules,
        nodes,
        edges,
      });
      setIsPublishPricingOpen(false);
      const modelLabel =
        publishPricingModel === 'subscription'
          ? `Abonnement (${publishBillingInterval === 'day' ? 'Jour' : publishBillingInterval === 'week' ? 'Semaine' : publishBillingInterval === 'year' ? 'Année' : 'Mois'})`
          : publishPricingModel === 'live_event'
            ? 'Cours Direct en Live (expiration automatique fin du Live)'
            : 'Paiement direct à vie';
      setSavedNotification(
        res.success
          ? `🚀 "${activeCourseTitle}" publié [${modelLabel}] dans le Campus & votre vitrine Digital Pro !`
          : `Erreur de publication : ${res.error || 'réessayez'}`
      );
      onSaveSuccess?.(activeCourseId);
      setTimeout(() => setSavedNotification(null), 5000);
    } finally {
      setIsPublishingCourse(false);
    }
  };

  const handleToggleGlobalBranding = () => {
    const nextVal = !globalHideBranding;
    setGlobalHideBranding(nextVal);
    // Mise à jour de tous les nœuds de type vidéo dans le graphe
    setNodes(nds => nds.map(n => {
      if (n.type === 'videoLesson') {
        const prevConfig = (n.data as any).videoConfig || {};
        return {
          ...n,
          data: {
            ...n.data,
            videoConfig: {
              ...prevConfig,
              hideBranding: nextVal
            }
          }
        };
      }
      return n;
    }));
    // Persistance Supabase du module
    updateModuleBranding(activeCourseId, 'module-core', nextVal);
    setSavedNotification(nextVal 
      ? 'Mode Furtif YouTube activé sur tous les modules (Cloud synchronisé)' 
      : 'Mode Furtif désactivé'
    );
    setTimeout(() => setSavedNotification(null), 3500);
  };

  // Réorganisation Dnd-Kit des modules & leçons
  const handleReorderModules = (newModules: CourseModule[]) => {
    setModules(newModules);
    saveCourseStructure(activeCourseId, newModules, nodes, edges, {
      title: activeCourseTitle,
      v2Meta: courseBuilderMeta,
    });
    setSavedNotification('Ordre hiérarchique enregistré dans le Cloud !');
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Mise à jour d'un module depuis le Dnd Builder Pro v2
  const handleUpdateModuleFromDnd = (moduleId: string, patch: Partial<CourseModule>) => {
    const updated = modules.map(m => (m.id === moduleId ? { ...m, ...patch } : m));
    setModules(updated);
    saveCourseStructure(activeCourseId, updated, nodes, edges, {
      title: activeCourseTitle,
      v2Meta: courseBuilderMeta,
    });
    setSavedNotification('Module mis à jour et synchronisé !');
    setTimeout(() => setSavedNotification(null), 2500);
  };

  // Mise à jour d'une leçon depuis le Dnd Builder Pro v2 (synchronise aussi le graphe de nœuds)
  const handleUpdateLessonFromDnd = (moduleId: string, lessonId: string, patch: Partial<CourseLesson>) => {
    const updated = modules.map(m =>
      m.id === moduleId
        ? { ...m, lessons: (m.lessons || []).map(l => (l.id === lessonId ? { ...l, ...patch } : l)) }
        : m
    );
    const nextNodes = nodes.map(n => {
      if (n.id !== lessonId) return n;
      return {
        ...n,
        data: {
          ...(n.data as any),
          title: patch.title ?? (n.data as any).title,
          durationMinutes: patch.durationMinutes ?? (n.data as any).durationMinutes,
          quizQuestions: patch.quiz?.questions ?? (n.data as any).quizQuestions,
          quizPassingScore: patch.quiz?.passingScorePercentage ?? (n.data as any).quizPassingScore,
          videoConfig: {
            ...((n.data as any).videoConfig || {}),
            title: patch.title ?? (n.data as any).videoConfig?.title,
            youtubeUrl: patch.videoUrl ?? patch.youtubeUrl ?? (n.data as any).videoConfig?.youtubeUrl,
            hideBranding: patch.hideBranding ?? (n.data as any).videoConfig?.hideBranding,
          },
        },
      };
    });
    setModules(updated);
    setNodes(nextNodes);
    saveCourseStructure(activeCourseId, updated, nextNodes, edges, {
      title: activeCourseTitle,
      v2Meta: courseBuilderMeta,
    });
    setSavedNotification('Leçon enregistrée et synchronisée !');
    setTimeout(() => setSavedNotification(null), 2500);
  };

  // Ajout de module depuis le Dnd Builder
  const handleAddModule = (sectionTitle?: string) => {
    const num = modules.length + 1;
    const newMod: CourseModule = {
      id: `mod-${Date.now()}`,
      title: `Module ${num} : Nouveau Module de Formation`,
      sectionTitle: sectionTitle || undefined,
      order: modules.length,
      hideBranding: globalHideBranding,
      dripSettings: { enabled: false, type: 'DAYS_AFTER_ENROLLMENT', unlockDays: 0 },
      strictLinearProgression: false,
      prerequisiteType: 'none',
      lessons: []
    };
    const updated = [...modules, newMod];
    setModules(updated);
    saveCourseStructure(activeCourseId, updated, nodes, edges, {
      title: activeCourseTitle,
      v2Meta: courseBuilderMeta,
    });
    setSavedNotification(`Module ${num} ajouté !`);
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Ajout de leçon depuis le Dnd Builder Pro v2 : synchronise modules ET nodes (zéro mock)
  const handleAddLessonToModule = (
    moduleId: string,
    lessonType: 'VIDEO' | 'QUIZ' | 'LIVE' | 'ASSIGNMENT' = 'VIDEO'
  ) => {
    const defaultLabel =
      lessonType === 'QUIZ'
        ? 'Nouveau Quiz Pro'
        : lessonType === 'ASSIGNMENT'
        ? 'Nouveau Devoir TP'
        : lessonType === 'LIVE'
        ? 'Nouvelle Session Live'
        : 'Nouvelle Leçon Riche';

    const lessonId = `lesson-${Date.now()}`;
    const newLesson: CourseLesson = {
      id: lessonId,
      moduleId,
      title: defaultLabel,
      type: lessonType,
      durationMinutes: lessonType === 'LIVE' ? 45 : 15,
      hideBranding: globalHideBranding,
      contentBlocks: [],
      videoChapters: [],
      attachments: [],
      ...(lessonType === 'QUIZ'
        ? {
            quiz: {
              id: `quiz_${Date.now()}`,
              title: defaultLabel,
              passingScorePercentage: 70,
              questions: [],
            },
          }
        : {}),
      ...(lessonType === 'ASSIGNMENT'
        ? {
            assignment: {
              id: `asg_${Date.now()}`,
              title: defaultLabel,
              instructions: '',
              maxScore: 100,
              allowFileUpload: true,
            },
          }
        : {}),
    };

    const updated = modules.map(m => {
      if (m.id === moduleId) {
        return { ...m, lessons: [...(m.lessons || []), newLesson] };
      }
      return m;
    });

    const nodeType: CourseNodeType =
      lessonType === 'QUIZ'
        ? 'interactiveQuiz'
        : lessonType === 'LIVE'
        ? 'dailyLive'
        : lessonType === 'ASSIGNMENT'
        ? 'pdfResource'
        : 'videoLesson';

    const newNode: Node = {
      id: lessonId,
      type: nodeType,
      position: { x: 250 + (nodes.length % 3) * 60, y: 120 + nodes.length * 90 },
      data: {
        id: lessonId,
        type: nodeType,
        title: defaultLabel,
        durationMinutes: newLesson.durationMinutes,
        ...(lessonType === 'VIDEO'
          ? {
              videoConfig: {
                mode: 'YOUTUBE_EMBED',
                title: defaultLabel,
                durationMinutes: newLesson.durationMinutes,
                hideBranding: globalHideBranding,
              },
            }
          : {}),
      }
    };

    const nextNodes = [...nodes, newNode];
    setModules(updated);
    setNodes(nextNodes);
    saveCourseStructure(activeCourseId, updated, nextNodes, edges, {
      title: activeCourseTitle,
      v2Meta: courseBuilderMeta,
    });
    setSavedNotification(`"${defaultLabel}" ajoutée et synchronisée !`);
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Édition de leçon depuis le Dnd Builder : garantit que le nœud existe pour la modale
  const handleEditLessonFromDnd = (lesson: CourseLesson) => {
    setActiveEditingNodeId(lesson.id);

    setNodes(nds => {
      const exists = nds.some(n => n.id === lesson.id);
      if (exists) return nds;
      const type: CourseNodeType = lesson.quiz 
        ? 'interactiveQuiz' 
        : (lesson.liveSessionConfig || lesson.id.includes('live') ? 'dailyLive' : 'videoLesson');
      
      const synthesizedNode: Node = {
        id: lesson.id,
        type,
        position: { x: 250, y: 150 + nds.length * 80 },
        data: {
          id: lesson.id,
          type,
          title: lesson.title,
          durationMinutes: lesson.durationMinutes,
          quizQuestions: lesson.quiz?.questions,
          quizPassingScore: lesson.quiz?.passingScore || 70,
          videoConfig: {
            mode: 'YOUTUBE_EMBED',
            title: lesson.title,
            durationMinutes: lesson.durationMinutes,
            youtubeUrl: lesson.videoUrl
          },
          liveSessionConfig: lesson.liveSessionConfig
        }
      };
      return [...nds, synthesizedNode];
    });

    if (lesson.quiz) {
      setIsQuizModalOpen(true);
    } else if (lesson.liveSessionConfig || lesson.id.includes('live')) {
      setIsLiveModalOpen(true);
    } else {
      setIsVideoModalOpen(true);
    }
  };

  // Suppression d'une leçon depuis le Dnd Builder : synchronise modules ET nodes
  const handleDeleteLessonFromDnd = (lessonId: string, moduleId: string) => {
    const updated = modules.map(m => {
      if (m.id === moduleId) {
        return { ...m, lessons: m.lessons.filter(l => l.id !== lessonId) };
      }
      return m;
    });
    setModules(updated);
    const nextNodes = nodes.filter(n => n.id !== lessonId);
    const nextEdges = edges.filter(e => e.source !== lessonId && e.target !== lessonId);
    setNodes(nextNodes);
    setEdges(nextEdges);
    saveCourseStructure(activeCourseId, updated, nextNodes, nextEdges);
    setSavedNotification('Leçon supprimée et synchronisée.');
    setTimeout(() => setSavedNotification(null), 2500);
  };

  // Suppression d'un module depuis le Dnd Builder
  const handleDeleteModule = (moduleId: string) => {
    if (!window.confirm('Supprimer définitivement ce module et ses leçons associées ?')) return;
    const targetModule = modules.find(m => m.id === moduleId);
    const lessonIdsToRemove = new Set((targetModule?.lessons || []).map(l => l.id));
    const updated = modules.filter(m => m.id !== moduleId);
    setModules(updated);
    const nextNodes = nodes.filter(n => !lessonIdsToRemove.has(n.id));
    const nextEdges = edges.filter(e => !lessonIdsToRemove.has(e.source) && !lessonIdsToRemove.has(e.target));
    setNodes(nextNodes);
    setEdges(nextEdges);
    saveCourseStructure(activeCourseId, updated, nextNodes, nextEdges);
    setSavedNotification('Module supprimé.');
    setTimeout(() => setSavedNotification(null), 2500);
  };

  // Association d'une pièce jointe de la Content Bank à la leçon ciblée
  const handleLinkAssetToLesson = (resource: LessonResource) => {
    if (!targetLessonForAttachment) return;
    const updated = modules.map(m => ({
      ...m,
      lessons: m.lessons.map(l => {
        if (l.id === targetLessonForAttachment.id) {
          const prev = l.attachments || [];
          if (!prev.some(a => a.id === resource.id)) {
            return { ...l, attachments: [resource, ...prev] };
          }
        }
        return l;
      })
    }));
    setModules(updated);
    saveCourseStructure(activeCourseId, updated, nodes, edges);
    setSavedNotification(`Ressource "${resource.title}" rattachée à la leçon !`);
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Sauvegarde des paramètres de diffusion Drip & Linéaire
  const handleSaveDeliverySettings = (updatedModule: CourseModule) => {
    const updated = modules.map(m => m.id === updatedModule.id ? updatedModule : m);
    setModules(updated);
    saveCourseStructure(activeCourseId, updated, nodes, edges);
    setSavedNotification(`Règles de diffusion enregistrées pour "${updatedModule.title}" !`);
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Sauvegarde des paramètres globaux du cours (Prérequis & Mot de passe)
  const handleSaveAdvancedSettings = (newSettings: any) => {
    setCourseSettings(newSettings);
    saveCourseGlobalSettings(activeCourseId, newSettings);
    setSavedNotification('Paramètres avancés & accès enregistrés dans le Cloud !');
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Exportation JSON
  const handleExportJson = () => {
    const coursePayload = {
      id: activeCourseId,
      title: activeCourseTitle,
      modules,
      ...courseSettings
    };
    exportCourseToJson(coursePayload, nodes, edges);
    setSavedNotification('Structure du cours exportée en JSON !');
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Importation JSON
  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = parseAndValidateCourseJson(content);
      if (res.success && res.data) {
        if (res.data.modules) setModules(res.data.modules);
        if (res.data.nodes) setNodes(res.data.nodes as any);
        if (res.data.edges) setEdges(res.data.edges as any);
        if (res.data.title) setActiveCourseTitle(res.data.title);
        if (res.data.id) setActiveCourseId(res.data.id);
        setCourseSettings({
          prerequisiteCourseIds: res.data.prerequisiteCourseIds,
          isPasswordProtected: res.data.isPasswordProtected,
          accessPassword: res.data.accessPassword,
          strictLinearProgression: res.data.strictLinearProgression
        });
        saveCourseStructure(res.data.id || activeCourseId, res.data.modules || modules, res.data.nodes, res.data.edges);
        setSavedNotification(`Cours importé avec succès : ${res.summary?.modulesCount || 0} module(s), ${res.summary?.lessonsCount || 0} leçon(s) !`);
      } else {
        alert(res.error || 'Erreur lors de la lecture du fichier JSON.');
      }
    };
    reader.readAsText(file);
  };

  // Gestion des actions d'édition & suppression des nœuds
  const handleEditNode = useCallback((nodeId: string) => {
    setActiveEditingNodeId(nodeId);
    const targetNode = nodes.find(n => n.id === nodeId);
    if (!targetNode) return;

    if (targetNode.type === 'videoLesson') {
      setIsVideoModalOpen(true);
    } else if (targetNode.type === 'interactiveQuiz') {
      setIsQuizModalOpen(true);
    } else if (targetNode.type === 'dailyLive') {
      setIsLiveModalOpen(true);
    } else if (targetNode.type === 'voiceSimulation') {
      setIsVoiceModalOpen(true);
    } else {
      // Pour PDF : invite simple
      const newTitle = window.prompt('Modifier le titre du module :', (targetNode.data as any).title || '');
      if (newTitle) {
        setNodes(nds =>
          nds.map(n => {
            if (n.id === nodeId) {
              return { ...n, data: { ...n.data, title: newTitle } };
            }
            return n;
          })
        );
      }
    }
  }, [nodes]);

  const handleDeleteNode = useCallback((nodeId: string) => {
    setNodes(nds => nds.filter(n => n.id !== nodeId));
    setEdges(eds => eds.filter(e => e.source !== nodeId && e.target !== nodeId));
  }, []);

  // Déclaration mémoïsée des custom node types pour éviter les re-renders et fuites mémoire
  const nodeTypes = useMemo(
    () => ({
      videoLesson: VideoLessonNode,
      interactiveQuiz: InteractiveQuizNode,
      dailyLive: DailyLiveNode,
      pdfResource: PdfResourceNode,
      voiceSimulation: VoiceSimulationNode,
    }),
    []
  );

  // Injection des callbacks onEditNode et onDeleteNode dans chaque nœud
  const enrichedNodes = useMemo(() => {
    return nodes.map(node => ({
      ...node,
      data: {
        ...node.data,
        onEditNode: handleEditNode,
        onDeleteNode: handleDeleteNode,
      },
    }));
  }, [nodes, handleEditNode, handleDeleteNode]);

  // Handlers standard React Flow
  const onNodesChange: OnNodesChange = useCallback(
    (changes) => setNodes((nds) => applyNodeChanges(changes, nds)),
    []
  );

  const onEdgesChange: OnEdgesChange = useCallback(
    (changes) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    []
  );

  const onConnect: OnConnect = useCallback(
    (connection: Connection) => {
      let customEdge: Edge = {
        ...connection,
        id: `edge-${connection.source}-${connection.sourceHandle || 'default'}-${connection.target}`,
        type: 'smoothstep',
        animated: true,
        source: connection.source,
        target: connection.target,
        sourceHandle: connection.sourceHandle,
        targetHandle: connection.targetHandle
      };

      if (connection.sourceHandle === 'pass') {
        customEdge = {
          ...customEdge,
          label: 'Réussite ≥ 70%',
          labelStyle: { fill: '#10b981', fontWeight: 700, fontSize: 10 },
          labelBgStyle: { fill: '#0f172a', stroke: '#10b981', strokeWidth: 1, rx: 6, ry: 6 },
          style: { stroke: '#10b981', strokeWidth: 2.5 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981' }
        };
      } else if (connection.sourceHandle === 'fail') {
        customEdge = {
          ...customEdge,
          label: 'Échec < 70% (Rattrapage)',
          labelStyle: { fill: '#f59e0b', fontWeight: 700, fontSize: 10 },
          labelBgStyle: { fill: '#0f172a', stroke: '#f59e0b', strokeWidth: 1, rx: 6, ry: 6 },
          style: { stroke: '#f59e0b', strokeWidth: 2.5, strokeDasharray: '5 5' },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#f59e0b' }
        };
      } else {
        customEdge = {
          ...customEdge,
          style: { stroke: '#6366f1', strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1' }
        };
      }

      setEdges((eds) => addEdge(customEdge, eds));
    },
    []
  );

  // Ajout manuel d'un nœud depuis la barre d'outils : synchronise le graphe et les modules
  const handleAddManualNode = (type: CourseNodeType) => {
    const newId = `node_${type}_${Date.now()}`;
    const xPos = 250 + (nodes.length % 3) * 60;
    const yPos = 120 + nodes.length * 90;

    const titles: Record<CourseNodeType, string> = {
      videoLesson: 'Nouvelle Leçon Vidéo',
      interactiveQuiz: 'Nouveau Quiz Adaptatif IRT',
      dailyLive: 'Nouvelle Session NaNa Live',
      pdfResource: 'Nouveau Support de Cours PDF',
      voiceSimulation: 'Nouvelle Simulation Vocale IA'
    };

    const newNode: Node = {
      id: newId,
      type,
      position: { x: xPos, y: yPos },
      data: {
        id: newId,
        type,
        title: titles[type],
        subtitle: 'Cliquez sur l\'engrenage pour paramétrer ce module',
        durationMinutes: 15,
        quizPassingScore: 70,
        pdfFileSize: '1.8 MB'
      }
    };

    const newLesson: CourseLesson = {
      id: newId,
      moduleId: modules[0]?.id || 'mod-1',
      title: titles[type],
      durationMinutes: 15,
      hideBranding: globalHideBranding,
      quiz: type === 'interactiveQuiz' ? {
        id: `quiz-${newId}`,
        title: titles[type],
        passingScore: 70,
        questions: []
      } : undefined
    };

    const nextNodes = [...nodes, newNode];
    setNodes(nextNodes);

    let nextModules: CourseModule[];
    if (modules.length === 0) {
      nextModules = [{
        id: 'mod-1',
        title: 'Module 1 : Programme Principal',
        order: 0,
        hideBranding: globalHideBranding,
        lessons: [newLesson]
      }];
    } else {
      nextModules = modules.map((m, idx) => 
        idx === 0 ? { ...m, lessons: [...(m.lessons || []), newLesson] } : m
      );
    }
    setModules(nextModules);
    saveCourseStructure(activeCourseId, nextModules, nextNodes, edges);
    setSavedNotification(`Nœud "${titles[type]}" ajouté et synchronisé !`);
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Réception du graphe généré par Document-to-Course IA
  const handleApplyAiCourse = (generated: GeneratedGraphData) => {
    setNodes(generated.nodes as any);
    setEdges(generated.edges as any);

    // Synchronisation vers modules
    const convertedLessons: CourseLesson[] = (generated.nodes || []).map((n) => ({
      id: n.id,
      moduleId: 'mod-1',
      title: n.data?.title || 'Leçon générée',
      durationMinutes: n.data?.durationMinutes || 15,
      hideBranding: globalHideBranding,
      quiz: n.type === 'interactiveQuiz' ? {
        id: `quiz-${n.id}`,
        title: n.data?.title || 'Quiz',
        passingScore: n.data?.quizPassingScore || 70,
        questions: n.data?.quizQuestions || []
      } : undefined
    }));

    const newModules: CourseModule[] = [{
      id: 'mod-1',
      title: generated.syllabusTitle || 'Syllabus Généré par IA',
      order: 0,
      lessons: convertedLessons
    }];

    setModules(newModules);
    saveCourseStructure(activeCourseId, newModules, generated.nodes as any, generated.edges as any);
    setSavedNotification('Syllabus généré avec succès par NaNa AI et synchronisé !');
    setTimeout(() => setSavedNotification(null), 4000);
    setIsAiModalOpen(false);
  };

  // Sauvegarde des modifications du Quiz Adaptatif : synchronise nodes ET modules
  const handleSaveQuiz = (
    nodeId: string,
    questions: AdaptiveQuizQuestion[],
    passingScore: number,
    aiEliteGradingEnabled?: boolean,
    aiGradingInstructions?: string
  ) => {
    const nextNodes = nodes.map(n => {
      if (n.id === nodeId) {
        return {
          ...n,
          data: {
            ...n.data,
            quizQuestions: questions,
            quizPassingScore: passingScore,
            aiEliteGradingEnabled,
            aiGradingInstructions,
          }
        };
      }
      return n;
    });
    setNodes(nextNodes);

    const nextModules = modules.map(m => ({
      ...m,
      lessons: (m.lessons || []).map(l => {
        if (l.id === nodeId) {
          return {
            ...l,
            quiz: {
              id: `quiz-${nodeId}`,
              title: l.title,
              passingScore,
              questions,
              aiEliteGradingEnabled,
              aiGradingInstructions
            }
          };
        }
        return l;
      })
    }));
    setModules(nextModules);

    saveCourseStructure(activeCourseId, nextModules, nextNodes, edges);
    setSavedNotification('Quiz adaptatif IRT mis à jour et synchronisé !');
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Sauvegarde des modifications de la Leçon Vidéo : synchronise nodes ET modules
  const handleSaveVideoConfig = (nodeId: string, config: VideoLessonNodeConfig) => {
    const nextNodes = nodes.map(n => {
      if (n.id === nodeId) {
        return {
          ...n,
          data: {
            ...n.data,
            title: config.title,
            durationMinutes: config.durationMinutes,
            videoConfig: config,
          }
        };
      }
      return n;
    });
    setNodes(nextNodes);

    const nextModules = modules.map(m => ({
      ...m,
      lessons: (m.lessons || []).map(l => {
        if (l.id === nodeId) {
          return {
            ...l,
            title: config.title || l.title,
            durationMinutes: config.durationMinutes || l.durationMinutes,
            videoUrl: config.mode === 'YOUTUBE_EMBED' 
              ? (config.youtubeUrl || l.videoUrl)
              : (config.manualVideoUrl || config.aiVideoUrl || l.videoUrl),
            hideBranding: config.hideBranding ?? l.hideBranding
          };
        }
        return l;
      })
    }));
    setModules(nextModules);

    saveCourseStructure(activeCourseId, nextModules, nextNodes, edges);
    setSavedNotification('Configuration vidéo enregistrée et synchronisée !');
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Sauvegarde des modifications de la Session Live (Daily, Zoom, Meet, Jitsi)
  const handleSaveLiveSessionConfig = (nodeId: string, updatedTitle: string, config: LiveSessionConfig) => {
    const nextNodes = nodes.map(n => {
      if (n.id === nodeId) {
        return {
          ...n,
          data: {
            ...n.data,
            title: updatedTitle,
            liveSessionConfig: config,
            dailyScheduledDate: config.scheduledAt,
            dailyRoomUrl: config.meetingUrl
          }
        };
      }
      return n;
    });
    setNodes(nextNodes);

    const nextModules = modules.map(m => ({
      ...m,
      lessons: m.lessons.map(l => {
        if (l.id === nodeId) {
          return {
            ...l,
            title: updatedTitle,
            liveSessionConfig: config,
            durationMinutes: config.durationMinutes || l.durationMinutes
          };
        }
        return l;
      })
    }));
    setModules(nextModules);

    saveCourseStructure(activeCourseId, nextModules, nextNodes, edges);
    setSavedNotification(`Session Live "${updatedTitle}" (${config.provider}) configurée avec succès !`);
    setTimeout(() => setSavedNotification(null), 3000);
  };

  // Statistiques du cours
  const totalVideoLessons = nodes.filter(n => n.type === 'videoLesson').length;
  const totalQuizzes = nodes.filter(n => n.type === 'interactiveQuiz').length;
  const totalLives = nodes.filter(n => n.type === 'dailyLive').length;
  const totalPdfs = nodes.filter(n => n.type === 'pdfResource').length;

  const activeEditingNode = nodes.find(n => n.id === activeEditingNodeId);

  return (
    <div
      className={`${
        isFullscreen
          ? 'fixed inset-0 z-[80] h-[100dvh] w-screen rounded-none border-0'
          : 'flex flex-col h-[calc(100vh-110px)] w-full rounded-3xl border border-[#E2E8F0] shadow-sm relative'
      } flex flex-col overflow-hidden bg-[#F8F9FA] text-[#0F172A] antialiased selection:bg-[#1D4ED8] selection:text-white`}
    >
      {/* Input caché pour l'import JSON */}
      <input
        type="file"
        ref={jsonFileInputRef}
        onChange={handleImportJsonFile}
        accept=".json"
        className="hidden"
      />

      {/* ========================================================= */}
      {/* 1. HEADER SUPÉRIEUR COMPACT (NOM DU MODULE EN HAUT)       */}
      {/* ========================================================= */}
      <header className="h-14 shrink-0 px-3 sm:px-5 bg-white border-b border-[#E2E8F0] flex items-center justify-between gap-3 z-30 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {/* Gauche : Menu mobile + Retour + Nom du module/cours */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen((v) => !v)}
            className="lg:hidden p-2 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 text-slate-600 hover:text-[#0F172A] border border-[#E2E8F0] transition cursor-pointer shrink-0"
            aria-label="Ouvrir le menu des outils"
          >
            {isMobileSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>

          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="px-2.5 py-1.5 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 text-slate-600 hover:text-[#0F172A] border border-[#E2E8F0] text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
              title="Retour au Tableau de Bord Formateur"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span className="hidden sm:inline">Retour</span>
            </button>
          )}

          <div className="hidden sm:flex w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 items-center justify-center text-[#1D4ED8] shrink-0">
            <Brain className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1 flex items-center gap-2 overflow-hidden">
            {isEditingTitle ? (
              <input
                type="text"
                value={activeCourseTitle}
                onChange={(e) => setActiveCourseTitle(e.target.value)}
                onBlur={() => setIsEditingTitle(false)}
                onKeyDown={(e) => { if (e.key === 'Enter') setIsEditingTitle(false); }}
                autoFocus
                className="w-full min-w-0 max-w-xs px-2.5 py-1 rounded-lg bg-[#F8F9FA] border border-[#1D4ED8] text-xs sm:text-sm font-black text-[#0F172A] focus:outline-none"
              />
            ) : (
              <h2
                onClick={() => setIsEditingTitle(true)}
                className="min-w-0 flex-1 text-xs sm:text-sm font-extrabold text-[#0F172A] tracking-tight hover:text-[#1D4ED8] transition cursor-pointer flex items-center gap-1.5"
                title="Cliquer pour modifier le nom du cours / module"
              >
                <span className="truncate">{activeCourseTitle}</span>
                <span className="text-[10px] text-slate-400 hover:text-[#1D4ED8] font-normal shrink-0">✎</span>
              </h2>
            )}

            <span className="hidden md:inline-flex px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 text-[#1D4ED8] border border-blue-200 shrink-0">
              Course Forge
            </span>
          </div>
        </div>

        {/* Droite : Compteurs compacts + Sauvegarder + Publier + Plein écran */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-2.5 px-3 py-1 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-[11px]">
            <span className="flex items-center gap-1 text-slate-600">
              <Video className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <strong className="text-[#0F172A]">{totalVideoLessons}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span className="flex items-center gap-1 text-slate-600">
              <Brain className="w-3.5 h-3.5 text-amber-600" />
              <strong className="text-[#0F172A]">{totalQuizzes}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span className="flex items-center gap-1 text-slate-600">
              <Radio className="w-3.5 h-3.5 text-emerald-600" />
              <strong className="text-[#0F172A]">{totalLives}</strong>
            </span>
            <span className="text-slate-300">•</span>
            <span className="flex items-center gap-1 text-slate-600">
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              <strong className="text-[#0F172A]">{totalPdfs}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              saveCourseStructure(activeCourseId, modules, nodes, edges, {
                title: activeCourseTitle,
                tenantId: currentUser?.storeId,
              });
              setSavedNotification(`Architecture du cours "${activeCourseTitle}" enregistrée dans le Cloud !`);
              onSaveSuccess?.(activeCourseId);
              setTimeout(() => setSavedNotification(null), 3500);
            }}
            className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sauvegarder</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPublishPrice(String(Number((courseSettings as any)?.price) || 15000));
              setIsPublishPricingOpen(true);
            }}
            className="px-3.5 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-extrabold text-xs transition shadow-xs hover:shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Rocket className="w-3.5 h-3.5 text-white" />
            <span>Publier</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            className="p-2 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 text-slate-600 hover:text-[#0F172A] border border-[#E2E8F0] transition cursor-pointer"
            title={isFullscreen ? 'Réduire la fenêtre' : 'Afficher en plein écran'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* 2. CORPS PRINCIPAL : SIDEBAR GAUCHE + GRAND ESPACE TRAVAIL */}
      {/* ========================================================= */}
      <div className="flex-1 min-h-0 w-full flex relative overflow-hidden">
        {/* Overlay mobile pour la sidebar */}
        {isMobileSidebarOpen && (
          <div
            onClick={() => setIsMobileSidebarOpen(false)}
            className="lg:hidden fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-xs"
          />
        )}

        {/* SIDEBAR GAUCHE — STYLE TABLEAU DE BORD ÉTUDIANT */}
        <aside
          className={`${
            isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          } fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 bg-white border-r border-[#E2E8F0] flex flex-col transition-transform duration-200 ease-out pt-14 lg:pt-0`}
        >
          <div className="flex-1 overflow-y-auto p-3.5 space-y-5 custom-scrollbar">
            {/* Section 1 : Mode d'affichage */}
            <div className="space-y-1.5">
              <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Vue de l&apos;Atelier
              </span>
              <button
                type="button"
                onClick={() => {
                  if (isFree) {
                    triggerProFeatureUpsell('COURSE_NODE_GRAPH');
                    return;
                  }
                  setViewMode('CANVAS');
                  setIsMobileSidebarOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition cursor-pointer ${
                  viewMode === 'CANVAS'
                    ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200 shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutGrid className="w-4 h-4" />
                  <span>Graphe Visuel</span>
                </span>
                {isFree && <Crown className="w-3.5 h-3.5 text-amber-500" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setViewMode('DND_BUILDER');
                  setIsMobileSidebarOpen(false);
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition cursor-pointer ${
                  viewMode === 'DND_BUILDER'
                    ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200 shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A] border border-transparent'
                }`}
              >
                <ListOrdered className="w-4 h-4" />
                <span>Glisser-Déposer</span>
              </button>
            </div>

            {/* Section 2 : Ajouter un Nœud */}
            <div className="space-y-1.5">
              <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Ajouter un Contenu
              </span>
              <button
                type="button"
                onClick={() => {
                  handleAddManualNode('videoLesson');
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#1D4ED8] flex items-center gap-2.5 transition cursor-pointer"
              >
                <Video className="w-4 h-4 text-[#1D4ED8]" />
                <span>Leçon Vidéo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleAddManualNode('interactiveQuiz');
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 flex items-center gap-2.5 transition cursor-pointer"
              >
                <Brain className="w-4 h-4 text-amber-600" />
                <span>Quiz Adaptatif IRT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleAddManualNode('dailyLive');
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2.5 transition cursor-pointer"
              >
                <Radio className="w-4 h-4 text-emerald-600" />
                <span>NaNa Live</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleAddManualNode('pdfResource');
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-rose-50 hover:text-rose-700 flex items-center gap-2.5 transition cursor-pointer"
              >
                <FileText className="w-4 h-4 text-rose-600" />
                <span>Ressource PDF</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleAddManualNode('voiceSimulation');
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-700 flex items-center gap-2.5 transition cursor-pointer"
              >
                <Mic className="w-4 h-4 text-sky-600" />
                <span>Simulation Vocale IA</span>
              </button>
            </div>

            {/* Section 3 : Outils IA & Ressources */}
            <div className="space-y-1.5">
              <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Outils IA &amp; Ressources
              </span>

              <button
                type="button"
                onClick={() => {
                  setIsAiModalOpen(true);
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-extrabold text-xs flex items-center gap-2.5 transition shadow-xs cursor-pointer"
              >
                <Cpu className="w-4 h-4 text-white" />
                <span>AI Auto-Build</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const firstQuiz = nodes.find(n => n.type === 'interactiveQuiz');
                  if (firstQuiz) {
                    setActiveEditingNodeId(firstQuiz.id);
                    setIsQuizModalOpen(true);
                    setIsMobileSidebarOpen(false);
                  } else {
                    alert('Ajoutez d\'abord un nœud Quiz Adaptatif IRT pour tester le simulateur.');
                  }
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 flex items-center gap-2.5 transition cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-amber-600" />
                <span>Simulateur IRT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTargetLessonForAttachment(null);
                  setIsContentBankOpen(true);
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#1D4ED8] flex items-center gap-2.5 transition cursor-pointer"
              >
                <HardDrive className="w-4 h-4 text-[#1D4ED8]" />
                <span>Banque Contenu</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsAdvancedSettingsOpen(true);
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-[#0F172A] flex items-center gap-2.5 transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-500" />
                <span>Accès &amp; Règles</span>
              </button>

              <a
                href="/academic/upload?role=professeur"
                target="_blank"
                rel="noreferrer"
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#1D4ED8] flex items-center gap-2.5 transition cursor-pointer"
              >
                <UploadCloud className="w-4 h-4 text-[#1D4ED8]" />
                <span>Upload Cloud R2</span>
              </a>
            </div>

            {/* Section 4 : Diffusion & Export */}
            <div className="space-y-1.5">
              <span className="px-2.5 text-[10px] font-black uppercase tracking-wider text-slate-400">
                Diffusion &amp; Export
              </span>

              <button
                type="button"
                onClick={() => {
                  handleOpenSocialPublish();
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-[#1D4ED8] flex items-center gap-2.5 transition cursor-pointer"
              >
                <Radio className="w-4 h-4 text-[#1D4ED8]" />
                <span>Campus Social &amp; VIP</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsDestinationsModalOpen(true);
                  setIsMobileSidebarOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-700 flex items-center justify-between transition cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-amber-600" />
                  <span>Destinations</span>
                </span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                  {activeDestinationsCount}
                </span>
              </button>

              {/* Toggle Mode Furtif YouTube */}
              <div className="px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[11px] font-bold text-slate-700">
                  <ShieldCheck className={`w-3.5 h-3.5 ${globalHideBranding ? 'text-emerald-600' : 'text-slate-400'}`} />
                  <span>Furtif YouTube</span>
                </span>
                <button
                  type="button"
                  onClick={handleToggleGlobalBranding}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    globalHideBranding ? 'bg-[#1D4ED8]' : 'bg-slate-300'
                  }`}
                  role="switch"
                  aria-checked={globalHideBranding}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      globalHideBranding ? 'translate-x-4' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="px-2.5 py-1.5 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 text-slate-600 hover:text-[#0F172A] font-semibold text-[11px] transition border border-[#E2E8F0] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => jsonFileInputRef.current?.click()}
                  className="px-2.5 py-1.5 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 text-slate-600 hover:text-[#0F172A] font-semibold text-[11px] transition border border-[#E2E8F0] flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-3 border-t border-[#E2E8F0] bg-[#F8F9FA] text-[10px] text-slate-500 flex items-center justify-between">
            <span className="font-mono truncate max-w-[140px]">{activeCourseId}</span>
            <span className="font-bold text-[#1D4ED8]">NaNa Forge</span>
          </div>
        </aside>

        {/* GRAND ESPACE DE TRAVAIL CENTRAL */}
        <main className="flex-1 min-w-0 h-full relative flex overflow-hidden bg-[#F8F9FA]">
          {/* Barre de notification temporaire */}
          {savedNotification && (
            <div className="absolute top-4 right-4 z-50 px-4 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold shadow-lg flex items-center gap-2 animate-slideDown">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{savedNotification}</span>
            </div>
          )}

          {viewMode === 'DND_BUILDER' ? (
            <div className="flex-1 w-full h-full overflow-y-auto overscroll-contain bg-[#F8F9FA] p-4 sm:p-6 lg:p-8">
              <CurriculumDndBuilder
                courseId={activeCourseId}
                tenantId={currentUser?.storeId || ''}
                modules={modules}
                courseTitle={activeCourseTitle}
                onCourseTitleChange={(nextTitle) => setActiveCourseTitle(nextTitle)}
                courseMeta={courseBuilderMeta}
                onCourseMetaChange={(nextMeta) => {
                  setCourseBuilderMeta(nextMeta);
                  if (typeof nextMeta.priceXof === 'number') {
                    setPublishPrice(nextMeta.priceXof);
                  }
                  saveCourseStructure(activeCourseId, modules, nodes, edges, {
                    title: activeCourseTitle,
                    description: nextMeta.descriptionHtml,
                    price: nextMeta.priceXof,
                    thumbnailUrl: nextMeta.bannerUrl,
                    v2Meta: nextMeta,
                  });
                }}
                onReorderModules={handleReorderModules}
                onUpdateModule={handleUpdateModuleFromDnd}
                onUpdateLesson={handleUpdateLessonFromDnd}
                onEditModuleDelivery={(mod) => setSelectedModuleForDelivery(mod)}
                onAddModule={handleAddModule}
                onAddLessonToModule={handleAddLessonToModule}
                onEditLesson={(lesson) => handleEditLessonFromDnd(lesson)}
                onDeleteLesson={handleDeleteLessonFromDnd}
                onDeleteModule={handleDeleteModule}
                onOpenAttachments={(lesson) => {
                  setTargetLessonForAttachment(lesson);
                  setIsContentBankOpen(true);
                }}
              />
            </div>
          ) : (
            <div className="flex-1 w-full h-full relative flex">
              {/* Légende Branching Flottante compacte en bas à gauche */}
              <div className="absolute bottom-4 left-4 z-20 flex items-center gap-4 px-3 py-2 rounded-2xl bg-white/95 backdrop-blur-md border border-[#E2E8F0] shadow-sm text-[10.5px] text-slate-600">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-[#0F172A] font-semibold">Réussite (Score &ge; 70%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <span className="text-[#0F172A] font-semibold">Échec (Rattrapage)</span>
                </div>
              </div>

              {/* Canvas React Flow Plein Espace */}
              <ReactFlow
                nodes={enrichedNodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.2 }}
                minZoom={0.2}
                maxZoom={1.6}
                className="bg-[#F8F9FA]"
              >
                <Background
                  variant={BackgroundVariant.Dots}
                  gap={24}
                  size={1.5}
                  color="#CBD5E1"
                />
                <Controls className="!bg-white !border-[#E2E8F0] !fill-[#0F172A] !rounded-2xl shadow-sm" />
                <MiniMap
                  nodeColor={(n) => {
                    if (n.type === 'videoLesson') return '#1D4ED8';
                    if (n.type === 'interactiveQuiz') return '#D97706';
                    if (n.type === 'dailyLive') return '#059669';
                    if (n.type === 'pdfResource') return '#E11D48';
                    return '#64748B';
                  }}
                  className="!bg-white/95 !border-[#E2E8F0] !rounded-2xl overflow-hidden shadow-sm"
                  maskColor="rgba(248, 249, 250, 0.72)"
                />
              </ReactFlow>
            </div>
          )}
        </main>
      </div>

      {/* Modale de Publication & Modèle de Tarification */}
      {isPublishPricingOpen && (
        <div className="fixed inset-0 z-[125] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPublishWithPricing}
            className="w-full max-w-lg bg-white border border-[#E2E8F0] rounded-3xl p-6 space-y-4 shadow-2xl text-[#0F172A]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h4 className="text-sm font-black text-[#0F172A]">🚀 Publier le Cours &amp; Choisir la Tarification</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">{activeCourseTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsPublishPricingOpen(false)}
                className="p-1.5 rounded-lg bg-[#F8F9FA] hover:bg-slate-100 border border-[#E2E8F0] text-slate-500 hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0F172A] mb-1">Prix du cours (FCFA)</label>
              <input
                type="number"
                min={0}
                required
                value={publishPrice}
                onChange={(e) => setPublishPrice(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-black text-[#1D4ED8] focus:bg-white focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            {/* 3 Modèles de Tarification au choix */}
            <div className="space-y-2">
              <label className="block text-[11px] font-black uppercase tracking-wider text-slate-500">
                Modèle d&apos;accès &amp; Facturation
              </label>

              <label
                className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition ${
                  publishPricingModel === 'lifetime'
                    ? 'bg-blue-50 border-[#1D4ED8] text-[#0F172A]'
                    : 'bg-[#F8F9FA] border-[#E2E8F0] text-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="pricingModel"
                  checked={publishPricingModel === 'lifetime'}
                  onChange={() => setPublishPricingModel('lifetime')}
                  className="mt-1"
                />
                <div>
                  <div className="text-xs font-black text-[#0F172A]">💎 Paiement Direct à Vie</div>
                  <div className="text-[11px] text-slate-500">
                    Un seul paiement Mobile Money : l&apos;étudiant conserve un accès illimité à vie.
                  </div>
                </div>
              </label>

              <label
                className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition ${
                  publishPricingModel === 'subscription'
                    ? 'bg-blue-50 border-[#1D4ED8] text-[#0F172A]'
                    : 'bg-[#F8F9FA] border-[#E2E8F0] text-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="pricingModel"
                  checked={publishPricingModel === 'subscription'}
                  onChange={() => setPublishPricingModel('subscription')}
                  className="mt-1"
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <div className="text-xs font-black text-[#0F172A]">🔄 Abonnement Renouvelable (Expiration Serveur)</div>
                    <div className="text-[11px] text-slate-500">
                      L&apos;accès expire automatiquement à l&apos;échéance jusqu&apos;au renouvellement.
                    </div>
                  </div>
                  {publishPricingModel === 'subscription' && (
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      {(
                        [
                          { id: 'day', label: 'Jour' },
                          { id: 'week', label: 'Semaine' },
                          { id: 'month', label: 'Mois' },
                          { id: 'year', label: 'Année' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setPublishBillingInterval(opt.id)}
                          className={`py-1.5 rounded-lg text-[11px] font-black border cursor-pointer ${
                            publishBillingInterval === opt.id
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'bg-white border-[#E2E8F0] text-slate-600'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </label>

              <label
                className={`p-3 rounded-2xl border flex items-start gap-3 cursor-pointer transition ${
                  publishPricingModel === 'live_event'
                    ? 'bg-blue-50 border-[#1D4ED8] text-[#0F172A]'
                    : 'bg-[#F8F9FA] border-[#E2E8F0] text-slate-600'
                }`}
              >
                <input
                  type="radio"
                  name="pricingModel"
                  checked={publishPricingModel === 'live_event'}
                  onChange={() => setPublishPricingModel('live_event')}
                  className="mt-1"
                />
                <div className="flex-1 space-y-2">
                  <div>
                    <div className="text-xs font-black text-[#0F172A]">🔴 Cours d&apos;Acquisition Directe en Live</div>
                    <div className="text-[11px] text-slate-500">
                      Accès valable uniquement pendant la session Live : révoqué automatiquement à la fin du cours / Live.
                    </div>
                  </div>
                  {publishPricingModel === 'live_event' && (
                    <div className="space-y-1.5 pt-1">
                      <label className="block text-[10px] font-bold text-rose-700">
                        Date &amp; heure de fin automatique du Live
                      </label>
                      <input
                        type="datetime-local"
                        required
                        value={publishLiveEndsAt}
                        onChange={(e) => setPublishLiveEndsAt(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-rose-200 text-xs text-[#0F172A]"
                      />
                    </div>
                  )}
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setIsPublishPricingOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 border border-[#E2E8F0] text-slate-600 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isPublishingCourse}
                className="px-5 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-extrabold text-xs cursor-pointer disabled:opacity-50 shadow-xs"
              >
                {isPublishingCourse ? 'Publication...' : 'Confirmer & Publier le Cours'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modale de diffusion vers les Salons / Rooms du Campus Social & Salles VIP */}
      {isSocialPublishOpen && (
        <div className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmPublishToSocial}
            className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-3xl p-6 space-y-4 max-h-[88vh] overflow-y-auto shadow-2xl text-[#0F172A]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h4 className="text-sm font-black text-[#0F172A]">📢 Diffuser le Cours dans le Campus Social &amp; Salles VIP</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Cours : <strong className="text-[#1D4ED8]">{activeCourseTitle}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSocialPublishOpen(false)}
                className="p-1.5 rounded-lg bg-[#F8F9FA] hover:bg-slate-100 border border-[#E2E8F0] text-slate-500 hover:text-[#0F172A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#0F172A] mb-1">
                Message d&apos;annonce (optionnel)
              </label>
              <textarea
                rows={2}
                value={socialAnnouncementText}
                onChange={(e) => setSocialAnnouncementText(e.target.value)}
                placeholder={`🎓 Nouvelle formation disponible : ${activeCourseTitle} ! Inscrivez-vous dès maintenant...`}
                className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder:text-slate-400 focus:bg-white focus:border-[#1D4ED8] focus:outline-none resize-none"
              />
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-[#1D4ED8]">
                Salons &amp; Rooms du Campus Social ({socialTargets.channels.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {socialTargets.channels.map((ch) => {
                  const checked = selectedSocialChannels.includes(ch.id);
                  return (
                    <label
                      key={ch.id}
                      className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 cursor-pointer transition ${
                        checked
                          ? 'bg-blue-50 border-[#1D4ED8] text-[#0F172A]'
                          : 'bg-[#F8F9FA] border-[#E2E8F0] text-slate-700 hover:border-blue-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedSocialChannels((prev) =>
                            prev.includes(ch.id) ? prev.filter((x) => x !== ch.id) : [...prev, ch.id]
                          )
                        }
                      />
                      <div className="min-w-0">
                        <div className="font-bold truncate">
                          {ch.isPremium ? '👑' : '#'} {ch.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{ch.groupName}</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-700">
                👑 Salles VIP déjà présentes ({socialTargets.vipRooms.length})
              </div>
              <div className="grid grid-cols-1 gap-2 max-h-36 overflow-y-auto">
                {socialTargets.vipRooms.map((room) => {
                  const checked = selectedVipRooms.includes(room.id);
                  return (
                    <label
                      key={room.id}
                      className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                        checked
                          ? 'bg-amber-50 border-amber-300 text-[#0F172A]'
                          : 'bg-[#F8F9FA] border-[#E2E8F0] text-slate-700 hover:border-amber-200'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedVipRooms((prev) =>
                              prev.includes(room.id) ? prev.filter((x) => x !== room.id) : [...prev, room.id]
                            )
                          }
                        />
                        <span className="font-bold truncate">{room.title}</span>
                      </div>
                      <span className="text-[10px] text-amber-700 font-bold shrink-0">{room.category}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setIsSocialPublishOpen(false)}
                className="px-4 py-2 rounded-xl bg-[#F8F9FA] hover:bg-slate-100 border border-[#E2E8F0] text-slate-600 text-xs font-bold cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={isPublishingToSocial || (selectedSocialChannels.length === 0 && selectedVipRooms.length === 0)}
                className="px-5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-extrabold text-xs disabled:opacity-40 cursor-pointer shadow-xs"
              >
                {isPublishingToSocial ? 'Diffusion...' : 'Diffuser le Cours maintenant'}
              </button>
            </div>
          </form>
        </div>
      )}

      <CourseDestinationSelectorModal
        isOpen={isDestinationsModalOpen}
        courseId={activeCourseId}
        courseTitle={activeCourseTitle}
        onClose={() => setIsDestinationsModalOpen(false)}
        onDestinationsUpdated={(cnt) => setActiveDestinationsCount(cnt)}
      />

      {/* ======================================================== */}
      {/* MODALES D'ORCHESTRATION DU STUDIO FORGE */}
      {/* ======================================================== */}

      {/* 1. Modal Auto-Génération IA (Document-to-Course) */}
      <DocumentToCourseModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        onGenerated={handleApplyAiCourse}
      />

      {/* 2. Modal Quiz Adaptatif IRT */}
      {activeEditingNode && (
        <AdaptiveQuizModal
          isOpen={isQuizModalOpen}
          nodeId={activeEditingNode.id}
          nodeTitle={(activeEditingNode.data as any).title || 'Quiz Adaptatif'}
          initialQuestions={(activeEditingNode.data as any).quizQuestions}
          initialPassingScore={(activeEditingNode.data as any).quizPassingScore}
          initialAiEliteGradingEnabled={(activeEditingNode.data as any).aiEliteGradingEnabled}
          initialAiGradingInstructions={(activeEditingNode.data as any).aiGradingInstructions}
          onClose={() => {
            setIsQuizModalOpen(false);
            setActiveEditingNodeId(null);
          }}
          onSave={handleSaveQuiz}
        />
      )}

      {/* 3. Modal Moteur Vidéo Hybride */}
      {activeEditingNode && (
        <VideoEngineModal
          isOpen={isVideoModalOpen}
          nodeId={activeEditingNode.id}
          nodeTitle={(activeEditingNode.data as any).title || 'Leçon Vidéo'}
          courseId={activeCourseId}
          initialConfig={(activeEditingNode.data as any).videoConfig}
          onClose={() => {
            setIsVideoModalOpen(false);
            setActiveEditingNodeId(null);
          }}
          onSave={handleSaveVideoConfig}
        />
      )}

      {/* 4. Tiroir Banque de Contenu & Fichiers Liés */}
      <ContentBankDrawer
        isOpen={isContentBankOpen}
        courseId={activeCourseId}
        targetLessonTitle={targetLessonForAttachment?.title}
        onClose={() => {
          setIsContentBankOpen(false);
          setTargetLessonForAttachment(null);
        }}
        onLinkAsset={handleLinkAssetToLesson}
      />

      {/* 5. Modal Paramètres de Diffusion du Module (Drip & Progression Linéaire) */}
      {selectedModuleForDelivery && (
        <ModuleDeliverySettingsModal
          isOpen={!!selectedModuleForDelivery}
          module={selectedModuleForDelivery}
          onClose={() => setSelectedModuleForDelivery(null)}
          onSave={handleSaveDeliverySettings}
          isFreeAccount={isFree}
        />
      )}

      {/* 6. Modal Paramètres Globaux du Cours (Prérequis & Mot de Passe d'Accès) */}
      <AdvancedCourseSettingsModal
        isOpen={isAdvancedSettingsOpen}
        courseId={activeCourseId}
        courseTitle={activeCourseTitle}
        currentSettings={courseSettings}
        onClose={() => setIsAdvancedSettingsOpen(false)}
        onSaveSuccess={handleSaveAdvancedSettings}
        isFreeAccount={isFree}
      />

      {/* 7. Modal Session Live (Daily, Zoom, Meet, Jitsi) */}
      {activeEditingNode && (
        <LiveSessionConfigModal
          isOpen={isLiveModalOpen}
          nodeId={activeEditingNode.id}
          initialTitle={(activeEditingNode.data as any).title || 'Session Directe'}
          initialConfig={(activeEditingNode.data as any).liveSessionConfig}
          onClose={() => {
            setIsLiveModalOpen(false);
            setActiveEditingNodeId(null);
          }}
          onSave={handleSaveLiveSessionConfig}
        />
      )}

      {/* 8. Modal Simulation Vocale IA */}
      {activeEditingNode && (
        <VoiceSimulationConfigModal
          isOpen={isVoiceModalOpen}
          onClose={() => {
            setIsVoiceModalOpen(false);
            setActiveEditingNodeId(null);
          }}
          config={(activeEditingNode.data as any).voiceSimulationConfig}
          onSave={(newConfig) => {
            setNodes((nds) =>
              nds.map((n) => {
                if (n.id === activeEditingNode.id) {
                  return {
                    ...n,
                    data: {
                      ...n.data,
                      title: newConfig.title,
                      voiceSimulationConfig: newConfig
                    }
                  };
                }
                return n;
              })
            );
            setIsVoiceModalOpen(false);
            setActiveEditingNodeId(null);
          }}
        />
      )}
    </div>
  );
};

export default CourseForgeCanvas;

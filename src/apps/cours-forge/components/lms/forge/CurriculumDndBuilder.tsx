import React, { useState, useMemo } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  Video,
  HelpCircle,
  FileText,
  Radio,
  Clock,
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Edit3,
  Paperclip,
  Settings,
  ShieldCheck,
  Sparkles,
  Lock,
  Layers,
  CheckCircle2,
  Calendar,
  Eye,
  Award,
  BookOpen,
  Link2,
  X,
  Code2,
  MessageSquare,
  NotebookPen,
  Trophy,
  Sliders,
  FolderOpen,
  PlayCircle,
  ClipboardCheck,
} from 'lucide-react';
import {
  CourseModule,
  CourseLesson,
  CourseContentBlock,
  CourseVideoChapter,
  CourseBuilderV2Metadata,
  QuizQuestion,
} from '../../../../../types';
import { playTapBeep, playValidationBeep } from '../../../../../utils/audio';
import { renderRichCourseHtml } from '../../../utils/richCourseContent';
import {
  LiveEventEditorForm,
  LiveEventLandingBlock,
  LiveBlockData,
} from '../blocks/live-landing-builder';
import {
  AssignmentEditorForm,
  AssignmentStudentView,
  AssignmentBlockData,
} from '../blocks/assignment-block-builder';
import {
  syncCourseLiveBlockToSupabase,
  syncCourseAssignmentBlockToSupabase,
} from '../../../../../services/lmsService';

// ============================================================================
// PROPS DU CONSTRUCTEUR GLISSER-DÉPOSER PRO V2
// ============================================================================
export interface CurriculumDndBuilderProps {
  courseId?: string;
  tenantId?: string;
  modules: CourseModule[];
  courseTitle?: string;
  onCourseTitleChange?: (title: string) => void;
  courseMeta?: CourseBuilderV2Metadata;
  onCourseMetaChange?: (meta: CourseBuilderV2Metadata) => void;
  onReorderModules: (newModules: CourseModule[]) => void;
  onUpdateModule?: (moduleId: string, patch: Partial<CourseModule>) => void;
  onUpdateLesson?: (moduleId: string, lessonId: string, patch: Partial<CourseLesson>) => void;
  onEditModuleDelivery?: (module: CourseModule) => void;
  onAddModule?: (sectionTitle?: string) => void;
  onAddLessonToModule?: (moduleId: string, type: 'VIDEO' | 'QUIZ' | 'LIVE' | 'ASSIGNMENT') => void;
  onEditLesson?: (lesson: CourseLesson, module: CourseModule) => void;
  onDeleteLesson?: (lessonId: string, moduleId: string) => void;
  onDeleteModule?: (moduleId: string) => void;
  onOpenAttachments?: (lesson: CourseLesson) => void;
}

// ============================================================================
// ITEM LEÇON SORTABLE
// ============================================================================
interface SortableLessonItemProps {
  lesson: CourseLesson;
  module: CourseModule;
  onOpenRichEditor: (lesson: CourseLesson, module: CourseModule) => void;
  onOpenNodeEditor?: (lesson: CourseLesson, module: CourseModule) => void;
  onDeleteLesson?: (lessonId: string, moduleId: string) => void;
  onOpenAttachments?: (lesson: CourseLesson) => void;
}

const SortableLessonItem: React.FC<SortableLessonItemProps> = ({
  lesson,
  module,
  onOpenRichEditor,
  onOpenNodeEditor,
  onDeleteLesson,
  onOpenAttachments,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lesson.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : 1,
    opacity: isDragging ? 0.65 : 1,
  };

  const isQuiz = lesson.type === 'QUIZ' || !!lesson.quiz;
  const isAssignment = lesson.type === 'ASSIGNMENT' || !!lesson.assignment;
  const isLive = lesson.type === 'LIVE' || !!lesson.liveSessionConfig || lesson.id.includes('live');
  const hasAttachments = (lesson.attachments?.length || 0) > 0;
  const hasBlocks = (lesson.contentBlocks?.length || 0) > 0;
  const hasChapters = (lesson.videoChapters?.length || 0) > 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-3 rounded-2xl bg-white border transition-all flex items-center justify-between gap-3 group ${
        isDragging
          ? 'border-[#1D4ED8] shadow-lg ring-2 ring-[#1D4ED8]/20 bg-blue-50/40'
          : 'border-[#E2E8F0] hover:border-blue-300 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="p-1 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 cursor-grab active:cursor-grabbing shrink-0"
          title="Glisser pour réordonner"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
            isQuiz
              ? 'bg-amber-50 text-amber-600 border-amber-200'
              : isAssignment
              ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
              : isLive
              ? 'bg-rose-50 text-rose-600 border-rose-200'
              : 'bg-blue-50 text-[#1D4ED8] border-blue-200'
          }`}
        >
          {isQuiz ? (
            <HelpCircle className="w-4 h-4" />
          ) : isAssignment ? (
            <ClipboardCheck className="w-4 h-4" />
          ) : isLive ? (
            <Radio className="w-4 h-4" />
          ) : (
            <Video className="w-4 h-4" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h5 className="text-xs font-bold text-[#0F172A] truncate max-w-sm">{lesson.title}</h5>
            {lesson.isFreePreview && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-extrabold uppercase">
                Aperçu gratuit
              </span>
            )}
            {lesson.hideBranding && (
              <span className="px-1.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[9px] font-bold">
                Furtif
              </span>
            )}
          </div>
          <div className="flex items-center gap-2.5 text-[10px] text-slate-500 flex-wrap">
            <span className="flex items-center gap-1 font-semibold">
              <Clock className="w-3 h-3 text-slate-400" /> {lesson.durationMinutes || 10} min
            </span>
            {isQuiz && (
              <span className="text-amber-700 font-bold">
                {lesson.quiz?.questions?.length || 0} question(s) • Seuil {lesson.quiz?.passingScorePercentage ?? 70}%
              </span>
            )}
            {isAssignment && (
              <span className="text-emerald-700 font-bold">
                Devoir TP • {lesson.assignment?.maxScore ?? 100} pts
              </span>
            )}
            {hasBlocks && (
              <span className="text-[#1D4ED8] font-semibold">
                {lesson.contentBlocks!.length} bloc(s) riche(s)
              </span>
            )}
            {hasChapters && (
              <span className="text-slate-600 font-semibold">
                {lesson.videoChapters!.length} chapitre(s)
              </span>
            )}
            {hasAttachments && (
              <span className="flex items-center gap-1 text-amber-700 font-semibold">
                <Paperclip className="w-3 h-3" /> {lesson.attachments!.length} fichier(s)
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {onOpenAttachments && !isQuiz && (
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onOpenAttachments(lesson);
            }}
            className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition cursor-pointer"
            title="Banque de ressources / PDF"
          >
            <Paperclip className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            playTapBeep();
            onOpenRichEditor(lesson, module);
          }}
          className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-[#1D4ED8] text-[#1D4ED8] hover:text-white border border-blue-200 hover:border-[#1D4ED8] text-[11px] font-bold transition flex items-center gap-1 cursor-pointer"
          title="Ouvrir l'éditeur Pro v2"
        >
          <Edit3 className="w-3 h-3" />
          <span className="hidden sm:inline">Éditer</span>
        </button>
        {onOpenNodeEditor && isQuiz && (
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onOpenNodeEditor(lesson, module);
            }}
            className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 border border-transparent hover:border-amber-200 transition cursor-pointer"
            title="Ouvrir le Simulateur IRT"
          >
            <Sliders className="w-3.5 h-3.5" />
          </button>
        )}
        {onDeleteLesson && (
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onDeleteLesson(lesson.id, module.id);
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            title="Supprimer cette leçon"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// MODULE CARD SORTABLE
// ============================================================================
interface SortableModuleCardProps {
  module: CourseModule;
  index: number;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onReorderLessons: (moduleId: string, newLessons: CourseLesson[]) => void;
  onOpenModuleConfig: (module: CourseModule) => void;
  onEditModuleDelivery?: (module: CourseModule) => void;
  onAddLesson?: (moduleId: string, type: 'VIDEO' | 'QUIZ' | 'LIVE' | 'ASSIGNMENT') => void;
  onOpenRichEditor: (lesson: CourseLesson, module: CourseModule) => void;
  onOpenNodeEditor?: (lesson: CourseLesson, module: CourseModule) => void;
  onDeleteLesson?: (lessonId: string, moduleId: string) => void;
  onDeleteModule?: (moduleId: string) => void;
  onOpenAttachments?: (lesson: CourseLesson) => void;
}

const SortableModuleCard: React.FC<SortableModuleCardProps> = ({
  module,
  index,
  isExpanded,
  onToggleExpand,
  onReorderLessons,
  onOpenModuleConfig,
  onEditModuleDelivery,
  onAddLesson,
  onOpenRichEditor,
  onOpenNodeEditor,
  onDeleteLesson,
  onDeleteModule,
  onOpenAttachments,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: module.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 40 : 1,
    opacity: isDragging ? 0.75 : 1,
  };

  const lessonSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleLessonDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = module.lessons.findIndex((l) => l.id === active.id);
    const newIdx = module.lessons.findIndex((l) => l.id === over.id);
    if (oldIdx !== -1 && newIdx !== -1) {
      playValidationBeep();
      onReorderLessons(module.id, arrayMove(module.lessons, oldIdx, newIdx));
    }
  };

  const hasDrip = module.dripSettings?.enabled;
  const isLinear = module.strictLinearProgression;
  const hasPrereq = module.prerequisiteType && module.prerequisiteType !== 'none';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-2xl bg-white border transition-all overflow-hidden ${
        isDragging
          ? 'border-[#1D4ED8] shadow-xl ring-2 ring-[#1D4ED8]/20'
          : 'border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
      }`}
    >
      {/* Header Module */}
      <div className="px-4 py-3.5 bg-[#F8F9FA]/80 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="p-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-400 hover:text-[#0F172A] border border-[#E2E8F0] cursor-grab active:cursor-grabbing shrink-0"
            title="Glisser pour déplacer ce module"
          >
            <GripVertical className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onToggleExpand();
            }}
            className="p-1 rounded-lg hover:bg-white text-slate-500 hover:text-[#0F172A] transition cursor-pointer shrink-0"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                Module {index + 1}
              </span>
              {module.sectionTitle && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-[#E2E8F0] text-[10px] font-bold">
                  {module.sectionTitle}
                </span>
              )}
              <h4 className="text-sm font-black text-[#0F172A] truncate">{module.title}</h4>
            </div>

            <div className="flex items-center gap-2 mt-1 flex-wrap text-[10px] font-semibold">
              <span className="text-slate-500">{module.lessons.length} élément(s)</span>
              {hasPrereq && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold">
                  <Link2 className="w-3 h-3" />
                  {module.prerequisiteType === 'quiz'
                    ? `Prérequis Quiz ≥ ${module.prerequisiteMinScore ?? 70}%`
                    : module.prerequisiteType === 'module'
                    ? 'Prérequis Module'
                    : 'Prérequis Leçon'}
                </span>
              )}
              {hasDrip && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold">
                  <Calendar className="w-3 h-3" />
                  Drip J+{module.dripSettings?.unlockDays ?? 0}
                </span>
              )}
              {isLinear && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] border border-blue-200 font-bold">
                  <Lock className="w-3 h-3" /> Linéaire strict
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onOpenModuleConfig(module);
            }}
            className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#0F172A] hover:text-[#1D4ED8] border border-[#E2E8F0] hover:border-blue-200 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>Prérequis & Options</span>
          </button>
          {onEditModuleDelivery && (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onEditModuleDelivery(module);
              }}
              className="p-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-500 hover:text-[#0F172A] border border-[#E2E8F0] transition cursor-pointer"
              title="Réglages Drip avancés"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}
          {onDeleteModule && (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                onDeleteModule(module.id);
              }}
              className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-[#E2E8F0] hover:border-rose-200 transition cursor-pointer"
              title="Supprimer ce module"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Liste des leçons */}
      {isExpanded && (
        <div className="p-3.5 sm:p-4 bg-[#F8F9FA]/40 space-y-2.5">
          {module.lessons.length === 0 ? (
            <div className="py-7 text-center border border-dashed border-slate-300 rounded-2xl bg-white text-xs text-slate-500">
              Aucune leçon dans ce module. Utilisez les boutons ci-dessous pour ajouter une leçon riche, un quiz ou un devoir TP.
            </div>
          ) : (
            <DndContext
              sensors={lessonSensors}
              collisionDetection={closestCenter}
              onDragEnd={handleLessonDragEnd}
            >
              <SortableContext
                items={module.lessons.map((l) => l.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {module.lessons.map((lesson) => (
                    <SortableLessonItem
                      key={lesson.id}
                      lesson={lesson}
                      module={module}
                      onOpenRichEditor={onOpenRichEditor}
                      onOpenNodeEditor={onOpenNodeEditor}
                      onDeleteLesson={onDeleteLesson}
                      onOpenAttachments={onOpenAttachments}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {onAddLesson && (
            <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-[#E2E8F0]/80">
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onAddLesson(module.id, 'VIDEO');
                }}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Leçon Riche / Vidéo
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onAddLesson(module.id, 'QUIZ');
                }}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Quiz Pro
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onAddLesson(module.id, 'ASSIGNMENT');
                }}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Devoir TP
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  onAddLesson(module.id, 'LIVE');
                }}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Session Live
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// COMPOSANT PRINCIPAL : NANASORE COURSE BUILDER PRO V2
// ============================================================================
export const CurriculumDndBuilder: React.FC<CurriculumDndBuilderProps> = ({
  courseId = '',
  tenantId = '',
  modules,
  courseTitle = '',
  onCourseTitleChange,
  courseMeta,
  onCourseMetaChange,
  onReorderModules,
  onUpdateModule,
  onUpdateLesson,
  onEditModuleDelivery,
  onAddModule,
  onAddLessonToModule,
  onEditLesson,
  onDeleteLesson,
  onDeleteModule,
  onOpenAttachments,
}) => {
  const [activeStep, setActiveStep] = useState<'INFOS' | 'CURRICULUM' | 'SETTINGS'>('CURRICULUM');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    modules.forEach((m) => {
      initial[m.id] = true;
    });
    return initial;
  });

  // Modales éditeurs Pro v2
  const [editingModule, setEditingModule] = useState<CourseModule | null>(null);
  const [editingLessonCtx, setEditingLessonCtx] = useState<{
    lesson: CourseLesson;
    module: CourseModule;
  } | null>(null);
  const [livePreviewDraft, setLivePreviewDraft] = useState<LiveBlockData | null>(null);
  const [assignmentPreviewDraft, setAssignmentPreviewDraft] = useState<AssignmentBlockData | null>(null);
  const [showStudentPreview, setShowStudentPreview] = useState(false);
  const [previewLessonId, setPreviewLessonId] = useState<string>('');
  const [newSectionName, setNewSectionName] = useState('');

  // Draft états des modales
  const [lessonDraft, setLessonDraft] = useState<CourseLesson | null>(null);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);
  const [moduleDraft, setModuleDraft] = useState<CourseModule | null>(null);

  const meta: CourseBuilderV2Metadata = {
    slug: courseMeta?.slug || '',
    bannerUrl: courseMeta?.bannerUrl || '',
    introVideoUrl: courseMeta?.introVideoUrl || '',
    descriptionHtml: courseMeta?.descriptionHtml || '',
    category: courseMeta?.category || 'Formation Professionnelle',
    difficultyLevel: courseMeta?.difficultyLevel || 'Tous niveaux',
    pricingType: courseMeta?.pricingType || 'one_time',
    priceXof: courseMeta?.priceXof ?? 15000,
    enableQa: courseMeta?.enableQa ?? true,
    enableNotebook: courseMeta?.enableNotebook ?? true,
    enableGamification: courseMeta?.enableGamification ?? true,
    xpPerLesson: courseMeta?.xpPerLesson ?? 50,
    xpPerQuiz: courseMeta?.xpPerQuiz ?? 120,
    certificateConfig: {
      enabled: courseMeta?.certificateConfig?.enabled ?? true,
      minCompletion: courseMeta?.certificateConfig?.minCompletion ?? 80,
      signatureName: courseMeta?.certificateConfig?.signatureName || '',
      organizationName: courseMeta?.certificateConfig?.organizationName || 'Nanasore Académie',
    },
  };

  const patchMeta = (partial: Partial<CourseBuilderV2Metadata>) => {
    onCourseMetaChange?.({ ...meta, ...partial });
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const allLessonsFlat = useMemo(() => {
    const list: Array<{ module: CourseModule; lesson: CourseLesson }> = [];
    modules.forEach((m) => (m.lessons || []).forEach((l) => list.push({ module: m, lesson: l })));
    return list;
  }, [modules]);

  const totalLessons = allLessonsFlat.length;
  const totalMinutes = allLessonsFlat.reduce((acc, item) => acc + (item.lesson.durationMinutes || 0), 0);

  const handleModuleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = modules.findIndex((m) => m.id === active.id);
    const newIdx = modules.findIndex((m) => m.id === over.id);
    if (oldIdx !== -1 && newIdx !== -1) {
      playValidationBeep();
      const reordered = arrayMove(modules, oldIdx, newIdx).map((m, i) => ({ ...m, order: i }));
      onReorderModules(reordered);
    }
  };

  const handleReorderLessonsInModule = (moduleId: string, newLessons: CourseLesson[]) => {
    const updated = modules.map((m) => (m.id === moduleId ? { ...m, lessons: newLessons } : m));
    onReorderModules(updated);
  };

  const openModuleConfig = (mod: CourseModule) => {
    setEditingModule(mod);
    setModuleDraft({ ...mod });
  };

  const saveModuleConfig = () => {
    if (!moduleDraft) return;
    playValidationBeep();
    if (onUpdateModule) {
      onUpdateModule(moduleDraft.id, moduleDraft);
    } else {
      onReorderModules(modules.map((m) => (m.id === moduleDraft.id ? moduleDraft : m)));
    }
    setEditingModule(null);
    setModuleDraft(null);
  };

  const openLessonEditor = (lesson: CourseLesson, mod: CourseModule) => {
    setEditingLessonCtx({ lesson, module: mod });
    setShowHtmlPreview(false);
    setLessonDraft({
      ...lesson,
      contentBlocks:
        lesson.contentBlocks && lesson.contentBlocks.length > 0
          ? lesson.contentBlocks
          : [
              {
                id: `blk_${Date.now()}`,
                type: 'rich',
                html: lesson.description || '',
              },
            ],
      videoChapters: lesson.videoChapters || [],
      attachments: lesson.attachments || [],
    });
  };

  const saveLessonEditor = () => {
    if (!lessonDraft || !editingLessonCtx) return;
    playValidationBeep();
    const cleanedBlocks = (lessonDraft.contentBlocks || []).filter((b) => b.html.trim().length > 0);
    const updatedLesson: CourseLesson = {
      ...lessonDraft,
      contentBlocks: cleanedBlocks,
      description:
        lessonDraft.description ||
        cleanedBlocks
          .map((b) => b.html.replace(/<[^>]+>/g, ' ').trim())
          .join(' ')
          .slice(0, 260),
    };
    if (onUpdateLesson) {
      onUpdateLesson(editingLessonCtx.module.id, updatedLesson.id, updatedLesson);
    } else {
      const next = modules.map((m) =>
        m.id === editingLessonCtx.module.id
          ? { ...m, lessons: m.lessons.map((l) => (l.id === updatedLesson.id ? updatedLesson : l)) }
          : m
      );
      onReorderModules(next);
    }
    setEditingLessonCtx(null);
    setLessonDraft(null);
  };

  const insertSnippetIntoBlock = (blockIdx: number, snippet: string) => {
    if (!lessonDraft) return;
    const blocks = [...(lessonDraft.contentBlocks || [])];
    if (!blocks[blockIdx]) return;
    blocks[blockIdx] = {
      ...blocks[blockIdx],
      html: (blocks[blockIdx].html ? blocks[blockIdx].html + '\n' : '') + snippet,
    };
    setLessonDraft({ ...lessonDraft, contentBlocks: blocks });
  };

  const activePreviewItem = useMemo(() => {
    if (previewLessonId) {
      const found = allLessonsFlat.find((x) => x.lesson.id === previewLessonId);
      if (found) return found;
    }
    return allLessonsFlat[0] || null;
  }, [allLessonsFlat, previewLessonId]);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* ==================================================================== */}
      {/* BARRE D'ÉTAPES COURSE BUILDER PRO V2 (3 ONGLETS + APERÇU ÉTUDIANT)   */}
      {/* ==================================================================== */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'INFOS', label: '1. Infos & Prix', icon: BookOpen },
            { id: 'CURRICULUM', label: `2. Curriculum (${modules.length}m • ${totalLessons}l)`, icon: Layers },
            { id: 'SETTINGS', label: '3. Engagement & Certificat', icon: Award },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeStep === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playTapBeep();
                  setActiveStep(tab.id as any);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#1D4ED8] text-white shadow-sm'
                    : 'bg-[#F8F9FA] text-slate-600 hover:text-[#0F172A] hover:bg-slate-100 border border-[#E2E8F0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[11px] font-bold">
            <Clock className="w-3.5 h-3.5" /> {totalMinutes} min
          </span>
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              if (allLessonsFlat[0]) setPreviewLessonId(allLessonsFlat[0].lesson.id);
              setShowStudentPreview(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Aperçu Étudiant</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* ÉTAPE 1 : INFOS & MERCHANDISING                                      */}
      {/* ==================================================================== */}
      {activeStep === 'INFOS' && (
        <div className="p-5 sm:p-6 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-5">
          <div>
            <h3 className="text-base font-black text-[#0F172A]">Identité, Vitrine & Tarification</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ces informations sont synchronisées lors de la publication sur la Vitrine, le Campus Privé et les Salons VIP.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0F172A]">Titre de la formation</label>
              <input
                type="text"
                value={courseTitle}
                onChange={(e) => onCourseTitleChange?.(e.target.value)}
                placeholder="Ex : Maîtrise Complète du Commerce Digital"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0F172A]">Catégorie</label>
              <input
                type="text"
                value={meta.category || ''}
                onChange={(e) => patchMeta({ category: e.target.value })}
                placeholder="Ex : Business, Design, Développement..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0F172A]">Niveau de difficulté</label>
              <select
                value={meta.difficultyLevel || 'Tous niveaux'}
                onChange={(e) => patchMeta({ difficultyLevel: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              >
                <option value="Débutant">Débutant</option>
                <option value="Intermédiaire">Intermédiaire</option>
                <option value="Avancé">Avancé</option>
                <option value="Tous niveaux">Tous niveaux</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0F172A]">Modèle tarifaire</label>
                <select
                  value={meta.pricingType || 'one_time'}
                  onChange={(e) => patchMeta({ pricingType: e.target.value as any })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                >
                  <option value="one_time">Paiement unique</option>
                  <option value="subscription">Abonnement</option>
                  <option value="free">Gratuit</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#0F172A]">Prix (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  value={meta.priceXof ?? 0}
                  onChange={(e) => patchMeta({ priceXof: Math.max(0, Number(e.target.value) || 0) })}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0F172A]">URL de l'image bannière</label>
              <input
                type="url"
                value={meta.bannerUrl || ''}
                onChange={(e) => patchMeta({ bannerUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0F172A]">URL vidéo de présentation (Teaser)</label>
              <input
                type="url"
                value={meta.introVideoUrl || ''}
                onChange={(e) => patchMeta({ introVideoUrl: e.target.value })}
                placeholder="https://youtube.com/... ou lien MP4/R2"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#0F172A]">Description complète du programme</label>
            <textarea
              rows={4}
              value={meta.descriptionHtml || ''}
              onChange={(e) => patchMeta({ descriptionHtml: e.target.value })}
              placeholder="Décrivez les objectifs pédagogiques, le public cible et les résultats attendus..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
            />
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* ÉTAPE 2 : CURRICULUM GLISSER-DÉPOSER PRO                             */}
      {/* ==================================================================== */}
      {activeStep === 'CURRICULUM' && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black text-[#0F172A] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1D4ED8]" />
                Architecture Curriculum Glisser-Déposer Pro
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Glissez les modules et leçons pour réordonner. Cliquez sur « Éditer » pour ajouter blocs H1–H5, shortcodes, chapitres vidéo, quiz ou devoirs TP.
              </p>
            </div>

            {onAddModule && (
              <div className="flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  value={newSectionName}
                  onChange={(e) => setNewSectionName(e.target.value)}
                  placeholder="Section (optionnel)"
                  className="w-36 sm:w-44 px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-xs text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    onAddModule(newSectionName.trim() || undefined);
                    setNewSectionName('');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" /> Nouveau Module
                </button>
              </div>
            )}
          </div>

          {modules.length === 0 ? (
            <div className="p-10 rounded-2xl bg-white border border-dashed border-slate-300 text-center space-y-3">
              <FolderOpen className="w-10 h-10 text-slate-400 mx-auto" />
              <div className="text-sm font-extrabold text-[#0F172A]">Votre programme est prêt à être construit</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Créez votre premier module ci-dessus ou utilisez l&apos;outil « AI Auto-Build » dans la sidebar pour générer toute la structure automatiquement.
              </p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleModuleDragEnd}
            >
              <SortableContext items={modules.map((m) => m.id)} strategy={verticalListSortingStrategy}>
                <div className="space-y-3.5">
                  {modules.map((mod, idx) => (
                    <SortableModuleCard
                      key={mod.id}
                      module={mod}
                      index={idx}
                      isExpanded={expandedModules[mod.id] !== false}
                      onToggleExpand={() =>
                        setExpandedModules((prev) => ({
                          ...prev,
                          [mod.id]: prev[mod.id] === false,
                        }))
                      }
                      onReorderLessons={handleReorderLessonsInModule}
                      onOpenModuleConfig={openModuleConfig}
                      onEditModuleDelivery={onEditModuleDelivery}
                      onAddLesson={onAddLessonToModule}
                      onOpenRichEditor={openLessonEditor}
                      onOpenNodeEditor={onEditLesson}
                      onDeleteLesson={onDeleteLesson}
                      onDeleteModule={onDeleteModule}
                      onOpenAttachments={onOpenAttachments}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* ÉTAPE 3 : ENGAGEMENT, XP & CERTIFICAT                                */}
      {/* ==================================================================== */}
      {activeStep === 'SETTINGS' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <h3 className="text-sm font-black text-[#0F172A]">Engagement & Gamification Étudiante</h3>
            </div>

            {[
              {
                key: 'enableQa' as const,
                icon: MessageSquare,
                title: 'Questions & Réponses (Q&A) par leçon',
                desc: 'Permet aux étudiants de poser des questions directement sous chaque leçon.',
              },
              {
                key: 'enableNotebook' as const,
                icon: NotebookPen,
                title: 'Carnet de Notes Horodaté',
                desc: 'Chaque étudiant peut enregistrer ses propres notes liées au timing vidéo.',
              },
              {
                key: 'enableGamification' as const,
                icon: Trophy,
                title: 'Points XP & Badges de progression',
                desc: 'Récompense automatiquement la validation des leçons et des quiz.',
              },
            ].map((item) => {
              const Icon = item.icon;
              const checked = Boolean(meta[item.key]);
              return (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] cursor-pointer"
                >
                  <div className="flex items-start gap-2.5">
                    <Icon className="w-4 h-4 text-[#1D4ED8] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-extrabold text-[#0F172A]">{item.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => patchMeta({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-[#1D4ED8] mt-0.5 shrink-0"
                  />
                </label>
              );
            })}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">XP par leçon terminée</label>
                <input
                  type="number"
                  min={0}
                  value={meta.xpPerLesson ?? 50}
                  onChange={(e) => patchMeta({ xpPerLesson: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">XP par quiz réussi</label>
                <input
                  type="number"
                  min={0}
                  value={meta.xpPerQuiz ?? 120}
                  onChange={(e) => patchMeta({ xpPerQuiz: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A]"
                />
              </div>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#1D4ED8]" />
              <h3 className="text-sm font-black text-[#0F172A]">Certificat Vérifiable de Fin de Formation</h3>
            </div>

            <label className="flex items-center justify-between p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 cursor-pointer">
              <div>
                <div className="text-xs font-extrabold text-[#0F172A]">Délivrer un certificat officiel</div>
                <div className="text-[11px] text-slate-600">Génère un code unique vérifiable dans le Campus Privé.</div>
              </div>
              <input
                type="checkbox"
                checked={Boolean(meta.certificateConfig?.enabled)}
                onChange={(e) =>
                  patchMeta({
                    certificateConfig: { ...meta.certificateConfig, enabled: e.target.checked },
                  })
                }
                className="w-4 h-4 accent-[#1D4ED8]"
              />
            </label>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">Progression minimale requise (%)</label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={meta.certificateConfig?.minCompletion ?? 80}
                  onChange={(e) =>
                    patchMeta({
                      certificateConfig: {
                        ...meta.certificateConfig,
                        minCompletion: Math.min(100, Math.max(10, Number(e.target.value) || 80)),
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">Nom du formateur signataire</label>
                <input
                  type="text"
                  value={meta.certificateConfig?.signatureName || ''}
                  onChange={(e) =>
                    patchMeta({
                      certificateConfig: { ...meta.certificateConfig, signatureName: e.target.value },
                    })
                  }
                  placeholder="Ex : Direction Pédagogique"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">Nom de l'académie / organisation</label>
                <input
                  type="text"
                  value={meta.certificateConfig?.organizationName || ''}
                  onChange={(e) =>
                    patchMeta({
                      certificateConfig: { ...meta.certificateConfig, organizationName: e.target.value },
                    })
                  }
                  placeholder="Ex : Académie Nanasore"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE : CONFIGURATION MODULE & PRÉREQUIS                            */}
      {/* ==================================================================== */}
      {editingModule && moduleDraft && (
        <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#F8F9FA] border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#1D4ED8]" />
                <h4 className="text-sm font-black text-[#0F172A]">Options & Prérequis du Module</h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingModule(null);
                  setModuleDraft(null);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">Titre du module</label>
                <input
                  type="text"
                  value={moduleDraft.title}
                  onChange={(e) => setModuleDraft({ ...moduleDraft, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#0F172A]">Section / Chapitre parent (optionnel)</label>
                <input
                  type="text"
                  value={moduleDraft.sectionTitle || ''}
                  onChange={(e) => setModuleDraft({ ...moduleDraft, sectionTitle: e.target.value })}
                  placeholder="Ex : Phase 1 — Fondations"
                  className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0F172A]">Délai Drip (jours après inscription)</label>
                  <input
                    type="number"
                    min={0}
                    value={moduleDraft.dripSettings?.unlockDays ?? 0}
                    onChange={(e) => {
                      const days = Math.max(0, Number(e.target.value) || 0);
                      setModuleDraft({
                        ...moduleDraft,
                        dripSettings: {
                          enabled: days > 0,
                          type: 'DAYS_AFTER_ENROLLMENT',
                          unlockDays: days,
                        },
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A]"
                  />
                </div>
                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] self-end cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(moduleDraft.strictLinearProgression)}
                    onChange={(e) =>
                      setModuleDraft({ ...moduleDraft, strictLinearProgression: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#1D4ED8]"
                  />
                  <span className="text-xs font-bold text-[#0F172A]">Linéaire strict</span>
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200 space-y-3">
                <div className="text-xs font-extrabold text-[#1D4ED8] flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5" /> Liaison de Prérequis (Déblocage conditionnel)
                </div>
                <select
                  value={moduleDraft.prerequisiteType || 'none'}
                  onChange={(e) =>
                    setModuleDraft({ ...moduleDraft, prerequisiteType: e.target.value as any })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs font-bold text-[#0F172A]"
                >
                  <option value="none">Aucun prérequis (accès libre)</option>
                  <option value="quiz">Réussir un Quiz spécifique</option>
                  <option value="lesson">Terminer une Leçon spécifique</option>
                  <option value="module">Terminer un Module précédent</option>
                </select>

                {moduleDraft.prerequisiteType && moduleDraft.prerequisiteType !== 'none' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <select
                      value={moduleDraft.prerequisiteId || ''}
                      onChange={(e) =>
                        setModuleDraft({ ...moduleDraft, prerequisiteId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs text-[#0F172A]"
                    >
                      <option value="">-- Choisir l&apos;élément --</option>
                      {moduleDraft.prerequisiteType === 'module'
                        ? modules
                            .filter((m) => m.id !== moduleDraft.id)
                            .map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.title}
                              </option>
                            ))
                        : allLessonsFlat
                            .filter((x) =>
                              moduleDraft.prerequisiteType === 'quiz'
                                ? x.lesson.type === 'QUIZ' || Boolean(x.lesson.quiz)
                                : true
                            )
                            .map((x) => (
                              <option key={x.lesson.id} value={x.lesson.id}>
                                {x.lesson.title}
                              </option>
                            ))}
                    </select>

                    {moduleDraft.prerequisiteType === 'quiz' && (
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={moduleDraft.prerequisiteMinScore ?? 70}
                        onChange={(e) =>
                          setModuleDraft({
                            ...moduleDraft,
                            prerequisiteMinScore: Number(e.target.value) || 70,
                          })
                        }
                        placeholder="Score min (%)"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-xs font-bold text-[#0F172A]"
                      />
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-[#E2E8F0] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingModule(null);
                  setModuleDraft(null);
                }}
                className="px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-slate-600 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={saveModuleConfig}
                className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Enregistrer le module
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE : ÉDITEUR COMPLET (LIVE LANDING / DEVOIR RICHE / LEÇON / QUIZ)*/}
      {/* ==================================================================== */}
      {editingLessonCtx && lessonDraft && (() => {
        const isLiveLesson =
          lessonDraft.type === 'LIVE' ||
          Boolean(lessonDraft.liveBlockData) ||
          Boolean(lessonDraft.liveSessionConfig) ||
          lessonDraft.id.includes('live');
        const isAssignmentLesson =
          lessonDraft.type === 'ASSIGNMENT' ||
          Boolean(lessonDraft.assignmentBlockData) ||
          Boolean(lessonDraft.assignment);

        if (isLiveLesson) {
          return (
            <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5">
              <div className="w-full max-w-6xl max-h-[94vh] rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden">
                <div className="px-5 py-3.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5">
                    <Radio className="w-4 h-4 text-rose-600" />
                    <div>
                      <h4 className="text-sm font-black text-[#0F172A]">
                        Constructeur Landing Page Live — {editingLessonCtx.module.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {livePreviewDraft ? 'Aperçu élève en direct' : 'Configuration complète, thèmes, animations & créneaux'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {livePreviewDraft && (
                      <button
                        type="button"
                        onClick={() => setLivePreviewDraft(null)}
                        className="px-3 py-1.5 rounded-xl bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-bold cursor-pointer"
                      >
                        Retour à l&apos;éditeur
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setLivePreviewDraft(null);
                        setEditingLessonCtx(null);
                        setLessonDraft(null);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 sm:p-5">
                  {livePreviewDraft ? (
                    <LiveEventLandingBlock
                      data={livePreviewDraft}
                      onJoin={() => {
                        const targetUrl =
                          livePreviewDraft.status === 'replay'
                            ? livePreviewDraft.replayUrl
                            : livePreviewDraft.joinUrl;
                        if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
                      }}
                    />
                  ) : (
                    <LiveEventEditorForm
                      initialData={
                        lessonDraft.liveBlockData || {
                          id: lessonDraft.id,
                          title: lessonDraft.title,
                          durationMinutes: lessonDraft.durationMinutes || 60,
                        }
                      }
                      onPreview={(previewData) => setLivePreviewDraft(previewData)}
                      onSave={async (savedLiveData) => {
                        playValidationBeep();
                        const remoteId = courseId
                          ? await syncCourseLiveBlockToSupabase({
                              tenantId,
                              courseId,
                              lessonId: lessonDraft.id,
                              data: savedLiveData,
                            })
                          : null;
                        const finalLiveId = remoteId || savedLiveData.id || lessonDraft.id;
                        const resolvedJoinUrl =
                          savedLiveData.joinUrl ||
                          (savedLiveData.channel === 'jitsi'
                            ? `https://meet.jit.si/nana-${encodeURIComponent(finalLiveId)}`
                            : `/live/${encodeURIComponent(finalLiveId)}`);
                        const finalLiveData: LiveBlockData = {
                          ...savedLiveData,
                          id: finalLiveId,
                          joinUrl: resolvedJoinUrl,
                        };
                        const patch: Partial<CourseLesson> = {
                          title: finalLiveData.title || lessonDraft.title,
                          type: 'LIVE',
                          durationMinutes: finalLiveData.durationMinutes || lessonDraft.durationMinutes || 60,
                          liveBlockData: finalLiveData,
                          liveSessionConfig: {
                            provider:
                              finalLiveData.channel === 'jitsi'
                                ? 'JITSI'
                                : finalLiveData.channel === 'zoom'
                                ? 'ZOOM'
                                : finalLiveData.channel === 'google_meet'
                                ? 'GOOGLE_MEET'
                                : 'DAILY',
                            meetingUrl: resolvedJoinUrl,
                            jitsiRoomName: `nana-${finalLiveId}`,
                            scheduledAt: finalLiveData.startDateIso,
                            durationMinutes: finalLiveData.durationMinutes || 60,
                            title: finalLiveData.title || lessonDraft.title,
                          } as any,
                        };
                        if (onUpdateLesson) {
                          onUpdateLesson(editingLessonCtx.module.id, lessonDraft.id, patch);
                        } else {
                          onReorderModules(
                            modules.map((m) =>
                              m.id === editingLessonCtx.module.id
                                ? {
                                    ...m,
                                    lessons: m.lessons.map((l) =>
                                      l.id === lessonDraft.id ? { ...l, ...patch } : l
                                    ),
                                  }
                                : m
                            )
                          );
                        }
                        setLivePreviewDraft(null);
                        setEditingLessonCtx(null);
                        setLessonDraft(null);
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        }

        if (isAssignmentLesson) {
          return (
            <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5">
              <div className="w-full max-w-6xl max-h-[94vh] rounded-2xl bg-[#F7F8FC] border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden">
                <div className="px-5 py-3.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2.5">
                    <ClipboardCheck className="w-4 h-4 text-emerald-600" />
                    <div>
                      <h4 className="text-sm font-black text-[#0F172A]">
                        Constructeur de Devoir Riche — {editingLessonCtx.module.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {assignmentPreviewDraft ? 'Aperçu vue élève & soumission' : 'Consignes riches, médias, slides, barème & design'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {assignmentPreviewDraft && (
                      <button
                        type="button"
                        onClick={() => setAssignmentPreviewDraft(null)}
                        className="px-3 py-1.5 rounded-xl bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-bold cursor-pointer"
                      >
                        Retour à l&apos;éditeur
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setAssignmentPreviewDraft(null);
                        setEditingLessonCtx(null);
                        setLessonDraft(null);
                      }}
                      className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 sm:p-5">
                  {assignmentPreviewDraft ? (
                    <AssignmentStudentView
                      data={assignmentPreviewDraft}
                      onSubmitWork={() => {}}
                    />
                  ) : (
                    <AssignmentEditorForm
                      initialData={
                        lessonDraft.assignmentBlockData || {
                          id: lessonDraft.assignment?.id || lessonDraft.id,
                          title: lessonDraft.title,
                          maxScore: lessonDraft.assignment?.maxScore ?? 20,
                          instructionsHtml: lessonDraft.assignment?.instructions || '',
                        }
                      }
                      onPreview={(previewData) => setAssignmentPreviewDraft(previewData)}
                      onSave={async (savedAsgData) => {
                        playValidationBeep();
                        const remoteId = courseId
                          ? await syncCourseAssignmentBlockToSupabase({
                              tenantId,
                              courseId,
                              lessonId: lessonDraft.id,
                              data: savedAsgData,
                            })
                          : null;
                        const finalAsgData: AssignmentBlockData = remoteId
                          ? { ...savedAsgData, id: remoteId }
                          : savedAsgData;
                        const patch: Partial<CourseLesson> = {
                          title: finalAsgData.title || lessonDraft.title,
                          type: 'ASSIGNMENT',
                          assignmentBlockData: finalAsgData,
                          assignment: {
                            id: finalAsgData.id,
                            title: finalAsgData.title,
                            instructions: finalAsgData.instructionsHtml.replace(/<[^>]+>/g, ' ').trim(),
                            maxScore: finalAsgData.maxScore,
                            allowFileUpload: finalAsgData.submissionMode !== 'text_only',
                          },
                        };
                        if (onUpdateLesson) {
                          onUpdateLesson(editingLessonCtx.module.id, lessonDraft.id, patch);
                        } else {
                          onReorderModules(
                            modules.map((m) =>
                              m.id === editingLessonCtx.module.id
                                ? {
                                    ...m,
                                    lessons: m.lessons.map((l) =>
                                      l.id === lessonDraft.id ? { ...l, ...patch } : l
                                    ),
                                  }
                                : m
                            )
                          );
                        }
                        setAssignmentPreviewDraft(null);
                        setEditingLessonCtx(null);
                        setLessonDraft(null);
                      }}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        }

        return (
        <div className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 bg-[#F8F9FA] border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <div>
                <h4 className="text-sm font-black text-[#0F172A]">
                  {lessonDraft.type === 'QUIZ' || lessonDraft.quiz
                    ? 'Éditeur Quiz Pro'
                    : 'Éditeur de Leçon Riche (Vidéo, Blocs H1–H5 & Shortcodes)'}
                </h4>
                <p className="text-[11px] text-slate-500">Module : {editingLessonCtx.module.title}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingLessonCtx(null);
                  setLessonDraft(null);
                }}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {/* Champs communs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs font-bold text-[#0F172A]">Titre</label>
                  <input
                    type="text"
                    value={lessonDraft.title}
                    onChange={(e) => setLessonDraft({ ...lessonDraft, title: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#0F172A]">Durée estimée (min)</label>
                  <input
                    type="number"
                    min={1}
                    value={lessonDraft.durationMinutes || 10}
                    onChange={(e) =>
                      setLessonDraft({ ...lessonDraft, durationMinutes: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A]"
                  />
                </div>
              </div>

              {/* CAS 1 : ÉDITEUR QUIZ PRO */}
              {lessonDraft.type === 'QUIZ' || lessonDraft.quiz ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                    <div className="flex items-center gap-3">
                      <label className="text-xs font-extrabold text-amber-900">Seuil de réussite (%) :</label>
                      <input
                        type="number"
                        min={10}
                        max={100}
                        value={lessonDraft.quiz?.passingScorePercentage ?? 70}
                        onChange={(e) =>
                          setLessonDraft({
                            ...lessonDraft,
                            quiz: {
                              id: lessonDraft.quiz?.id || `quiz_${Date.now()}`,
                              title: lessonDraft.title,
                              passingScorePercentage: Math.min(100, Math.max(10, Number(e.target.value) || 70)),
                              questions: lessonDraft.quiz?.questions || [],
                            },
                          })
                        }
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-black text-[#0F172A]"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const existing = lessonDraft.quiz?.questions || [];
                        const newQ: QuizQuestion = {
                          id: `q_${Date.now()}`,
                          question: 'Nouvelle question ?',
                          options: ['Option A', 'Option B', 'Option C', 'Option D'],
                          correctOptionIndex: 0,
                          explanation: '',
                        };
                        setLessonDraft({
                          ...lessonDraft,
                          quiz: {
                            id: lessonDraft.quiz?.id || `quiz_${Date.now()}`,
                            title: lessonDraft.title,
                            passingScorePercentage: lessonDraft.quiz?.passingScorePercentage ?? 70,
                            questions: [...existing, newQ],
                          },
                        });
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter une question
                    </button>
                  </div>

                  {(lessonDraft.quiz?.questions || []).map((q, qIdx) => (
                    <div key={q.id} className="p-4 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-[#1D4ED8]">Question {qIdx + 1}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const nextQs = (lessonDraft.quiz?.questions || []).filter((_, i) => i !== qIdx);
                            setLessonDraft({
                              ...lessonDraft,
                              quiz: { ...lessonDraft.quiz!, questions: nextQs },
                            });
                          }}
                          className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                      <input
                        type="text"
                        value={q.question}
                        onChange={(e) => {
                          const nextQs = [...(lessonDraft.quiz?.questions || [])];
                          nextQs[qIdx] = { ...q, question: e.target.value };
                          setLessonDraft({ ...lessonDraft, quiz: { ...lessonDraft.quiz!, questions: nextQs } });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A]"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct_${q.id}`}
                              checked={q.correctOptionIndex === oIdx}
                              onChange={() => {
                                const nextQs = [...(lessonDraft.quiz?.questions || [])];
                                nextQs[qIdx] = { ...q, correctOptionIndex: oIdx };
                                setLessonDraft({ ...lessonDraft, quiz: { ...lessonDraft.quiz!, questions: nextQs } });
                              }}
                              className="accent-emerald-600"
                            />
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const nextOpts = [...q.options];
                                nextOpts[oIdx] = e.target.value;
                                const nextQs = [...(lessonDraft.quiz?.questions || [])];
                                nextQs[qIdx] = { ...q, options: nextOpts };
                                setLessonDraft({ ...lessonDraft, quiz: { ...lessonDraft.quiz!, questions: nextQs } });
                              }}
                              className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#0F172A]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : lessonDraft.type === 'ASSIGNMENT' || lessonDraft.assignment ? (
                /* CAS 2 : ÉDITEUR DEVOIR TP */
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-[#0F172A]">Consignes détaillées du Devoir TP</label>
                    <textarea
                      rows={5}
                      value={lessonDraft.assignment?.instructions || ''}
                      onChange={(e) =>
                        setLessonDraft({
                          ...lessonDraft,
                          assignment: {
                            id: lessonDraft.assignment?.id || `asg_${Date.now()}`,
                            title: lessonDraft.title,
                            instructions: e.target.value,
                            maxScore: lessonDraft.assignment?.maxScore ?? 100,
                            allowFileUpload: lessonDraft.assignment?.allowFileUpload ?? true,
                          },
                        })
                      }
                      placeholder="Décrivez précisément le livrable attendu (lien, PDF, démonstration pratique)..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm text-[#0F172A]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#0F172A]">Barème maximum (points)</label>
                      <input
                        type="number"
                        min={10}
                        value={lessonDraft.assignment?.maxScore ?? 100}
                        onChange={(e) =>
                          setLessonDraft({
                            ...lessonDraft,
                            assignment: {
                              id: lessonDraft.assignment?.id || `asg_${Date.now()}`,
                              title: lessonDraft.title,
                              instructions: lessonDraft.assignment?.instructions || '',
                              maxScore: Number(e.target.value) || 100,
                              allowFileUpload: lessonDraft.assignment?.allowFileUpload ?? true,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] text-sm font-bold text-[#0F172A]"
                      />
                    </div>
                    <label className="flex items-center gap-2 p-3 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0] self-end cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lessonDraft.assignment?.allowFileUpload !== false}
                        onChange={(e) =>
                          setLessonDraft({
                            ...lessonDraft,
                            assignment: {
                              id: lessonDraft.assignment?.id || `asg_${Date.now()}`,
                              title: lessonDraft.title,
                              instructions: lessonDraft.assignment?.instructions || '',
                              maxScore: lessonDraft.assignment?.maxScore ?? 100,
                              allowFileUpload: e.target.checked,
                            },
                          })
                        }
                        className="w-4 h-4 accent-[#1D4ED8]"
                      />
                      <span className="text-xs font-bold text-[#0F172A]">Autoriser dépôt de fichier / lien</span>
                    </label>
                  </div>
                </div>
              ) : (
                /* CAS 3 : ÉDITEUR DE LEÇON RICHE (VIDÉO + BLOCS H1-H5/SHORTCODES + CHAPITRES + PDF) */
                <div className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#F8F9FA] border border-[#E2E8F0]">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-[#0F172A]">Source Vidéo</label>
                      <select
                        value={lessonDraft.videoProvider || 'youtube'}
                        onChange={(e) => setLessonDraft({ ...lessonDraft, videoProvider: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A]"
                      >
                        <option value="youtube">YouTube (Furtif)</option>
                        <option value="s3_cloudfront">Cloud R2 / S3 MP4</option>
                        <option value="vimeo">Vimeo</option>
                        <option value="direct">Lien Vidéo Direct</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-xs font-bold text-[#0F172A]">URL Vidéo</label>
                      <input
                        type="text"
                        value={lessonDraft.videoUrl || lessonDraft.youtubeUrl || ''}
                        onChange={(e) =>
                          setLessonDraft({
                            ...lessonDraft,
                            videoUrl: e.target.value,
                            youtubeUrl: e.target.value.includes('youtu') ? e.target.value : lessonDraft.youtubeUrl,
                          })
                        }
                        placeholder="https://www.youtube.com/watch?v=... ou clé MP4 Cloud R2"
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs text-[#0F172A]"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(lessonDraft.isFreePreview)}
                        onChange={(e) => setLessonDraft({ ...lessonDraft, isFreePreview: e.target.checked })}
                        className="w-4 h-4 accent-[#1D4ED8]"
                      />
                      Aperçu gratuit
                    </label>
                    <label className="flex items-center gap-2 text-xs font-bold text-[#0F172A] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={lessonDraft.hideBranding !== false}
                        onChange={(e) => setLessonDraft({ ...lessonDraft, hideBranding: e.target.checked })}
                        className="w-4 h-4 accent-[#1D4ED8]"
                      />
                      Mode Furtif (sans logo YouTube)
                    </label>
                  </div>

                  {/* Éditeur de Blocs Riches Empilables à l'infini + Points (1, A, a, ★) + Shortcodes */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <label className="text-xs font-black text-[#0F172A] flex items-center gap-1.5">
                        <Code2 className="w-4 h-4 text-[#1D4ED8]" /> Blocs de Contenu Empilables ({(lessonDraft.contentBlocks || []).length}) — H1–H5, Points (1, A, a, ★) & Shortcodes
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const next = [
                              ...(lessonDraft.contentBlocks || []),
                              { id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, type: 'rich', html: '' },
                            ];
                            setLessonDraft({ ...lessonDraft, contentBlocks: next });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3 h-3" /> Empiler un bloc
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowHtmlPreview((v) => !v)}
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[11px] font-bold cursor-pointer"
                        >
                          {showHtmlPreview ? 'Retour Édition' : 'Aperçu Rendu'}
                        </button>
                      </div>
                    </div>

                    {(lessonDraft.contentBlocks || []).map((blk, bIdx) => (
                      <div key={blk.id} className="rounded-xl border border-[#E2E8F0] bg-white overflow-hidden">
                        <div className="px-3 py-2 bg-[#F8F9FA] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[10px] font-black">
                              Bloc #{bIdx + 1}
                            </span>
                            {[
                              { label: 'H1', snip: '<h1>Titre principal</h1>' },
                              { label: 'H2', snip: '<h2>Sous-titre</h2>' },
                              { label: 'H3', snip: '<h3>Point clé</h3>' },
                              { label: 'H5', snip: '<h5>Note discrète</h5>' },
                              { label: '1. 2. 3.', snip: '<ol style="list-style-type: decimal; padding-left: 1.5rem;">\n  <li>Point 1</li>\n  <li>Point 2</li>\n  <li>Point 3</li>\n</ol>' },
                              { label: 'A. B. C.', snip: '<ol style="list-style-type: upper-alpha; padding-left: 1.5rem;">\n  <li>Point A</li>\n  <li>Point B</li>\n  <li>Point C</li>\n</ol>' },
                              { label: 'a. b. c.', snip: '<ol style="list-style-type: lower-alpha; padding-left: 1.5rem;">\n  <li>Petit a</li>\n  <li>Petit b</li>\n  <li>Petit c</li>\n</ol>' },
                              { label: '★ Étoiles *', snip: '<ul data-list="stars">\n  <li>Point étoile 1</li>\n  <li>Point étoile 2</li>\n</ul>' },
                              { label: '↳ Plan imbriqué', snip: '<ol style="list-style-type: decimal; padding-left: 1.5rem;">\n  <li>Grand point 1\n    <ol style="list-style-type: upper-alpha; padding-left: 1.5rem;">\n      <li>Sous-point A\n        <ol style="list-style-type: lower-alpha; padding-left: 1.5rem;">\n          <li>Détail a</li>\n          <li>Détail b</li>\n        </ol>\n      </li>\n    </ol>\n  </li>\n</ol>' },
                              { label: '💡 Alerte Or', snip: '[alerte_or titre="Astuce Terrain"]Votre conseil clé ici.[/alerte_or]' },
                              { label: '💬 WhatsApp', snip: '[cta_whatsapp tel="22670000000" texte="Poser une question sur WhatsApp"]' },
                              { label: '📄 PDF', snip: '[telecharger_pdf titre="Guide PDF" fichier="https://..."]' },
                              { label: '⏱ Saut Vidéo', snip: '[video_saut temps="02:30" label="Voir la démonstration"]' },
                              { label: '🏆 Badge XP', snip: '[badge_xp points="50" label="Notion maîtrisée"]' },
                            ].map((btn) => (
                              <button
                                key={btn.label}
                                type="button"
                                onClick={() => insertSnippetIntoBlock(bIdx, btn.snip)}
                                className="px-2 py-1 rounded-md bg-white hover:bg-blue-50 text-[#0F172A] hover:text-[#1D4ED8] border border-[#E2E8F0] text-[10.5px] font-bold transition cursor-pointer"
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                          {(lessonDraft.contentBlocks || []).length > 1 && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={bIdx === 0}
                                onClick={() => {
                                  const next = [...(lessonDraft.contentBlocks || [])];
                                  [next[bIdx - 1], next[bIdx]] = [next[bIdx], next[bIdx - 1]];
                                  setLessonDraft({ ...lessonDraft, contentBlocks: next });
                                }}
                                className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-slate-600 disabled:opacity-30 cursor-pointer"
                                title="Monter ce bloc"
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                disabled={bIdx === (lessonDraft.contentBlocks || []).length - 1}
                                onClick={() => {
                                  const next = [...(lessonDraft.contentBlocks || [])];
                                  [next[bIdx + 1], next[bIdx]] = [next[bIdx], next[bIdx + 1]];
                                  setLessonDraft({ ...lessonDraft, contentBlocks: next });
                                }}
                                className="px-1.5 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-slate-600 disabled:opacity-30 cursor-pointer"
                                title="Descendre ce bloc"
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (lessonDraft.contentBlocks || []).filter((_, i) => i !== bIdx);
                                  setLessonDraft({ ...lessonDraft, contentBlocks: next });
                                }}
                                className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                title="Supprimer ce bloc"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {showHtmlPreview ? (
                          <div
                            className="p-4 prose prose-sm max-w-none text-slate-800"
                            dangerouslySetInnerHTML={{ __html: renderRichCourseHtml(blk.html) }}
                          />
                        ) : (
                          <textarea
                            rows={6}
                            value={blk.html}
                            onChange={(e) => {
                              const next = [...(lessonDraft.contentBlocks || [])];
                              next[bIdx] = { ...blk, html: e.target.value };
                              setLessonDraft({ ...lessonDraft, contentBlocks: next });
                            }}
                            placeholder="Saisissez votre texte, ou cliquez sur 1. 2. 3., A. B. C., a. b. c., ★ Étoiles, Plan imbriqué ou + Empiler un bloc..."
                            className="w-full p-3.5 text-xs font-mono text-[#0F172A] focus:outline-none"
                          />
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Chapitres Vidéo Horodatés */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-[#0F172A]">Chapitres Vidéo Horodatés</label>
                      <button
                        type="button"
                        onClick={() => {
                          const next: CourseVideoChapter[] = [
                            ...(lessonDraft.videoChapters || []),
                            { id: `ch_${Date.now()}`, time: '00:00', title: 'Nouveau chapitre' },
                          ];
                          setLessonDraft({ ...lessonDraft, videoChapters: next });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-blue-50 text-[#1D4ED8] border border-blue-200 text-[11px] font-bold cursor-pointer"
                      >
                        + Chapitre
                      </button>
                    </div>
                    {(lessonDraft.videoChapters || []).map((ch, cIdx) => (
                      <div key={ch.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={ch.time}
                          onChange={(e) => {
                            const next = [...(lessonDraft.videoChapters || [])];
                            next[cIdx] = { ...ch, time: e.target.value };
                            setLessonDraft({ ...lessonDraft, videoChapters: next });
                          }}
                          placeholder="03:20"
                          className="w-24 px-2.5 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E2E8F0] text-xs font-mono font-bold text-[#0F172A]"
                        />
                        <input
                          type="text"
                          value={ch.title}
                          onChange={(e) => {
                            const next = [...(lessonDraft.videoChapters || [])];
                            next[cIdx] = { ...ch, title: e.target.value };
                            setLessonDraft({ ...lessonDraft, videoChapters: next });
                          }}
                          placeholder="Titre du chapitre"
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F8F9FA] border border-[#E2E8F0] text-xs text-[#0F172A]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (lessonDraft.videoChapters || []).filter((_, i) => i !== cIdx);
                            setLessonDraft({ ...lessonDraft, videoChapters: next });
                          }}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-[#F8F9FA] border-t border-[#E2E8F0] flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingLessonCtx(null);
                  setLessonDraft(null);
                }}
                className="px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-bold text-slate-600 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={saveLessonEditor}
                className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Enregistrer la leçon
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ==================================================================== */}
      {/* MODALE : APERÇU ÉTUDIANT EN DIRECT (SANS MOCK, VRAIES DONNÉES)       */}
      {/* ==================================================================== */}
      {showStudentPreview && (
        <div className="fixed inset-0 z-[135] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-5xl h-[88vh] rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-white border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#1D4ED8]" />
                <span className="text-sm font-black text-[#0F172A]">
                  Aperçu Campus Privé — {courseTitle || 'Votre formation'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowStudentPreview(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F172A] cursor-pointer"
              >
                Fermer l&apos;aperçu
              </button>
            </div>

            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
              {/* Sidebar syllabus aperçu */}
              <div className="w-full md:w-72 bg-white border-b md:border-b-0 md:border-r border-[#E2E8F0] overflow-y-auto p-3 space-y-3 shrink-0">
                {modules.map((m, idx) => (
                  <div key={m.id} className="space-y-1">
                    <div className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Module {idx + 1} • {m.title}
                    </div>
                    {m.lessons.map((l) => {
                      const active = activePreviewItem?.lesson.id === l.id;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setPreviewLessonId(l.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
                            active
                              ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{l.title}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Zone contenu aperçu */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {!activePreviewItem ? (
                  <div className="text-center text-xs text-slate-500 py-16">
                    Ajoutez au moins une leçon pour prévisualiser le rendu étudiant.
                  </div>
                ) : (
                  <>
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[#1D4ED8]">
                        {activePreviewItem.module.title}
                      </span>
                      <h3 className="text-xl font-black text-[#0F172A]">
                        {activePreviewItem.lesson.title}
                      </h3>
                    </div>

                    {activePreviewItem.lesson.videoChapters &&
                      activePreviewItem.lesson.videoChapters.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {activePreviewItem.lesson.videoChapters.map((ch) => (
                            <span
                              key={ch.id}
                              className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F172A]"
                            >
                              <span className="text-[#1D4ED8] font-mono mr-1.5">{ch.time}</span>
                              {ch.title}
                            </span>
                          ))}
                        </div>
                      )}

                    {activePreviewItem.lesson.contentBlocks &&
                      activePreviewItem.lesson.contentBlocks.length > 0 && (
                        <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
                          {activePreviewItem.lesson.contentBlocks.map((blk) => (
                            <div
                              key={blk.id}
                              className="prose prose-sm max-w-none text-slate-800"
                              dangerouslySetInnerHTML={{ __html: renderRichCourseHtml(blk.html) }}
                            />
                          ))}
                        </div>
                      )}

                    {activePreviewItem.lesson.liveBlockData && (
                      <LiveEventLandingBlock
                        data={activePreviewItem.lesson.liveBlockData}
                        onJoin={() => {
                          const live = activePreviewItem.lesson.liveBlockData!;
                          const targetUrl = live.status === 'replay' ? live.replayUrl : live.joinUrl;
                          if (targetUrl) window.open(targetUrl, '_blank', 'noopener,noreferrer');
                        }}
                      />
                    )}

                    {activePreviewItem.lesson.assignmentBlockData ? (
                      <AssignmentStudentView
                        data={activePreviewItem.lesson.assignmentBlockData}
                        onSubmitWork={() => {}}
                      />
                    ) : activePreviewItem.lesson.assignment && (
                      <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                        <div className="text-xs font-black text-emerald-800 uppercase">
                          Devoir Pratique • {activePreviewItem.lesson.assignment.maxScore ?? 100} points
                        </div>
                        <p className="text-sm text-slate-700 whitespace-pre-line">
                          {activePreviewItem.lesson.assignment.instructions || 'Consignes à compléter.'}
                        </p>
                      </div>
                    )}

                    {activePreviewItem.lesson.quiz && (
                      <div className="p-5 rounded-2xl bg-white border border-[#E2E8F0] space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black text-[#0F172A]">
                            Quiz : {activePreviewItem.lesson.quiz.title}
                          </span>
                          <span className="text-xs font-bold text-amber-700">
                            Seuil : {activePreviewItem.lesson.quiz.passingScorePercentage}%
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {activePreviewItem.lesson.quiz.questions.length} question(s) configurée(s).
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

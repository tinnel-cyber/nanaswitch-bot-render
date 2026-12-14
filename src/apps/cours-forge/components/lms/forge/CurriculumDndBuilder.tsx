import React, { useState, useCallback } from 'react';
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
  Calendar
} from 'lucide-react';
import { CourseModule, CourseLesson } from '../../../../../types';
import { playTapBeep, playValidationBeep } from '../../../../../utils/audio';

// ============================================================================
// COMPOSANT ITEM LEÇON SORTABLE
// ============================================================================
interface SortableLessonItemProps {
  lesson: CourseLesson;
  module: CourseModule;
  onEditLesson?: (lesson: CourseLesson, module: CourseModule) => void;
  onDeleteLesson?: (lessonId: string, moduleId: string) => void;
  onOpenAttachments?: (lesson: CourseLesson) => void;
}

const SortableLessonItem: React.FC<SortableLessonItemProps> = ({
  lesson,
  module,
  onEditLesson,
  onDeleteLesson,
  onOpenAttachments,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: lesson.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : 1,
    opacity: isDragging ? 0.6 : 1,
  };

  const isQuiz = !!lesson.quiz;
  const isLive = !!lesson.liveSessionConfig || lesson.id.includes('live');
  const hasAttachments = lesson.attachments && lesson.attachments.length > 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`p-3 rounded-2xl bg-white border transition-all flex items-center justify-between gap-3 group ${
        isDragging 
          ? 'border-[#1D4ED8] shadow-lg ring-2 ring-[#1D4ED8]/20 bg-blue-50/40' 
          : 'border-[#E2E8F0] hover:border-blue-200 shadow-[0_1px_2px_rgba(0,0,0,0.02)]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Poignée de Drag & Drop */}
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="p-1 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 cursor-grab active:cursor-grabbing shrink-0"
          title="Glisser pour réordonner"
        >
          <GripVertical className="w-4 h-4" />
        </button>

        {/* Icône du type */}
        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border ${
          isQuiz 
            ? 'bg-amber-50 text-amber-600 border-amber-200' 
            : isLive
            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
            : 'bg-blue-50 text-[#1D4ED8] border-blue-200'
        }`}>
          {isQuiz ? <HelpCircle className="w-4 h-4" /> : isLive ? <Radio className="w-4 h-4 animate-pulse" /> : <Video className="w-4 h-4" />}
        </div>

        {/* Titre & métadonnées */}
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2">
            <h5 className="text-xs font-bold text-[#0F172A] truncate max-w-sm">
              {lesson.title}
            </h5>
            {isLive && (
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${
                lesson.liveSessionConfig?.provider === 'ZOOM' 
                  ? 'bg-blue-50 text-[#1D4ED8] border-blue-200'
                  : lesson.liveSessionConfig?.provider === 'JITSI'
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : lesson.liveSessionConfig?.provider === 'GOOGLE_MEET'
                  ? 'bg-teal-50 text-teal-700 border-teal-200'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}>
                {lesson.liveSessionConfig?.provider || 'Live'}
              </span>
            )}
            {lesson.isFreePreview && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                Aperçu
              </span>
            )}
            {lesson.hideBranding && (
              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-50 text-[#1D4ED8] border border-blue-200">
                Stealth
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
            <span className="flex items-center gap-1 font-mono">
              <Clock className="w-3 h-3 text-slate-400" />
              <span>{lesson.durationMinutes || 15} min</span>
            </span>

            {hasAttachments && (
              <>
                <span>•</span>
                <span className="text-[#1D4ED8] flex items-center gap-1 font-bold">
                  <Paperclip className="w-3 h-3" />
                  <span>{lesson.attachments!.length} pièce(s)</span>
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {onOpenAttachments && (
          <button
            type="button"
            onClick={() => onOpenAttachments(lesson)}
            className="p-1.5 rounded-lg bg-[#F8F9FA] hover:bg-blue-50 border border-[#E2E8F0] text-slate-500 hover:text-[#1D4ED8] text-xs transition cursor-pointer"
            title="Gérer les pièces jointes (Banque de contenu)"
          >
            <Paperclip className="w-3.5 h-3.5" />
          </button>
        )}

        {onEditLesson && (
          <button
            type="button"
            onClick={() => onEditLesson(lesson, module)}
            className="p-1.5 rounded-lg bg-[#F8F9FA] hover:bg-blue-50 border border-[#E2E8F0] text-slate-600 hover:text-[#1D4ED8] text-xs transition cursor-pointer"
            title="Modifier la leçon"
          >
            <Edit3 className="w-3.5 h-3.5" />
          </button>
        )}

        {onDeleteLesson && (
          <button
            type="button"
            onClick={() => onDeleteLesson(lesson.id, module.id)}
            className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
            title="Supprimer la leçon"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// COMPOSANT ITEM MODULE SORTABLE
// ============================================================================
interface SortableModuleItemProps {
  module: CourseModule;
  index: number;
  onEditModuleDelivery: (module: CourseModule) => void;
  onAddLessonToModule: (moduleId: string) => void;
  onEditLesson?: (lesson: CourseLesson, module: CourseModule) => void;
  onDeleteLesson?: (lessonId: string, moduleId: string) => void;
  onDeleteModule?: (moduleId: string) => void;
  onOpenAttachments?: (lesson: CourseLesson) => void;
  onReorderLessons: (moduleId: string, newLessons: CourseLesson[]) => void;
}

const SortableModuleItem: React.FC<SortableModuleItemProps> = ({
  module,
  index,
  onEditModuleDelivery,
  onAddLessonToModule,
  onEditLesson,
  onDeleteLesson,
  onDeleteModule,
  onOpenAttachments,
  onReorderLessons,
}) => {
  const [isExpanded, setIsExpanded] = useState<boolean>(true);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: module.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : 1,
    opacity: isDragging ? 0.7 : 1,
  };

  const handleLessonDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    playTapBeep();
    const oldIndex = module.lessons.findIndex(l => l.id === active.id);
    const newIndex = module.lessons.findIndex(l => l.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(module.lessons, oldIndex, newIndex);
      onReorderLessons(module.id, reordered);
    }
  };

  const hasDrip = module.dripSettings?.enabled;
  const isStrict = module.strictLinearProgression;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-3xl border transition-all overflow-hidden bg-white shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${
        isDragging 
          ? 'border-[#1D4ED8] shadow-xl ring-2 ring-[#1D4ED8]/20' 
          : 'border-[#E2E8F0] hover:border-blue-200'
      }`}
    >
      {/* En-tête du Module */}
      <div className="p-4 bg-white flex items-center justify-between gap-3 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Poignée de glisser du Module */}
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="p-1 rounded-lg text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 cursor-grab active:cursor-grabbing shrink-0"
            title="Glisser pour réordonner le module"
          >
            <GripVertical className="w-4 h-4" />
          </button>

          {/* Déplier / Replier */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1 rounded-lg text-slate-400 hover:text-[#0F172A] transition cursor-pointer"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#1D4ED8]">
                Module {index + 1}
              </span>
              <h4 className="text-xs sm:text-sm font-black text-[#0F172A] truncate max-w-sm">
                {module.title}
              </h4>
            </div>

            {/* Badges de Règles */}
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="text-[10.5px] text-slate-500">
                {module.lessons?.length || 0} leçon(s)
              </span>

              {hasDrip && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                  <Clock className="w-3 h-3 text-sky-600" />
                  <span>
                    Drip : {module.dripSettings?.type === 'DAYS_AFTER_ENROLLMENT' 
                      ? `+${module.dripSettings.unlockDays}j` 
                      : module.dripSettings?.unlockDate}
                  </span>
                </span>
              )}

              {isStrict && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold bg-blue-50 text-[#1D4ED8] border border-blue-200">
                  <Lock className="w-3 h-3 text-[#1D4ED8]" />
                  <span>Linéaire Stricte</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Actions du Module */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onEditModuleDelivery(module)}
            className="px-2.5 py-1.5 rounded-xl bg-[#F8F9FA] hover:bg-blue-50 text-slate-600 hover:text-[#1D4ED8] text-xs font-bold transition flex items-center gap-1 border border-[#E2E8F0] hover:border-blue-200 cursor-pointer"
            title="Configurer les règles de diffusion (Drip & Progression)"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Diffusion</span>
          </button>

          <button
            type="button"
            onClick={() => onAddLessonToModule(module.id)}
            className="px-2.5 py-1.5 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-extrabold transition flex items-center gap-1 shadow-xs cursor-pointer"
            title="Ajouter une leçon à ce module"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leçon</span>
          </button>

          {onDeleteModule && (
            <button
              type="button"
              onClick={() => onDeleteModule(module.id)}
              className="p-1.5 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
              title="Supprimer le module"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Liste des Leçons internes (Sortable Dnd) */}
      {isExpanded && (
        <div className="p-3 sm:p-4 space-y-2 bg-[#F8F9FA]/70">
          {(!module.lessons || module.lessons.length === 0) ? (
            <div className="text-center py-6 text-slate-500 text-xs font-semibold">
              Ce module ne contient encore aucune leçon. Cliquez sur &quot;+ Leçon&quot; pour en créer une.
            </div>
          ) : (
            <SortableContext
              items={module.lessons.map(l => l.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {module.lessons.map((lesson) => (
                  <SortableLessonItem
                    key={lesson.id}
                    lesson={lesson}
                    module={module}
                    onEditLesson={onEditLesson}
                    onDeleteLesson={onDeleteLesson}
                    onOpenAttachments={onOpenAttachments}
                  />
                ))}
              </div>
            </SortableContext>
          )}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// COMPOSANT PRINCIPAL DU BUILDER DRAG-AND-DROP
// ============================================================================
export interface CurriculumDndBuilderProps {
  modules: CourseModule[];
  onReorderModules: (newModules: CourseModule[]) => void;
  onEditModuleDelivery: (module: CourseModule) => void;
  onAddModule: () => void;
  onAddLessonToModule: (moduleId: string) => void;
  onEditLesson?: (lesson: CourseLesson, module: CourseModule) => void;
  onDeleteLesson?: (lessonId: string, moduleId: string) => void;
  onDeleteModule?: (moduleId: string) => void;
  onOpenAttachments?: (lesson: CourseLesson) => void;
}

export const CurriculumDndBuilder: React.FC<CurriculumDndBuilderProps> = ({
  modules,
  onReorderModules,
  onEditModuleDelivery,
  onAddModule,
  onAddLessonToModule,
  onEditLesson,
  onDeleteLesson,
  onDeleteModule,
  onOpenAttachments,
}) => {
  // Capteurs DndKit pour support souris, clavier et tactile fluide
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // 5px de mouvement avant d'initier le drag
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 150,
        tolerance: 5,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleModuleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    playTapBeep();
    const oldIndex = modules.findIndex(m => m.id === active.id);
    const newIndex = modules.findIndex(m => m.id === over.id);

    if (oldIndex !== -1 && newIndex !== -1) {
      const reordered = arrayMove(modules, oldIndex, newIndex).map((m, idx) => ({
        ...m,
        order: idx,
      }));
      onReorderModules(reordered);
    }
  };

  const handleReorderLessonsInModule = (moduleId: string, newLessons: CourseLesson[]) => {
    const updated = modules.map(m => {
      if (m.id === moduleId) {
        return {
          ...m,
          lessons: newLessons,
        };
      }
      return m;
    });
    onReorderModules(updated);
  };

  return (
    <div className="w-full h-full overflow-y-auto p-4 sm:p-6 space-y-4 max-w-5xl mx-auto select-none">
      {/* Barre d'informations */}
      <div className="p-4 rounded-2xl bg-white border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1D4ED8]" />
            <h3 className="text-xs font-black uppercase tracking-wider text-[#0F172A]">
              Créateur Hiérarchique par Glisser-Déposer
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-blue-50 text-[#1D4ED8] border border-blue-200">
              @dnd-kit 60fps
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            Glissez les modules ou les leçons à l&apos;aide de la poignée pour réordonner la progression. L&apos;ordre est sauvegardé instantanément dans le Cloud.
          </p>
        </div>

        <button
          type="button"
          onClick={onAddModule}
          className="px-4 py-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-700 text-white font-extrabold text-xs transition shadow-xs hover:shadow-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-end sm:self-center"
        >
          <Plus className="w-4 h-4" />
          <span>Nouveau Module</span>
        </button>
      </div>

      {/* Arborescence DndKit des Modules */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleModuleDragEnd}
      >
        <SortableContext
          items={modules.map(m => m.id)}
          strategy={verticalListSortingStrategy}
        >
          <div className="space-y-4">
            {modules.map((module, idx) => (
              <SortableModuleItem
                key={module.id}
                module={module}
                index={idx}
                onEditModuleDelivery={onEditModuleDelivery}
                onAddLessonToModule={onAddLessonToModule}
                onEditLesson={onEditLesson}
                onDeleteLesson={onDeleteLesson}
                onDeleteModule={onDeleteModule}
                onOpenAttachments={onOpenAttachments}
                onReorderLessons={handleReorderLessonsInModule}
              />
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};

export default CurriculumDndBuilder;

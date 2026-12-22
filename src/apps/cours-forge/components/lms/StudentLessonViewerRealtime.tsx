import React, { useState } from 'react';
import { useRealtimeCourseProgress } from '../../../../hooks/useRealtimeCourseProgress';
import { emitXapiStatement } from './enterprise/xapiClient';

export interface StudentLessonViewerProps {
  userId: string;
  courseId: string;
  lessonId: string;
  lessonTitle: string;
  totalLessons: number;
  onLessonValidated?: (lessonId: string) => void;
}

export const StudentLessonViewerRealtime: React.FC<StudentLessonViewerProps> = ({
  userId,
  courseId,
  lessonId,
  lessonTitle,
  totalLessons,
  onLessonValidated
}) => {
  const { enrollment, loading, markLessonComplete } = useRealtimeCourseProgress(userId, courseId);
  const [isSaving, setIsSaving] = useState(false);

  const completedList = enrollment?.completed_lessons || [];
  const isCompleted = completedList.includes(lessonId);

  const handleComplete = async () => {
    setIsSaving(true);
    await markLessonComplete(lessonId, totalLessons);
    emitXapiStatement({
      actorName: userId,
      verbId: 'completed',
      activityId: `https://nana.academy/course/${courseId}/lesson/${lessonId}`,
      activityName: lessonTitle,
      completion: true,
    });
    setIsSaving(false);
    onLessonValidated?.(lessonId);
  };

  if (loading) return (
    <div className="p-4 rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0] text-xs font-bold text-slate-500 flex items-center gap-2">
      <div className="w-3.5 h-3.5 border-2 border-[#1D4ED8] border-t-transparent rounded-full animate-spin" />
      <span>Synchronisation Supabase Realtime...</span>
    </div>
  );

  return (
    <div className="p-4 sm:p-5 bg-[#F8F9FA] rounded-2xl border border-[#E2E8F0] text-[#0F172A] space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      <div className="flex justify-between items-center gap-3">
        <div className="min-w-0">
          <span className="text-[10px] font-black uppercase tracking-wider text-[#1D4ED8]">Progression en Direct</span>
          <h3 className="text-sm sm:text-base font-bold text-[#0F172A] truncate">{lessonTitle}</h3>
        </div>
        <div className="text-right shrink-0">
          <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl">
            {enrollment?.progress_percent || 0}% complété
          </span>
        </div>
      </div>

      <div className="pt-1">
        <button
          type="button"
          disabled={isSaving || isCompleted}
          onClick={handleComplete}
          className={`w-full py-2.5 px-4 rounded-xl font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 ${
            isCompleted 
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default' 
              : 'bg-[#1D4ED8] hover:bg-blue-700 text-white shadow-xs hover:shadow-md'
          }`}
        >
          {isCompleted ? (
            <>
              <span className="text-emerald-600">✓</span>
              <span>Leçon Validée dans le Cloud !</span>
            </>
          ) : isSaving ? (
            <span>Enregistrement en direct...</span>
          ) : (
            <span>Valider cette leçon en temps réel</span>
          )}
        </button>
      </div>
    </div>
  );
};

export default StudentLessonViewerRealtime;

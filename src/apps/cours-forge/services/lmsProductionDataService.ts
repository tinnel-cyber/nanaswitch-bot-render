import { supabase } from '../../../lib/supabase';
import { Course, StudentEnrollment } from '../../../types';

export interface ProductionCohortStudent {
  id: string;
  studentName: string;
  studentEmail: string;
  progressPercentage: number;
  completedLessonsCount: number;
  totalLessonsCount: number;
  averageQuizScore: number;
  lastActiveAt: string;
  currentLessonTitle: string;
}

export async function fetchProductionCourseById(courseId: string): Promise<Course | null> {
  try {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('id', courseId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      title: data.title,
      subtitle: data.subtitle || '',
      description: data.description || '',
      instructor: data.instructor_name || 'NaNa Académie',
      instructorAvatar: data.instructor_avatar || '',
      price: Number(data.price || 0),
      originalPrice: Number(data.original_price || data.price || 0),
      thumbnail: data.thumbnail_url || '',
      category: data.category || 'Formation',
      modules: Array.isArray(data.modules) ? data.modules : [],
    } as unknown as Course;
  } catch {
    return null;
  }
}

export async function fetchProductionStudentEnrollment(
  studentId: string,
  courseId: string
): Promise<StudentEnrollment | null> {
  if (!studentId || !courseId) return null;
  try {
    const { data, error } = await supabase
      .from('course_enrollments')
      .select('*')
      .eq('student_id', studentId)
      .eq('course_id', courseId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      studentId: data.student_id,
      courseId: data.course_id,
      completedLessonIds: Array.isArray(data.completed_lessons) ? data.completed_lessons : [],
      progressPercentage: Number(data.progress_percentage || 0),
      enrolledAt: data.created_at || new Date().toISOString(),
    } as unknown as StudentEnrollment;
  } catch {
    return null;
  }
}

export async function fetchProductionCohortStudents(
  instructorId?: string
): Promise<ProductionCohortStudent[]> {
  try {
    let query = supabase
      .from('course_enrollments')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(100);
    if (instructorId && instructorId !== 'instructor-default') {
      query = query.eq('instructor_id', instructorId);
    }
    const { data, error } = await query;
    if (error || !Array.isArray(data) || data.length === 0) return [];

    return data.map((row: any) => {
      const completed = Array.isArray(row.completed_lessons) ? row.completed_lessons : [];
      const pct = Number(row.progress_percentage || 0);
      return {
        id: row.id,
        studentName: row.student_name || row.student_email || 'Apprenant',
        studentEmail: row.student_email || '',
        progressPercentage: pct,
        completedLessonsCount: completed.length,
        totalLessonsCount: Number(row.total_lessons || Math.max(completed.length, 1)),
        averageQuizScore: Number(row.average_quiz_score || 0),
        lastActiveAt: row.updated_at || row.created_at || new Date().toISOString(),
        currentLessonTitle: pct >= 100 ? 'Formation Terminée' : `Progression ${pct}%`,
      };
    });
  } catch {
    return [];
  }
}

export async function issueVerifiableCertificate(params: {
  certSerial: string;
  courseId: string;
  courseTitle: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  instructorName?: string;
  scorePercentage?: number;
}) {
  try {
    const res = await fetch('/api/lms/certificates/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch {
    return { ok: false };
  }
}

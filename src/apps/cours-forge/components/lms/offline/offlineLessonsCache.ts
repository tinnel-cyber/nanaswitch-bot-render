const CACHE_NAME = 'nana-academy-offline-v1';
const META_KEY = 'nana_academy_offline_lessons_v1';

export interface OfflineLessonMeta {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  lessonTitle: string;
  videoUrl: string;
  sizeBytes: number;
  downloadedAt: string;
}

export function listOfflineLessons(): OfflineLessonMeta[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(META_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function isLessonCachedOffline(lessonId: string): boolean {
  return listOfflineLessons().some((l) => l.lessonId === lessonId);
}

export async function downloadLessonForOffline(params: {
  lessonId: string;
  courseId: string;
  courseTitle: string;
  lessonTitle: string;
  videoUrl: string;
}): Promise<{ ok: boolean; sizeBytes: number; error?: string }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { ok: false, sizeBytes: 0, error: 'Cache API non supportée par ce navigateur.' };
  }
  if (!params.videoUrl) {
    return { ok: false, sizeBytes: 0, error: 'Aucune URL vidéo directe à télécharger.' };
  }

  try {
    const cache = await caches.open(CACHE_NAME);
    const response = await fetch(params.videoUrl, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const blob = await response.clone().blob();
    await cache.put(params.videoUrl, response);

    const current = listOfflineLessons().filter((l) => l.lessonId !== params.lessonId);
    const entry: OfflineLessonMeta = {
      lessonId: params.lessonId,
      courseId: params.courseId,
      courseTitle: params.courseTitle,
      lessonTitle: params.lessonTitle,
      videoUrl: params.videoUrl,
      sizeBytes: blob.size || 0,
      downloadedAt: new Date().toISOString(),
    };
    localStorage.setItem(META_KEY, JSON.stringify([entry, ...current]));
    return { ok: true, sizeBytes: blob.size || 0 };
  } catch (err: any) {
    return { ok: false, sizeBytes: 0, error: err?.message || 'Échec du téléchargement hors-ligne' };
  }
}

export async function getOfflineVideoBlobUrl(videoUrl: string): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window) || !videoUrl) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(videoUrl);
    if (!match) return null;
    const blob = await match.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function removeOfflineLesson(lessonId: string): Promise<void> {
  const list = listOfflineLessons();
  const target = list.find((l) => l.lessonId === lessonId);
  const next = list.filter((l) => l.lessonId !== lessonId);
  localStorage.setItem(META_KEY, JSON.stringify(next));
  if (target?.videoUrl && 'caches' in window) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(target.videoUrl);
    } catch {}
  }
}

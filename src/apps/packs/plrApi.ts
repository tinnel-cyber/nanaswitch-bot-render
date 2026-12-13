import { getStudentToken } from '../../services/studentAuthService';
import type {
  PlrCourseSummary,
  PlrManagedCourse,
  PlrPack,
  PlrPackInstall,
  PlrPlayerPayload,
} from './types';

function getApiBase(): string {
  const envUrl =
    (import.meta as any)?.env?.VITE_API_URL ||
    (import.meta as any)?.env?.PUBLIC_API_URL ||
    '';
  return String(envUrl).replace(/\/+$/, '');
}

async function getSupabaseAccessToken(): Promise<string> {
  try {
    const mod = await import('../../../lib/supabase');
    const client = (mod as any)?.supabase;
    if (client?.auth?.getSession) {
      const { data } = await client.auth.getSession();
      if (data?.session?.access_token) return data.session.access_token;
    }
  } catch {
    // ignore
  }
  return '';
}

async function buildHeaders(mode: 'merchant' | 'student' | 'public' = 'student'): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (mode === 'merchant') {
    const token = await getSupabaseAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  } else if (mode === 'student') {
    const stToken = getStudentToken();
    if (stToken) headers['x-student-token'] = stToken;
    const supaToken = await getSupabaseAccessToken();
    if (supaToken) headers.Authorization = `Bearer ${supaToken}`;
    else if (stToken) headers.Authorization = `Bearer ${stToken}`;
  }
  return headers;
}

async function requestJson<T = any>(
  path: string,
  opts: { method?: string; body?: any; mode?: 'merchant' | 'student' | 'public' } = {}
): Promise<T> {
  const headers = await buildHeaders(opts.mode || 'student');
  const res = await fetch(`${getApiBase()}${path}`, {
    method: opts.method || 'GET',
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || `Erreur HTTP ${res.status}`);
  }
  return json as T;
}

// ─── VITRINE & ÉTUDIANT ─────────────────────────────────────────────────────

export async function fetchStorefrontPlrCourses(tenantId: string): Promise<PlrCourseSummary[]> {
  if (!tenantId) return [];
  const data = await requestJson<{ courses: PlrCourseSummary[] }>(
    `/api/plr/storefront/${encodeURIComponent(tenantId)}/courses`,
    { mode: 'public' }
  );
  return data.courses || [];
}

export async function fetchPlrPlayerData(courseId: string): Promise<PlrPlayerPayload> {
  return requestJson<PlrPlayerPayload>(`/api/plr/courses/${encodeURIComponent(courseId)}/player`, {
    mode: 'student',
  });
}

export async function fetchPlrLessonPlayUrl(lessonId: string): Promise<{
  success: boolean;
  provider: string;
  playUrl: string | null;
  signed: boolean;
  expiresAt?: string;
  externalNotice?: string;
}> {
  return requestJson(`/api/plr/lessons/${encodeURIComponent(lessonId)}/play`, { mode: 'student' });
}

export async function markPlrLessonProgress(lessonId: string, completed = true, watchSeconds = 0) {
  return requestJson(`/api/plr/lessons/${encodeURIComponent(lessonId)}/progress`, {
    method: 'POST',
    body: { completed, watchSeconds },
    mode: 'student',
  });
}

export async function postPlrLessonComment(lessonId: string, body: string, authorName?: string) {
  return requestJson(`/api/plr/lessons/${encodeURIComponent(lessonId)}/comments`, {
    method: 'POST',
    body: { body, authorName },
    mode: 'student',
  });
}

export async function redeemPlrGiftCode(code: string, studentName?: string) {
  return requestJson('/api/plr/gift-codes/redeem', {
    method: 'POST',
    body: { code, studentName },
    mode: 'student',
  });
}

export async function issuePlrCertificate(courseId: string) {
  return requestJson(`/api/plr/courses/${encodeURIComponent(courseId)}/certificate`, {
    method: 'POST',
    mode: 'student',
  });
}

// ─── MARCHAND & GÉRANT DÉLÉGUÉ ──────────────────────────────────────────────

export async function resolvePlrTenantId(slug?: string, storeName?: string): Promise<string> {
  const qs = new URLSearchParams();
  if (slug) qs.set('slug', slug);
  if (storeName) qs.set('storeName', storeName);
  const data = await requestJson<{ tenantId: string | null }>(
    `/api/plr/tenants/resolve?${qs.toString()}`,
    { mode: 'merchant' }
  );
  return data.tenantId || '';
}

export async function createDemoPlrCourse(tenantId: string, storeName?: string) {
  return requestJson(`/api/plr/tenants/${encodeURIComponent(tenantId)}/demo-course`, {
    method: 'POST',
    body: { storeName },
    mode: 'merchant',
  });
}

export async function fetchPlrPacksCatalog(): Promise<PlrPack[]> {
  const data = await requestJson<{ packs: PlrPack[] }>('/api/plr/packs', { mode: 'merchant' });
  return data.packs || [];
}

export async function fetchTenantPlrInstalls(tenantId: string): Promise<PlrPackInstall[]> {
  const data = await requestJson<{ installs: PlrPackInstall[] }>(
    `/api/plr/tenants/${encodeURIComponent(tenantId)}/installs`,
    { mode: 'merchant' }
  );
  return data.installs || [];
}

export async function fetchTenantPlrCourses(tenantId: string): Promise<PlrManagedCourse[]> {
  const data = await requestJson<{ courses: PlrManagedCourse[] }>(
    `/api/plr/tenants/${encodeURIComponent(tenantId)}/courses`,
    { mode: 'merchant' }
  );
  return data.courses || [];
}

export async function redeemAndInstallPackCode(code: string, tenantId: string) {
  return requestJson('/api/plr/share-links/redeem', {
    method: 'POST',
    body: { code, tenantId, autoInstall: true },
    mode: 'merchant',
  });
}

export async function installLicensedPack(packId: string, tenantId: string) {
  return requestJson(`/api/plr/packs/${encodeURIComponent(packId)}/install`, {
    method: 'POST',
    body: { tenantId },
    mode: 'merchant',
  });
}

export async function applyPlrPackUpdate(installId: string, overwriteCustomized = false) {
  return requestJson(`/api/plr/installs/${encodeURIComponent(installId)}/update`, {
    method: 'POST',
    body: { overwriteCustomized },
    mode: 'merchant',
  });
}

export async function togglePlrModuleActive(moduleId: string, active: boolean) {
  return requestJson(`/api/plr/modules/${encodeURIComponent(moduleId)}/active`, {
    method: 'POST',
    body: { active },
    mode: 'merchant',
  });
}

export async function updatePlrCourse(courseId: string, patch: Record<string, any>) {
  return requestJson(`/api/plr/courses/${encodeURIComponent(courseId)}`, {
    method: 'PATCH',
    body: patch,
    mode: 'merchant',
  });
}

export async function updatePlrModule(moduleId: string, patch: Record<string, any>) {
  return requestJson(`/api/plr/modules/${encodeURIComponent(moduleId)}`, {
    method: 'PATCH',
    body: patch,
    mode: 'merchant',
  });
}

export async function updatePlrLesson(lessonId: string, patch: Record<string, any>) {
  return requestJson(`/api/plr/lessons/${encodeURIComponent(lessonId)}`, {
    method: 'PATCH',
    body: patch,
    mode: 'merchant',
  });
}

export async function createPlrGiftCode(courseId: string, maxUses = 1, recipientNote?: string) {
  return requestJson(`/api/plr/courses/${encodeURIComponent(courseId)}/gift-codes`, {
    method: 'POST',
    body: { maxUses, recipientNote },
    mode: 'merchant',
  });
}

/**
 * Remplacement vidéo Copy-on-Write S3 avec suivi de progression temps réel (compatible 3G/4G mobile).
 */
export async function uploadLessonVideoCopyOnWrite(
  lessonId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ storageKey: string; deletedOldFromS3?: boolean }> {
  const presign = await requestJson<{
    assetId: string;
    uploadUrl: string;
    storageKey: string;
    mock?: boolean;
  }>(`/api/plr/lessons/${encodeURIComponent(lessonId)}/video/presign`, {
    method: 'POST',
    body: {
      fileName: file.name,
      mimeType: file.type || 'video/mp4',
      sizeBytes: file.size,
    },
    mode: 'merchant',
  });

  if (!presign.mock) {
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', presign.uploadUrl, true);
      xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) resolve();
        else reject(new Error(`Échec upload S3 (HTTP ${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error('Erreur réseau pendant l\'upload vidéo.'));
      xhr.send(file);
    });
  } else if (onProgress) {
    onProgress(100);
  }

  return requestJson(`/api/plr/lessons/${encodeURIComponent(lessonId)}/video/confirm`, {
    method: 'POST',
    body: { assetId: presign.assetId },
    mode: 'merchant',
  });
}

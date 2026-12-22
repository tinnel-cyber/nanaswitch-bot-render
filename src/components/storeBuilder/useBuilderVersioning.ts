import { useCallback, useEffect, useRef, useState } from 'react';
import { getSupabaseClient } from '../../lib/supabase';

export type VersionSourceType = 'manual' | 'publish' | 'ai_agent' | 'rollback_backup';

export interface BuilderSnapshotData {
  funnelCanvasData: Record<string, any[]>;
  customPages: any[];
  customizationSettings: Record<string, any>;
  appState?: Record<string, any>;
  declaredRoutes?: string[];
}

export interface BuilderVersionEntry {
  id: string;
  projectId: string;
  versionLabel: string;
  summary: string;
  sourceType: VersionSourceType;
  isPublished: boolean;
  contentHash: string;
  authorName: string;
  snapshot: BuilderSnapshotData;
  createdAt: string;
  expiresAt: string;
  storage: 'local' | 'cloud';
}

interface UseBuilderVersioningParams {
  projectId: string;
  authorName: string;
  getSnapshot: () => BuilderSnapshotData;
  onRestoreSnapshot: (snapshot: BuilderSnapshotData) => void;
}

const MAX_LOCAL_VERSIONS = 15;
const LOCAL_DRAFT_TTL_MS = 14 * 24 * 60 * 60 * 1000;
const LOCAL_PUBLISH_TTL_MS = 90 * 24 * 60 * 60 * 1000;

function computeFastHash(obj: any): string {
  const str = JSON.stringify(obj || {});
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
  }
  return (hash >>> 0).toString(16);
}

function getStorageKey(projectId: string): string {
  const clean = String(projectId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `appsforger_versions_${clean}_v1`;
}

function readLocalVersions(projectId: string): BuilderVersionEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getStorageKey(projectId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const now = Date.now();
    // Auto-purge TTL expiré côté localStorage aussi
    return parsed.filter((v) => !v.expiresAt || new Date(v.expiresAt).getTime() > now);
  } catch {
    return [];
  }
}

function writeLocalVersions(projectId: string, list: BuilderVersionEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    const now = Date.now();
    const pruned = list
      .filter((v) => !v.expiresAt || new Date(v.expiresAt).getTime() > now)
      .slice(0, MAX_LOCAL_VERSIONS);
    localStorage.setItem(getStorageKey(projectId), JSON.stringify(pruned));
  } catch {}
}

export function useBuilderVersioning({
  projectId,
  authorName,
  getSnapshot,
  onRestoreSnapshot
}: UseBuilderVersioningParams) {
  const [versions, setVersions] = useState<BuilderVersionEntry[]>(() =>
    readLocalVersions(projectId)
  );
  const [isSaving, setIsSaving] = useState(false);
  const lastAiAutoSaveRef = useRef<number>(0);

  // Charger et fusionner les versions Supabase + localStorage
  const refreshVersions = useCallback(async () => {
    const localList = readLocalVersions(projectId);
    try {
      const res = await fetch(`/api/builder/versions?projectId=${encodeURIComponent(projectId)}`);
      const json = await res.json();
      if (Array.isArray(json?.versions)) {
        const cloudList: BuilderVersionEntry[] = json.versions.map((r: any) => ({
          id: r.id,
          projectId: r.project_id,
          versionLabel: r.version_label || 'v1.0',
          summary: r.summary || '',
          sourceType: (r.source_type || 'manual') as VersionSourceType,
          isPublished: Boolean(r.is_published),
          contentHash: r.content_hash || '',
          authorName: r.author_name || 'Créateur',
          snapshot: r.snapshot,
          createdAt: r.created_at,
          expiresAt: r.expires_at,
          storage: 'cloud'
        }));

        // Fusionner sans doublons (priorité cloud par contentHash + isPublished)
        const byKey = new Map<string, BuilderVersionEntry>();
        [...cloudList, ...localList].forEach((v) => {
          const k = `${v.contentHash}_${v.isPublished ? 'pub' : 'drf'}`;
          if (!byKey.has(k)) byKey.set(k, v);
        });
        const merged = Array.from(byKey.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        setVersions(merged);
        return;
      }
    } catch {}
    setVersions(localList);
  }, [projectId]);

  useEffect(() => {
    refreshVersions();
  }, [refreshVersions]);

  const saveVersion = useCallback(
    async ({
      summary = 'Sauvegarde manuelle',
      sourceType = 'manual',
      isPublished = false,
      skipThrottle = false
    }: {
      summary?: string;
      sourceType?: VersionSourceType;
      isPublished?: boolean;
      skipThrottle?: boolean;
    } = {}) => {
      // Anti-spam pour les exécutions fréquentes de l'Agent IA (max 1 snapshot toutes les 3 min)
      if (sourceType === 'ai_agent' && !skipThrottle) {
        const now = Date.now();
        if (now - lastAiAutoSaveRef.current < 3 * 60 * 1000) {
          return { saved: false, reason: 'THROTTLED' };
        }
        lastAiAutoSaveRef.current = now;
      }

      const snapshot = getSnapshot();
      const contentHash = computeFastHash(snapshot);

      // Déduplication locale : ne pas enregistrer si identique à la dernière version (sauf publication)
      const currentLocal = readLocalVersions(projectId);
      if (currentLocal[0]?.contentHash === contentHash && !isPublished) {
        return { saved: false, reason: 'DEDUPLICATED' };
      }

      setIsSaving(true);
      try {
        const nextNum = currentLocal.length + 1;
        const versionLabel = `v1.${nextNum}`;
        const nowIso = new Date().toISOString();
        const expiresAt = new Date(
          Date.now() + (isPublished ? LOCAL_PUBLISH_TTL_MS : LOCAL_DRAFT_TTL_MS)
        ).toISOString();

        const localEntry: BuilderVersionEntry = {
          id: `loc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          projectId,
          versionLabel,
          summary,
          sourceType,
          isPublished,
          contentHash,
          authorName: authorName || 'Créateur',
          snapshot: JSON.parse(JSON.stringify(snapshot)),
          createdAt: nowIso,
          expiresAt,
          storage: 'local'
        };

        const updatedLocal = [localEntry, ...currentLocal].slice(0, MAX_LOCAL_VERSIONS);
        writeLocalVersions(projectId, updatedLocal);
        setVersions((prev) => [localEntry, ...prev]);

        // Synchronisation cloud Supabase (non bloquante)
        let authorId: string | null = null;
        try {
          const { data } = await getSupabaseClient().auth.getUser();
          authorId = data?.user?.id || null;
        } catch {}

        fetch('/api/builder/versions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId,
            versionLabel,
            summary,
            sourceType,
            isPublished,
            contentHash,
            authorId,
            authorName: authorName || 'Créateur',
            snapshot
          })
        })
          .then((r) => r.json())
          .then((res) => {
            if (res?.version?.id) {
              setVersions((prev) =>
                prev.map((v) =>
                  v.id === localEntry.id ? { ...v, id: res.version.id, storage: 'cloud' } : v
                )
              );
            }
          })
          .catch(() => {});

        return { saved: true, version: localEntry };
      } finally {
        setIsSaving(false);
      }
    },
    [projectId, authorName, getSnapshot]
  );

  const restoreVersion = useCallback(
    async (entry: BuilderVersionEntry) => {
      if (!entry?.snapshot) return;
      // Sauvegarder d'abord un backup local de sécurité avant rollback
      await saveVersion({
        summary: `Backup avant restauration (${entry.versionLabel})`,
        sourceType: 'rollback_backup',
        isPublished: false,
        skipThrottle: true
      });
      onRestoreSnapshot(JSON.parse(JSON.stringify(entry.snapshot)));
    },
    [saveVersion, onRestoreSnapshot]
  );

  const deleteLocalVersion = useCallback(
    (id: string) => {
      const filtered = readLocalVersions(projectId).filter((v) => v.id !== id);
      writeLocalVersions(projectId, filtered);
      setVersions((prev) => prev.filter((v) => v.id !== id));
    },
    [projectId]
  );

  return {
    versions,
    isSaving,
    saveVersion,
    restoreVersion,
    deleteLocalVersion,
    refreshVersions
  };
}

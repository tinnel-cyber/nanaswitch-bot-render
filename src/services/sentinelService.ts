export interface SentinelIncident {
  id: string;
  source: 'client_window' | 'unhandled_rejection' | 'module_boundary' | 'server';
  moduleName?: string;
  message: string;
  stack?: string;
  componentStack?: string;
  url?: string;
  occurrences: number;
  firstSeenAt: string;
  lastSeenAt: string;
  status: 'open' | 'diagnosed' | 'pr_opened';
  diagnosis?: {
    summary: string;
    probableFiles: string[];
    recommendedPatch: string;
    modelUsed?: string;
    diagnosedAt: string;
  };
  prUrl?: string;
  prNumber?: number;
}

const recentSentMap = new Map<string, number>();

export async function reportSentinelError(payload: {
  source: SentinelIncident['source'];
  moduleName?: string;
  message: string;
  stack?: string;
  componentStack?: string;
  url?: string;
}): Promise<void> {
  if (typeof window === 'undefined') return;
  const cleanMsg = String(payload.message || '').trim();
  if (!cleanMsg) return;

  const key = `${payload.source}:${payload.moduleName || ''}:${cleanMsg.slice(0, 140)}`;
  const now = Date.now();
  const last = recentSentMap.get(key) || 0;
  if (now - last < 15_000) return;
  recentSentMap.set(key, now);

  try {
    await fetch('/api/sentinel/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        url: payload.url || window.location.href,
        userAgent: navigator.userAgent,
      }),
    });
  } catch {
    // Silencieux pour ne jamais provoquer de boucle d'erreur
  }
}

let listenersInstalled = false;

export function installGlobalSentinelListeners(): void {
  if (typeof window === 'undefined' || listenersInstalled) return;
  listenersInstalled = true;

  window.addEventListener('error', (event) => {
    const err = event.error;
    const msg = event.message || err?.message || 'Erreur JavaScript globale';
    if (msg.includes('ResizeObserver loop')) return;
    void reportSentinelError({
      source: 'client_window',
      message: msg,
      stack: err?.stack || `${event.filename || ''}:${event.lineno || 0}:${event.colno || 0}`,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason;
    const msg =
      typeof reason === 'string'
        ? reason
        : reason?.message || 'Promesse rejetée non gérée';
    void reportSentinelError({
      source: 'unhandled_rejection',
      message: msg,
      stack: reason?.stack || '',
    });
  });
}

export async function fetchSentinelIncidents(): Promise<SentinelIncident[]> {
  const res = await fetch('/api/sentinel/incidents');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return Array.isArray(json?.incidents) ? json.incidents : [];
}

export async function diagnoseSentinelIncident(id: string): Promise<SentinelIncident> {
  const res = await fetch(`/api/sentinel/diagnose/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || `Erreur diagnostic (${res.status})`);
  return json.incident;
}

export async function createSentinelPr(id: string): Promise<SentinelIncident> {
  const res = await fetch(`/api/sentinel/create-pr/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.message || `Erreur création PR (${res.status})`);
  return json.incident;
}

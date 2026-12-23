/**
 * Service de lecture des sites actifs (nsore.shop) pour la commande Telegram /sites
 * et la Mini App (/api/mini-app/sites).
 *
 * - Source prioritaire : NANASORE_SITES_API_URL (HTTP GET JSON) si configurée.
 * - Source de repli : base Supabase existante (`stores` + `app_registry` theme_config).
 * - Cache mémoire court (TTL 45s, borné entre 30s et 60s) + repli sur cache périmé
 *   en cas d'indisponibilité temporaire.
 */

import { getSupabaseClient } from '../../lib/supabase';
import { normalizeSiteRecord, type SiteRecord } from './telegramMiniAppUtils';

const DEFAULT_CACHE_TTL_MS = 45_000;
const MIN_CACHE_TTL_MS = 30_000;
const MAX_CACHE_TTL_MS = 60_000;

interface SitesCacheState {
  sites: SiteRecord[];
  fetchedAt: number;
  source: 'api' | 'supabase' | 'none';
}

let sitesCache: SitesCacheState | null = null;
let inflightFetch: Promise<{ sites: SiteRecord[]; source: string; stale: boolean }> | null = null;

function resolveCacheTtlMs(): number {
  const raw = Number(process.env.NANASORE_SITES_CACHE_TTL_MS || DEFAULT_CACHE_TTL_MS);
  if (!Number.isFinite(raw)) return DEFAULT_CACHE_TTL_MS;
  return Math.max(MIN_CACHE_TTL_MS, Math.min(MAX_CACHE_TTL_MS, Math.floor(raw)));
}

function deduplicateSites(list: SiteRecord[]): SiteRecord[] {
  const seen = new Set<string>();
  const out: SiteRecord[] = [];
  for (const item of list) {
    if (!item || !item.is_active || !item.slug) continue;
    if (seen.has(item.slug)) continue;
    seen.add(item.slug);
    out.push(item);
  }
  out.sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));
  return out;
}

async function fetchSitesFromApi(apiUrl: string): Promise<SiteRecord[]> {
  const resp = await fetch(apiUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
  });
  if (!resp.ok) {
    throw new Error(`Sites API HTTP ${resp.status}`);
  }
  const payload = await resp.json();
  const rawList: any[] = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.sites)
      ? payload.sites
      : Array.isArray(payload?.data)
        ? payload.data
        : [];
  return deduplicateSites(rawList.map(normalizeSiteRecord).filter((s): s is SiteRecord => Boolean(s)));
}

async function fetchSitesFromSupabase(): Promise<SiteRecord[]> {
  const supabase = getSupabaseClient(true);
  const collected: SiteRecord[] = [];

  try {
    const { data: stores, error } = await supabase
      .from('stores')
      .select('id, name, slug, custom_domain, status, merchant_id')
      .limit(100);
    if (!error && Array.isArray(stores)) {
      for (const st of stores as any[]) {
        const statusStr = String(st?.status || 'active').toLowerCase();
        const isActive = statusStr !== 'suspended' && statusStr !== 'deleted' && statusStr !== 'inactive';
        const customUrl =
          typeof st?.custom_domain === 'string' && st.custom_domain.trim()
            ? st.custom_domain.trim().startsWith('http')
              ? st.custom_domain.trim()
              : `https://${st.custom_domain.trim()}`
            : undefined;
        const normalized = normalizeSiteRecord({
          id: st.id,
          name: st.name || st.slug,
          slug: st.slug || st.id,
          url: customUrl,
          is_active: isActive,
          tenant_id: st.merchant_id || st.id || null,
        });
        if (normalized) collected.push(normalized);
      }
    }
  } catch {
    // Repli silencieux vers app_registry
  }

  try {
    const { data: rows, error } = await supabase
      .from('app_registry')
      .select('key, name, tenant_id, config_json')
      .eq('module_key', 'theme_config')
      .limit(100);
    if (!error && Array.isArray(rows)) {
      for (const row of rows as any[]) {
        const cfg = (row?.config_json || {}) as Record<string, any>;
        const custom = (cfg.customConfig || {}) as Record<string, any>;
        const slugCandidate = cfg.storeSlug || cfg.slug || custom.storeSlug || row?.tenant_id || row?.key;
        const nameCandidate = custom.storeName || cfg.storeName || row?.name || slugCandidate;
        const normalized = normalizeSiteRecord({
          id: row?.tenant_id || row?.key || slugCandidate,
          name: nameCandidate,
          slug: slugCandidate,
          url: cfg.storeUrl || custom.storeUrl || undefined,
          is_active: cfg.is_active !== false && cfg.status !== 'inactive',
          tenant_id: row?.tenant_id || null,
        });
        if (normalized) collected.push(normalized);
      }
    }
  } catch {
    // Ignore si table indisponible
  }

  return deduplicateSites(collected);
}

export async function getActiveSites(options?: {
  forceRefresh?: boolean;
}): Promise<{ sites: SiteRecord[]; source: string; stale: boolean }> {
  const now = Date.now();
  const ttlMs = resolveCacheTtlMs();

  if (!options?.forceRefresh && sitesCache && now - sitesCache.fetchedAt < ttlMs) {
    return { sites: sitesCache.sites, source: sitesCache.source, stale: false };
  }

  if (inflightFetch) {
    return inflightFetch;
  }

  inflightFetch = (async () => {
    const apiUrl = String(process.env.NANASORE_SITES_API_URL || '').trim();
    try {
      let sites: SiteRecord[];
      let source: 'api' | 'supabase';

      if (apiUrl) {
        sites = await fetchSitesFromApi(apiUrl);
        source = 'api';
      } else {
        sites = await fetchSitesFromSupabase();
        source = 'supabase';
      }

      sitesCache = { sites, fetchedAt: Date.now(), source };
      return { sites, source, stale: false };
    } catch (err: any) {
      console.warn(
        JSON.stringify({
          scope: 'telegram_mini_app',
          level: 'warn',
          event: 'sites_fetch_failed',
          source: apiUrl ? 'api' : 'supabase',
          has_stale_cache: Boolean(sitesCache),
          error: err?.message || String(err),
          timestamp: new Date().toISOString(),
        })
      );
      if (sitesCache) {
        return { sites: sitesCache.sites, source: sitesCache.source, stale: true };
      }
      return { sites: [], source: 'none', stale: true };
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
}

export function resetSitesCacheForTest(): void {
  sitesCache = null;
  inflightFetch = null;
}

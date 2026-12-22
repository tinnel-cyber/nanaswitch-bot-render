/**
 * Architecture PWA Multi-Tenant Stricte (Nanasore — Sites Publics Tenants Uniquement)
 *
 * Ce module est la source de vérité partagée entre :
 * - Express SSR (server.ts)
 * - Next.js Middleware & Route Handlers (middleware.ts, app/api/pwa/*, app/_tenants/[domain]/*)
 *
 * PÉRIMÈTRE STRICT :
 * S'applique EXCLUSIVEMENT aux sites internet publics/clients créés par un tenant
 * ou créés par l'agence puis transférés à un tenant.
 * N'affecte JAMAIS le dashboard Nanasore, l'admin, l'espace agence ni les API globales.
 */

import { deflateSync } from 'zlib';
import { getSupabaseClient } from './supabase';

export type TenantDomainMode = 'custom_domain' | 'subdomain' | 'path';
export type CustomDomainStatus = 'active' | 'pending_dns';

export interface TenantCustomDomainEntry {
  hostname: string;
  status: CustomDomainStatus;
}

export interface TenantSitePwaBranding {
  siteId: string;
  tenantId: string;
  slug: string;
  name: string;
  shortName: string; // max 12 caractères
  domainMode: TenantDomainMode;
  customDomains: TenantCustomDomainEntry[];
  canonicalOrigin: string;
  startUrl: string;
  scope: string;
  themeColor: string;
  backgroundColor: string;
  icon192: string;
  icon512: string;
  iconMaskable512: string;
  appleTouchIcon: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  ogUrl: string;
  manifestVersion: number;
}

export type TenantResolutionStatus =
  | 'internal'           // Route ou domaine interne Nanasore — ne pas appliquer la logique tenant PWA
  | 'resolved'           // Site tenant actif et résolu
  | 'pending_domain'     // Domaine personnalisé connu mais DNS non vérifié
  | 'unknown_domain';    // Domaine personnalisé inconnu / non configuré

export interface TenantResolutionResult {
  status: TenantResolutionStatus;
  hostname: string;
  pathname: string;
  requestOrigin: string;
  branding: TenantSitePwaBranding | null;
  pendingDomain?: string;
}

export interface ManifestIconEntry {
  src: string;
  sizes: string;
  type: string;
  purpose: 'any' | 'maskable';
}

export interface TenantWebManifest {
  id: string;
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  orientation: 'portrait';
  background_color: string;
  theme_color: string;
  icons: ManifestIconEntry[];
}

// ---------------------------------------------------------------------------
// Domaines & routes réservés à la plateforme interne Nanasore
// ---------------------------------------------------------------------------

export const PLATFORM_ROOT_DOMAINS = new Set([
  'nanasore.com',
  'www.nanasore.com',
  'app.nanasore.com',
  'nsore.shop',
  'www.nsore.shop',
  'app.nsore.shop',
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '::1',
]);

export const PLATFORM_INFRA_SUFFIXES = [
  '.vercel.app',
  '.onrender.com',
  '.code.run',
  '.pages.dev',
  '.workers.dev',
  '.web.app',
  '.firebaseapp.com',
  '.cloudflarepreviews.com',
];

export const RESERVED_SUBDOMAINS = new Set([
  'www',
  'app',
  'admin',
  'api',
  'agency',
  'agence',
  'dashboard',
  'auth',
  'login',
  'register',
  'hosting',
  'mail',
  'cdn',
  'static',
  'assets',
  'docs',
  'support',
  'blog',
  'status',
  'staging',
  'dev',
  'test',
  'webhooks',
  'payments',
  'pos',
]);

export const INTERNAL_PLATFORM_PATH_PREFIXES = [
  '/dashboard',
  '/admin',
  '/agency',
  '/espace-agence',
  '/auth',
  '/login',
  '/register',
  '/vendor',
  '/client',
  '/download',
  '/upload',
  '/webhooks',
  '/v1/switch',
  '/payments',
  '/pos',
  '/_next',
  '/static',
  '/live',
];

const DEFAULT_NEUTRAL_THEME_COLOR = '#111827';
const DEFAULT_NEUTRAL_BG_COLOR = '#0b1220';
const HEX_COLOR_REGEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

// ---------------------------------------------------------------------------
// Normalisation & Assainissement (Sécurité stricte)
// ---------------------------------------------------------------------------

/**
 * Normalise un header Host (minuscules, sans port, sans slash).
 */
export function normalizeHost(rawHost: string | null | undefined): string {
  if (!rawHost || typeof rawHost !== 'string') return '';
  // Gère les listes X-Forwarded-Host séparées par virgules
  const first = rawHost.split(',')[0].trim();
  return first
    .toLowerCase()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
    .trim();
}

/**
 * Détermine si le host est un domaine racine/infra interne de la plateforme.
 */
export function isPlatformRootOrInfraHost(hostname: string): boolean {
  const host = normalizeHost(hostname);
  if (!host) return true;
  if (PLATFORM_ROOT_DOMAINS.has(host)) return true;
  return PLATFORM_INFRA_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/**
 * Extrait le slug d'un sous-domaine tenant (`<slug>.nanasore.com`, `<slug>.nsore.shop`, `<slug>.localhost`).
 * Retourne null pour les sous-domaines techniques réservés (app, www, admin, api, agency, etc.).
 */
export function extractTenantSubdomain(hostname: string): string | null {
  const host = normalizeHost(hostname);
  if (!host) return null;

  const baseSuffixes = ['.nanasore.com', '.nsore.shop', '.localhost'];
  for (const suffix of baseSuffixes) {
    if (host.endsWith(suffix)) {
      const sub = host.slice(0, -suffix.length);
      // On ignore les sous-domaines multi-niveaux non prévus et les sous-domaines réservés
      if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) {
        return null;
      }
      if (SLUG_REGEX.test(sub)) {
        return sub;
      }
    }
  }
  return null;
}

/**
 * Extrait le slug d'un chemin dédié tenant (`/t/<slug>` ou `/t/<slug>/...`).
 */
export function extractTenantPathSlug(pathname: string): string | null {
  if (!pathname) return null;
  const match = pathname.match(/^\/t\/([^/?#]+)(?:\/|$)/i);
  if (!match || !match[1]) return null;
  const slug = decodeURIComponent(match[1]).trim().toLowerCase();
  if (!slug || !SLUG_REGEX.test(slug)) return null;
  return slug;
}

/**
 * Indique si le chemin appartient aux modules internes de Nanasore
 * (dashboard, admin, espace agence, auth interne, API globales, etc.).
 * Les routes `/api/pwa/*` sont gérées séparément par leur propre handler.
 */
export function isInternalPlatformPath(pathname: string): boolean {
  if (!pathname) return false;
  const normalized = pathname.toLowerCase();
  if (normalized === '/api' || (normalized.startsWith('/api/') && !normalized.startsWith('/api/pwa/'))) {
    return true;
  }
  return INTERNAL_PLATFORM_PATH_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

/**
 * Valide et assainit strictement une URL publique HTTPS.
 * Rejette javascript:, data:, http://, vbscript:, URLs relatives suspectes et credentials.
 */
export function sanitizePublicHttpsUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Rejet explicite des schémas dangereux ou non HTTPS
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('http://') ||
    lower.startsWith('//')
  ) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Valide et normalise une couleur hexadécimale (#RGB ou #RRGGBB).
 */
export function sanitizeHexColor(raw: string | null | undefined, fallback: string): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!HEX_COLOR_REGEX.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return trimmed.toLowerCase();
}

/**
 * Tronque proprement le short_name à 12 caractères max.
 */
export function sanitizeShortName(raw: string | null | undefined, fallback = 'Boutique'): string {
  const clean = String(raw || fallback)
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return fallback.slice(0, 12);
  return clean.slice(0, 12).trim();
}

/**
 * Nettoie un identifiant pour usage sûr dans un nom de cache Service Worker.
 */
export function sanitizeCacheSegment(raw: string): string {
  return String(raw || 'site')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48) || 'site';
}

/**
 * Échappe les caractères HTML spéciaux pour éviter toute injection XSS dans le SSR.
 */
export function escapeHtml(value: string | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Construit une origine HTTPS canonique propre à partir d'un hostname.
 */
export function buildCanonicalOrigin(hostname: string, requestProto?: string | null): string {
  const cleanHost = normalizeHost(hostname) || 'app.nanasore.com';
  const proto = requestProto && requestProto.toLowerCase().includes('https') ? 'https' : 'https';
  return `${proto}://${cleanHost}`;
}

/**
 * Construit l'URL d'une icône PNG neutre same-origin générée côté serveur.
 * Ne contient jamais le branding Nanasore.
 */
function buildNeutralIconUrl(
  origin: string,
  params: {
    siteId: string;
    size: '180' | '192' | '512' | 'og';
    maskable?: boolean;
    bg: string;
    fg: string;
    initial: string;
    version: number;
  }
): string {
  const qs = new URLSearchParams({
    site: params.siteId,
    size: params.size,
    maskable: params.maskable ? '1' : '0',
    bg: params.bg.replace('#', ''),
    fg: params.fg.replace('#', ''),
    initial: (params.initial || 'S').slice(0, 1).toUpperCase(),
    v: String(params.version),
  });
  return `${origin}/api/pwa/icon?${qs.toString()}`;
}

/**
 * Convertit un enregistrement tenant (Supabase `tenants` ou `app_registry`)
 * en objet de branding PWA strict conforme au contrat.
 */
export function buildTenantBrandingObject(params: {
  rawTenant: Record<string, any>;
  domainMode: TenantDomainMode;
  requestHost: string;
  requestPathname: string;
  requestProto?: string | null;
}): TenantSitePwaBranding {
  const { rawTenant, domainMode, requestHost, requestPathname } = params;
  const settings = (rawTenant.settings && typeof rawTenant.settings === 'object' ? rawTenant.settings : {}) as Record<string, any>;
  const pwa = (settings.pwa && typeof settings.pwa === 'object' ? settings.pwa : {}) as Record<string, any>;
  const whiteLabel = (rawTenant.whiteLabel || settings.whiteLabel || {}) as Record<string, any>;

  const tenantId = String(rawTenant.tenant_id || rawTenant.owner_id || rawTenant.id || '').trim() || 'tenant';
  const siteId = String(rawTenant.site_id || pwa.siteId || rawTenant.id || tenantId).trim();
  const slug = String(rawTenant.slug || pwa.slug || siteId)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-') || 'site';

  const name = String(
    pwa.name ||
    rawTenant.schoolName ||
    rawTenant.storeName ||
    rawTenant.name ||
    whiteLabel.brandName ||
    slug
  ).trim();

  const shortName = sanitizeShortName(pwa.shortName || pwa.short_name || name, 'Site');

  // Liste normalisée des domaines personnalisés
  const customDomains: TenantCustomDomainEntry[] = [];
  if (Array.isArray(rawTenant.customDomains)) {
    for (const entry of rawTenant.customDomains) {
      if (entry && typeof entry === 'object' && entry.hostname) {
        customDomains.push({
          hostname: normalizeHost(entry.hostname),
          status: entry.status === 'active' ? 'active' : 'pending_dns',
        });
      }
    }
  } else if (rawTenant.custom_domain) {
    const cleanCd = normalizeHost(rawTenant.custom_domain);
    if (cleanCd) {
      customDomains.push({
        hostname: cleanCd,
        status: rawTenant.domain_status === 'active' ? 'active' : 'pending_dns',
      });
    }
  }

  // Origine réelle de la requête (toujours HTTPS côté canonicalOrigin / manifeste same-origin)
  const cleanReqHost = normalizeHost(requestHost);
  const canonicalOrigin = `https://${cleanReqHost}`;

  // Isolation stricte de startUrl & scope selon le mode d'accès
  const startUrl = domainMode === 'path' ? `/t/${encodeURIComponent(slug)}/` : '/';
  const scope = domainMode === 'path' ? `/t/${encodeURIComponent(slug)}/` : '/';

  const themeColor = sanitizeHexColor(
    pwa.themeColor || rawTenant.primary_color || whiteLabel.primaryColor,
    DEFAULT_NEUTRAL_THEME_COLOR
  );
  const backgroundColor = sanitizeHexColor(
    pwa.backgroundColor || rawTenant.secondary_color || whiteLabel.secondaryColor,
    DEFAULT_NEUTRAL_BG_COLOR
  );

  // Version de manifeste : incrémentée à chaque changement de branding ou transfert de site
  const rawVersion = Number(pwa.manifestVersion ?? settings.manifestVersion ?? rawTenant.manifest_version ?? 1);
  const manifestVersion = Number.isFinite(rawVersion) && rawVersion >= 1 ? Math.floor(rawVersion) : 1;

  // Fallback neutre strictement dédié au site (JAMAIS Nanasore)
  const initial = (shortName || name || 'S').charAt(0).toUpperCase();
  const neutralIcon = (size: '180' | '192' | '512' | 'og', maskable = false) =>
    buildNeutralIconUrl(canonicalOrigin, {
      siteId,
      size,
      maskable,
      bg: themeColor,
      fg: '#ffffff',
      initial,
      version: manifestVersion,
    });

  // Validation stricte HTTPS de toutes les URLs visuelles
  const logoCandidate = sanitizePublicHttpsUrl(rawTenant.logo_url || whiteLabel.customLogoUrl);
  const icon192 = sanitizePublicHttpsUrl(pwa.icon192) || logoCandidate || neutralIcon('192');
  const icon512 = sanitizePublicHttpsUrl(pwa.icon512) || logoCandidate || neutralIcon('512');
  const iconMaskable512 = sanitizePublicHttpsUrl(pwa.iconMaskable512) || icon512 || neutralIcon('512', true);
  const appleTouchIcon = sanitizePublicHttpsUrl(pwa.appleTouchIcon) || icon192 || neutralIcon('180');

  const ogTitle = String(pwa.ogTitle || settings.seoTitle || name).trim();
  const ogDescription = String(
    pwa.ogDescription || settings.seoDescription || `Découvrez ${name} — Boutique & espace officiel.`
  ).trim();
  const ogImage =
    sanitizePublicHttpsUrl(pwa.ogImage || settings.ogImageUrl || rawTenant.banner_url) ||
    neutralIcon('og');

  const safePath = requestPathname && requestPathname.startsWith('/') ? requestPathname : '/';
  const ogUrl = `${canonicalOrigin}${safePath}`;

  return {
    siteId,
    tenantId,
    slug,
    name,
    shortName,
    domainMode,
    customDomains,
    canonicalOrigin,
    startUrl,
    scope,
    themeColor,
    backgroundColor,
    icon192,
    icon512,
    iconMaskable512,
    appleTouchIcon,
    ogTitle,
    ogDescription,
    ogImage,
    ogUrl,
    manifestVersion,
  };
}

// ---------------------------------------------------------------------------
// Lookup base de données (Supabase `tenants` + fallback `app_registry`)
// ---------------------------------------------------------------------------

interface CachedLookup {
  expiresAt: number;
  status: 'active' | 'pending' | 'not_found';
  rawTenant: Record<string, any> | null;
}

const lookupCache = new Map<string, CachedLookup>();
const LOOKUP_CACHE_TTL_MS = 30_000;

function getCached(key: string): CachedLookup | null {
  const entry = lookupCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    lookupCache.delete(key);
    return null;
  }
  return entry;
}

function setCached(key: string, status: CachedLookup['status'], rawTenant: Record<string, any> | null): void {
  if (lookupCache.size > 500) {
    const firstKey = lookupCache.keys().next().value;
    if (firstKey) lookupCache.delete(firstKey);
  }
  lookupCache.set(key, {
    expiresAt: Date.now() + LOOKUP_CACHE_TTL_MS,
    status,
    rawTenant,
  });
}

/**
 * Invalide le cache de résolution après un rebranding, changement DNS ou transfert agence → tenant.
 */
export function invalidateTenantPwaCache(identifier?: string): void {
  if (!identifier) {
    lookupCache.clear();
    return;
  }
  const clean = normalizeHost(identifier);
  lookupCache.delete(`cd:${clean}`);
  lookupCache.delete(`slug:${clean}`);
}

async function lookupByCustomDomain(hostname: string): Promise<{ status: 'active' | 'pending' | 'not_found'; rawTenant: Record<string, any> | null }> {
  const cleanHost = normalizeHost(hostname);
  const cacheKey = `cd:${cleanHost}`;
  const cached = getCached(cacheKey);
  if (cached) return { status: cached.status, rawTenant: cached.rawTenant };

  const withoutWww = cleanHost.replace(/^www\./, '');
  const withWww = `www.${withoutWww}`;

  try {
    const supabase = getSupabaseClient(true);

    // 1. Table principale `tenants`
    const { data: tenantRow } = await supabase
      .from('tenants')
      .select('*')
      .in('custom_domain', [withoutWww, withWww])
      .limit(1)
      .maybeSingle();

    if (tenantRow) {
      const status = tenantRow.domain_status === 'active' ? 'active' : 'pending';
      setCached(cacheKey, status, tenantRow);
      return { status, rawTenant: tenantRow };
    }

    // 2. Fallback rétrocompatible `app_registry` (`custom_domain_<host>`)
    const { data: regRow } = await supabase
      .from('app_registry')
      .select('*')
      .in('key', [`custom_domain_${withoutWww}`, `custom_domain_${withWww}`])
      .limit(1)
      .maybeSingle();

    if (regRow && regRow.config_json) {
      const cfg = regRow.config_json as Record<string, any>;
      const mapped: Record<string, any> = {
        id: cfg.siteId || cfg.storeId || regRow.tenant_id,
        tenant_id: cfg.tenantId || regRow.tenant_id,
        slug: cfg.slug || withoutWww.split('.')[0],
        name: cfg.schoolName || cfg.storeName || cfg.name || withoutWww,
        custom_domain: cfg.customDomain || withoutWww,
        domain_status: cfg.domainStatus === 'pending_dns' || cfg.domainStatus === 'pending' ? 'pending' : 'active',
        logo_url: cfg.logoUrl || cfg.whiteLabel?.customLogoUrl || null,
        primary_color: cfg.primaryColor || cfg.whiteLabel?.primaryColor || DEFAULT_NEUTRAL_THEME_COLOR,
        secondary_color: cfg.secondaryColor || cfg.whiteLabel?.secondaryColor || DEFAULT_NEUTRAL_BG_COLOR,
        settings: cfg.settings || { pwa: cfg.pwa || {} },
        whiteLabel: cfg.whiteLabel || {},
      };
      const status = mapped.domain_status === 'active' ? 'active' : 'pending';
      setCached(cacheKey, status, mapped);
      return { status, rawTenant: mapped };
    }
  } catch (err) {
    console.warn('[TenantPWA] Erreur lookup custom_domain:', cleanHost, err);
  }

  setCached(cacheKey, 'not_found', null);
  return { status: 'not_found', rawTenant: null };
}

async function lookupBySlug(slug: string): Promise<Record<string, any> | null> {
  const cleanSlug = slug.trim().toLowerCase();
  const cacheKey = `slug:${cleanSlug}`;
  const cached = getCached(cacheKey);
  if (cached) return cached.rawTenant;

  try {
    const supabase = getSupabaseClient(true);
    const { data: tenantRow } = await supabase
      .from('tenants')
      .select('*')
      .eq('slug', cleanSlug)
      .limit(1)
      .maybeSingle();

    if (tenantRow) {
      setCached(cacheKey, 'active', tenantRow);
      return tenantRow;
    }
  } catch (err) {
    console.warn('[TenantPWA] Erreur lookup slug:', cleanSlug, err);
  }

  setCached(cacheKey, 'not_found', null);
  return null;
}

/**
 * Résout le site tenant côté serveur selon l'ordre strict :
 *  0. Exclure les routes internes Nanasore (dashboard, admin, agence, auth, API globales).
 *  1. Correspondance exacte domaine personnalisé actif (custom_domain).
 *  2. Sous-domaine tenant (<slug>.nanasore.com).
 *  3. Chemin dédié tenant (/t/<slug>).
 *
 * Si le Host est un domaine personnalisé non vérifié ou inconnu :
 * retourne `pending_domain` ou `unknown_domain` (JAMAIS le branding Nanasore).
 */
export async function resolveTenantSiteFromRequest(params: {
  host: string | null | undefined;
  pathname: string;
  protocol?: string | null;
}): Promise<TenantResolutionResult> {
  const hostname = normalizeHost(params.host);
  const pathname = params.pathname || '/';
  const requestOrigin = `https://${hostname || 'app.nanasore.com'}`;

  // 0. Exclusion explicite des routes internes Nanasore
  if (isInternalPlatformPath(pathname)) {
    return { status: 'internal', hostname, pathname, requestOrigin, branding: null };
  }

  // 1. Domaine personnalisé (tout host non racine Nanasore, non infra, et sans sous-domaine *.nanasore.com)
  const subdomainSlug = extractTenantSubdomain(hostname);
  const isPlatformHost = isPlatformRootOrInfraHost(hostname);

  if (!isPlatformHost && !subdomainSlug && hostname) {
    const lookup = await lookupByCustomDomain(hostname);
    if (lookup.status === 'active' && lookup.rawTenant) {
      const branding = buildTenantBrandingObject({
        rawTenant: lookup.rawTenant,
        domainMode: 'custom_domain',
        requestHost: hostname,
        requestPathname: pathname,
        requestProto: params.protocol,
      });
      return { status: 'resolved', hostname, pathname, requestOrigin, branding };
    }
    if (lookup.status === 'pending') {
      return {
        status: 'pending_domain',
        hostname,
        pathname,
        requestOrigin,
        branding: null,
        pendingDomain: hostname,
      };
    }
    return {
      status: 'unknown_domain',
      hostname,
      pathname,
      requestOrigin,
      branding: null,
      pendingDomain: hostname,
    };
  }

  // 2. Sous-domaine tenant (<slug>.nanasore.com)
  if (subdomainSlug) {
    const rawTenant = await lookupBySlug(subdomainSlug);
    if (rawTenant) {
      const branding = buildTenantBrandingObject({
        rawTenant,
        domainMode: 'subdomain',
        requestHost: hostname,
        requestPathname: pathname,
        requestProto: params.protocol,
      });
      return { status: 'resolved', hostname, pathname, requestOrigin, branding };
    }
    return {
      status: 'unknown_domain',
      hostname,
      pathname,
      requestOrigin,
      branding: null,
      pendingDomain: hostname,
    };
  }

  // 3. Chemin dédié tenant (/t/<slug>)
  const pathSlug = extractTenantPathSlug(pathname);
  if (pathSlug) {
    const rawTenant = await lookupBySlug(pathSlug);
    if (rawTenant) {
      const branding = buildTenantBrandingObject({
        rawTenant,
        domainMode: 'path',
        requestHost: hostname || 'app.nanasore.com',
        requestPathname: pathname,
        requestProto: params.protocol,
      });
      return { status: 'resolved', hostname, pathname, requestOrigin, branding };
    }
    return {
      status: 'unknown_domain',
      hostname,
      pathname,
      requestOrigin,
      branding: null,
      pendingDomain: pathSlug,
    };
  }

  // Sinon : domaine racine/interne Nanasore — ne pas modifier
  return { status: 'internal', hostname, pathname, requestOrigin, branding: null };
}

// ---------------------------------------------------------------------------
// Manifeste Web Dynamique Isolé (Same-Origin)
// ---------------------------------------------------------------------------

export function buildTenantManifestUrl(branding: TenantSitePwaBranding): string {
  const prefix = branding.domainMode === 'path' ? `/t/${encodeURIComponent(branding.slug)}` : '';
  return `${prefix}/manifest.webmanifest?v=${branding.manifestVersion}`;
}

export function buildTenantSwUrl(branding: TenantSitePwaBranding): string {
  const prefix = branding.domainMode === 'path' ? `/t/${encodeURIComponent(branding.slug)}` : '';
  return `${prefix}/sw.js?v=${branding.manifestVersion}`;
}

export function buildTenantWebManifest(branding: TenantSitePwaBranding): TenantWebManifest {
  const manifestId = `${branding.canonicalOrigin}${branding.startUrl}?site=${encodeURIComponent(branding.siteId)}&v=${branding.manifestVersion}`;

  return {
    id: manifestId,
    name: branding.name,
    short_name: sanitizeShortName(branding.shortName, branding.name),
    description: branding.ogDescription,
    start_url: branding.startUrl,
    scope: branding.scope,
    display: 'standalone',
    orientation: 'portrait',
    background_color: branding.backgroundColor,
    theme_color: branding.themeColor,
    icons: [
      {
        src: branding.icon192,
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: branding.icon512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: branding.iconMaskable512,
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Injection <head> SSR (PWA, Apple Safari, Open Graph, Twitter Cards)
// ---------------------------------------------------------------------------

/**
 * Construit le bloc HTML `<head>` complet pour un site tenant (zéro fuite Nanasore).
 */
export function buildTenantHeadTags(branding: TenantSitePwaBranding): string {
  const manifestUrl = buildTenantManifestUrl(branding);
  const swUrl = buildTenantSwUrl(branding);
  const title = escapeHtml(branding.ogTitle || branding.name);
  const desc = escapeHtml(branding.ogDescription);
  const siteName = escapeHtml(branding.name);
  const shortName = escapeHtml(branding.shortName);
  const ogUrl = escapeHtml(branding.ogUrl);
  const ogImage = escapeHtml(branding.ogImage);
  const themeColor = escapeHtml(branding.themeColor);
  const appleTouchIcon = escapeHtml(branding.appleTouchIcon);
  const icon192 = escapeHtml(branding.icon192);
  const icon512 = escapeHtml(branding.icon512);

  const clientBootstrap = JSON.stringify({
    siteId: branding.siteId,
    tenantId: branding.tenantId,
    slug: branding.slug,
    domainMode: branding.domainMode,
    scope: branding.scope,
    startUrl: branding.startUrl,
    manifestVersion: branding.manifestVersion,
    manifestUrl,
    swUrl,
  }).replace(/</g, '\\u003c');

  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${desc}" />`,
    `<link rel="canonical" href="${ogUrl}" />`,
    `<meta name="robots" content="index, follow" />`,
    // PWA & Apple Safari
    `<link rel="manifest" href="${escapeHtml(manifestUrl)}" />`,
    `<meta name="theme-color" content="${themeColor}" />`,
    `<meta name="mobile-web-app-capable" content="yes" />`,
    `<meta name="apple-mobile-web-app-capable" content="yes" />`,
    `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />`,
    `<meta name="apple-mobile-web-app-title" content="${shortName}" />`,
    `<meta name="application-name" content="${siteName}" />`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${appleTouchIcon}" />`,
    `<link rel="icon" type="image/png" sizes="192x192" href="${icon192}" />`,
    `<link rel="icon" type="image/png" sizes="512x512" href="${icon512}" />`,
    // Open Graph
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${siteName}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${ogUrl}" />`,
    `<meta property="og:image" content="${ogImage}" />`,
    `<meta property="og:image:secure_url" content="${ogImage}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    // Twitter Cards
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
    `<meta name="twitter:image" content="${ogImage}" />`,
    // Contexte PWA isolé pour l'enregistrement client du Service Worker
    `<script>window.__TENANT_PWA__=${clientBootstrap};</script>`,
  ].join('\n    ');
}

/**
 * Remplace intégralement le branding Nanasore dans le template HTML `index.html`
 * par l'identité stricte du site tenant (balises `<head>` + splash neutre).
 */
export function injectTenantPwaIntoHtml(templateHtml: string, branding: TenantSitePwaBranding): string {
  let html = templateHtml;

  // 1. Supprime toutes les balises statiques Nanasore susceptibles de fuiter dans <head>
  html = html
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta\s+name="(?:description|author|robots|theme-color|mobile-web-app-capable|apple-mobile-web-app-capable|apple-mobile-web-app-status-bar-style|apple-mobile-web-app-title|application-name|twitter:[^"]+)"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, '')
    .replace(/<link\s+rel="(?:canonical|manifest|icon|shortcut icon|apple-touch-icon|apple-touch-icon-precomposed)"[^>]*>/gi, '')
    .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '');

  // 2. Injecte les balises SSR strictes du tenant juste avant </head>
  const tenantHead = buildTenantHeadTags(branding);
  html = html.replace('</head>', `    ${tenantHead}\n  </head>`);

  // 3. Remplace le splash loader Nanasore par un splash neutre aux couleurs du tenant
  const safeName = escapeHtml(branding.name);
  const safeBg = escapeHtml(branding.backgroundColor);
  const safeTheme = escapeHtml(branding.themeColor);
  const safeIcon = escapeHtml(branding.icon192);
  const neutralSplash = `<div id="nana-splash-loader" style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;background:${safeBg};color:#f8fafc;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;user-select:none;">
        <img src="${safeIcon}" alt="${safeName}" style="width:96px;height:96px;margin-bottom:14px;border-radius:20px;object-fit:cover;" />
        <div style="font-size:24px;font-weight:800;letter-spacing:-0.4px;margin-bottom:16px;">${safeName}</div>
        <div style="width:140px;height:4px;background:rgba(255,255,255,0.14);border-radius:9999px;overflow:hidden;position:relative;">
          <div style="position:absolute;top:0;left:0;bottom:0;width:45%;background:${safeTheme};border-radius:9999px;animation:tenantPulse 1.2s infinite ease-in-out;"></div>
        </div>
        <style>@keyframes tenantPulse{0%{left:-40%;width:40%}50%{left:35%;width:60%}100%{left:100%;width:40%}}</style>
      </div>`;

  html = html.replace(
    /<div id="nana-splash-loader"[\s\S]*?<\/style>\s*<\/div>/i,
    neutralSplash
  );

  return html;
}

// ---------------------------------------------------------------------------
// Page neutre pour domaine personnalisé inconnu ou en attente DNS (zéro fuite)
// ---------------------------------------------------------------------------

export function renderNeutralDomainErrorHtml(params: {
  kind: 'pending_domain' | 'unknown_domain';
  domain: string;
}): string {
  const safeDomain = escapeHtml(params.domain || '');
  const isPending = params.kind === 'pending_domain';
  const title = isPending ? 'Configuration DNS en cours' : 'Site introuvable';
  const heading = isPending ? 'Domaine en cours de vérification' : 'Domaine non configuré';
  const message = isPending
    ? `Le domaine <strong>${safeDomain}</strong> est bien enregistré, mais sa vérification DNS/SSL n'est pas encore active. Veuillez réessayer dans quelques minutes.`
    : `Aucun site actif n'est actuellement associé à <strong>${safeDomain}</strong>.`;

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow" />
    <meta name="theme-color" content="${DEFAULT_NEUTRAL_BG_COLOR}" />
    <title>${escapeHtml(title)}</title>
    <style>
      body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0b1220;color:#e5e7eb;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:24px;box-sizing:border-box}
      .card{max-width:460px;width:100%;background:#111827;border:1px solid #1f2937;border-radius:16px;padding:32px;text-align:center;box-shadow:0 20px 40px rgba(0,0,0,.35)}
      h1{margin:0 0 12px;font-size:20px;font-weight:700;color:#f9fafb}
      p{margin:0;font-size:14px;line-height:1.6;color:#9ca3af}
      strong{color:#f3f4f6}
      .badge{display:inline-block;margin-bottom:16px;padding:4px 12px;border-radius:9999px;font-size:12px;font-weight:600;background:#1f2937;color:#d1d5db}
    </style>
  </head>
  <body>
    <main class="card">
      <div class="badge">${isPending ? 'DNS / SSL' : '404'}</div>
      <h1>${escapeHtml(heading)}</h1>
      <p>${message}</p>
    </main>
  </body>
</html>`;
}

// ---------------------------------------------------------------------------
// Service Worker cloisonné par siteId + tenantId + manifestVersion
// ---------------------------------------------------------------------------

export function generateTenantServiceWorkerCode(branding: TenantSitePwaBranding): string {
  const siteKey = sanitizeCacheSegment(branding.siteId);
  const tenantKey = sanitizeCacheSegment(branding.tenantId);
  const version = branding.manifestVersion;
  const sitePrefix = `pwa-${siteKey}-`;
  const staticCache = `pwa-${siteKey}-${tenantKey}-v${version}-static`;
  const pagesCache = `pwa-${siteKey}-${tenantKey}-v${version}-pages`;
  const scopePath = branding.scope;
  const safeName = JSON.stringify(branding.name);
  const safeBg = JSON.stringify(branding.backgroundColor);
  const safeTheme = JSON.stringify(branding.themeColor);
  const precacheUrls = JSON.stringify([
    branding.startUrl,
    buildTenantManifestUrl(branding),
    branding.icon192,
    branding.icon512,
  ]);

  return `/* Tenant-Isolated Service Worker — site:${siteKey} tenant:${tenantKey} v${version} */
'use strict';

const SITE_CACHE_PREFIX = ${JSON.stringify(sitePrefix)};
const STATIC_CACHE = ${JSON.stringify(staticCache)};
const PAGES_CACHE = ${JSON.stringify(pagesCache)};
const ALLOWED_CACHES = new Set([STATIC_CACHE, PAGES_CACHE]);
const TENANT_SCOPE_PATH = ${JSON.stringify(scopePath)};
const SITE_NAME = ${safeName};
const BG_COLOR = ${safeBg};
const THEME_COLOR = ${safeTheme};
const PRECACHE_URLS = ${precacheUrls};

const OFFLINE_HTML = '<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>'
  + '<meta name="theme-color" content=' + JSON.stringify(THEME_COLOR) + '/>'
  + '<title>' + SITE_NAME.replace(/[<>]/g, '') + ' — Hors ligne</title>'
  + '<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:' + BG_COLOR + ';color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}'
  + '.box{max-width:420px;padding:28px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}'
  + 'button{margin-top:16px;padding:10px 20px;border:none;border-radius:10px;background:' + THEME_COLOR + ';color:#fff;font-weight:600;cursor:pointer}</style>'
  + '</head><body><div class="box"><h1>Vous êtes hors ligne</h1>'
  + '<p>Impossible de joindre ' + SITE_NAME.replace(/[<>]/g, '') + ' pour le moment. Vérifiez votre connexion puis réessayez.</p>'
  + '<button onclick="location.reload()">Réessayer</button></div></body></html>';

function isNetworkOnlyRequest(url) {
  const path = url.pathname.toLowerCase();
  // API, auth, webhooks, paiements, dashboards et routes internes : AUCUN cache
  if (
    path.startsWith('/api/') ||
    path === '/api' ||
    path.startsWith('/api/tenant/') ||
    path.startsWith('/api/merchant/subscription') ||
    path.startsWith('/auth/') ||
    path === '/auth' ||
    path.startsWith('/login') ||
    path.startsWith('/register') ||
    path.startsWith('/studio-access') ||
    path.startsWith('/studio') ||
    path.startsWith('/upload') ||
    path.startsWith('/caisse') ||
    path.startsWith('/pos') ||
    path.startsWith('/webhooks/') ||
    path.startsWith('/payments/') ||
    path.startsWith('/v1/switch/') ||
    path.startsWith('/dashboard') ||
    path.startsWith('/admin') ||
    path.startsWith('/agency') ||
    path.startsWith('/espace-agence') ||
    path.startsWith('/live/') ||
    path === '/sw.js' ||
    path.endsWith('/sw.js')
  ) {
    return true;
  }
  // URLs privées / signées (S3/R2/Supabase signed URLs, tokens)
  const sp = url.searchParams;
  if (
    sp.has('X-Amz-Signature') ||
    sp.has('Signature') ||
    sp.has('Policy') ||
    sp.has('Expires') ||
    sp.has('token') ||
    sp.has('sig') ||
    sp.has('access_token')
  ) {
    return true;
  }
  // Hôtes d'API / auth / paiement tiers
  const host = url.hostname.toLowerCase();
  if (
    host.includes('supabase.') ||
    host.includes('googleapis.com') ||
    host.includes('stripe.com') ||
    host.includes('paydunya.') ||
    host.includes('cinetpay.') ||
    host.includes('fedapay.') ||
    host.includes('wave.com')
  ) {
    return true;
  }
  return false;
}

function isStaticAsset(url) {
  return /\\.(?:png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|eot|css|js|mjs)$/i.test(url.pathname) ||
    url.pathname.includes('/api/pwa/icon') ||
    url.pathname.endsWith('/manifest.webmanifest');
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await Promise.allSettled(
        PRECACHE_URLS.map(async (assetUrl) => {
          try {
            const res = await fetch(assetUrl, { credentials: 'omit' });
            if (res && res.ok) {
              await cache.put(assetUrl, res);
            }
          } catch (_) {}
        })
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => {
            // Purge automatique de tous les anciens caches du même site
            // (changement de manifestVersion OU transfert agence -> tenant)
            if (key.startsWith(SITE_CACHE_PREFIX) && !ALLOWED_CACHES.has(key)) {
              return true;
            }
            return false;
          })
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // Autorise le cache uniquement pour les assets publics non signés
  if (isNetworkOnlyRequest(url)) {
    return;
  }

  // Navigation HTML dans le scope du tenant : network-first + fallback offline neutre
  if (req.mode === 'navigate') {
    if (url.origin !== self.location.origin) return;
    if (TENANT_SCOPE_PATH !== '/' && !url.pathname.startsWith(TENANT_SCOPE_PATH)) return;

    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response && response.ok && response.headers.get('content-type')?.includes('text/html')) {
            const copy = response.clone();
            caches.open(PAGES_CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          return new Response(OFFLINE_HTML, {
            status: 503,
            headers: {
              'Content-Type': 'text/html; charset=utf-8',
              'Cache-Control': 'no-store',
            },
          });
        })
    );
    return;
  }

  // Assets statiques publics & icônes du site : stale-while-revalidate
  if (isStaticAsset(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        const networkPromise = fetch(req)
          .then((res) => {
            if (res && (res.ok || res.type === 'opaque')) {
              cache.put(req, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
`;
}

// ---------------------------------------------------------------------------
// Générateur d'icône PNG neutre pure Node.js (aucune dépendance native)
// Garantit un PNG valide 180x180, 192x192, 512x512 ou 1200x630 sans fuite Nanasore.
// ---------------------------------------------------------------------------

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = sanitizeHexColor(hex, DEFAULT_NEUTRAL_THEME_COLOR).slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function generateNeutralSolidPng(params: {
  width: number;
  height: number;
  bgHex: string;
  accentHex?: string;
  maskable?: boolean;
}): Buffer {
  const width = Math.max(1, Math.min(1200, Math.floor(params.width)));
  const height = Math.max(1, Math.min(1200, Math.floor(params.height)));
  const [br, bg, bb] = hexToRgb(params.bgHex);
  const [ar, ag, ab] = hexToRgb(params.accentHex || '#ffffff');

  // Scanlines RGBA (filter byte 0 + width * 4 bytes)
  const stride = 1 + width * 4;
  const raw = Buffer.alloc(stride * height);
  const pad = params.maskable ? 0.2 : 0.14;
  const minX = Math.floor(width * pad);
  const maxX = Math.floor(width * (1 - pad));
  const minY = Math.floor(height * pad);
  const maxY = Math.floor(height * (1 - pad));
  const cx = width / 2;
  const cy = height / 2;
  const outerR = Math.min(width, height) * (params.maskable ? 0.24 : 0.28);
  const innerR = outerR * 0.56;

  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const i = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const inInnerFrame =
        width === height && x >= minX && x <= maxX && y >= minY && y <= maxY;
      const inRing = dist <= outerR && dist >= innerR;

      if (inRing) {
        raw[i] = ar;
        raw[i + 1] = ag;
        raw[i + 2] = ab;
        raw[i + 3] = 255;
      } else if (inInnerFrame) {
        // Légère nuance pour différencier l'embleme géométrique neutre
        raw[i] = Math.min(255, br + 12);
        raw[i + 1] = Math.min(255, bg + 12);
        raw[i + 2] = Math.min(255, bb + 12);
        raw[i + 3] = 255;
      } else {
        raw[i] = br;
        raw[i + 1] = bg;
        raw[i + 2] = bb;
        raw[i + 3] = 255;
      }
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const idat = deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

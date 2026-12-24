/**
 * Contrôleur de sécurité : Porte d'entrée discrète Master PIN → Studio de thème tenant
 *
 * Endpoints :
 * - POST /api/tenant/verify-master-pin   (vérification SHA-256 côté serveur + rate-limit 5 essais / 15 min + cookie HttpOnly)
 * - GET  /api/tenant/studio-session      (validation session cloisonnée + résumé abonnement essai/actif/expiré)
 * - POST /api/tenant/studio-logout       (révocation du cookie de session Studio)
 *
 * ZÉRO code de secours en dur. ZÉRO fuite du hash PIN côté client.
 */

import crypto from 'crypto';
import type { Express, Request, Response } from 'express';
import { getSupabaseClient } from '../../lib/supabase';
import { normalizeHost } from '../../lib/tenantPwa';

const STUDIO_COOKIE_NAME = 'tenant_studio_session';
const SESSION_TTL_SECONDS = 45 * 60; // 45 min (fenêtre stricte 30-60 min)
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_PIN_SALT = 'nana_master_pin_salt_v1';

interface AttemptRecord {
  count: number;
  lockedUntil: number;
  lastAttemptAt: number;
}

const attemptStore = new Map<string, AttemptRecord>();

function getSessionSecret(): string {
  return (
    process.env.TENANT_STUDIO_SESSION_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.INTERNAL_API_SECRET ||
    crypto.createHash('sha256').update(`tenant_studio:${process.env.SUPABASE_URL || 'local'}`).digest('hex')
  );
}

function getClientIp(req: Request): string {
  const cfIp = req.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) return cfIp.trim();
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim();
  return req.socket?.remoteAddress || req.ip || 'unknown';
}

function hashPinWithSalt(pin: string, salt: string = DEFAULT_PIN_SALT): string {
  return crypto.createHash('sha256').update(`${salt}:${pin.trim()}`).digest('hex');
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

interface StudioSessionPayload {
  tenantId: string;
  siteId: string;
  slug: string;
  host: string;
  iat: number;
  exp: number;
}

function signSessionToken(payload: StudioSessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string | undefined): StudioSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(data)
    .digest('base64url');
  if (!safeEqualString(sig, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as StudioSessionPayload;
    if (!payload?.tenantId || !payload?.exp) return null;
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

function buildCookieHeader(token: string, maxAgeSeconds: number, isHttps: boolean): string {
  const parts = [
    `${STUDIO_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isHttps || process.env.NODE_ENV === 'production') {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function extractRequestHost(req: Request): string {
  const forwarded = req.headers['x-forwarded-host'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.get('host') || '';
  return normalizeHost(raw);
}

function isRequestHttps(req: Request): boolean {
  const proto = req.headers['x-forwarded-proto'];
  if (typeof proto === 'string') return proto.split(',')[0].trim().toLowerCase() === 'https';
  return req.secure || req.protocol === 'https';
}

function computeSubscriptionSummary(tenantRow: Record<string, any> | null): {
  status: 'trial' | 'active' | 'expired';
  trialDaysLeft: number;
  planName: string;
} {
  const sub = tenantRow?.settings?.subscription || tenantRow?.subscription || {};
  const rawStatus = String(sub.status || tenantRow?.subscription_status || 'TRIALING').toUpperCase();
  const planName = String(sub.plan_name || sub.planName || 'Essai');

  if (rawStatus === 'ACTIVE') {
    return { status: 'active', trialDaysLeft: 0, planName };
  }
  if (rawStatus === 'EXPIRED' || rawStatus === 'CANCELLED') {
    return { status: 'expired', trialDaysLeft: 0, planName };
  }

  const trialEndRaw = sub.trial_ends_at || sub.trialEndsAt || tenantRow?.trial_ends_at;
  if (trialEndRaw) {
    const diffMs = new Date(trialEndRaw).getTime() - Date.now();
    if (Number.isFinite(diffMs)) {
      const days = Math.max(0, Math.ceil(diffMs / 86_400_000));
      return {
        status: days > 0 ? 'trial' : 'expired',
        trialDaysLeft: days,
        planName,
      };
    }
  }

  return { status: 'trial', trialDaysLeft: 30, planName };
}

async function resolveTenantRecord(params: {
  tenantId?: string;
  siteId?: string;
  slug?: string;
  host?: string;
}): Promise<Record<string, any> | null> {
  try {
    const supabase = getSupabaseClient(true);
    if (params.tenantId) {
      const { data } = await supabase
        .from('tenants')
        .select('*')
        .eq('id', params.tenantId)
        .limit(1)
        .maybeSingle();
      if (data) return data;
    }
    if (params.slug) {
      const { data } = await supabase
        .from('tenants')
        .select('*')
        .eq('slug', params.slug.toLowerCase())
        .limit(1)
        .maybeSingle();
      if (data) return data;
    }
    if (params.host) {
      const cleanHost = normalizeHost(params.host);
      const withoutWww = cleanHost.replace(/^www\./, '');
      const { data } = await supabase
        .from('tenants')
        .select('*')
        .in('custom_domain', [withoutWww, `www.${withoutWww}`])
        .limit(1)
        .maybeSingle();
      if (data) return data;

      // Fallback rétrocompatible app_registry (`custom_domain_<host>`)
      const { data: regRow } = await supabase
        .from('app_registry')
        .select('*')
        .in('key', [`custom_domain_${withoutWww}`, `custom_domain_${cleanHost}`])
        .limit(1)
        .maybeSingle();
      if (regRow?.config_json) {
        const cfg = regRow.config_json as Record<string, any>;
        return {
          id: cfg.siteId || cfg.storeId || regRow.tenant_id,
          owner_id: cfg.ownerId || regRow.tenant_id,
          slug: cfg.slug || withoutWww.split('.')[0],
          name: cfg.storeName || cfg.schoolName || withoutWww,
          custom_domain: cfg.customDomain || withoutWww,
          settings: cfg.settings || {},
          master_pin: cfg.masterPin || cfg.master_pin || cfg.settings?.masterPin || null,
        };
      }
    }
  } catch (err) {
    console.warn('[TenantStudioAccess] Erreur lookup tenant:', err);
  }
  return null;
}

async function resolveStoredPinHash(tenantRow: Record<string, any>): Promise<string | null> {
  const direct =
    tenantRow.master_pin ||
    tenantRow.master_pin_hash ||
    tenantRow.settings?.masterPin ||
    tenantRow.settings?.security?.masterPin ||
    tenantRow.settings?.pinHash;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();

  // Vérifier aussi sur le profil propriétaire (table `profiles`) si présent
  const ownerId = tenantRow.owner_id || tenantRow.user_id;
  if (ownerId) {
    try {
      const supabase = getSupabaseClient(true);
      const { data: profile } = await supabase
        .from('profiles')
        .select('master_pin, pin_code')
        .eq('id', ownerId)
        .limit(1)
        .maybeSingle();
      const fromProfile = profile?.master_pin || profile?.pin_code;
      if (typeof fromProfile === 'string' && fromProfile.trim()) {
        return fromProfile.trim();
      }
    } catch {
      // Colonnes optionnelles
    }
  }

  return null;
}

function verifyPinStrictly(enteredPin: string, storedHashOrPin: string): boolean {
  const cleanEntered = enteredPin.trim();
  const cleanStored = storedHashOrPin.trim();
  if (!cleanEntered || !cleanStored) return false;

  // Format SHA-256 hexadécimal (64 caractères) : standard du projet
  if (cleanStored.length === 64 && /^[0-9a-fA-F]+$/.test(cleanStored)) {
    const candidateHash = hashPinWithSalt(cleanEntered);
    return safeEqualString(candidateHash.toLowerCase(), cleanStored.toLowerCase());
  }

  // Fallback comparaison temps constant si la base stocke encore un PIN brut non migré
  return safeEqualString(cleanEntered, cleanStored);
}

/**
 * Attache les endpoints sécurisés d'accès discret au Studio de thème tenant.
 */
export function attachTenantStudioAccessRoutes(app: Express): void {
  // POST /api/tenant/verify-master-pin
  app.post('/api/tenant/verify-master-pin', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    const ip = getClientIp(req);
    const reqHost = extractRequestHost(req);
    const rawPin = String(req.body?.pin ?? '').trim();
    const rawTenantId = String(req.body?.tenantId ?? '').trim();
    const rawSiteId = String(req.body?.siteId ?? '').trim();
    const rawSlug = String(req.body?.slug ?? '').trim();

    if (!/^\d{4,6}$/.test(rawPin)) {
      res.status(400).json({
        success: false,
        error: 'Format de PIN invalide (4 à 6 chiffres requis).',
      });
      return;
    }

    const rateKey = `${ip}::${rawTenantId || rawSlug || reqHost}`;
    const now = Date.now();
    const record = attemptStore.get(rateKey);

    if (record && record.lockedUntil > now) {
      const retryAfterSeconds = Math.ceil((record.lockedUntil - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSeconds));
      res.status(429).json({
        success: false,
        locked: true,
        retryAfterSeconds,
        error: `Trop de tentatives échouées. Accès verrouillé pendant ${Math.ceil(retryAfterSeconds / 60)} min.`,
      });
      return;
    }

    const tenantRow = await resolveTenantRecord({
      tenantId: rawTenantId || undefined,
      siteId: rawSiteId || undefined,
      slug: rawSlug || undefined,
      host: reqHost,
    });

    if (!tenantRow) {
      res.status(404).json({
        success: false,
        error: 'Site introuvable.',
      });
      return;
    }

    const storedPin = await resolveStoredPinHash(tenantRow);
    const isValid = storedPin ? verifyPinStrictly(rawPin, storedPin) : false;

    if (!isValid) {
      const prevCount = record && record.lockedUntil <= now && now - record.lastAttemptAt < LOCKOUT_MS ? record.count : 0;
      const nextCount = prevCount + 1;
      const isNowLocked = nextCount >= MAX_FAILED_ATTEMPTS;

      attemptStore.set(rateKey, {
        count: nextCount,
        lockedUntil: isNowLocked ? now + LOCKOUT_MS : 0,
        lastAttemptAt: now,
      });

      if (isNowLocked) {
        const retryAfterSeconds = Math.ceil(LOCKOUT_MS / 1000);
        res.setHeader('Retry-After', String(retryAfterSeconds));
        res.status(429).json({
          success: false,
          locked: true,
          attemptsRemaining: 0,
          retryAfterSeconds,
          error: 'Trop de tentatives échouées. Accès verrouillé pendant 15 minutes.',
        });
        return;
      }

      res.status(401).json({
        success: false,
        locked: false,
        attemptsRemaining: MAX_FAILED_ATTEMPTS - nextCount,
        error: `Code PIN incorrect. ${MAX_FAILED_ATTEMPTS - nextCount} tentative(s) restante(s).`,
      });
      return;
    }

    // Succès : réinitialiser le compteur et émettre un cookie HttpOnly cloisonné au tenant
    attemptStore.delete(rateKey);

    const tenantId = String(tenantRow.owner_id || tenantRow.id);
    const siteId = String(tenantRow.id || rawSiteId || tenantId);
    const slug = String(tenantRow.slug || rawSlug || siteId);

    const payload: StudioSessionPayload = {
      tenantId,
      siteId,
      slug,
      host: reqHost,
      iat: now,
      exp: now + SESSION_TTL_SECONDS * 1000,
    };

    const token = signSessionToken(payload);
    res.setHeader('Set-Cookie', buildCookieHeader(token, SESSION_TTL_SECONDS, isRequestHttps(req)));

    const subscription = computeSubscriptionSummary(tenantRow);

    res.status(200).json({
      success: true,
      session: {
        tenantId,
        siteId,
        slug,
        expiresAt: payload.exp,
        subscription,
      },
    });
  });

  // GET /api/tenant/studio-session
  app.get('/api/tenant/studio-session', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const cookies = parseCookies(req.headers.cookie);
    const payload = verifySessionToken(cookies[STUDIO_COOKIE_NAME]);

    if (!payload) {
      res.status(401).json({ authenticated: false });
      return;
    }

    // Vérification de cloisonnement strict sur le host courant si présent
    const currentHost = extractRequestHost(req);
    if (payload.host && currentHost && payload.host !== currentHost) {
      res.status(401).json({ authenticated: false, error: 'SESSION_HOST_MISMATCH' });
      return;
    }

    const tenantRow = await resolveTenantRecord({ tenantId: payload.siteId, slug: payload.slug });
    const subscription = computeSubscriptionSummary(tenantRow);

    res.status(200).json({
      authenticated: true,
      session: {
        tenantId: payload.tenantId,
        siteId: payload.siteId,
        slug: payload.slug,
        expiresAt: payload.exp,
        subscription,
      },
    });
  });

  // POST /api/tenant/studio-logout
  app.post('/api/tenant/studio-logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Set-Cookie', buildCookieHeader('', 0, isRequestHttps(req)));
    res.status(200).json({ success: true });
  });
}

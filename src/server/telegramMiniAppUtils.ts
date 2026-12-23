/**
 * Utilitaires purs pour la commande Telegram /sites et la Mini App Telegram.
 * Aucune dépendance externe (uniquement `crypto`) afin de rester 100% testable unitairement.
 */

import crypto from 'crypto';

export interface SiteRecord {
  id: string;
  name: string;
  slug: string;
  url: string;
  is_active: boolean;
  tenant_id?: string | null;
}

export interface InlineKeyboardButton {
  text: string;
  url?: string;
  callback_data?: string;
  web_app?: { url: string };
}

export interface SitesKeyboardResult {
  text: string;
  reply_markup: { inline_keyboard: InlineKeyboardButton[][] };
  page: number;
  totalPages: number;
  totalSites: number;
}

export interface InitDataValidationSuccess {
  ok: true;
  authDate: number;
  queryId: string | null;
  startParam: string | null;
  user: {
    id: number;
    first_name?: string;
    last_name?: string;
    username?: string;
    language_code?: string;
  } | null;
  chatId: number | null;
}

export interface InitDataValidationFailure {
  ok: false;
  reason:
    | 'missing_init_data'
    | 'missing_bot_token'
    | 'missing_hash'
    | 'invalid_hash_format'
    | 'missing_auth_date'
    | 'invalid_auth_date'
    | 'expired_auth_date'
    | 'invalid_signature';
  error: string;
}

export type InitDataValidationResult = InitDataValidationSuccess | InitDataValidationFailure;

export const DEFAULT_SITES_PAGE_SIZE = 5;
export const DEFAULT_INIT_DATA_MAX_AGE_SEC = 3600;
export const DEFAULT_TENANT_BASE_DOMAIN = 'nsore.shop';

export function getMiniAppBaseUrl(): string {
  const raw = String(process.env.MINI_APP_URL || 'https://nsore.shop/mini-app').trim();
  return raw.replace(/\/+$/, '');
}

export function sanitizeSlug(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63);
}

export function isValidHttpsUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function truncateLabel(label: string, maxLen = 28): string {
  const clean = String(label || '').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
}

export function normalizeSiteRecord(raw: any): SiteRecord | null {
  if (!raw || typeof raw !== 'object') return null;

  const isActive =
    typeof raw.is_active === 'boolean'
      ? raw.is_active
      : typeof raw.isActive === 'boolean'
        ? raw.isActive
        : raw.status
          ? String(raw.status).toLowerCase() === 'active'
          : true;

  const slug = sanitizeSlug(raw.slug || raw.subdomain || raw.storeSlug || raw.id);
  if (!slug) return null;

  const id = String(raw.id || raw.store_id || slug).trim();
  const name = String(raw.name || raw.storeName || raw.title || slug).trim() || slug;
  const candidateUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
  const url = isValidHttpsUrl(candidateUrl)
    ? candidateUrl
    : `https://${slug}.${DEFAULT_TENANT_BASE_DOMAIN}`;
  const tenantIdRaw = raw.tenant_id ?? raw.tenantId ?? null;
  const tenant_id = tenantIdRaw !== null && tenantIdRaw !== undefined && String(tenantIdRaw).trim()
    ? String(tenantIdRaw).trim()
    : null;

  return { id, name, slug, url, is_active: isActive, tenant_id };
}

export function buildMiniAppSiteUrl(slug: string, miniAppBaseUrl = getMiniAppBaseUrl()): string {
  const base = miniAppBaseUrl.replace(/\/+$/, '');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}site=${encodeURIComponent(slug)}`;
}

/**
 * Formate le message + clavier inline paginé pour la commande /sites (5 sites par page par défaut).
 */
export function buildSitesInlineKeyboard(
  sites: SiteRecord[],
  options?: {
    page?: number;
    pageSize?: number;
    miniAppBaseUrl?: string;
    botLabel?: string;
  }
): SitesKeyboardResult {
  const activeSites = sites.filter((s) => s && s.is_active !== false && s.slug);
  const pageSize = Math.max(1, Math.min(10, Math.floor(options?.pageSize ?? DEFAULT_SITES_PAGE_SIZE)));
  const totalSites = activeSites.length;
  const totalPages = Math.max(1, Math.ceil(totalSites / pageSize));
  const requestedPage = Number.isFinite(Number(options?.page)) ? Math.floor(Number(options?.page)) : 1;
  const page = Math.max(1, Math.min(totalPages, requestedPage));
  const miniAppBaseUrl = (options?.miniAppBaseUrl || getMiniAppBaseUrl()).replace(/\/+$/, '');

  if (totalSites === 0) {
    return {
      text: 'Aucun site actif disponible pour le moment.',
      reply_markup: {
        inline_keyboard: [[{ text: '📱 Ouvrir la Mini App', web_app: { url: miniAppBaseUrl } }]],
      },
      page: 1,
      totalPages: 1,
      totalSites: 0,
    };
  }

  const startIdx = (page - 1) * pageSize;
  const slice = activeSites.slice(startIdx, startIdx + pageSize);
  const inline_keyboard: InlineKeyboardButton[][] = [];

  for (const site of slice) {
    const label = truncateLabel(site.name || site.slug, 22);
    const webAppUrl = buildMiniAppSiteUrl(site.slug, miniAppBaseUrl);
    const siteUrl = isValidHttpsUrl(site.url)
      ? site.url
      : `https://${site.slug}.${DEFAULT_TENANT_BASE_DOMAIN}`;

    inline_keyboard.push([
      { text: `📱 ${label}`, web_app: { url: webAppUrl } },
      { text: '🌐 Ouvrir', url: siteUrl },
    ]);
  }

  if (totalPages > 1) {
    const navRow: InlineKeyboardButton[] = [];
    if (page > 1) {
      navRow.push({ text: '◀️ Précédent', callback_data: `sites:page:${page - 1}` });
    }
    navRow.push({ text: `${page}/${totalPages}`, callback_data: 'sites:noop' });
    if (page < totalPages) {
      navRow.push({ text: 'Suivant ▶️', callback_data: `sites:page:${page + 1}` });
    }
    inline_keyboard.push(navRow);
  }

  const header = options?.botLabel
    ? `🗂️ Sites actifs (${options.botLabel}) — page ${page}/${totalPages}`
    : `🗂️ Sites actifs — page ${page}/${totalPages}`;
  const lines = slice.map((s, idx) => `${startIdx + idx + 1}. ${s.name}`);

  return {
    text: `${header}\n\n${lines.join('\n')}\n\nChoisissez un site pour l'ouvrir dans la Mini App ou dans le navigateur.`,
    reply_markup: { inline_keyboard },
    page,
    totalPages,
    totalSites,
  };
}

/**
 * Validation HMAC-SHA256 de Telegram.WebApp.initData côté serveur.
 * Spec officielle : secret_key = HMAC_SHA256("WebAppData", bot_token)
 *                   hash = HMAC_SHA256(secret_key, sorted_data_check_string).hex()
 */
export function validateTelegramInitData(
  initDataRaw: string,
  botToken: string,
  options?: { maxAgeSec?: number; nowSec?: number }
): InitDataValidationResult {
  const raw = String(initDataRaw || '').trim();
  if (!raw) {
    return { ok: false, reason: 'missing_init_data', error: 'initData Telegram manquant.' };
  }

  const token = String(botToken || '').trim();
  if (!token) {
    return { ok: false, reason: 'missing_bot_token', error: 'Bot token non configuré côté serveur.' };
  }

  const params = new URLSearchParams(raw);
  const hash = String(params.get('hash') || '').trim().toLowerCase();
  if (!hash) {
    return { ok: false, reason: 'missing_hash', error: 'Signature hash manquante dans initData.' };
  }
  if (!/^[a-f0-9]{64}$/.test(hash)) {
    return { ok: false, reason: 'invalid_hash_format', error: 'Format de hash invalide.' };
  }

  const authDateRaw = params.get('auth_date');
  if (!authDateRaw) {
    return { ok: false, reason: 'missing_auth_date', error: 'auth_date manquant dans initData.' };
  }
  const authDate = Number(authDateRaw);
  if (!Number.isFinite(authDate) || authDate <= 0 || !Number.isInteger(authDate)) {
    return { ok: false, reason: 'invalid_auth_date', error: 'auth_date invalide.' };
  }

  const maxAgeSec = options?.maxAgeSec ?? DEFAULT_INIT_DATA_MAX_AGE_SEC;
  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  // Tolère un léger décalage d'horloge (+60s max dans le futur)
  if (nowSec - authDate > maxAgeSec || authDate - nowSec > 60) {
    return { ok: false, reason: 'expired_auth_date', error: 'Session Telegram initData expirée.' };
  }

  const pairs: string[] = [];
  for (const [key, value] of params.entries()) {
    if (key === 'hash') continue;
    pairs.push(`${key}=${value}`);
  }
  pairs.sort((a, b) => a.localeCompare(b));
  const dataCheckString = pairs.join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token, 'utf8').digest();
  const computedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString, 'utf8')
    .digest('hex');

  const providedBuf = Buffer.from(hash, 'hex');
  const computedBuf = Buffer.from(computedHash, 'hex');
  if (providedBuf.length !== computedBuf.length || !crypto.timingSafeEqual(providedBuf, computedBuf)) {
    return { ok: false, reason: 'invalid_signature', error: 'Signature HMAC initData invalide.' };
  }

  let user: InitDataValidationSuccess['user'] = null;
  const rawUser = params.get('user');
  if (rawUser) {
    try {
      const parsed = JSON.parse(rawUser);
      if (parsed && typeof parsed.id === 'number') {
        user = {
          id: parsed.id,
          ...(typeof parsed.first_name === 'string' ? { first_name: parsed.first_name } : {}),
          ...(typeof parsed.last_name === 'string' ? { last_name: parsed.last_name } : {}),
          ...(typeof parsed.username === 'string' ? { username: parsed.username } : {}),
          ...(typeof parsed.language_code === 'string' ? { language_code: parsed.language_code } : {}),
        };
      }
    } catch {
      user = null;
    }
  }

  let chatId: number | null = user?.id ?? null;
  const rawChat = params.get('chat');
  if (rawChat) {
    try {
      const parsedChat = JSON.parse(rawChat);
      if (parsedChat && typeof parsedChat.id === 'number') {
        chatId = parsedChat.id;
      }
    } catch {
      // Garde user.id en repli
    }
  }

  return {
    ok: true,
    authDate,
    queryId: params.get('query_id') || null,
    startParam: params.get('start_param') || null,
    user,
    chatId,
  };
}

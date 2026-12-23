/**
 * Contrôleur Webhook Telegram sécurisé & multi-tenant pour le backend isolé
 * nanaswitch-bot (https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run)
 *
 * Routes Webhook (séparées de nanasore.com / nsore.shop) :
 * - POST /api/telegram/webhook           (bot par défaut via TELEGRAM_BOT_TOKEN)
 * - POST /api/telegram/webhook/:botKey   (multi-tenant : 1 bot chiffré par tenant)
 * - POST /telegram/webhook               (alias interne de rétrocompatibilité)
 * - POST /webhook/telegram               (alias interne de rétrocompatibilité)
 * - ALL  (méthode != POST)               -> 405 Method Not Allowed (JSON)
 *
 * Routes de configuration Studio de thèmes (côté serveur uniquement) :
 * - POST /api/tenant/telegram-bot/configure
 *     1. Valide le token via getMe (côté serveur uniquement)
 *     2. Chiffre le token au repos (AES-256-GCM)
 *     3. Enregistre le webhook sur nanaswitch-bot/api/telegram/webhook/<botKey>
 *        avec un secret_token dédié au tenant
 *     4. Ne renvoie JAMAIS le token en clair au frontend
 * - GET  /api/tenant/telegram-bot/status?tenantId=<id>
 *     Retourne uniquement les métadonnées publiques (configured, botUsername, botKey, webhookUrl).
 *
 * Sécurité :
 * - Validation timing-safe de `x-telegram-bot-api-secret-token` (401/403, jamais 200 silencieux).
 * - Aucun token ni secret n'est jamais loggé.
 * - Gestion explicite des erreurs HTTP Telegram (!res.ok -> log statut + corps JSON).
 */

import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';
import { getSupabaseClient } from '../../lib/supabase';
import {
  buildSitesInlineKeyboard,
  getMiniAppBaseUrl,
  sanitizeSlug,
  validateTelegramInitData,
  type InlineKeyboardButton,
} from './telegramMiniAppUtils';
import { getActiveSites } from './telegramSitesService';

const DEFAULT_WEBHOOK_BASE_URL =
  process.env.TELEGRAM_WEBHOOK_BASE_URL || 'https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run';

const TELEGRAM_DEFAULT_WEBHOOK_PATHS = [
  '/api/telegram/webhook',
  '/telegram/webhook',
  '/webhook/telegram',
] as const;

const MAX_PROCESSED_UPDATES = 2000;
const processedUpdateKeys = new Set<string>();
const botUsernameCache = new Map<string, string>();

async function resolveBotUsername(botToken: string): Promise<string | null> {
  if (!botToken) return null;
  const cacheKey = crypto.createHash('sha256').update(botToken, 'utf8').digest('hex').slice(0, 16);
  const cached = botUsernameCache.get(cacheKey);
  if (cached) return cached;
  try {
    const resp = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    const json = await resp.json().catch(() => null);
    const username = json?.ok && json?.result?.username ? String(json.result.username).trim() : '';
    if (username) {
      botUsernameCache.set(cacheKey, username);
      return username;
    }
  } catch (err: any) {
    console.warn(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'warn',
        event: 'get_me_username_failed',
        error: err?.message || String(err),
        timestamp: new Date().toISOString(),
      })
    );
  }
  return null;
}

// ---------------------------------------------------------------------------
// Utilitaires cryptographiques (timing-safe + chiffrement AES-256-GCM)
// ---------------------------------------------------------------------------

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeSecretEquals(provided: string, expected: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(provided), sha256Buffer(expected));
}

function getEncryptionKey(): Buffer {
  const raw =
    process.env.TELEGRAM_BOT_ENCRYPTION_KEY ||
    process.env.TELEGRAM_WEBHOOK_SECRET ||
    '';
  if (!raw.trim()) {
    throw new Error('TELEGRAM_BOT_ENCRYPTION_KEY is not configured on the server.');
  }
  return crypto.createHash('sha256').update(raw.trim(), 'utf8').digest();
}

export function encryptBotToken(plainToken: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainToken, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${authTag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptBotToken(payload: string): string {
  const parts = String(payload || '').split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted bot token format.');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const encrypted = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

function detectUpdateType(update: Record<string, any> | null | undefined): string {
  if (!update || typeof update !== 'object') return 'unknown';
  const knownKeys = [
    'message',
    'edited_message',
    'channel_post',
    'edited_channel_post',
    'callback_query',
    'inline_query',
    'chosen_inline_result',
    'shipping_query',
    'pre_checkout_query',
    'poll',
    'poll_answer',
    'my_chat_member',
    'chat_member',
    'chat_join_request',
  ];
  for (const key of knownKeys) {
    if (key in update) return key;
  }
  return 'other';
}

function extractLogFields(req: Request) {
  const update = req.body && typeof req.body === 'object' ? (req.body as Record<string, any>) : null;
  const message = update?.message || update?.edited_message || update?.channel_post || null;
  const chatId = message?.chat?.id ?? update?.callback_query?.message?.chat?.id ?? null;
  const text = typeof message?.text === 'string' ? message.text.slice(0, 200) : null;
  const rawSecret = req.get('x-telegram-bot-api-secret-token');
  return {
    update,
    updateId: update?.update_id ?? null,
    updateType: detectUpdateType(update),
    chatId,
    text,
    secretHeaderPresent: typeof rawSecret === 'string' && rawSecret.trim().length > 0,
    providedSecret: typeof rawSecret === 'string' ? rawSecret.trim() : '',
  };
}

function markUpdateProcessed(scopeKey: string, updateId: number): boolean {
  const compositeKey = `${scopeKey}:${updateId}`;
  if (processedUpdateKeys.has(compositeKey)) {
    return false;
  }
  if (processedUpdateKeys.size >= MAX_PROCESSED_UPDATES) {
    const oldest = processedUpdateKeys.values().next().value;
    if (typeof oldest === 'string') {
      processedUpdateKeys.delete(oldest);
    }
  }
  processedUpdateKeys.add(compositeKey);
  return true;
}

// ---------------------------------------------------------------------------
// Résolution des bots tenants en base (app_registry)
// ---------------------------------------------------------------------------

interface ResolvedBotContext {
  botKey: string | null;
  tenantId: string | null;
  botUsername: string | null;
  secretToken: string;
  botToken: string;
}

async function resolveTenantBotByKey(botKey: string): Promise<ResolvedBotContext | null> {
  const cleanKey = botKey.trim();
  if (!/^[a-zA-Z0-9_-]{8,80}$/.test(cleanKey)) {
    return null;
  }

  const supabase = getSupabaseClient(true);
  const { data, error } = await supabase
    .from('app_registry')
    .select('tenant_id, config_json')
    .eq('key', `telegram_bot_${cleanKey}`)
    .eq('module_key', 'telegram_bot')
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'tenant_bot_lookup_error',
        bot_key: cleanKey,
        error: error.message,
        timestamp: new Date().toISOString(),
      })
    );
    return null;
  }

  if (!data?.config_json) return null;
  const cfg = data.config_json as Record<string, any>;
  if (!cfg.secret_token || !cfg.bot_token_enc) return null;

  const botToken = decryptBotToken(String(cfg.bot_token_enc));
  return {
    botKey: cleanKey,
    tenantId: String(data.tenant_id || cfg.tenant_id || '') || null,
    botUsername: typeof cfg.bot_username === 'string' ? cfg.bot_username : null,
    secretToken: String(cfg.secret_token),
    botToken,
  };
}

// ---------------------------------------------------------------------------
// Middleware de validation du secret Telegram (timing-safe)
// ---------------------------------------------------------------------------

export function verifyTelegramWebhookSecret(req: Request, res: Response, next: NextFunction): void {
  const fields = extractLogFields(req);
  const expectedSecret = String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();

  if (!expectedSecret) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'secret_not_configured',
        update_id: fields.updateId,
        chat_id: fields.chatId,
        secret_header_present: fields.secretHeaderPresent,
        secret_status: 'server_secret_missing',
        path: req.path,
        timestamp: new Date().toISOString(),
      })
    );
    res.status(503).json({
      ok: false,
      error: 'TELEGRAM_WEBHOOK_SECRET is not configured on the server.',
    });
    return;
  }

  if (!fields.providedSecret) {
    console.warn(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'warn',
        event: 'unauthorized_missing_secret',
        update_id: fields.updateId,
        chat_id: fields.chatId,
        secret_header_present: false,
        secret_status: 'missing',
        path: req.path,
        timestamp: new Date().toISOString(),
      })
    );
    res.status(401).json({
      ok: false,
      error: 'Missing X-Telegram-Bot-Api-Secret-Token header.',
    });
    return;
  }

  if (!timingSafeSecretEquals(fields.providedSecret, expectedSecret)) {
    console.warn(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'warn',
        event: 'forbidden_invalid_secret',
        update_id: fields.updateId,
        chat_id: fields.chatId,
        secret_header_present: true,
        secret_status: 'invalid',
        path: req.path,
        timestamp: new Date().toISOString(),
      })
    );
    res.status(403).json({
      ok: false,
      error: 'Invalid X-Telegram-Bot-Api-Secret-Token header.',
    });
    return;
  }

  next();
}

// ---------------------------------------------------------------------------
// Client d'envoi Telegram (`sendMessage`) avec gestion explicite des erreurs
// ---------------------------------------------------------------------------

async function sendTelegramMessage(params: {
  botToken: string;
  chatId: number | string;
  text: string;
  updateId: number | null;
  botKey: string | null;
  tenantId: string | null;
  replyMarkup?: { inline_keyboard: InlineKeyboardButton[][] };
}): Promise<boolean> {
  const { botToken, chatId, text, updateId, botKey, tenantId, replyMarkup } = params;

  if (!botToken) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'bot_token_missing',
        update_id: updateId,
        chat_id: chatId,
        bot_key: botKey,
        tenant_id: tenantId,
        hint: 'Set TELEGRAM_BOT_TOKEN on Northflank for the default bot.',
        timestamp: new Date().toISOString(),
      })
    );
    return false;
  }

  try {
    const payload: Record<string, any> = {
      chat_id: chatId,
      text,
    };
    if (replyMarkup) {
      payload.reply_markup = replyMarkup;
    }

    const resp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    const jsonBody = await resp.json().catch(async () => ({
      raw: (await resp.text().catch(() => '')).slice(0, 500),
    }));

    if (!resp.ok || (jsonBody && jsonBody.ok === false)) {
      console.error(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'error',
          event: 'send_message_failed',
          update_id: updateId,
          chat_id: chatId,
          bot_key: botKey,
          tenant_id: tenantId,
          http_status: resp.status,
          telegram_response: jsonBody,
          timestamp: new Date().toISOString(),
        })
      );
      return false;
    }

    console.log(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'info',
        event: 'send_message_ok',
        update_id: updateId,
        chat_id: chatId,
        bot_key: botKey,
        tenant_id: tenantId,
        message_id: jsonBody?.result?.message_id ?? null,
        timestamp: new Date().toISOString(),
      })
    );
    return true;
  } catch (err: any) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'send_message_exception',
        update_id: updateId,
        chat_id: chatId,
        bot_key: botKey,
        tenant_id: tenantId,
        error: err?.message || String(err),
        timestamp: new Date().toISOString(),
      })
    );
    return false;
  }
}

// ---------------------------------------------------------------------------
// Helpers callback_query & editMessageText (pagination /sites)
// ---------------------------------------------------------------------------

async function answerTelegramCallbackQuery(params: {
  botToken: string;
  callbackQueryId: string;
  text?: string;
}): Promise<boolean> {
  const { botToken, callbackQueryId, text } = params;
  if (!botToken || !callbackQueryId) return false;
  try {
    const body: Record<string, any> = { callback_query_id: callbackQueryId };
    if (text) body.text = text;
    const resp = await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

async function editTelegramMessageText(params: {
  botToken: string;
  chatId: number | string;
  messageId: number;
  text: string;
  replyMarkup?: { inline_keyboard: InlineKeyboardButton[][] };
}): Promise<boolean> {
  const { botToken, chatId, messageId, text, replyMarkup } = params;
  if (!botToken || !chatId || !messageId) return false;
  try {
    const body: Record<string, any> = {
      chat_id: chatId,
      message_id: messageId,
      text,
    };
    if (replyMarkup) body.reply_markup = replyMarkup;
    const resp = await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) {
      const jsonBody = await resp.json().catch(() => null);
      // Telegram renvoie 400 "message is not modified" si l'utilisateur clique sur la même page
      if (jsonBody?.description?.includes('message is not modified')) {
        return true;
      }
      console.warn(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'warn',
          event: 'edit_message_failed',
          chat_id: chatId,
          message_id: messageId,
          http_status: resp.status,
          telegram_response: jsonBody,
          timestamp: new Date().toISOString(),
        })
      );
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Traitement d'un update Telegram (idempotent par update_id)
// ---------------------------------------------------------------------------

async function handleTelegramUpdate(
  update: Record<string, any> | null,
  ctx: ResolvedBotContext
): Promise<void> {
  if (!update) return;

  const updateId = typeof update.update_id === 'number' ? update.update_id : null;
  const updateType = detectUpdateType(update);
  const scopeKey = ctx.botKey || 'default';

  if (updateId !== null && !markUpdateProcessed(scopeKey, updateId)) {
    console.log(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'info',
        event: 'duplicate_update_skipped',
        update_id: updateId,
        update_type: updateType,
        bot_key: ctx.botKey,
        tenant_id: ctx.tenantId,
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  // Gestion des boutons inline de pagination (/sites)
  if (update.callback_query) {
    const cq = update.callback_query;
    const cqId = typeof cq.id === 'string' ? cq.id : '';
    const cqData = typeof cq.data === 'string' ? cq.data.trim() : '';
    const cqChatId = cq.message?.chat?.id ?? cq.from?.id ?? null;
    const cqMessageId = typeof cq.message?.message_id === 'number' ? cq.message.message_id : null;

    if (cqData === 'sites:noop') {
      await answerTelegramCallbackQuery({ botToken: ctx.botToken, callbackQueryId: cqId });
      return;
    }

    const pageMatch = cqData.match(/^sites:page:(\d+)$/);
    if (pageMatch && cqChatId) {
      const requestedPage = Number(pageMatch[1]);
      await answerTelegramCallbackQuery({ botToken: ctx.botToken, callbackQueryId: cqId });

      const resolvedUsername =
        ctx.botUsername || (ctx.botToken ? await resolveBotUsername(ctx.botToken) : null);
      const botLabel = resolvedUsername ? `@${resolvedUsername}` : undefined;

      const { sites } = await getActiveSites();
      const kb = buildSitesInlineKeyboard(sites, {
        page: requestedPage,
        pageSize: 5,
        miniAppBaseUrl: getMiniAppBaseUrl(),
        botLabel,
      });

      if (cqMessageId) {
        const edited = await editTelegramMessageText({
          botToken: ctx.botToken,
          chatId: cqChatId,
          messageId: cqMessageId,
          text: kb.text,
          replyMarkup: kb.reply_markup,
        });
        if (!edited) {
          await sendTelegramMessage({
            botToken: ctx.botToken,
            chatId: cqChatId,
            text: kb.text,
            replyMarkup: kb.reply_markup,
            updateId,
            botKey: ctx.botKey,
            tenantId: ctx.tenantId,
          });
        }
      } else {
        await sendTelegramMessage({
          botToken: ctx.botToken,
          chatId: cqChatId,
          text: kb.text,
          replyMarkup: kb.reply_markup,
          updateId,
          botKey: ctx.botKey,
          tenantId: ctx.tenantId,
        });
      }
      return;
    }

    await answerTelegramCallbackQuery({ botToken: ctx.botToken, callbackQueryId: cqId });
    return;
  }

  const message = update.message || update.edited_message || update.channel_post;
  const chatId = message?.chat?.id ?? update.callback_query?.message?.chat?.id ?? null;
  const rawText: string = typeof message?.text === 'string' ? message.text.trim() : '';
  const command = rawText.startsWith('/') ? rawText.split(/\s+/)[0].split('@')[0].toLowerCase() : '';

  if (!chatId) {
    console.log(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'info',
        event: 'update_no_chat_id',
        update_id: updateId,
        update_type: updateType,
        bot_key: ctx.botKey,
        tenant_id: ctx.tenantId,
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  const resolvedUsername =
    ctx.botUsername || (ctx.botToken ? await resolveBotUsername(ctx.botToken) : null);
  const botLabel = resolvedUsername ? `@${resolvedUsername}` : 'Votre bot';
  let replyText: string | null = null;
  let replyMarkup: { inline_keyboard: InlineKeyboardButton[][] } | undefined;

  if (command === '/start') {
    const firstName = typeof message?.from?.first_name === 'string' ? message.from.first_name.trim() : '';
    const greeting = firstName ? `Bonjour ${firstName} !` : 'Bonjour !';
    replyText = `${greeting}\n✅ ${botLabel} est bien connecté et opérationnel.\n\nCommandes disponibles :\n/sites — Voir les sites & Mini App\n/status — État du service\n/ping — Test rapide\n/help — Aide`;
    replyMarkup = {
      inline_keyboard: [
        [
          { text: '🗂️ Voir les sites', callback_data: 'sites:page:1' },
          { text: '📱 Mini App', web_app: { url: getMiniAppBaseUrl() } },
        ],
      ],
    };
  } else if (command === '/sites') {
    const argParts = rawText.split(/\s+/);
    const parsedPage = argParts.length > 1 ? Number(argParts[1]) : 1;
    const { sites } = await getActiveSites();
    const kb = buildSitesInlineKeyboard(sites, {
      page: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
      pageSize: 5,
      miniAppBaseUrl: getMiniAppBaseUrl(),
      botLabel: resolvedUsername ? `@${resolvedUsername}` : undefined,
    });
    replyText = kb.text;
    replyMarkup = kb.reply_markup;
  } else if (command === '/ping') {
    replyText = `🏓 pong — ${botLabel} actif.`;
  } else if (command === '/status') {
    const uptime = Math.floor(process.uptime());
    replyText = `🟢 ${botLabel} en ligne\nUptime : ${uptime}s\nChat ID : ${chatId}`;
  } else if (command === '/help') {
    replyText = `Commandes disponibles :\n/start — Démarrer / vérifier la connexion\n/sites — Liste paginée des sites & Mini App\n/status — État du serveur\n/ping — Test rapide\n/help — Afficher cette aide`;
  } else if (rawText) {
    // Réponse explicite aux messages texte de test
    replyText = `✅ Message reçu par ${botLabel} : "${rawText.slice(0, 120)}"`;
  }

  if (replyText) {
    await sendTelegramMessage({
      botToken: ctx.botToken,
      chatId,
      text: replyText,
      replyMarkup,
      updateId,
      botKey: ctx.botKey,
      tenantId: ctx.tenantId,
    });
  }
}

// ---------------------------------------------------------------------------
// Montage des routes Express
// ---------------------------------------------------------------------------

export function attachTelegramWebhookRoutes(app: Express): void {
  // 1. Route par défaut (bot principal @Nanaappsalbot via env Northflank)
  app.post([...TELEGRAM_DEFAULT_WEBHOOK_PATHS], verifyTelegramWebhookSecret, async (req: Request, res: Response) => {
    const fields = extractLogFields(req);

    console.log(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'info',
        event: 'update_received',
        mode: 'default',
        update_id: fields.updateId,
        update_type: fields.updateType,
        chat_id: fields.chatId,
        text: fields.text,
        secret_header_present: fields.secretHeaderPresent,
        secret_status: 'valid',
        path: req.path,
        timestamp: new Date().toISOString(),
      })
    );

    const primaryBotToken = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const fallbackAlertToken = String(process.env.ALERT_TELEGRAM_BOT_TOKEN || '').trim();
    const botToken = primaryBotToken || fallbackAlertToken;
    if (!primaryBotToken && fallbackAlertToken) {
      console.warn(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'warn',
          event: 'using_alert_bot_token_fallback',
          hint: 'Set TELEGRAM_BOT_TOKEN explicitly on Northflank to isolate the public/app bot from the alert bot.',
          timestamp: new Date().toISOString(),
        })
      );
    }
    const expectedSecret = String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();

    try {
      await handleTelegramUpdate(fields.update, {
        botKey: null,
        tenantId: null,
        botUsername: null,
        secretToken: expectedSecret,
        botToken,
      });
      res.status(200).json({ ok: true });
    } catch (err: any) {
      console.error(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'error',
          event: 'handler_exception',
          mode: 'default',
          update_id: fields.updateId,
          chat_id: fields.chatId,
          error: err?.message || String(err),
          timestamp: new Date().toISOString(),
        })
      );
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Internal webhook error.' });
      }
    }
  });

  // 2. Route multi-tenant (1 bot chiffré par tenant : /api/telegram/webhook/:botKey)
  app.post('/api/telegram/webhook/:botKey', async (req: Request, res: Response) => {
    const botKey = String(req.params.botKey || '').trim();
    const fields = extractLogFields(req);

    console.log(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'info',
        event: 'update_received',
        mode: 'tenant',
        bot_key: botKey,
        update_id: fields.updateId,
        update_type: fields.updateType,
        chat_id: fields.chatId,
        text: fields.text,
        secret_header_present: fields.secretHeaderPresent,
        path: req.path,
        timestamp: new Date().toISOString(),
      })
    );

    try {
      const ctx = await resolveTenantBotByKey(botKey);
      if (!ctx) {
        res.status(404).json({ ok: false, error: 'Unknown or inactive tenant bot.' });
        return;
      }

      if (!fields.providedSecret) {
        console.warn(
          JSON.stringify({
            scope: 'telegram_webhook',
            level: 'warn',
            event: 'tenant_unauthorized_missing_secret',
            bot_key: botKey,
            tenant_id: ctx.tenantId,
            update_id: fields.updateId,
            secret_header_present: false,
            timestamp: new Date().toISOString(),
          })
        );
        res.status(401).json({ ok: false, error: 'Missing X-Telegram-Bot-Api-Secret-Token header.' });
        return;
      }

      if (!timingSafeSecretEquals(fields.providedSecret, ctx.secretToken)) {
        console.warn(
          JSON.stringify({
            scope: 'telegram_webhook',
            level: 'warn',
            event: 'tenant_forbidden_invalid_secret',
            bot_key: botKey,
            tenant_id: ctx.tenantId,
            update_id: fields.updateId,
            secret_header_present: true,
            timestamp: new Date().toISOString(),
          })
        );
        res.status(403).json({ ok: false, error: 'Invalid X-Telegram-Bot-Api-Secret-Token header.' });
        return;
      }

      await handleTelegramUpdate(fields.update, ctx);
      res.status(200).json({ ok: true });
    } catch (err: any) {
      console.error(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'error',
          event: 'tenant_handler_exception',
          bot_key: botKey,
          update_id: fields.updateId,
          chat_id: fields.chatId,
          error: err?.message || String(err),
          timestamp: new Date().toISOString(),
        })
      );
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Internal tenant webhook error.' });
      }
    }
  });

  // 3. Toute méthode autre que POST retourne 405 JSON
  app.all([...TELEGRAM_DEFAULT_WEBHOOK_PATHS, '/api/telegram/webhook/:botKey'], (req: Request, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      ok: false,
      error: `Method ${req.method} Not Allowed. Use POST.`,
    });
  });

  // 4. API Studio de thèmes : enregistrer / valider / chiffrer le bot d'un tenant
  app.post('/api/tenant/telegram-bot/configure', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    const tenantId = String(req.body?.tenantId || '').trim();
    const rawBotToken = String(req.body?.botToken || '').trim();

    if (!tenantId || !rawBotToken) {
      res.status(400).json({
        success: false,
        error: 'Les champs tenantId et botToken sont requis.',
      });
      return;
    }

    // Format minimal d'un token BotFather
    if (!/^\d{6,15}:[A-Za-z0-9_-]{30,60}$/.test(rawBotToken)) {
      res.status(400).json({
        success: false,
        error: 'Format de token Telegram invalide.',
      });
      return;
    }

    try {
      // a. Validation stricte côté serveur via getMe
      const getMeResp = await fetch(`https://api.telegram.org/bot${rawBotToken}/getMe`, {
        method: 'GET',
        signal: AbortSignal.timeout(8000),
      });
      const getMeJson = await getMeResp.json().catch(() => null);
      if (!getMeResp.ok || !getMeJson?.ok || !getMeJson?.result?.id) {
        console.error(
          JSON.stringify({
            scope: 'telegram_bot_configure',
            level: 'error',
            event: 'get_me_failed',
            tenant_id: tenantId,
            http_status: getMeResp.status,
            telegram_response: getMeJson,
            timestamp: new Date().toISOString(),
          })
        );
        res.status(400).json({
          success: false,
          error: getMeJson?.description || 'Token Telegram refusé par getMe.',
        });
        return;
      }

      const botUsername = String(getMeJson.result.username || '');
      const botId = String(getMeJson.result.id);

      // b. Génération botKey + secret_token dédié + chiffrement AES-256-GCM
      const botKey = `tb_${crypto.randomBytes(12).toString('hex')}`;
      const secretToken = crypto.randomBytes(24).toString('base64url');
      const encryptedToken = encryptBotToken(rawBotToken);
      const webhookUrl = `${DEFAULT_WEBHOOK_BASE_URL.replace(/\/+$/, '')}/api/telegram/webhook/${botKey}`;

      // c. Enregistrement du webhook sur nanaswitch-bot (jamais sur nanasore.com / nsore.shop)
      const setWhResp = await fetch(`https://api.telegram.org/bot${rawBotToken}/setWebhook`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: webhookUrl,
          secret_token: secretToken,
          drop_pending_updates: false,
        }),
        signal: AbortSignal.timeout(8000),
      });
      const setWhJson = await setWhResp.json().catch(() => null);
      if (!setWhResp.ok || !setWhJson?.ok) {
        console.error(
          JSON.stringify({
            scope: 'telegram_bot_configure',
            level: 'error',
            event: 'set_webhook_failed',
            tenant_id: tenantId,
            bot_key: botKey,
            http_status: setWhResp.status,
            telegram_response: setWhJson,
            timestamp: new Date().toISOString(),
          })
        );
        res.status(502).json({
          success: false,
          error: setWhJson?.description || 'Échec de configuration du webhook Telegram.',
        });
        return;
      }

      // d. Persistance chiffrée dans Supabase app_registry
      const supabase = getSupabaseClient(true);
      const nowIso = new Date().toISOString();
      const { error: dbErr } = await supabase.from('app_registry').upsert(
        {
          key: `telegram_bot_${botKey}`,
          name: `telegram_bot_${botUsername || botId}`,
          tenant_id: tenantId,
          module_key: 'telegram_bot',
          config_json: {
            tenant_id: tenantId,
            bot_key: botKey,
            bot_id: botId,
            bot_username: botUsername,
            bot_token_enc: encryptedToken,
            secret_token: secretToken,
            webhook_url: webhookUrl,
            status: 'active',
            updated_at: nowIso,
          },
          updated_at: nowIso,
        },
        { onConflict: 'key' }
      );

      if (dbErr) {
        console.error(
          JSON.stringify({
            scope: 'telegram_bot_configure',
            level: 'error',
            event: 'db_persist_failed',
            tenant_id: tenantId,
            bot_key: botKey,
            error: dbErr.message,
            timestamp: new Date().toISOString(),
          })
        );
        res.status(500).json({
          success: false,
          error: 'Erreur de sauvegarde sécurisée du bot tenant.',
        });
        return;
      }

      // Ne JAMAIS renvoyer botToken ni secret_token en clair au frontend
      res.status(200).json({
        success: true,
        botKey,
        botId,
        botUsername,
        webhookUrl,
        status: 'active',
      });
    } catch (err: any) {
      console.error(
        JSON.stringify({
          scope: 'telegram_bot_configure',
          level: 'error',
          event: 'configure_exception',
          tenant_id: tenantId,
          error: err?.message || String(err),
          timestamp: new Date().toISOString(),
        })
      );
      res.status(500).json({
        success: false,
        error: err?.message || 'Erreur interne lors de la configuration du bot Telegram.',
      });
    }
  });

  // 5. API Studio de thèmes : statut du bot tenant (sans aucun secret ni token)
  app.get('/api/tenant/telegram-bot/status', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const tenantId = String(req.query.tenantId || '').trim();
    if (!tenantId) {
      res.status(400).json({ success: false, error: 'tenantId requis.' });
      return;
    }

    try {
      const supabase = getSupabaseClient(true);
      const { data, error } = await supabase
        .from('app_registry')
        .select('config_json, updated_at')
        .eq('tenant_id', tenantId)
        .eq('module_key', 'telegram_bot')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (error) {
        res.status(500).json({ success: false, error: error.message });
        return;
      }

      if (!data?.config_json) {
        res.status(200).json({ success: true, configured: false });
        return;
      }

      const cfg = data.config_json as Record<string, any>;
      res.status(200).json({
        success: true,
        configured: true,
        botKey: cfg.bot_key || null,
        botId: cfg.bot_id || null,
        botUsername: cfg.bot_username || null,
        webhookUrl: cfg.webhook_url || null,
        status: cfg.status || 'active',
        updatedAt: data.updated_at || cfg.updated_at || null,
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err?.message || 'Erreur lecture statut bot tenant.',
      });
    }
  });

  // -------------------------------------------------------------------------
  // 6. Endpoints API Mini App Telegram (authentifiés par HMAC initData)
  // -------------------------------------------------------------------------
  function extractInitDataFromRequest(req: Request): string {
    const headerVal = req.get('x-telegram-init-data');
    if (headerVal && headerVal.trim()) return headerVal.trim();

    const authHeader = req.get('authorization');
    if (authHeader && /^tma\s+/i.test(authHeader.trim())) {
      return authHeader.trim().replace(/^tma\s+/i, '').trim();
    }

    if (typeof req.body?.initData === 'string' && req.body.initData.trim()) {
      return req.body.initData.trim();
    }

    if (typeof req.query?.initData === 'string' && req.query.initData.trim()) {
      return req.query.initData.trim();
    }

    return '';
  }

  function resolveDefaultBotToken(): string {
    const primary = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
    const fallback = String(process.env.ALERT_TELEGRAM_BOT_TOKEN || '').trim();
    return primary || fallback;
  }

  app.get('/api/mini-app/sites', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const initDataRaw = extractInitDataFromRequest(req);
    const botToken = resolveDefaultBotToken();
    const validation = validateTelegramInitData(initDataRaw, botToken);

    if (!validation.ok) {
      console.warn(
        JSON.stringify({
          scope: 'telegram_mini_app',
          level: 'warn',
          event: 'init_data_rejected',
          endpoint: '/api/mini-app/sites',
          reason: validation.reason,
          timestamp: new Date().toISOString(),
        })
      );
      res.status(validation.reason === 'missing_bot_token' ? 503 : 401).json({
        ok: false,
        error: validation.error,
        reason: validation.reason,
      });
      return;
    }

    try {
      const { sites, source, stale } = await getActiveSites();
      console.log(
        JSON.stringify({
          scope: 'telegram_mini_app',
          level: 'info',
          event: 'sites_listed',
          chat_id: validation.chatId,
          site_count: sites.length,
          source,
          stale,
          timestamp: new Date().toISOString(),
        })
      );
      res.status(200).json({
        ok: true,
        sites,
        stale,
        miniAppUrl: getMiniAppBaseUrl(),
        privacyPolicyUrl: 'https://nanasore.com/privacy-telegram-bot',
      });
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        error: err?.message || 'Erreur récupération des sites.',
      });
    }
  });

  app.post('/api/mini-app/select-site', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    const initDataRaw = extractInitDataFromRequest(req);
    const botToken = resolveDefaultBotToken();
    const validation = validateTelegramInitData(initDataRaw, botToken);

    if (!validation.ok) {
      console.warn(
        JSON.stringify({
          scope: 'telegram_mini_app',
          level: 'warn',
          event: 'init_data_rejected',
          endpoint: '/api/mini-app/select-site',
          reason: validation.reason,
          timestamp: new Date().toISOString(),
        })
      );
      res.status(validation.reason === 'missing_bot_token' ? 503 : 401).json({
        ok: false,
        error: validation.error,
        reason: validation.reason,
      });
      return;
    }

    const requestedSlug = sanitizeSlug(req.body?.siteSlug || req.body?.slug || '');
    if (!requestedSlug) {
      res.status(400).json({
        ok: false,
        error: 'Le champ siteSlug est requis.',
      });
      return;
    }

    try {
      const { sites } = await getActiveSites();
      const site = sites.find((s) => s.slug === requestedSlug);
      if (!site) {
        res.status(404).json({
          ok: false,
          error: 'Site introuvable ou inactif.',
        });
        return;
      }

      console.log(
        JSON.stringify({
          scope: 'telegram_mini_app',
          level: 'info',
          event: 'site_selected',
          chat_id: validation.chatId,
          site_slug: site.slug,
          tenant_id: site.tenant_id ?? null,
          timestamp: new Date().toISOString(),
        })
      );

      let notified = false;
      const shouldNotify = req.body?.notifyChat !== false;
      if (shouldNotify && validation.chatId && botToken) {
        notified = await sendTelegramMessage({
          botToken,
          chatId: validation.chatId,
          text: `✅ Site sélectionné : ${site.name}\n🌐 ${site.url}`,
          replyMarkup: {
            inline_keyboard: [[{ text: '🌐 Ouvrir le site', url: site.url }]],
          },
          updateId: null,
          botKey: null,
          tenantId: site.tenant_id ?? null,
        });
      }

      res.status(200).json({
        ok: true,
        site,
        notified,
      });
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        error: err?.message || 'Erreur lors de la sélection du site.',
      });
    }
  });
}

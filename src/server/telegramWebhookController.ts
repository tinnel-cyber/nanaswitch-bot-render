/**
 * Contrôleur Webhook Telegram sécurisé pour le backend isolé nanaswitch-bot
 * (https://p02--nanaswitch-bot--p8yx28yyjhbx.code.run)
 *
 * Routes exposées :
 * - POST /api/telegram/webhook  (route principale)
 * - POST /telegram/webhook      (alias interne de rétrocompatibilité)
 * - POST /webhook/telegram      (alias interne de rétrocompatibilité)
 * - ALL  (méthode != POST)      -> 405 Method Not Allowed (JSON)
 *
 * Sécurité :
 * - Vérification stricte de `X-Telegram-Bot-Api-Secret-Token` contre
 *   `process.env.TELEGRAM_WEBHOOK_SECRET` en temps constant (timing-safe).
 * - Aucun secret ni bot token n'est jamais écrit dans les logs.
 * - Réponse `200 OK` ({ ok: true }) immédiate avant traitement asynchrone
 *   pour éviter les timeouts côté serveurs Telegram.
 */

import crypto from 'crypto';
import type { Express, Request, Response, NextFunction } from 'express';

const TELEGRAM_WEBHOOK_PATHS = [
  '/api/telegram/webhook',
  '/telegram/webhook',
  '/webhook/telegram',
] as const;

const MAX_PROCESSED_UPDATES = 2000;
const processedUpdateIds = new Set<number>();

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const bufA = sha256Buffer(provided);
  const bufB = sha256Buffer(expected);
  return crypto.timingSafeEqual(bufA, bufB);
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

function markUpdateProcessed(updateId: number): boolean {
  if (processedUpdateIds.has(updateId)) {
    return false;
  }
  if (processedUpdateIds.size >= MAX_PROCESSED_UPDATES) {
    const oldest = processedUpdateIds.values().next().value;
    if (typeof oldest === 'number') {
      processedUpdateIds.delete(oldest);
    }
  }
  processedUpdateIds.add(updateId);
  return true;
}

/**
 * Middleware de validation du secret Telegram (`X-Telegram-Bot-Api-Secret-Token`).
 * Rejette systématiquement avec 401/403 (ou 503 si non configuré), jamais 404.
 */
export function verifyTelegramWebhookSecret(req: Request, res: Response, next: NextFunction): void {
  const expectedSecret = String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
  const updateId = req.body && typeof req.body === 'object' ? req.body.update_id ?? null : null;

  if (!expectedSecret) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'secret_not_configured',
        update_id: updateId,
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

  const rawHeader = req.get('x-telegram-bot-api-secret-token');
  const providedSecret = typeof rawHeader === 'string' ? rawHeader.trim() : '';

  if (!providedSecret) {
    console.warn(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'warn',
        event: 'unauthorized_missing_secret',
        update_id: updateId,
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

  if (!timingSafeSecretEquals(providedSecret, expectedSecret)) {
    console.warn(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'warn',
        event: 'forbidden_invalid_secret',
        update_id: updateId,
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

/**
 * Envoie un message texte via l'API Telegram Bot (ne logge jamais le token).
 */
async function sendTelegramMessage(chatId: number | string, text: string): Promise<boolean> {
  const botToken = String(process.env.TELEGRAM_BOT_TOKEN || process.env.ALERT_TELEGRAM_BOT_TOKEN || '').trim();
  if (!botToken) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'bot_token_missing',
        chat_id: chatId,
        hint: 'Set TELEGRAM_BOT_TOKEN (or ALERT_TELEGRAM_BOT_TOKEN) on Northflank.',
        timestamp: new Date().toISOString(),
      })
    );
    return false;
  }

  try {
    const resp = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!resp.ok) {
      const errBody = await resp.text().catch(() => '');
      console.error(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'error',
          event: 'send_message_failed',
          chat_id: chatId,
          status: resp.status,
          error: errBody.slice(0, 300),
          timestamp: new Date().toISOString(),
        })
      );
      return false;
    }

    return true;
  } catch (err: any) {
    console.error(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'error',
        event: 'send_message_exception',
        chat_id: chatId,
        error: err?.message || String(err),
        timestamp: new Date().toISOString(),
      })
    );
    return false;
  }
}

/**
 * Traitement asynchrone d'un update Telegram après accusé de réception 200 OK.
 */
async function processTelegramUpdateAsync(update: Record<string, any>, updateType: string): Promise<void> {
  const updateId = update.update_id;
  // Déduplication simple en mémoire pour les retries Telegram
  if (typeof updateId === 'number' && !markUpdateProcessed(updateId)) {
    console.log(
      JSON.stringify({
        scope: 'telegram_webhook',
        level: 'info',
        event: 'duplicate_update_skipped',
        update_id: updateId,
        update_type: updateType,
        timestamp: new Date().toISOString(),
      })
    );
    return;
  }

  const message = update.message || update.edited_message || update.channel_post;
  const chatId = message?.chat?.id ?? update.callback_query?.message?.chat?.id ?? null;
  const text: string = typeof message?.text === 'string' ? message.text.trim() : '';
  const command = text.startsWith('/') ? text.split(/\s+/)[0].split('@')[0].toLowerCase() : '';

  console.log(
    JSON.stringify({
      scope: 'telegram_webhook',
      level: 'info',
      event: 'update_processed',
      update_id: updateId ?? null,
      update_type: updateType,
      chat_id: chatId,
      is_command: Boolean(command),
      command: command || null,
      timestamp: new Date().toISOString(),
    })
  );

  if (!chatId || !command) return;

  if (command === '/start') {
    const firstName = typeof message?.from?.first_name === 'string' ? message.from.first_name.trim() : '';
    const greeting = firstName ? `Bonjour ${firstName} !` : 'Bonjour !';
    await sendTelegramMessage(
      chatId,
      `${greeting}\n✅ Le bot nanaswitch-bot est bien connecté et opérationnel.\n\nCommandes disponibles :\n/status — État du service\n/ping — Test rapide\n/help — Aide`
    );
  } else if (command === '/ping') {
    await sendTelegramMessage(chatId, '🏓 pong — webhook actif.');
  } else if (command === '/status') {
    const uptime = Math.floor(process.uptime());
    await sendTelegramMessage(
      chatId,
      `🟢 Service nanaswitch-bot en ligne\nUptime : ${uptime}s\nChat ID : ${chatId}`
    );
  } else if (command === '/help') {
    await sendTelegramMessage(
      chatId,
      `Commandes disponibles :\n/start — Démarrer / vérifier la connexion\n/status — État du serveur\n/ping — Test de latence\n/help — Afficher cette aide`
    );
  }
}

/**
 * Attache les routes webhook Telegram à l'application Express.
 */
export function attachTelegramWebhookRoutes(app: Express): void {
  app.post([...TELEGRAM_WEBHOOK_PATHS], verifyTelegramWebhookSecret, (req: Request, res: Response) => {
    try {
      const update = req.body && typeof req.body === 'object' ? (req.body as Record<string, any>) : null;
      const updateId = update?.update_id ?? null;
      const updateType = detectUpdateType(update);

      console.log(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'info',
          event: 'update_received',
          update_id: updateId,
          update_type: updateType,
          secret_status: 'valid',
          path: req.path,
          timestamp: new Date().toISOString(),
        })
      );

      // Réponse 200 OK immédiate pour éviter tout timeout côté Telegram
      res.status(200).json({ ok: true });

      if (update) {
        setImmediate(() => {
          processTelegramUpdateAsync(update, updateType).catch((err: any) => {
            console.error(
              JSON.stringify({
                scope: 'telegram_webhook',
                level: 'error',
                event: 'async_processing_failed',
                update_id: updateId,
                update_type: updateType,
                error: err?.message || String(err),
                timestamp: new Date().toISOString(),
              })
            );
          });
        });
      }
    } catch (err: any) {
      console.error(
        JSON.stringify({
          scope: 'telegram_webhook',
          level: 'error',
          event: 'handler_exception',
          error: err?.message || String(err),
          path: req.path,
          timestamp: new Date().toISOString(),
        })
      );
      if (!res.headersSent) {
        res.status(500).json({ ok: false, error: 'Internal webhook error.' });
      }
    }
  });

  // Toute méthode autre que POST retourne 405 JSON (jamais HTML ni 404 silencieux)
  app.all([...TELEGRAM_WEBHOOK_PATHS], (req: Request, res: Response) => {
    res.setHeader('Allow', 'POST');
    res.status(405).json({
      ok: false,
      error: `Method ${req.method} Not Allowed. Use POST.`,
    });
  });
}

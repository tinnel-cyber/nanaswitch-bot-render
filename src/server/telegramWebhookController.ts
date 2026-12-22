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

  console.log(
    JSON.stringify({
      scope: 'telegram_webhook',
      level: 'info',
      event: 'update_processed',
      update_id: updateId ?? null,
      update_type: updateType,
      chat_id: chatId,
      is_command: text.startsWith('/'),
      timestamp: new Date().toISOString(),
    })
  );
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

/**
 * @file monitoringService.ts
 * @description Points 26 & 27 : Monitoring temps réel, alertes critiques immédiates
 * (Telegram / Email Brevo / Webhook WhatsApp) sur :
 *  - Erreurs HTTP 500
 *  - Échecs webhooks Mobile Money
 *  - Saturation CPU / RAM / Disque (> 80 %)
 *  - Expiration certificats HTTPS/SSL (< 14 jours) pour nanasore.com, nsore.shop & domaines personnalisés (.bf, .ci, .com)
 */

import os from 'os';
import fs from 'fs';
import tls from 'tls';
import type { Express, Request, Response, NextFunction } from 'express';

const ALERT_COOLDOWN_MS = 5 * 60 * 1000; // Anti-spam : max 1 alerte identique toutes les 5 min
const alertCooldownMap = new Map<string, number>();

export interface CriticalAlertPayload {
  key: string;
  severity: 'critical' | 'warning';
  title: string;
  message: string;
  metadata?: Record<string, any>;
}

export async function dispatchCriticalAlert(alert: CriticalAlertPayload): Promise<{ sent: boolean; channels: string[] }> {
  const now = Date.now();
  const lastSent = alertCooldownMap.get(alert.key) || 0;
  if (now - lastSent < ALERT_COOLDOWN_MS) {
    return { sent: false, channels: [] };
  }
  alertCooldownMap.set(alert.key, now);
  if (alertCooldownMap.size > 500) alertCooldownMap.clear();

  const channels: string[] = [];
  const text = `${alert.severity === 'critical' ? '🚨' : '⚠️'} [NANASORE ${alert.severity.toUpperCase()}] ${alert.title}\n${alert.message}\nHorodatage : ${new Date(now).toISOString()}`;

  // 1. Alerte Telegram immédiate
  const tgToken = String(process.env.ALERT_TELEGRAM_BOT_TOKEN || '').trim();
  const tgChatId = String(process.env.ALERT_TELEGRAM_CHAT_ID || '').trim();
  if (tgToken && tgChatId) {
    try {
      const resp = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: tgChatId, text }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) channels.push('telegram');
    } catch {}
  }

  // 2. Alerte Email via Brevo
  const brevoKey = String(process.env.BREVO_API_KEY || '').trim();
  const alertEmailTo = String(process.env.ALERT_EMAIL_TO || 'contact@nanasore.com').trim();
  if (brevoKey && alertEmailTo) {
    try {
      const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': brevoKey },
        body: JSON.stringify({
          sender: { name: 'Nanasore Monitoring', email: process.env.BREVO_SENDER_EMAIL || 'noreply@nanasore.com' },
          to: [{ email: alertEmailTo }],
          subject: `[NANASORE ${alert.severity.toUpperCase()}] ${alert.title}`,
          textContent: `${text}\n\nDétails : ${JSON.stringify(alert.metadata || {}, null, 2)}`,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) channels.push('email');
    } catch {}
  }

  // 3. Alerte Webhook générique (WhatsApp Cloud / Slack / Discord)
  const alertWebhook = String(process.env.ALERT_WEBHOOK_URL || '').trim();
  if (alertWebhook) {
    try {
      const resp = await fetch(alertWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...alert, text, timestamp: new Date(now).toISOString() }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) channels.push('webhook');
    } catch {}
  }

  return { sent: channels.length > 0, channels };
}

export function collectSystemMetrics(): {
  cpuLoadPercent: number;
  ramUsedPercent: number;
  diskUsedPercent: number | null;
  uptimeSeconds: number;
  saturated: boolean;
} {
  const cpus = Math.max(1, os.cpus().length);
  const load1m = os.loadavg()[0] || 0;
  const cpuLoadPercent = Math.min(100, Math.round((load1m / cpus) * 100));

  const totalMem = os.totalmem() || 1;
  const freeMem = os.freemem() || 0;
  const ramUsedPercent = Math.round(((totalMem - freeMem) / totalMem) * 100);

  let diskUsedPercent: number | null = null;
  try {
    const stat = (fs as any).statfsSync?.('/');
    if (stat && stat.blocks > 0) {
      const usedBlocks = stat.blocks - stat.bfree;
      diskUsedPercent = Math.round((usedBlocks / stat.blocks) * 100);
    }
  } catch {}

  const saturated =
    cpuLoadPercent >= 80 ||
    ramUsedPercent >= 80 ||
    (diskUsedPercent !== null && diskUsedPercent >= 80);

  return {
    cpuLoadPercent,
    ramUsedPercent,
    diskUsedPercent,
    uptimeSeconds: Math.round(process.uptime()),
    saturated,
  };
}

export function checkDomainSslExpiry(hostname: string, timeoutMs = 6000): Promise<{
  hostname: string;
  valid: boolean;
  daysRemaining: number | null;
  validTo: string | null;
  error?: string;
}> {
  return new Promise((resolve) => {
    const cleanHost = String(hostname || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    if (!cleanHost) {
      resolve({ hostname: '', valid: false, daysRemaining: null, validTo: null, error: 'Hostname vide' });
      return;
    }

    let settled = false;
    const done = (result: any) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const socket = tls.connect(
      { host: cleanHost, port: 443, servername: cleanHost, rejectUnauthorized: false, timeout: timeoutMs },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert || !cert.valid_to) {
            done({ hostname: cleanHost, valid: false, daysRemaining: null, validTo: null, error: 'Certificat SSL absent' });
            return;
          }
          const expMs = Date.parse(cert.valid_to);
          const daysRemaining = Math.floor((expMs - Date.now()) / (24 * 60 * 60 * 1000));
          done({
            hostname: cleanHost,
            valid: daysRemaining > 0,
            daysRemaining,
            validTo: new Date(expMs).toISOString(),
          });
        } catch (err: any) {
          socket.destroy();
          done({ hostname: cleanHost, valid: false, daysRemaining: null, validTo: null, error: err?.message });
        }
      }
    );

    socket.on('timeout', () => {
      socket.destroy();
      done({ hostname: cleanHost, valid: false, daysRemaining: null, validTo: null, error: 'Timeout TLS' });
    });

    socket.on('error', (err) => {
      done({ hostname: cleanHost, valid: false, daysRemaining: null, validTo: null, error: err.message });
    });
  });
}

export function attachMonitoringRoutes(app: Express): void {
  // Middleware de capture des erreurs 500 -> Alerte critique immédiate
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.on('finish', () => {
      if (res.statusCode >= 500) {
        dispatchCriticalAlert({
          key: `http500_${req.method}_${req.path}`,
          severity: 'critical',
          title: `Erreur HTTP ${res.statusCode} sur ${req.method} ${req.path}`,
          message: `Le serveur a répondu ${res.statusCode} sur ${req.originalUrl || req.path}.`,
          metadata: { method: req.method, path: req.path, statusCode: res.statusCode },
        }).catch(() => {});
      }
    });
    next();
  });

  // Endpoint santé + métriques CPU/RAM/Disque (Point 26)
  app.get('/api/monitoring/health-metrics', (_req: Request, res: Response) => {
    const metrics = collectSystemMetrics();
    res.status(metrics.saturated ? 503 : 200).json({
      success: true,
      status: metrics.saturated ? 'DEGRADED' : 'HEALTHY',
      metrics,
      timestamp: new Date().toISOString(),
    });
  });

  // Endpoint sonde SSL multi-domaines (Point 27 : nanasore.com, nsore.shop & domaines personnalisés .bf/.ci/.com)
  app.get('/api/monitoring/ssl-check', async (req: Request, res: Response) => {
    const rawDomains = String(req.query.domains || 'nanasore.com,nsore.shop').split(',').map((d) => d.trim()).filter(Boolean).slice(0, 10);
    const results = await Promise.all(rawDomains.map((d) => checkDomainSslExpiry(d)));
    const expiringSoon = results.filter((r) => r.daysRemaining === null || r.daysRemaining < 14);
    if (expiringSoon.length > 0) {
      dispatchCriticalAlert({
        key: `ssl_expiry_${expiringSoon.map((r) => r.hostname).join('_')}`,
        severity: 'critical',
        title: 'Expiration certificat SSL imminente (< 14 jours)',
        message: expiringSoon.map((r) => `${r.hostname}: ${r.daysRemaining ?? 'ERREUR'}j`).join(', '),
        metadata: { expiringSoon },
      }).catch(() => {});
    }
    res.json({ success: true, checkedAt: new Date().toISOString(), results, expiringCount: expiringSoon.length });
  });

  // Surveillance périodique CPU/RAM/Disque > 80 % (toutes les 5 minutes)
  if (process.env.DISABLE_MONITORING_CRON !== 'true') {
    setInterval(() => {
      const m = collectSystemMetrics();
      if (m.saturated) {
        dispatchCriticalAlert({
          key: 'resource_saturation',
          severity: 'critical',
          title: 'Saturation ressources serveur (> 80 %)',
          message: `CPU: ${m.cpuLoadPercent}% | RAM: ${m.ramUsedPercent}% | Disque: ${m.diskUsedPercent ?? 'N/A'}%`,
          metadata: m,
        }).catch(() => {});
      }
    }, 5 * 60 * 1000).unref();
  }
}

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

const HTTP500_COOLDOWN_MS = Number(process.env.ALERT_HTTP500_COOLDOWN_MS || 30 * 60 * 1000); // Max 1 alerte identique / 30 min
const RESOURCE_ALERT_COOLDOWN_MS = Number(process.env.ALERT_RESOURCE_COOLDOWN_MS || 6 * 60 * 60 * 1000); // Max 1 alerte ressources / 6 h
const CPU_THRESHOLD = Number(process.env.ALERT_CPU_THRESHOLD || 85);
const RAM_THRESHOLD = Number(process.env.ALERT_RAM_THRESHOLD || 85);
const DISK_THRESHOLD = Number(process.env.ALERT_DISK_THRESHOLD || 92);
const alertCooldownMap = new Map<string, number>();

export function getServerIdentity(): {
  provider: string;
  serviceName: string;
  hostname: string;
  environment: string;
  label: string;
} {
  const isNorthflank = Boolean(process.env.NF_SERVICE_NAME || process.env.NF_PROJECT_NAME || process.env.NORTHFLANK_SERVICE_ID);
  const isRender = Boolean(process.env.RENDER || process.env.RENDER_SERVICE_NAME || process.env.RENDER_EXTERNAL_HOSTNAME);
  const provider = isNorthflank ? 'Northflank' : isRender ? 'Render' : 'Serveur Docker / VPS';
  const serviceName =
    process.env.NF_SERVICE_NAME ||
    process.env.RENDER_SERVICE_NAME ||
    process.env.RENDER_EXTERNAL_HOSTNAME ||
    process.env.SERVICE_NAME ||
    'nanasore-backend';
  const hostname = os.hostname();
  const environment = process.env.NODE_ENV || 'production';
  return {
    provider,
    serviceName,
    hostname,
    environment,
    label: `${provider} • ${serviceName} (${hostname}) [${environment}]`,
  };
}

export interface CriticalAlertPayload {
  key: string;
  severity: 'critical' | 'warning';
  title: string;
  message: string;
  cooldownMs?: number;
  metadata?: Record<string, any>;
}

export async function dispatchCriticalAlert(alert: CriticalAlertPayload): Promise<{ sent: boolean; channels: string[] }> {
  const now = Date.now();
  const cooldownMs = alert.cooldownMs ?? HTTP500_COOLDOWN_MS;
  const lastSent = alertCooldownMap.get(alert.key) || 0;
  if (now - lastSent < cooldownMs) {
    return { sent: false, channels: [] };
  }
  alertCooldownMap.set(alert.key, now);
  if (alertCooldownMap.size > 500) alertCooldownMap.clear();

  const serverInfo = getServerIdentity();
  const channels: string[] = [];
  const text = `${alert.severity === 'critical' ? '🚨' : '⚠️'} [NANASORE ${alert.severity.toUpperCase()}] ${alert.title}\nServeur : ${serverInfo.label}\n${alert.message}\nHorodatage : ${new Date(now).toISOString()}`;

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
          subject: `[NANASORE ${alert.severity.toUpperCase()}] ${serverInfo.provider} — ${alert.title}`,
          textContent: `${text}\n\nDétails : ${JSON.stringify({ server: serverInfo, ...(alert.metadata || {}) }, null, 2)}`,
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
        body: JSON.stringify({ ...alert, server: serverInfo, text, timestamp: new Date(now).toISOString() }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) channels.push('webhook');
    } catch {}
  }

  return { sent: channels.length > 0, channels };
}

function readContainerMemoryPercent(): { percent: number; source: 'cgroup_v2' | 'cgroup_v1' | 'host_os'; rssMb: number } {
  const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
  // 1. cgroup v2 (Kubernetes / Northflank / Docker moderne)
  try {
    const maxRaw = fs.readFileSync('/sys/fs/cgroup/memory.max', 'utf8').trim();
    const curRaw = fs.readFileSync('/sys/fs/cgroup/memory.current', 'utf8').trim();
    const maxBytes = Number(maxRaw);
    const curBytes = Number(curRaw);
    if (Number.isFinite(maxBytes) && maxBytes > 0 && Number.isFinite(curBytes) && maxBytes < 1e15) {
      return { percent: Math.min(100, Math.round((curBytes / maxBytes) * 100)), source: 'cgroup_v2', rssMb };
    }
  } catch {}

  // 2. cgroup v1 (Render / anciens runtimes Docker)
  try {
    const maxRaw = fs.readFileSync('/sys/fs/cgroup/memory/memory.limit_in_bytes', 'utf8').trim();
    const curRaw = fs.readFileSync('/sys/fs/cgroup/memory/memory.usage_in_bytes', 'utf8').trim();
    const maxBytes = Number(maxRaw);
    const curBytes = Number(curRaw);
    if (Number.isFinite(maxBytes) && maxBytes > 0 && Number.isFinite(curBytes) && maxBytes < 1e15) {
      return { percent: Math.min(100, Math.round((curBytes / maxBytes) * 100)), source: 'cgroup_v1', rssMb };
    }
  } catch {}

  // 3. Fallback OS (VPS dédié)
  const totalMem = os.totalmem() || 1;
  const freeMem = os.freemem() || 0;
  return { percent: Math.round(((totalMem - freeMem) / totalMem) * 100), source: 'host_os', rssMb };
}

export function collectSystemMetrics(): {
  server: ReturnType<typeof getServerIdentity>;
  cpuLoadPercent: number;
  ramUsedPercent: number;
  ramSource: string;
  processRssMb: number;
  diskUsedPercent: number | null;
  diskPathChecked: string;
  uptimeSeconds: number;
  saturated: boolean;
  saturationReasons: string[];
} {
  const server = getServerIdentity();
  const cpus = Math.max(1, os.cpus().length);
  const load1m = os.loadavg()[0] || 0;
  const cpuLoadPercent = Math.min(100, Math.round((load1m / cpus) * 100));

  const memInfo = readContainerMemoryPercent();
  const ramUsedPercent = memInfo.percent;

  // Sur conteneurs managés (Northflank/Render), '/' mesure souvent l'overlay du nœud hôte partagé (faux positifs à 80-85%).
  // On mesure en priorité DATA_DIR ou /tmp (stockage réellement écrit par l'application).
  const diskPathChecked = process.env.DATA_DIR || process.env.MONITOR_DISK_PATH || '/tmp';
  let diskUsedPercent: number | null = null;
  try {
    const stat = (fs as any).statfsSync?.(diskPathChecked);
    if (stat && stat.blocks > 0) {
      const usedBlocks = stat.blocks - stat.bfree;
      diskUsedPercent = Math.round((usedBlocks / stat.blocks) * 100);
    }
  } catch {}

  // Sur PaaS (Northflank/Render), le disque hôte partagé n'est déclencheur d'alerte que >= DISK_THRESHOLD (92% par défaut)
  // ou si explicitement activé via MONITOR_HOST_DISK=true.
  const isManagedPaas = server.provider === 'Northflank' || server.provider === 'Render';
  const checkDiskAlert = !isManagedPaas || process.env.MONITOR_HOST_DISK === 'true';

  const saturationReasons: string[] = [];
  // Sur PaaS multi-tenant, os.loadavg() reflète le nœud hôte partagé ; on n'alerte sur CPU que sur VPS dédié ou si > 95 %
  if ((!isManagedPaas && cpuLoadPercent >= CPU_THRESHOLD) || cpuLoadPercent >= 95) {
    saturationReasons.push(`CPU ${cpuLoadPercent}%`);
  }
  if (ramUsedPercent >= RAM_THRESHOLD) {
    saturationReasons.push(`RAM conteneur ${ramUsedPercent}% (${memInfo.rssMb} Mo RSS)`);
  }
  if (checkDiskAlert && diskUsedPercent !== null && diskUsedPercent >= DISK_THRESHOLD) {
    saturationReasons.push(`Disque (${diskPathChecked}) ${diskUsedPercent}%`);
  }

  return {
    server,
    cpuLoadPercent,
    ramUsedPercent,
    ramSource: memInfo.source,
    processRssMb: memInfo.rssMb,
    diskUsedPercent,
    diskPathChecked,
    uptimeSeconds: Math.round(process.uptime()),
    saturated: saturationReasons.length > 0,
    saturationReasons,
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
  // Middleware de capture des erreurs 500 -> Alerte critique (anti-spam 30 min par route)
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.on('finish', () => {
      if (res.statusCode >= 500 && !req.path.startsWith('/api/monitoring/')) {
        dispatchCriticalAlert({
          key: `http500_${req.method}_${req.path}`,
          severity: 'critical',
          title: `Erreur HTTP ${res.statusCode} sur ${req.method} ${req.path}`,
          message: `Le serveur a répondu ${res.statusCode} sur ${req.originalUrl || req.path}.`,
          cooldownMs: HTTP500_COOLDOWN_MS,
          metadata: { method: req.method, path: req.path, statusCode: res.statusCode },
        }).catch(() => {});
      }
    });
    next();
  });

  // Endpoint santé + métriques CPU/RAM/Disque (Point 26)
  app.get('/api/monitoring/health-metrics', (_req: Request, res: Response) => {
    const metrics = collectSystemMetrics();
    res.status(200).json({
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
        cooldownMs: RESOURCE_ALERT_COOLDOWN_MS,
        metadata: { expiringSoon },
      }).catch(() => {});
    }
    res.json({ success: true, checkedAt: new Date().toISOString(), results, expiringCount: expiringSoon.length });
  });

  // Surveillance périodique ressources (toutes les 5 min, alerte seulement après 2 mesures consécutives + cooldown 6h)
  if (process.env.DISABLE_MONITORING_CRON !== 'true') {
    let consecutiveSaturatedCount = 0;
    setInterval(() => {
      const m = collectSystemMetrics();
      if (m.saturated) {
        consecutiveSaturatedCount += 1;
        if (consecutiveSaturatedCount >= 2) {
          dispatchCriticalAlert({
            key: `resource_saturation_${m.server.hostname}`,
            severity: 'critical',
            title: `Saturation ressources (${m.saturationReasons.join(', ')})`,
            message: `CPU: ${m.cpuLoadPercent}% | RAM (${m.ramSource}): ${m.ramUsedPercent}% (${m.processRssMb} Mo) | Disque (${m.diskPathChecked}): ${m.diskUsedPercent ?? 'N/A'}%`,
            cooldownMs: RESOURCE_ALERT_COOLDOWN_MS,
            metadata: m,
          }).catch(() => {});
        }
      } else {
        consecutiveSaturatedCount = 0;
      }
    }, 5 * 60 * 1000).unref();
  }
}

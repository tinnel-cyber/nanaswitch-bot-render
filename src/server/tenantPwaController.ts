/**
 * Contrôleur Express pour la PWA Multi-Tenant stricte (sites publics tenants uniquement).
 * Ne modifie aucun module interne Nanasore (dashboard, admin, espace agence, paiements, auth).
 */

import type { Express, Request, Response, NextFunction } from 'express';
import {
  resolveTenantSiteFromRequest,
  buildTenantWebManifest,
  generateTenantServiceWorkerCode,
  generateNeutralSolidPng,
  injectTenantPwaIntoHtml,
  renderNeutralDomainErrorHtml,
  invalidateTenantPwaCache,
  normalizeHost,
  sanitizeHexColor,
} from '../../lib/tenantPwa';

function extractRequestHost(req: Request): string {
  const forwarded = req.headers['x-forwarded-host'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.get('host') || '';
  return normalizeHost(raw);
}

function extractRequestProto(req: Request): string {
  const forwarded = req.headers['x-forwarded-proto'];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.protocol || 'https';
  return String(raw).split(',')[0].trim();
}

function setPublicCorsHeaders(res: Response): void {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Vary', 'Host, X-Forwarded-Host, Origin');
}

async function handleManifestRequest(req: Request, res: Response, overrideSlug?: string): Promise<void> {
  const host = extractRequestHost(req);
  const proto = extractRequestProto(req);
  const pathname = overrideSlug ? `/t/${encodeURIComponent(overrideSlug)}/` : (req.query.path ? String(req.query.path) : '/');

  const result = await resolveTenantSiteFromRequest({ host, pathname, protocol: proto });

  setPublicCorsHeaders(res);

  if (result.status === 'pending_domain' || result.status === 'unknown_domain') {
    res.status(result.status === 'pending_domain' ? 421 : 404).json({
      error: result.status === 'pending_domain' ? 'DOMAIN_PENDING_DNS' : 'SITE_NOT_FOUND',
      message: result.status === 'pending_domain'
        ? 'Domaine personnalisé en attente de vérification DNS.'
        : 'Aucun site actif trouvé pour cet hôte.',
    });
    return;
  }

  if (result.status !== 'resolved' || !result.branding) {
    res.status(404).json({ error: 'NOT_A_TENANT_SITE' });
    return;
  }

  const manifest = buildTenantWebManifest(result.branding);
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=86400');
  res.status(200).send(JSON.stringify(manifest, null, 2));
}

async function handleSwRequest(req: Request, res: Response, next: NextFunction, overrideSlug?: string): Promise<void> {
  const host = extractRequestHost(req);
  const proto = extractRequestProto(req);
  const pathname = overrideSlug ? `/t/${encodeURIComponent(overrideSlug)}/` : '/';

  const result = await resolveTenantSiteFromRequest({ host, pathname, protocol: proto });

  // Domaine racine / interne Nanasore : laisser le /public/sw.js existant inchangé
  if (result.status === 'internal') {
    return next();
  }

  setPublicCorsHeaders(res);
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');

  if (result.status === 'pending_domain' || result.status === 'unknown_domain' || !result.branding) {
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.status(result.status === 'pending_domain' ? 421 : 404).send('// Domain not active\n');
    return;
  }

  const swCode = generateTenantServiceWorkerCode(result.branding);
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Service-Worker-Allowed', result.branding.scope);
  res.status(200).send(swCode);
}

/**
 * Attache les routes dynamiques PWA multi-tenant à Express.
 * À appeler AVANT express.static / Vite middleware afin d'intercepter /sw.js sur les hôtes tenants.
 */
export function attachTenantPwaRoutes(app: Express): void {
  // Manifeste dynamique same-origin (custom domain, subdomain, path)
  app.options(['/manifest.webmanifest', '/api/pwa/manifest', '/t/:slug/manifest.webmanifest', '/api/pwa/icon'], (_req, res) => {
    setPublicCorsHeaders(res);
    res.status(204).end();
  });

  app.get('/manifest.webmanifest', async (req: Request, res: Response) => {
    await handleManifestRequest(req, res);
  });

  app.get('/api/pwa/manifest', async (req: Request, res: Response) => {
    const slug = req.query.slug ? String(req.query.slug) : undefined;
    await handleManifestRequest(req, res, slug);
  });

  app.get('/t/:slug/manifest.webmanifest', async (req: Request, res: Response) => {
    await handleManifestRequest(req, res, req.params.slug);
  });

  // Service Worker cloisonné par site/tenant/manifestVersion
  app.get('/sw.js', async (req: Request, res: Response, next: NextFunction) => {
    await handleSwRequest(req, res, next);
  });

  app.get('/t/:slug/sw.js', async (req: Request, res: Response, next: NextFunction) => {
    await handleSwRequest(req, res, next, req.params.slug);
  });

  // Icônes PNG neutres fallback (180, 192, 512, 1200x630 OG) — accès GET anonyme + CORS
  app.get('/api/pwa/icon', (req: Request, res: Response) => {
    const sizeParam = String(req.query.size || '192');
    const bgHex = sanitizeHexColor(`#${String(req.query.bg || '').replace(/^#/, '')}`, '#111827');
    const fgHex = sanitizeHexColor(`#${String(req.query.fg || '').replace(/^#/, '')}`, '#ffffff');
    const maskable = req.query.maskable === '1' || req.query.maskable === 'true';

    let width = 192;
    let height = 192;
    if (sizeParam === '180') {
      width = 180;
      height = 180;
    } else if (sizeParam === '512') {
      width = 512;
      height = 512;
    } else if (sizeParam === 'og') {
      width = 1200;
      height = 630;
    }

    const png = generateNeutralSolidPng({ width, height, bgHex, accentHex: fgHex, maskable });
    setPublicCorsHeaders(res);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    res.status(200).send(png);
  });

  // Invalidation ciblée du cache de résolution (rebranding / transfert agence -> tenant)
  app.post('/api/pwa/invalidate', (req: Request, res: Response) => {
    const internalSecret = process.env.INTERNAL_API_SECRET || process.env.ADMIN_API_KEY;
    if (internalSecret) {
      const provided = req.headers['x-internal-secret'] || req.headers['x-admin-api-key'];
      if (provided !== internalSecret) {
        res.status(401).json({ success: false, error: 'Non autorisé' });
        return;
      }
    }
    const target = req.body?.domain || req.body?.slug || undefined;
    invalidateTenantPwaCache(target);
    res.status(200).json({ success: true, invalidated: target || 'all' });
  });
}

/**
 * Intercepte le rendu HTML SSR dans le catch-all `app.get('*')` de server.ts.
 * - Retourne `true` si la réponse a été envoyée (site tenant résolu ou page neutre domaine inconnu/en attente).
 * - Retourne `false` pour les routes/domaines internes Nanasore (aucun impact sur le dashboard / plateforme).
 */
export async function handleTenantSsrIfApplicable(
  req: Request,
  res: Response,
  templateHtml: string
): Promise<boolean> {
  const host = extractRequestHost(req);
  const proto = extractRequestProto(req);
  const resolution = await resolveTenantSiteFromRequest({
    host,
    pathname: req.path || '/',
    protocol: proto,
  });

  if (resolution.status === 'internal') {
    return false;
  }

  if (resolution.status === 'pending_domain' || resolution.status === 'unknown_domain') {
    const html = renderNeutralDomainErrorHtml({
      kind: resolution.status,
      domain: resolution.pendingDomain || host,
    });
    res
      .status(resolution.status === 'pending_domain' ? 421 : 404)
      .set({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Vary': 'Host, X-Forwarded-Host',
      })
      .end(html);
    return true;
  }

  if (resolution.status === 'resolved' && resolution.branding) {
    const html = injectTenantPwaIntoHtml(templateHtml, resolution.branding);
    res
      .status(200)
      .set({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Vary': 'Host, X-Forwarded-Host',
      })
      .end(html);
    return true;
  }

  return false;
}

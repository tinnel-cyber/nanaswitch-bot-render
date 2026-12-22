import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Liste des domaines systèmes réservés à la plateforme principale Nanasore & Académie.
 * Ces domaines ne subissent pas de réécriture vers `/_tenants/[domain]`.
 */
const SYSTEM_DOMAINS = new Set([
  'nanasore.com',
  'www.nanasore.com',
  'nsore.shop',
  'www.nsore.shop',
  'localhost',
  '127.0.0.1',
]);

/**
 * Suffixes de domaines d'infrastructure ou de prévisualisation système
 */
const SYSTEM_DOMAIN_SUFFIXES = [
  '.nanasore.com',
  '.nsore.shop',
  '.vercel.app',
  '.onrender.com',
  '.code.run',
  '.pages.dev',
];

/**
 * Préfixes de chemins système ne devant jamais être réécrits
 */
const SYSTEM_PATH_PREFIXES = [
  '/api',
  '/auth',
  '/admin',
  '/dashboard',
  '/agency',
  '/espace-agence',
  '/download',
  '/upload',
  '/vendor',
  '/client',
  '/webhooks',
  '/payments',
  '/pos',
  '/_next',
  '/static',
];

const RESERVED_TENANT_SUBDOMAINS = new Set([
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
]);

/**
 * Extrait un slug de sous-domaine tenant (<slug>.nanasore.com / <slug>.nsore.shop)
 */
function extractTenantSubdomain(hostname: string): string | null {
  const suffixes = ['.nanasore.com', '.nsore.shop'];
  for (const suffix of suffixes) {
    if (hostname.endsWith(suffix)) {
      const sub = hostname.slice(0, -suffix.length);
      if (sub && !sub.includes('.') && !RESERVED_TENANT_SUBDOMAINS.has(sub)) {
        return sub;
      }
    }
  }
  return null;
}

/**
 * Nettoie le hostname reçu (supprime le port et les préfixes superflus)
 */
function cleanHostname(host: string | null): string {
  if (!host) return 'localhost';
  // Retire le port (ex: "academie-client.com:3000" -> "academie-client.com")
  const hostWithoutPort = host.split(':')[0].toLowerCase().trim();
  return hostWithoutPort;
}

/**
 * Détermine si le hostname correspond à un domaine système central
 */
function isSystemDomain(hostname: string): boolean {
  if (SYSTEM_DOMAINS.has(hostname)) {
    return true;
  }
  return SYSTEM_DOMAIN_SUFFIXES.some(suffix => hostname.endsWith(suffix));
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const rawHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const hostname = cleanHostname(rawHost);

  // Initialisation des en-têtes de contexte transmis aux Server Components
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-url-pathname', pathname);
  requestHeaders.set('x-tenant-domain', hostname);

  // 0. Laisser passer les endpoints PWA dynamiques (manifest.webmanifest / /api/pwa/*)
  if (
    pathname === '/manifest.webmanifest' ||
    pathname.endsWith('/manifest.webmanifest') ||
    pathname.startsWith('/api/pwa/')
  ) {
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 1. Exclure explicitement les routes internes Nanasore (dashboard, admin, agence, auth, API globales)
  const isSystemPath = SYSTEM_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isSystemPath) {
    requestHeaders.set('x-routing-type', 'standard');
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 2. Sous-domaine tenant (<slug>.nanasore.com / <slug>.nsore.shop)
  const tenantSubdomain = extractTenantSubdomain(hostname);
  if (tenantSubdomain) {
    requestHeaders.set('x-routing-type', 'subdomain');
    requestHeaders.set('x-tenant-slug', tenantSubdomain);
    if (pathname.startsWith('/_tenants')) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }
    const tenantPath = `/_tenants/${tenantSubdomain}${pathname === '/' ? '' : pathname}${search}`;
    return NextResponse.rewrite(new URL(tenantPath, request.url), {
      request: { headers: requestHeaders },
    });
  }

  // 3. Détection des domaines systèmes (nanasore.com, www.nanasore.com, app.nanasore.com, localhost)
  if (isSystemDomain(hostname)) {
    requestHeaders.set('x-routing-type', 'standard');

    // Mode chemin dédié (/t/<slug>)
    const pathMatch = pathname.match(/^\/t\/([^/?#]+)(?:\/|$)/i);
    if (pathMatch && pathMatch[1]) {
      requestHeaders.set('x-tenant-slug', decodeURIComponent(pathMatch[1]).toLowerCase());
    }

    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // 4. Gestion des Domaines Personnalisés Tiers (Marque Blanche / `routing_type = 'custom'`)
  // Exemple: "boutique.client.com", "formation-pro.fr"
  requestHeaders.set('x-routing-type', 'custom');

  // Détection du paramètre d'affiliation propre au tenant (?taf=CODE)
  const tenantAffiliateCode = request.nextUrl.searchParams.get('taf');
  if (tenantAffiliateCode) {
    requestHeaders.set('x-tenant-affiliate-code', tenantAffiliateCode.trim().toUpperCase());
  }

  // Empêche la réécriture en boucle si l'URL pointe déjà vers /_tenants/
  if (pathname.startsWith('/_tenants')) {
    return NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });
  }

  // Réécriture interne dynamique vers l'arborescence multi-tenant :
  // /_tenants/[domain]${pathname}
  // Ex: "academie-client.com/courses" -> "/_tenants/academie-client.com/courses"
  // Ex: "academie-client.com/" -> "/_tenants/academie-client.com"
  const tenantPath = `/_tenants/${hostname}${pathname === '/' ? '' : pathname}${search}`;
  const rewriteUrl = new URL(tenantPath, request.url);

  const response = NextResponse.rewrite(rewriteUrl, {
    request: {
      headers: requestHeaders,
    },
  });

  // Mémorisation du code affilié du tenant dans un cookie 30 jours pour attribution lors de l'achat
  if (tenantAffiliateCode) {
    response.cookies.set('nanasore_taf_code', tenantAffiliateCode.trim().toUpperCase(), {
      path: '/',
      maxAge: 2592000,
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    });
  }

  return response;
}

/**
 * Matcher Next.js optimisé : filtre tous les assets statiques, images et fichiers média
 */
export const config = {
  matcher: [
    /*
     * Intercepte toutes les requêtes sauf :
     * - _next/static (fichiers statiques générés par le build)
     * - _next/image (optimisation d'images Next.js)
     * - favicon.ico (icône de site)
     * - Fichiers statiques avec extension (svg, png, jpg, webp, css, js, etc.)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?|ttf|css|js)$).*)',
  ],
};

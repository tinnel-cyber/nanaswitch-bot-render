import { NextRequest, NextResponse } from 'next/server';
import {
  resolveTenantSiteFromRequest,
  buildTenantWebManifest,
  normalizeHost,
} from '@/lib/tenantPwa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function getCorsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Host, X-Forwarded-Host, Origin',
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders() });
}

export async function GET(request: NextRequest) {
  const rawHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const host = normalizeHost(rawHost);
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  const slugParam = request.nextUrl.searchParams.get('slug');
  const pathParam = request.nextUrl.searchParams.get('path');
  const pathname = slugParam
    ? `/t/${encodeURIComponent(slugParam)}/`
    : pathParam && pathParam.startsWith('/')
      ? pathParam
      : '/';

  const result = await resolveTenantSiteFromRequest({ host, pathname, protocol: proto });

  if (result.status === 'pending_domain' || result.status === 'unknown_domain') {
    return NextResponse.json(
      {
        error: result.status === 'pending_domain' ? 'DOMAIN_PENDING_DNS' : 'SITE_NOT_FOUND',
        message:
          result.status === 'pending_domain'
            ? 'Domaine personnalisé en attente de vérification DNS.'
            : 'Aucun site actif trouvé pour cet hôte.',
      },
      {
        status: result.status === 'pending_domain' ? 421 : 404,
        headers: { ...getCorsHeaders(), 'Cache-Control': 'no-store' },
      }
    );
  }

  if (result.status !== 'resolved' || !result.branding) {
    return NextResponse.json(
      { error: 'NOT_A_TENANT_SITE' },
      { status: 404, headers: { ...getCorsHeaders(), 'Cache-Control': 'no-store' } }
    );
  }

  const manifest = buildTenantWebManifest(result.branding);

  return new NextResponse(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      ...getCorsHeaders(),
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
    },
  });
}

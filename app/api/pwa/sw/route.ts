import { NextRequest, NextResponse } from 'next/server';
import {
  resolveTenantSiteFromRequest,
  generateTenantServiceWorkerCode,
  normalizeHost,
} from '@/lib/tenantPwa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const rawHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
  const host = normalizeHost(rawHost);
  const proto = request.headers.get('x-forwarded-proto') || 'https';
  const slugParam = request.nextUrl.searchParams.get('slug');
  const pathname = slugParam ? `/t/${encodeURIComponent(slugParam)}/` : '/';

  const result = await resolveTenantSiteFromRequest({ host, pathname, protocol: proto });

  if (result.status !== 'resolved' || !result.branding) {
    return new NextResponse('// Tenant service worker unavailable for this host\n', {
      status: result.status === 'pending_domain' ? 421 : 404,
      headers: {
        'Content-Type': 'application/javascript; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  }

  const swCode = generateTenantServiceWorkerCode(result.branding);

  return new NextResponse(swCode, {
    status: 200,
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Service-Worker-Allowed': result.branding.scope,
      'Vary': 'Host, X-Forwarded-Host',
    },
  });
}

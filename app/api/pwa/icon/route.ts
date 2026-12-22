import { NextRequest, NextResponse } from 'next/server';
import { generateNeutralSolidPng, sanitizeHexColor } from '@/lib/tenantPwa';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    },
  });
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const sizeParam = sp.get('size') || '192';
  const bgHex = sanitizeHexColor(`#${(sp.get('bg') || '').replace(/^#/, '')}`, '#111827');
  const fgHex = sanitizeHexColor(`#${(sp.get('fg') || '').replace(/^#/, '')}`, '#ffffff');
  const maskable = sp.get('maskable') === '1' || sp.get('maskable') === 'true';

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

  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    },
  });
}

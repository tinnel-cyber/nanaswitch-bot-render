interface PwaRouteMeta {
  manifestHref: string;
  appName: string;
  appleIconHref: string;
  themeColor: string;
}

const DEFAULT_PWA_META: PwaRouteMeta = {
  manifestHref: '/manifest.json?v=nanasore_v8',
  appName: 'Nanasore',
  appleIconHref: '/apple-touch-icon.png?v=nanasore_v8',
  themeColor: '#2563EB',
};

function resolvePwaMeta(pathname: string): PwaRouteMeta {
  const path = (pathname || '/').toLowerCase();

  if (path === '/nana-wallet' || path.startsWith('/nana-wallet/')) {
    return {
      manifestHref: '/manifest-wallet.json?v=wallet_v4',
      appName: 'Nanawallet',
      appleIconHref: '/wallet-icon-192.png?v=wallet_v4',
      themeColor: '#2563EB',
    };
  }

  if (path === '/pos' || path.startsWith('/pos/')) {
    return {
      manifestHref: '/manifest-pos.json?v=pos_v2',
      appName: 'Caisse POS',
      appleIconHref: '/pos-icon-192.png?v=pos_v2',
      themeColor: '#1D4ED8',
    };
  }

  if (path === '/market' || path.startsWith('/market/')) {
    return {
      manifestHref: '/manifest-market.json?v=market_v2',
      appName: 'Nanamarket',
      appleIconHref: '/market-icon-192.png?v=market_v2',
      themeColor: '#2563EB',
    };
  }

  if (path === '/campus-etudiant' || path.startsWith('/campus-etudiant/')) {
    return {
      manifestHref: '/manifest-campus.json?v=campus_v2',
      appName: 'NanaCampus',
      appleIconHref: '/campus-icon-192.png?v=campus_v2',
      themeColor: '#1D4ED8',
    };
  }

  return DEFAULT_PWA_META;
}

export async function onRequest(context: any): Promise<Response> {
  const response: Response = await context.next();
  const contentType = response.headers.get('content-type') || '';

  // Ne réécrire que les documents HTML (ignorer JS, CSS, images, API, manifests JSON)
  if (!contentType.includes('text/html')) {
    return response;
  }

  const url = new URL(context.request.url);
  const meta = resolvePwaMeta(url.pathname);

  // Si c'est la route par défaut, retourner la réponse telle quelle sans surcoût
  if (meta.manifestHref === DEFAULT_PWA_META.manifestHref) {
    return response;
  }

  const HTMLRewriterCtor = (globalThis as any).HTMLRewriter;
  if (!HTMLRewriterCtor) {
    return response;
  }

  return new HTMLRewriterCtor()
    .on('link[rel="manifest"]', {
      element(el: any) {
        el.setAttribute('href', meta.manifestHref);
      },
    })
    .on('link[rel="apple-touch-icon"]', {
      element(el: any) {
        el.setAttribute('href', meta.appleIconHref);
      },
    })
    .on('link[rel="apple-touch-icon-precomposed"]', {
      element(el: any) {
        el.setAttribute('href', meta.appleIconHref);
      },
    })
    .on('meta[name="apple-mobile-web-app-title"]', {
      element(el: any) {
        el.setAttribute('content', meta.appName);
      },
    })
    .on('meta[name="application-name"]', {
      element(el: any) {
        el.setAttribute('content', meta.appName);
      },
    })
    .on('meta[name="theme-color"]', {
      element(el: any) {
        el.setAttribute('content', meta.themeColor);
      },
    })
    .transform(response);
}

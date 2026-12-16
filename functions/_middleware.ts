interface PwaRouteMeta {
  manifestHref: string;
  appName: string;
  appleIconHref: string;
  themeColor: string;
}

interface ProductOgMeta {
  title: string;
  description: string;
  image: string;
  video?: string;
  url: string;
  siteName: string;
}

const DEFAULT_PWA_META: PwaRouteMeta = {
  manifestHref: '/manifest.json?v=nanasore_v8',
  appName: 'Nanasore',
  appleIconHref: '/apple-touch-icon.png?v=nanasore_v8',
  themeColor: '#2563EB',
};

const DEFAULT_SUPABASE_URL = 'https://wsxnznobeefrsoicjqte.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_bUKrC8_WEvMbKwE5lUAZ2w_LGg2F5Ro';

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
      appName: 'Mouhoun',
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

function escapeAttr(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizeAbsoluteUrl(rawUrl: string | undefined | null, origin: string): string {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('/')) return `${origin}${s}`;
  return '';
}

function extractProductSlug(pathname: string): string | null {
  const match = pathname.match(/\/p\/([^/?#]+)/i);
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]).trim();
  } catch {
    return match[1].trim();
  }
}

async function fetchProductOgMeta(
  productSlug: string,
  fullUrl: string,
  origin: string,
  env: any
): Promise<ProductOgMeta | null> {
  const supaUrl = (env?.VITE_SUPABASE_URL || env?.SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, '');
  const supaKey = env?.VITE_SUPABASE_ANON_KEY || env?.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_ANON_KEY;
  const headers = {
    apikey: supaKey,
    Authorization: `Bearer ${supaKey}`,
    Accept: 'application/json',
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);

  try {
    const encodedSlug = encodeURIComponent(productSlug);
    const cleanId = encodeURIComponent(`prod-${productSlug}`);

    const [sqlRes, regRes] = await Promise.allSettled([
      fetch(
        `${supaUrl}/rest/v1/products?select=id,name,price,description,image_url,slug&or=(slug.eq.${encodedSlug},id.eq.${encodedSlug},id.eq.${cleanId})&limit=1`,
        { headers, signal: controller.signal }
      ),
      fetch(
        `${supaUrl}/rest/v1/app_registry?select=key,config_json&module_key=eq.products&or=(key.ilike.*${encodedSlug}*)&limit=3`,
        { headers, signal: controller.signal }
      ),
    ]);

    let sqlRow: any = null;
    if (sqlRes.status === 'fulfilled' && sqlRes.value.ok) {
      const rows = await sqlRes.value.json();
      if (Array.isArray(rows) && rows.length > 0) sqlRow = rows[0];
    }

    let regItem: any = null;
    if (regRes.status === 'fulfilled' && regRes.value.ok) {
      const rows = await regRes.value.json();
      if (Array.isArray(rows) && rows.length > 0) {
        regItem = rows[0]?.config_json || null;
      }
    }

    const source = regItem || sqlRow;
    if (!source) return null;

    const name = String(source.name || sqlRow?.name || 'Produit Mouhoun').trim();
    const rawPrice = Number(source.price ?? sqlRow?.price ?? 0);
    const priceLabel = rawPrice > 0 ? `${rawPrice.toLocaleString('fr-FR')} FCFA` : '';
    const title = priceLabel ? `${name} — ${priceLabel} | Mouhoun` : `${name} | Mouhoun`;

    const rawDesc = String(source.shortDescription || source.description || sqlRow?.description || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const description =
      rawDesc.slice(0, 180) ||
      (priceLabel
        ? `Disponible à ${priceLabel} sur Mouhoun. Commandez en 1 clic par WhatsApp ou Mobile Money.`
        : 'Découvrez ce produit sur Mouhoun et commandez en 1 clic.');

    const galleryFirst = Array.isArray(source.images) && source.images.length > 0 ? source.images[0] : '';
    const rawImage =
      source.imageUrl ||
      source.image ||
      source.image_url ||
      sqlRow?.image_url ||
      galleryFirst ||
      '';
    const image = normalizeAbsoluteUrl(rawImage, origin) || 'https://nanasore.com/og-banner.jpg';

    const rawVideo = source.videoUrl || source.video_url || source.previewVideoUrl || '';
    const video = normalizeAbsoluteUrl(rawVideo, origin) || undefined;

    return {
      title,
      description,
      image,
      video,
      url: fullUrl,
      siteName: 'Mouhoun',
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequest(context: any): Promise<Response> {
  const response: Response = await context.next();
  const contentType = response.headers.get('content-type') || '';

  // Ne réécrire que les documents HTML (ignorer JS, CSS, images, API, manifests JSON)
  if (!contentType.includes('text/html')) {
    return response;
  }

  const HTMLRewriterCtor = (globalThis as any).HTMLRewriter;
  if (!HTMLRewriterCtor) {
    return response;
  }

  const url = new URL(context.request.url);
  const meta = resolvePwaMeta(url.pathname);
  const productSlug = extractProductSlug(url.pathname);

  let productOg: ProductOgMeta | null = null;
  if (productSlug) {
    productOg = await fetchProductOgMeta(productSlug, url.href, url.origin, context.env);
  }

  const needsPwaRewrite = meta.manifestHref !== DEFAULT_PWA_META.manifestHref;
  if (!needsPwaRewrite && !productOg) {
    return response;
  }

  let rewriter = new HTMLRewriterCtor();

  if (needsPwaRewrite) {
    rewriter = rewriter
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
      });
  }

  if (productOg) {
    const og = productOg;
    rewriter = rewriter
      .on('title', {
        element(el: any) {
          el.setInnerContent(og.title);
        },
      })
      .on('meta[name="description"]', {
        element(el: any) {
          el.setAttribute('content', og.description);
        },
      })
      .on('meta[property="og:type"]', {
        element(el: any) {
          el.setAttribute('content', og.video ? 'video.other' : 'product');
        },
      })
      .on('meta[property="og:site_name"]', {
        element(el: any) {
          el.setAttribute('content', og.siteName);
        },
      })
      .on('meta[property="og:url"]', {
        element(el: any) {
          el.setAttribute('content', og.url);
        },
      })
      .on('meta[property="og:title"]', {
        element(el: any) {
          el.setAttribute('content', og.title);
        },
      })
      .on('meta[property="og:description"]', {
        element(el: any) {
          el.setAttribute('content', og.description);
        },
      })
      .on('meta[property="og:image"]', {
        element(el: any) {
          el.setAttribute('content', og.image);
        },
      })
      .on('meta[property="og:image:secure_url"]', {
        element(el: any) {
          el.setAttribute('content', og.image);
        },
      })
      .on('meta[property="og:image:alt"]', {
        element(el: any) {
          el.setAttribute('content', og.title);
        },
      })
      .on('meta[name="twitter:url"]', {
        element(el: any) {
          el.setAttribute('content', og.url);
        },
      })
      .on('meta[name="twitter:title"]', {
        element(el: any) {
          el.setAttribute('content', og.title);
        },
      })
      .on('meta[name="twitter:description"]', {
        element(el: any) {
          el.setAttribute('content', og.description);
        },
      })
      .on('meta[name="twitter:image"]', {
        element(el: any) {
          el.setAttribute('content', og.image);
        },
      })
      .on('meta[name="twitter:image:alt"]', {
        element(el: any) {
          el.setAttribute('content', og.title);
        },
      });

    if (og.video) {
      const videoUrlEsc = escapeAttr(og.video);
      rewriter = rewriter.on('head', {
        element(el: any) {
          el.append(
            `<meta property="og:video" content="${videoUrlEsc}" />` +
              `<meta property="og:video:secure_url" content="${videoUrlEsc}" />` +
              `<meta property="og:video:type" content="video/mp4" />` +
              `<meta property="og:video:width" content="720" />` +
              `<meta property="og:video:height" content="1280" />`,
            { html: true }
          );
        },
      });
    }
  }

  return rewriter.transform(response);
}

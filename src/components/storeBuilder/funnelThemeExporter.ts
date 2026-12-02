import { compileScopedCustomCss, FunnelPixelStyle } from './funnelPixelEngine';

export interface ExportablePage {
  id: string;
  name: string;
  slug?: string;
  isCustom?: boolean;
}

export interface ExportableBlock {
  id: string;
  type: string;
  name?: string;
  data?: Record<string, any>;
  pixelStyle?: FunnelPixelStyle;
}

export interface ThemeKitExportParams {
  title: string;
  subtitle?: string;
  pages: ExportablePage[];
  stepsData: Record<string, ExportableBlock[]>;
  brandColor?: string;
  primaryColor?: string;
  accentColor?: string;
  bgColor?: string;
  salePrice?: number | string;
  currency?: string;
  activePageId?: string;
  webhookUrl?: string;
  whatsappPhone?: string;
  installedExtensions?: Record<string, any>;
  metaPixelId?: string;
  googleAnalyticsId?: string;
  tiktokPixelId?: string;
  gtmId?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeExportHtml(raw: string): string {
  return String(raw || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '');
}

function replaceShortcodes(
  raw: string,
  params: Pick<ThemeKitExportParams, 'title' | 'salePrice' | 'currency'>
): string {
  const year = String(new Date().getFullYear());
  const priceLabel = params.salePrice
    ? `${Number(params.salePrice).toLocaleString('fr-FR')} ${params.currency || 'FCFA'}`
    : 'Offre Spéciale';
  return raw
    .replace(/\{\{\s*funnel_title\s*\}\}/gi, escapeHtml(params.title || 'Mon Site'))
    .replace(/\{\{\s*sale_price\s*\}\}/gi, escapeHtml(priceLabel))
    .replace(/\{\{\s*year\s*\}\}/gi, year);
}

function extractYoutubeEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const match = String(url).match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function buildInlinePixelStyle(ps?: FunnelPixelStyle): string {
  if (!ps) return '';
  const styles: string[] = [];
  if (ps.bgColor) styles.push(`background-color:${ps.bgColor}`);
  if (ps.textColor) styles.push(`color:${ps.textColor}`);
  if (ps.paddingTop !== undefined) styles.push(`padding-top:${ps.paddingTop}px`);
  if (ps.paddingBottom !== undefined) styles.push(`padding-bottom:${ps.paddingBottom}px`);
  if (ps.paddingLeft !== undefined) styles.push(`padding-left:${ps.paddingLeft}px`);
  if (ps.paddingRight !== undefined) styles.push(`padding-right:${ps.paddingRight}px`);
  if (ps.borderRadiusPx !== undefined) styles.push(`border-radius:${ps.borderRadiusPx}px`);
  if (ps.borderWidthPx && ps.borderColor) {
    styles.push(`border:${ps.borderWidthPx}px ${ps.borderStyle || 'solid'} ${ps.borderColor}`);
  }
  if (ps.fontSizePx) styles.push(`font-size:${ps.fontSizePx}px`);
  if (ps.textAlign) styles.push(`text-align:${ps.textAlign}`);
  return styles.join(';');
}

function getPageFileName(page: ExportablePage, index: number): string {
  if (index === 0 || page.id === 'sales' || page.id === 'accueil') return 'index.html';
  const clean = (page.slug || page.id).toLowerCase().replace(/[^a-z0-9-]+/g, '-') || `page-${index + 1}`;
  return `${clean}.html`;
}

function resolveNavHref(
  rawUrl: string | undefined,
  params: ThemeKitExportParams,
  linkMode: 'hash' | 'file' | 'single'
): string {
  const url = rawUrl || '#';
  if (linkMode === 'file' && url.startsWith('#page-')) {
    const targetId = url.replace('#page-', '');
    const idx = params.pages.findIndex((p) => p.id === targetId);
    if (idx >= 0) return `./${getPageFileName(params.pages[idx], idx)}`;
  }
  return url;
}

function renderBlockHtml(
  block: ExportableBlock,
  params: ThemeKitExportParams,
  linkMode: 'hash' | 'file' | 'single'
): string {
  const d = block.data || {};
  const inlineStyle = buildInlinePixelStyle(block.pixelStyle);
  const styleAttr = inlineStyle ? ` style="${escapeHtml(inlineStyle)}"` : '';
  const primary = params.primaryColor || params.brandColor || '#f59e0b';

  switch (block.type) {
    case 'funnel_header_pro': {
      const rawLinks: Array<{ label?: string; url?: string; href?: string }> = Array.isArray(d.navLinks)
        ? d.navLinks
        : Array.isArray(d.links)
        ? d.links
        : params.pages.map((p) => ({ label: p.name, url: `#page-${p.id}` }));
      const navHtml = rawLinks
        .map((lnk) => {
          const href = resolveNavHref(lnk.url || lnk.href, params, linkMode);
          return `<a href="${escapeHtml(href)}" class="nf-nav-link">${escapeHtml(lnk.label || 'Lien')}</a>`;
        })
        .join('');
      const homeHref = linkMode === 'file' ? './index.html' : `#page-${escapeHtml(params.pages[0]?.id || 'sales')}`;
      return `
<header class="nf-block nf-header" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-header-inner">
    <a href="${homeHref}" class="nf-brand">
      ${d.logoUrl ? `<img src="${escapeHtml(d.logoUrl)}" alt="${escapeHtml(d.brandName || params.title)}" class="nf-logo" />` : ''}
      <span>${escapeHtml(d.brandName || params.title || 'NaNa Studio')}</span>
    </a>
    <nav class="nf-nav">${navHtml}</nav>
    ${d.ctaText ? `<a href="${escapeHtml(resolveNavHref(d.ctaUrl || '#offre', params, linkMode))}" class="nf-btn nf-btn-primary">${escapeHtml(d.ctaText)}</a>` : ''}
  </div>
</header>`;
    }

    case 'funnel_footer_pro': {
      const cols: Array<{ title?: string; links?: Array<{ label?: string; url?: string; href?: string }> }> =
        Array.isArray(d.columns) ? d.columns : [];
      const flatLinks: Array<{ label?: string; url?: string; href?: string }> = Array.isArray(d.links) ? d.links : [];
      const colsHtml =
        cols.length > 0
          ? cols
              .map(
                (col) => `
      <div class="nf-footer-col">
        <h4>${escapeHtml(col.title || 'Navigation')}</h4>
        <ul>
          ${(col.links || [])
            .map((l) => `<li><a href="${escapeHtml(resolveNavHref(l.url || l.href, params, linkMode))}">${escapeHtml(l.label || '')}</a></li>`)
            .join('')}
        </ul>
      </div>`
              )
              .join('')
          : flatLinks.length > 0
          ? `<div class="nf-footer-col"><h4>Liens Utiles</h4><ul>${flatLinks
              .map((l) => `<li><a href="${escapeHtml(resolveNavHref(l.url || l.href, params, linkMode))}">${escapeHtml(l.label || '')}</a></li>`)
              .join('')}</ul></div>`
          : '';
      return `
<footer class="nf-block nf-footer" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div class="nf-footer-grid">
      <div class="nf-footer-brand">
        <h3>${escapeHtml(d.brandName || params.title || 'NaNa Studio')}</h3>
        <p>${escapeHtml(d.description || params.subtitle || '')}</p>
      </div>
      ${colsHtml}
    </div>
    <div class="nf-footer-bottom">
      <p>${escapeHtml(d.copyright || `© ${new Date().getFullYear()} ${params.title}. Tous droits réservés.`)}</p>
    </div>
  </div>
</footer>`;
    }

    case 'hero_live_masterclass':
    case 'hero':
    case 'hero_pro': {
      return `
<section class="nf-block nf-hero" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-hero-grid">
    <div class="nf-hero-content">
      ${d.promoBadge ? `<span class="nf-badge">${escapeHtml(d.promoBadge)}</span>` : ''}
      <h1>${escapeHtml(d.headline || block.name || params.title)}</h1>
      ${d.subheadline ? `<p class="nf-lead">${escapeHtml(d.subheadline)}</p>` : ''}
      ${d.buttonText ? `<div class="nf-actions"><a href="#offre" class="nf-btn nf-btn-primary">${escapeHtml(d.buttonText)}</a></div>` : ''}
    </div>
    ${d.image ? `<div class="nf-hero-media"><img src="${escapeHtml(d.image)}" alt="${escapeHtml(d.headline || 'Hero')}" /></div>` : ''}
  </div>
</section>`;
    }

    case 'video_vsl':
    case 'autoplay_video':
    case 'video': {
      const videoUrl = d.videoUrl || d.url || '';
      const embedUrl = extractYoutubeEmbedUrl(videoUrl);
      const mediaHtml = embedUrl
        ? `<div class="nf-video-wrap"><iframe src="${escapeHtml(embedUrl)}" title="${escapeHtml(d.headline || 'Vidéo')}" allowfullscreen></iframe></div>`
        : videoUrl
        ? `<div class="nf-video-wrap"><video src="${escapeHtml(videoUrl)}" controls playsinline></video></div>`
        : `<div class="nf-card" style="text-align:center;">🎬 Vidéo de présentation (${escapeHtml(d.headline || 'VSL')})</div>`;
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    ${d.subheadline ? `<p class="nf-section-sub">${escapeHtml(d.subheadline)}</p>` : ''}
    ${mediaHtml}
  </div>
</section>`;
    }

    case 'countdown_urgency':
    case 'countdown': {
      const hours = Number(d.hours || 24);
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow">
    <div class="nf-card nf-countdown-card" data-nf-countdown-hours="${escapeHtml(hours)}">
      ${d.headline ? `<h3>${escapeHtml(d.headline)}</h3>` : '<h3>⏳ Offre à durée limitée</h3>'}
      <div class="nf-countdown-grid">
        <div class="nf-cd-box"><span data-cd="h">00</span><small>Heures</small></div>
        <div class="nf-cd-box"><span data-cd="m">00</span><small>Min</small></div>
        <div class="nf-cd-box"><span data-cd="s">00</span><small>Sec</small></div>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'optin_form':
    case 'contact_form':
    case 'checkout': {
      const actionUrl = params.webhookUrl || d.webhookUrl || '#';
      return `
<section id="offre" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow">
    <div class="nf-card">
      ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
      ${d.subheadline ? `<p class="nf-section-sub">${escapeHtml(d.subheadline)}</p>` : ''}
      <form class="nf-form" data-nf-form action="${escapeHtml(actionUrl)}" method="POST">
        <input type="text" name="name" placeholder="Votre nom complet" required />
        <input type="email" name="email" placeholder="Votre adresse email" required />
        <input type="tel" name="phone" placeholder="Téléphone / WhatsApp" />
        <button type="submit" class="nf-btn nf-btn-primary">${escapeHtml(d.buttonText || 'Envoyer ma demande 🚀')}</button>
        <p class="nf-form-status" hidden>✅ Merci ! Votre demande a bien été enregistrée.</p>
      </form>
    </div>
  </div>
</section>`;
    }

    case 'testimonials':
    case 'social_proof': {
      const items: Array<{ name?: string; role?: string; quote?: string; text?: string; avatar?: string }> =
        Array.isArray(d.items) ? d.items : [];
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    <div class="nf-grid nf-grid-3">
      ${items
        .map(
          (it) => `
      <div class="nf-card">
        <div class="nf-stars">★★★★★</div>
        <p style="margin-bottom:14px;">"${escapeHtml(it.quote || it.text || '')}"</p>
        <div class="nf-author">
          ${it.avatar ? `<img src="${escapeHtml(it.avatar)}" alt="${escapeHtml(it.name || '')}" class="nf-avatar" />` : ''}
          <div>
            <strong>${escapeHtml(it.name || 'Client vérifié')}</strong>
            ${it.role ? `<div style="font-size:0.78rem;color:var(--nf-muted);">${escapeHtml(it.role)}</div>` : ''}
          </div>
        </div>
      </div>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'pricing':
    case 'offer':
    case 'pricing_table': {
      const plans: Array<{ name?: string; title?: string; price?: string; originalPrice?: string; features?: string[]; buttonText?: string }> =
        Array.isArray(d.plans) ? d.plans : Array.isArray(d.items) ? d.items : [
          {
            name: d.headline || params.title,
            price: params.salePrice ? `${Number(params.salePrice).toLocaleString('fr-FR')} ${params.currency || 'FCFA'}` : 'Offre Spéciale',
            features: Array.isArray(d.features) ? d.features : ['Accès complet immédiat', 'Support prioritaire'],
            buttonText: d.buttonText || 'Commander maintenant'
          }
        ];
      return `
<section id="offre" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    <div class="nf-grid nf-grid-3">
      ${plans
        .map(
          (pl) => `
      <div class="nf-card nf-pricing-card">
        <h3>${escapeHtml(pl.name || pl.title || 'Offre')}</h3>
        <div class="nf-price">${escapeHtml(pl.price || '')}</div>
        ${pl.originalPrice ? `<div class="nf-old-price">${escapeHtml(pl.originalPrice)}</div>` : ''}
        <ul class="nf-feature-list">
          ${(pl.features || []).map((f) => `<li>✓ ${escapeHtml(f)}</li>`).join('')}
        </ul>
        <a href="#offre" class="nf-btn nf-btn-primary" style="width:100%;margin-top:16px;">${escapeHtml(pl.buttonText || 'Choisir cette offre')}</a>
      </div>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'popup_offer_pro': {
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow" style="text-align:center;">
    <div class="nf-card">
      ${d.badge ? `<span class="nf-badge">${escapeHtml(d.badge)}</span>` : ''}
      <h3 style="margin-top:10px;">${escapeHtml(d.headline || 'Offre Spéciale Débloquée')}</h3>
      ${d.description ? `<p style="margin-bottom:16px;">${escapeHtml(d.description)}</p>` : ''}
      <button type="button" class="nf-btn nf-btn-primary" data-nf-popup-open="${escapeHtml(block.id)}">${escapeHtml(d.buttonText || 'Voir l’offre spéciale')}</button>
    </div>
    <div class="nf-popup-overlay" data-nf-popup="${escapeHtml(block.id)}" hidden>
      <div class="nf-popup-dialog">
        <button type="button" class="nf-popup-close" data-nf-popup-close="${escapeHtml(block.id)}">✕</button>
        <h3>${escapeHtml(d.headline || 'Offre Spéciale')}</h3>
        <p>${escapeHtml(d.description || '')}</p>
        <a href="#offre" class="nf-btn nf-btn-primary">${escapeHtml(d.ctaText || 'Profiter maintenant')}</a>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'stats_counters_pro': {
      const items: Array<{ value?: string; label?: string; prefix?: string; suffix?: string }> =
        Array.isArray(d.items) ? d.items : [];
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    <div class="nf-grid nf-grid-3">
      ${items
        .map(
          (it) => `
      <div class="nf-card nf-stat-card">
        <div class="nf-stat-val" style="color:${escapeHtml(primary)}">${escapeHtml(it.prefix || '')}${escapeHtml(it.value || '0')}${escapeHtml(it.suffix || '')}</div>
        <div class="nf-stat-label">${escapeHtml(it.label || '')}</div>
      </div>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'icon_feature_box_pro': {
      const features: Array<{ title?: string; description?: string; iconColor?: string; bgColor?: string }> =
        Array.isArray(d.features) ? d.features : Array.isArray(d.items) ? d.items : [];
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    <div class="nf-grid nf-grid-3">
      ${features
        .map(
          (f) => `
      <div class="nf-card" style="${f.bgColor ? `background:${escapeHtml(f.bgColor)};` : ''}">
        <div class="nf-icon-dot" style="background:${escapeHtml(f.iconColor || primary)}">★</div>
        <h3>${escapeHtml(f.title || '')}</h3>
        <p>${escapeHtml(f.description || '')}</p>
      </div>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'accordion_pro':
    case 'faq': {
      const items: Array<{ question?: string; title?: string; answer?: string; content?: string }> =
        Array.isArray(d.items) ? d.items : [];
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    <div class="nf-accordion-list">
      ${items
        .map(
          (it, idx) => `
      <details class="nf-accordion-item"${idx === 0 ? ' open' : ''}>
        <summary>${escapeHtml(it.question || it.title || `Question ${idx + 1}`)}</summary>
        <div class="nf-accordion-body">${escapeHtml(it.answer || it.content || '')}</div>
      </details>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'tabs_toggle_pro': {
      const tabs: Array<{ label?: string; title?: string; content?: string }> =
        Array.isArray(d.tabs) ? d.tabs : [];
      const tabGroupId = `tabs-${block.id}`;
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow">
    ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    <div class="nf-tabs" data-nf-tabs="${escapeHtml(tabGroupId)}">
      <div class="nf-tabs-nav">
        ${tabs
          .map(
            (t, idx) =>
              `<button type="button" class="nf-tab-btn${idx === 0 ? ' is-active' : ''}" data-nf-tab-idx="${idx}">${escapeHtml(t.label || t.title || `Onglet ${idx + 1}`)}</button>`
          )
          .join('')}
      </div>
      <div class="nf-tabs-panels">
        ${tabs
          .map(
            (t, idx) =>
              `<div class="nf-tab-panel${idx === 0 ? ' is-active' : ''}" data-nf-panel-idx="${idx}">${escapeHtml(t.content || '')}</div>`
          )
          .join('')}
      </div>
    </div>
  </div>
</section>`;
    }

    case 'html_shortcode_pro': {
      const rendered = replaceShortcodes(sanitizeExportHtml(d.htmlCode || d.customHtml || ''), params);
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">${rendered}</div>
</section>`;
    }

    default: {
      const items: Array<Record<string, any>> = Array.isArray(d.items) ? d.items : [];
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    ${d.headline || block.name ? `<h2 class="nf-section-title">${escapeHtml(d.headline || block.name)}</h2>` : ''}
    ${d.subheadline || d.description || d.text ? `<p class="nf-section-sub">${escapeHtml(d.subheadline || d.description || d.text)}</p>` : ''}
    ${
      items.length > 0
        ? `<div class="nf-grid nf-grid-3">${items
            .map(
              (it) => `
      <div class="nf-card">
        <h3>${escapeHtml(it.title || it.name || it.label || '')}</h3>
        <p>${escapeHtml(it.description || it.text || it.quote || '')}</p>
      </div>`
            )
            .join('')}</div>`
        : ''
    }
    ${d.buttonText ? `<div class="nf-actions" style="justify-content:center;margin-top:24px;"><a href="#offre" class="nf-btn nf-btn-primary">${escapeHtml(d.buttonText)}</a></div>` : ''}
  </div>
</section>`;
    }
  }
}

export function generateThemeCss(params: ThemeKitExportParams): string {
  const primary = params.primaryColor || params.brandColor || '#f59e0b';
  const accent = params.accentColor || '#fb923c';
  const bg = params.bgColor || '#070b14';

  const scopedBlocksCss: string[] = [];
  for (const page of params.pages) {
    const blocks = params.stepsData[page.id] || [];
    for (const block of blocks) {
      if (block.pixelStyle?.customCss) {
        const compiled = compileScopedCustomCss(
          `[data-funnel-block-id="${block.id}"]`,
          block.pixelStyle.customCss
        );
        if (compiled) {
          scopedBlocksCss.push(`/* Page: ${page.name} | Bloc: ${block.id} */\n${compiled}`);
        }
      }
    }
  }

  return `:root {
  --nf-primary: ${primary};
  --nf-accent: ${accent};
  --nf-bg: ${bg};
  --nf-surface: #0f172a;
  --nf-border: rgba(148, 163, 184, 0.18);
  --nf-text: #f8fafc;
  --nf-muted: #94a3b8;
}

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; font-family: Inter, system-ui, -apple-system, sans-serif; background: var(--nf-bg); color: var(--nf-text); line-height: 1.6; }
a { color: inherit; text-decoration: none; }
img { max-width: 100%; height: auto; display: block; }

.nf-container { max-width: 1140px; margin: 0 auto; padding: 0 20px; }
.nf-narrow { max-width: 820px; }
.nf-section { padding: 56px 0; }
.nf-section-title { font-size: clamp(1.5rem, 3vw, 2.25rem); font-weight: 800; text-align: center; margin: 0 0 16px; }
.nf-section-sub { color: var(--nf-muted); text-align: center; max-width: 680px; margin: 0 auto 32px; }

.nf-header { position: sticky; top: 0; z-index: 50; background: rgba(7, 11, 20, 0.9); backdrop-filter: blur(12px); border-bottom: 1px solid var(--nf-border); padding: 14px 0; }
.nf-header-inner { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.nf-brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.05rem; }
.nf-logo { height: 32px; width: auto; border-radius: 6px; }
.nf-nav { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; }
.nf-nav-link { font-size: 0.9rem; font-weight: 600; color: var(--nf-muted); transition: color 0.2s; }
.nf-nav-link:hover, .nf-nav-link.is-active { color: var(--nf-primary); }

.nf-hero { padding: 72px 0; }
.nf-hero-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 36px; align-items: center; }
.nf-hero h1 { font-size: clamp(2rem, 4vw, 3rem); line-height: 1.15; font-weight: 900; margin: 12px 0 16px; }
.nf-lead { font-size: 1.1rem; color: var(--nf-muted); margin: 0 0 24px; }
.nf-hero-media img { border-radius: 18px; border: 1px solid var(--nf-border); box-shadow: 0 20px 50px rgba(0,0,0,0.45); }
.nf-badge { display: inline-block; padding: 6px 12px; border-radius: 999px; font-size: 0.75rem; font-weight: 800; background: rgba(245, 158, 11, 0.16); color: var(--nf-primary); border: 1px solid rgba(245, 158, 11, 0.35); }

.nf-actions { display: flex; gap: 12px; flex-wrap: wrap; }
.nf-btn { display: inline-flex; align-items: center; justify-content: center; padding: 12px 22px; border-radius: 12px; font-weight: 800; font-size: 0.9rem; cursor: pointer; transition: transform 0.15s, opacity 0.15s; border: none; }
.nf-btn:hover { transform: translateY(-1px); opacity: 0.95; }
.nf-btn-primary { background: linear-gradient(135deg, var(--nf-primary), var(--nf-accent)); color: #090d16; }

.nf-grid { display: grid; gap: 20px; }
.nf-grid-3 { grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.nf-card { background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: 16px; padding: 24px; }
.nf-card h3 { margin: 10px 0 8px; font-size: 1.05rem; font-weight: 800; }
.nf-card p { margin: 0; color: var(--nf-muted); font-size: 0.92rem; }
.nf-stat-card { text-align: center; }
.nf-stat-val { font-size: 2rem; font-weight: 900; }
.nf-stat-label { font-size: 0.85rem; color: var(--nf-muted); margin-top: 6px; }
.nf-icon-dot { width: 40px; height: 40px; border-radius: 10px; display: inline-flex; align-items: center; justify-content: center; font-weight: 900; color: #090d16; }

.nf-video-wrap { position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: 16px; border: 1px solid var(--nf-border); background: #000; }
.nf-video-wrap iframe, .nf-video-wrap video { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }

.nf-countdown-card { text-align: center; }
.nf-countdown-grid { display: flex; justify-content: center; gap: 14px; margin-top: 14px; }
.nf-cd-box { background: rgba(255,255,255,0.04); border: 1px solid var(--nf-border); border-radius: 12px; padding: 12px 18px; min-width: 78px; }
.nf-cd-box span { display: block; font-size: 1.75rem; font-weight: 900; color: var(--nf-primary); }
.nf-cd-box small { font-size: 0.72rem; color: var(--nf-muted); text-transform: uppercase; }

.nf-form { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
.nf-form input { padding: 12px 14px; border-radius: 10px; border: 1px solid var(--nf-border); background: rgba(2, 6, 23, 0.85); color: var(--nf-text); font-size: 0.92rem; }
.nf-form-status { color: #34d399; font-weight: 700; font-size: 0.88rem; text-align: center; }

.nf-stars { color: #fbbf24; font-size: 0.95rem; margin-bottom: 8px; letter-spacing: 2px; }
.nf-author { display: flex; align-items: center; gap: 10px; }
.nf-avatar { width: 38px; height: 38px; border-radius: 999px; object-fit: cover; }

.nf-pricing-card { text-align: center; }
.nf-price { font-size: 1.9rem; font-weight: 900; color: var(--nf-primary); margin: 8px 0 4px; }
.nf-old-price { font-size: 0.9rem; color: var(--nf-muted); text-decoration: line-through; margin-bottom: 14px; }
.nf-feature-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; text-align: left; font-size: 0.88rem; color: var(--nf-text); }

.nf-popup-overlay { position: fixed; inset: 0; z-index: 90; background: rgba(0,0,0,0.75); display: flex; align-items: center; justify-content: center; padding: 20px; }
.nf-popup-overlay[hidden] { display: none; }
.nf-popup-dialog { position: relative; max-width: 440px; width: 100%; background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: 20px; padding: 28px; text-align: center; }
.nf-popup-close { position: absolute; top: 12px; right: 12px; background: transparent; border: none; color: var(--nf-muted); font-size: 1.1rem; cursor: pointer; }

.nf-accordion-list { display: flex; flex-direction: column; gap: 12px; }
.nf-accordion-item { background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: 14px; padding: 16px 20px; }
.nf-accordion-item summary { font-weight: 700; cursor: pointer; list-style: none; }
.nf-accordion-body { margin-top: 10px; color: var(--nf-muted); font-size: 0.92rem; }

.nf-tabs-nav { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; justify-content: center; }
.nf-tab-btn { padding: 10px 18px; border-radius: 10px; border: 1px solid var(--nf-border); background: var(--nf-surface); color: var(--nf-muted); font-weight: 700; cursor: pointer; }
.nf-tab-btn.is-active { background: var(--nf-primary); color: #090d16; border-color: transparent; }
.nf-tab-panel { display: none; background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: 14px; padding: 22px; }
.nf-tab-panel.is-active { display: block; }

.nf-footer { border-top: 1px solid var(--nf-border); padding: 48px 0 24px; background: #050811; }
.nf-footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 28px; margin-bottom: 32px; }
.nf-footer-col ul { list-style: none; padding: 0; margin: 10px 0 0; display: flex; flex-direction: column; gap: 8px; color: var(--nf-muted); font-size: 0.9rem; }
.nf-footer-bottom { border-top: 1px solid var(--nf-border); padding-top: 18px; text-align: center; color: var(--nf-muted); font-size: 0.82rem; }

.nf-page-view { display: none; }
.nf-page-view.is-active { display: block; }
.nf-multipage-bar { background: rgba(15, 23, 42, 0.9); border-bottom: 1px solid var(--nf-border); padding: 8px 20px; display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.nf-multipage-pill { padding: 5px 12px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; border: 1px solid var(--nf-border); color: var(--nf-muted); }
.nf-multipage-pill.is-active { background: var(--nf-primary); color: #090d16; border-color: transparent; }

${scopedBlocksCss.join('\n\n')}
`;
}

function getInteractiveRuntimeScript(firstPageId?: string): string {
  return `<script>
(function () {
  var pages = document.querySelectorAll('[data-nf-page]');
  if (pages.length) {
    function syncPage() {
      var hash = (window.location.hash || '').replace(/^#page-/, '');
      var activeId = hash || '${escapeHtml(firstPageId || 'sales')}';
      var matched = false;
      pages.forEach(function (el) {
        var isMatch = el.getAttribute('data-nf-page') === activeId;
        if (isMatch) matched = true;
        el.classList.toggle('is-active', isMatch);
      });
      if (!matched && pages[0]) pages[0].classList.add('is-active');
      document.querySelectorAll('[data-nf-page-link]').forEach(function (lnk) {
        lnk.classList.toggle('is-active', lnk.getAttribute('data-nf-page-link') === activeId);
      });
    }
    window.addEventListener('hashchange', syncPage);
    syncPage();
  }

  document.querySelectorAll('[data-nf-tabs]').forEach(function (group) {
    var btns = group.querySelectorAll('[data-nf-tab-idx]');
    var panels = group.querySelectorAll('[data-nf-panel-idx]');
    btns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = btn.getAttribute('data-nf-tab-idx');
        btns.forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-nf-tab-idx') === idx); });
        panels.forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-nf-panel-idx') === idx); });
      });
    });
  });

  document.querySelectorAll('[data-nf-countdown-hours]').forEach(function (box) {
    var hrs = parseFloat(box.getAttribute('data-nf-countdown-hours') || '24');
    var remaining = Math.max(60, Math.floor(hrs * 3600));
    function tick() {
      var h = Math.floor(remaining / 3600);
      var m = Math.floor((remaining % 3600) / 60);
      var s = remaining % 60;
      var hEl = box.querySelector('[data-cd="h"]');
      var mEl = box.querySelector('[data-cd="m"]');
      var sEl = box.querySelector('[data-cd="s"]');
      if (hEl) hEl.textContent = String(h).padStart(2, '0');
      if (mEl) mEl.textContent = String(m).padStart(2, '0');
      if (sEl) sEl.textContent = String(s).padStart(2, '0');
      if (remaining > 0) remaining -= 1;
    }
    tick();
    setInterval(tick, 1000);
  });

  document.querySelectorAll('[data-nf-popup-open]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-nf-popup-open');
      var modal = document.querySelector('[data-nf-popup="' + id + '"]');
      if (modal) modal.removeAttribute('hidden');
    });
  });
  document.querySelectorAll('[data-nf-popup-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-nf-popup-close');
      var modal = document.querySelector('[data-nf-popup="' + id + '"]');
      if (modal) modal.setAttribute('hidden', '');
    });
  });

  document.querySelectorAll('[data-nf-form]').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      var action = form.getAttribute('action') || '#';
      if (action === '#') {
        e.preventDefault();
        var msg = form.querySelector('.nf-form-status');
        if (msg) msg.removeAttribute('hidden');
      }
    });
  });
})();
</script>`;
}

function renderExportedExtensionsHead(params: ThemeKitExportParams): string {
  const parts: string[] = [];
  const exts = params.installedExtensions || {};
  if (exts.seo_schema_opengraph?.enabled) {
    const schema = {
      '@context': 'https://schema.org',
      '@type': exts.seo_schema_opengraph?.settings?.schemaType || 'Product',
      name: params.title || 'Site Web',
      description: params.subtitle || ''
    };
    parts.push(`<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`);
  }
  const gaId = (params.googleAnalyticsId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (gaId) {
    parts.push(`<script async src="https://www.googletagmanager.com/gtag/js?id=${gaId}"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');</script>`);
  }
  const gtmId = (params.gtmId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (gtmId) {
    parts.push(`<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s);j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtmId}');</script>`);
  }
  const fbId = (params.metaPixelId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (fbId) {
    parts.push(`<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${fbId}');fbq('track','PageView');</script>`);
  }
  const ttId = (params.tiktokPixelId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (ttId) {
    parts.push(`<script>!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];var a=d.createElement("script");a.async=!0;a.src=i+"?sdkid="+e+"&lib="+t;var s=d.getElementsByTagName("script")[0];s.parentNode.insertBefore(a,s)};ttq.load('${ttId}');ttq.page();}(window,document,'ttq');</script>`);
  }
  return parts.join('\n  ');
}

function renderExportedExtensionsBody(params: ThemeKitExportParams): { top: string; bottom: string } {
  const exts = params.installedExtensions || {};
  const topParts: string[] = [];
  const bottomParts: string[] = [];

  if (exts.scroll_progress_bar?.enabled) {
    topParts.push(`<div id="nf-scroll-bar" style="position:fixed;top:0;left:0;height:4px;width:0;background:var(--nf-primary);z-index:99;transition:width .1s;"></div>
<script>window.addEventListener('scroll',function(){var d=document.documentElement,m=d.scrollHeight-d.clientHeight;var el=document.getElementById('nf-scroll-bar');if(el)el.style.width=(m>0?Math.min(100,(window.scrollY/m)*100):0)+'%';},{passive:true});</script>`);
  }
  if (exts.announcement_marquee?.enabled) {
    topParts.push(`<div style="width:100%;padding:6px 14px;background:linear-gradient(90deg,var(--nf-primary),var(--nf-accent));color:#090d16;font-size:12px;font-weight:900;text-align:center;">${escapeHtml(exts.announcement_marquee?.settings?.text || '🔥 LIVRAISON EXPRESS 24H • PAIEMENT SÉCURISÉ')}</div>`);
  }
  if (exts.delivery_countdown_bar?.enabled) {
    topParts.push(`<div style="width:100%;padding:6px 14px;background:#0f172a;color:#fbbf24;font-size:12px;font-weight:700;text-align:center;border-bottom:1px solid var(--nf-border);">⏱️ ${escapeHtml(exts.delivery_countdown_bar?.settings?.text || 'Commandez avant 17h00 pour une expédition dès aujourd’hui !')}</div>`);
  }
  if (exts.trust_payment_strip?.enabled) {
    bottomParts.push(`<div style="width:100%;padding:10px 16px;background:#050811;border-top:1px solid var(--nf-border);text-align:center;font-size:12px;color:#cbd5e1;">🔒 ${escapeHtml(exts.trust_payment_strip?.settings?.label || 'Paiements 100% sécurisés : Wave • Orange Money • MTN MoMo • Visa • SSL')}</div>`);
  }
  const cleanPhone = (params.whatsappPhone || '').replace(/[^\d]/g, '');
  if (exts.whatsapp_floating_bubble?.enabled && cleanPhone) {
    const msg = encodeURIComponent(exts.whatsapp_floating_bubble?.settings?.prefillText || 'Bonjour, j’ai une question.');
    bottomParts.push(`<a href="https://wa.me/${escapeHtml(cleanPhone)}?text=${msg}" target="_blank" rel="noopener noreferrer" style="position:fixed;bottom:20px;right:20px;z-index:80;width:48px;height:48px;border-radius:999px;background:#10b981;color:#fff;display:flex;align-items:center;justify-content:center;font-size:22px;box-shadow:0 10px 25px rgba(0,0,0,.4);" title="WhatsApp">💬</a>`);
  }
  if (exts.back_to_top_button?.enabled) {
    bottomParts.push(`<button type="button" onclick="window.scrollTo({top:0,behavior:'smooth'})" style="position:fixed;bottom:78px;right:20px;z-index:80;width:40px;height:40px;border-radius:999px;background:#0f172a;color:#fff;border:1px solid var(--nf-border);cursor:pointer;" title="Haut de page">⬆️</button>`);
  }
  if (exts.cookie_consent_gdpr?.enabled) {
    bottomParts.push(`<div id="nf-cookie-bar" style="position:fixed;bottom:16px;left:16px;max-width:360px;z-index:85;padding:12px 14px;border-radius:14px;background:#0f172a;border:1px solid var(--nf-border);display:flex;align-items:center;gap:10px;font-size:12px;"><span>🍪 ${escapeHtml(exts.cookie_consent_gdpr?.settings?.message || 'Nous utilisons des cookies essentiels.')}</span><button type="button" onclick="document.getElementById('nf-cookie-bar').remove()" style="padding:6px 10px;border-radius:8px;border:none;background:var(--nf-primary);color:#090d16;font-weight:800;cursor:pointer;">${escapeHtml(exts.cookie_consent_gdpr?.settings?.acceptText || 'Accepter')}</button></div>`);
  }
  if (exts.live_click_heatmap_tracker?.enabled) {
    bottomParts.push(`<script>document.addEventListener('click',function(e){try{var k='nana_ext_heatmap_stats';var p=JSON.parse(localStorage.getItem(k)||'{"clicks":0}');localStorage.setItem(k,JSON.stringify({clicks:(p.clicks||0)+1,lastX:e.clientX,lastY:e.clientY,t:Date.now()}));}catch(err){}},{passive:true});</script>`);
  }
  if (exts.ab_split_testing_engine?.enabled && exts.ab_split_testing_engine?.settings?.variantBHeadline) {
    const varB = JSON.stringify(String(exts.ab_split_testing_engine.settings.variantBHeadline));
    bottomParts.push(`<script>(function(){try{var v=localStorage.getItem('nana_ab_variant')||(Math.random()<0.5?'B':'A');localStorage.setItem('nana_ab_variant',v);if(v==='B'){var h=document.querySelector('h1');if(h)h.textContent=${varB};}}catch(e){}})();</script>`);
  }
  if (exts.whatsapp_lead_verifier?.enabled) {
    const minD = Math.max(6, Number(exts.whatsapp_lead_verifier?.settings?.minDigits || 8));
    bottomParts.push(`<script>document.addEventListener('submit',function(e){var f=e.target;if(!f||!f.querySelectorAll)return;var ins=f.querySelectorAll('input[type="tel"],input[name*="phone"]');for(var i=0;i<ins.length;i++){var v=(ins[i].value||'').replace(/\\D/g,'');if(v&& (v.length<${minD}||/^(\\d)\\1+$/.test(v))){e.preventDefault();alert('Numéro de téléphone invalide.');return;}}},true);</script>`);
  }
  if (exts.voice_pitch_bubble?.enabled) {
    const txt = JSON.stringify(String(exts.voice_pitch_bubble?.settings?.fallbackText || 'Bienvenue ! Découvrez notre offre exclusive.'));
    bottomParts.push(`<button type="button" onclick="if('speechSynthesis' in window){var u=new SpeechSynthesisUtterance(${txt});u.lang='fr-FR';window.speechSynthesis.speak(u);}" style="position:fixed;bottom:78px;left:20px;z-index:80;padding:8px 14px;border-radius:999px;background:#0f172a;color:#fff;border:1px solid var(--nf-primary);font-weight:700;font-size:12px;cursor:pointer;">🎙️ ${escapeHtml(exts.voice_pitch_bubble?.settings?.speakerName || 'Message Audio')}</button>`);
  }
  if (exts.ai_sales_concierge_widget?.enabled) {
    const summary = escapeHtml(exts.ai_sales_concierge_widget?.settings?.offerSummary || 'Livraison express 24h-48h, paiement sécurisé Wave, Orange Money ou à la livraison.');
    bottomParts.push(`<button type="button" onclick="alert('${summary}')" style="position:fixed;bottom:78px;right:20px;z-index:80;padding:8px 14px;border-radius:999px;background:linear-gradient(90deg,#4f46e5,#06b6d4);color:#fff;border:none;font-weight:800;font-size:12px;cursor:pointer;">🤖 Concierge IA</button>`);
  }
  if (exts.whatsapp_status_share_kit?.enabled) {
    const shareMsg = escapeHtml(exts.whatsapp_status_share_kit?.settings?.shareText || '🔥 Découvrez notre site :');
    bottomParts.push(`<button type="button" onclick="window.open('https://wa.me/?text='+encodeURIComponent('${shareMsg} '+window.location.href),'_blank')" style="position:fixed;bottom:130px;right:20px;z-index:80;padding:8px 14px;border-radius:999px;background:#059669;color:#fff;border:none;font-weight:800;font-size:12px;cursor:pointer;">📲 Statut WA</button>`);
  }
  return { top: topParts.join('\n'), bottom: bottomParts.join('\n') };
}

export function generateStandaloneSiteHtml(
  params: ThemeKitExportParams,
  options?: { singlePageId?: string }
): string {
  const targetPages = options?.singlePageId
    ? params.pages.filter((p) => p.id === options.singlePageId)
    : params.pages;
  const pagesToRender = targetPages.length > 0 ? targetPages : params.pages.slice(0, 1);
  const isMultiPage = pagesToRender.length > 1;
  const linkMode = isMultiPage ? 'hash' : 'single';
  const css = generateThemeCss(params);
  const extParts = renderExportedExtensionsBody(params);

  const multipageSwitcherHtml = isMultiPage
    ? `<nav class="nf-multipage-bar" aria-label="Navigation des pages">
  ${pagesToRender
    .map(
      (p, idx) =>
        `<a href="#page-${escapeHtml(p.id)}" class="nf-multipage-pill${idx === 0 ? ' is-active' : ''}" data-nf-page-link="${escapeHtml(p.id)}">${escapeHtml(p.name)}</a>`
    )
    .join('\n  ')}
</nav>`
    : '';

  const pagesHtml = pagesToRender
    .map((page, idx) => {
      const blocks = params.stepsData[page.id] || [];
      const blocksHtml = blocks.map((b) => renderBlockHtml(b, params, linkMode)).join('\n');
      if (!isMultiPage) return blocksHtml;
      return `<main id="page-${escapeHtml(page.id)}" class="nf-page-view${idx === 0 ? ' is-active' : ''}" data-nf-page="${escapeHtml(page.id)}">
${blocksHtml}
</main>`;
    })
    .join('\n');

  const firstPageId = pagesToRender[0]?.id || 'sales';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title || 'Mon Site Web')}</title>
  ${renderExportedExtensionsHead(params)}
  <style>
${css}
  </style>
</head>
<body>
${extParts.top}
${multipageSwitcherHtml}
${pagesHtml}
${extParts.bottom}
${getInteractiveRuntimeScript(firstPageId)}
</body>
</html>`;
}

export function generateThemeKitJson(params: ThemeKitExportParams): string {
  const payload = {
    schemaVersion: '2.0',
    generator: 'NaNaSwitch Ultimate Funnel & Theme Studio',
    exportedAt: new Date().toISOString(),
    themeMeta: {
      title: params.title,
      subtitle: params.subtitle || '',
      brandColor: params.brandColor || '#f59e0b',
      primaryColor: params.primaryColor || '#f59e0b',
      accentColor: params.accentColor || '#fb923c',
      bgColor: params.bgColor || '#070b14'
    },
    installedExtensions: params.installedExtensions || {},
    pages: params.pages.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug || p.id,
      isCustom: Boolean(p.isCustom),
      blocks: params.stepsData[p.id] || []
    }))
  };
  return JSON.stringify(payload, null, 2);
}

export function parseThemeKitJson(rawJson: string): {
  pages: ExportablePage[];
  stepsData: Record<string, ExportableBlock[]>;
  themeMeta?: Record<string, any>;
  installedExtensions?: Record<string, any>;
} | null {
  try {
    const parsed = JSON.parse(rawJson);
    if (!parsed || !Array.isArray(parsed.pages) || parsed.pages.length === 0) {
      return null;
    }
    const pages: ExportablePage[] = [];
    const stepsData: Record<string, ExportableBlock[]> = {};
    for (const p of parsed.pages) {
      if (!p?.id || !p?.name) continue;
      pages.push({
        id: String(p.id),
        name: String(p.name),
        slug: p.slug ? String(p.slug) : String(p.id),
        isCustom: Boolean(p.isCustom)
      });
      stepsData[String(p.id)] = Array.isArray(p.blocks) ? p.blocks : [];
    }
    if (pages.length === 0) return null;
    return {
      pages,
      stepsData,
      themeMeta: parsed.themeMeta,
      installedExtensions: parsed.installedExtensions
    };
  } catch {
    return null;
  }
}

export function generateRichElementorJson(
  params: ThemeKitExportParams,
  pageId: string
): string {
  const blocks = params.stepsData[pageId] || [];
  const mapBlockToElementorWidget = (block: ExportableBlock, idx: number) => {
    const d = block.data || {};
    switch (block.type) {
      case 'accordion_pro':
      case 'faq':
        return {
          id: `el_acc_${idx}`,
          elType: 'widget',
          widgetType: 'accordion',
          settings: {
            tabs: (Array.isArray(d.items) ? d.items : []).map((it: any) => ({
              tab_title: it.question || it.title || 'Question',
              tab_content: it.answer || it.content || ''
            }))
          }
        };
      case 'tabs_toggle_pro':
        return {
          id: `el_tabs_${idx}`,
          elType: 'widget',
          widgetType: 'tabs',
          settings: {
            tabs: (Array.isArray(d.tabs) ? d.tabs : []).map((t: any) => ({
              tab_title: t.label || t.title || 'Onglet',
              tab_content: t.content || ''
            }))
          }
        };
      case 'stats_counters_pro':
        return {
          id: `el_counter_${idx}`,
          elType: 'widget',
          widgetType: 'counter',
          settings: {
            starting_number: 0,
            ending_number: Number(String(d.items?.[0]?.value || '100').replace(/\D/g, '')) || 100,
            title: d.items?.[0]?.label || d.headline || 'Statistique'
          }
        };
      case 'icon_feature_box_pro':
        return {
          id: `el_iconbox_${idx}`,
          elType: 'widget',
          widgetType: 'icon-box',
          settings: {
            title_text: d.features?.[0]?.title || d.headline || 'Point fort',
            description_text: d.features?.[0]?.description || ''
          }
        };
      case 'video_vsl':
      case 'autoplay_video':
      case 'video':
        return {
          id: `el_video_${idx}`,
          elType: 'widget',
          widgetType: 'video',
          settings: {
            youtube_url: d.videoUrl || d.url || ''
          }
        };
      case 'html_shortcode_pro':
        return {
          id: `el_html_${idx}`,
          elType: 'widget',
          widgetType: 'html',
          settings: {
            html: d.htmlCode || ''
          }
        };
      default:
        return {
          id: `el_heading_${idx}`,
          elType: 'widget',
          widgetType: 'heading',
          settings: {
            title: d.headline || block.name || 'Section',
            align: 'center',
            title_color: block.pixelStyle?.textColor || '#ffffff'
          }
        };
    }
  };

  return JSON.stringify(
    {
      version: '0.4',
      title: `NaNa NextGen - ${params.title} - [${pageId.toUpperCase()}]`,
      type: 'page',
      content: blocks.map((block, idx) => ({
        id: `el_sec_${block.id}`,
        elType: 'section',
        settings: {
          background_background: 'classic',
          background_color: block.data?.bgColor || block.pixelStyle?.bgColor || '#0a0e1a',
          padding: { top: 45, bottom: 45, unit: 'px' },
          custom_css: block.pixelStyle?.customCss || ''
        },
        elements: [
          {
            id: `el_col_${idx}`,
            elType: 'column',
            elements: [mapBlockToElementorWidget(block, idx)]
          }
        ]
      }))
    },
    null,
    2
  );
}

// ============================================================================
// EXPORTATEUR ZIP MULTI-FICHIERS (Zéro dépendance, format PKZip STORE standard)
// ============================================================================
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBlob(files: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const dataBytes = encoder.encode(file.content);
    const crc = crc32(dataBytes);

    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    localParts.push(localHeader, dataBytes);
    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const endRecord = new Uint8Array(22);
  const ev = new DataView(endRecord.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, endRecord], { type: 'application/zip' });
}

export function generateThemeZipBlob(params: ThemeKitExportParams): Blob {
  const files: Array<{ name: string; content: string }> = [
    { name: 'theme.css', content: generateThemeCss(params) },
    { name: 'theme-kit.json', content: generateThemeKitJson(params) }
  ];

  const extParts = renderExportedExtensionsBody(params);
  const extHead = renderExportedExtensionsHead(params);

  params.pages.forEach((page, idx) => {
    const fileName = getPageFileName(page, idx);
    const blocks = params.stepsData[page.id] || [];
    const blocksHtml = blocks.map((b) => renderBlockHtml(b, params, 'file')).join('\n');
    const navBar =
      params.pages.length > 1
        ? `<nav class="nf-multipage-bar" aria-label="Navigation des pages">
  ${params.pages
    .map(
      (p, pIdx) =>
        `<a href="./${escapeHtml(getPageFileName(p, pIdx))}" class="nf-multipage-pill${p.id === page.id ? ' is-active' : ''}">${escapeHtml(p.name)}</a>`
    )
    .join('\n  ')}
</nav>`
        : '';

    const pageHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.name)} — ${escapeHtml(params.title || 'Mon Site Web')}</title>
  ${extHead}
  <link rel="stylesheet" href="./theme.css" />
</head>
<body>
${extParts.top}
${navBar}
${blocksHtml}
${extParts.bottom}
${getInteractiveRuntimeScript()}
</body>
</html>`;

    files.push({ name: fileName, content: pageHtml });
  });

  return buildZipBlob(files);
}

export function generatePwaManifestJson(params: ThemeKitExportParams): string {
  const appName = (params.title || 'Mon Application Web').trim();
  const shortName = appName.slice(0, 18).trim() || 'NaNaApp';
  const themeColor = params.primaryColor || '#f59e0b';
  const bgColor = params.bgColor || '#0f172a';
  const iconHref = (params as any).faviconUrl?.trim() || './icon-192.svg';

  return JSON.stringify(
    {
      name: appName,
      short_name: shortName,
      description: params.subtitle || `Application Web créée avec NaNaSwitch Funnels & Sites Builder Pro`,
      start_url: './index.html',
      scope: './',
      display: 'standalone',
      orientation: 'portrait-primary',
      theme_color: themeColor,
      background_color: bgColor,
      icons: [
        {
          src: iconHref,
          sizes: '192x192 512x512',
          type: iconHref.endsWith('.svg') ? 'image/svg+xml' : 'image/png',
          purpose: 'any maskable',
        },
      ],
    },
    null,
    2
  );
}

export function generatePwaIconSvg(params: ThemeKitExportParams): string {
  const primary = params.primaryColor || '#f59e0b';
  const bg = params.bgColor || '#0f172a';
  const letter = escapeHtml(((params.title || 'N').trim()[0] || 'N').toUpperCase());
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${primary}" />
      <stop offset="100%" stop-color="${bg}" />
    </linearGradient>
  </defs>
  <rect width="192" height="192" rx="42" fill="url(#g)" />
  <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="96" font-weight="900">${letter}</text>
</svg>`;
}

export function generatePwaServiceWorkerJs(params: ThemeKitExportParams): string {
  const cacheName = `nana-pwa-${(params.slug || 'app').replace(/[^a-z0-9-]/gi, '').toLowerCase() || 'v1'}-v1`;
  const pageFiles = params.pages.map((p, idx) => `'./${getPageFileName(p, idx)}'`);
  const precacheList = ["'./'", "'./index.html'", "'./theme.css'", "'./manifest.webmanifest'", "'./icon-192.svg'", ...pageFiles];

  return `const CACHE_NAME = '${cacheName}';
const PRECACHE_URLS = ${JSON.stringify(Array.from(new Set(precacheList)), null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
  );
});
`;
}

export function generatePwaWebAppZipBlob(params: ThemeKitExportParams): Blob {
  const files: Array<{ name: string; content: string }> = [
    { name: 'theme.css', content: generateThemeCss(params) },
    { name: 'theme-kit.json', content: generateThemeKitJson(params) },
    { name: 'manifest.webmanifest', content: generatePwaManifestJson(params) },
    { name: 'sw.js', content: generatePwaServiceWorkerJs(params) },
    { name: 'icon-192.svg', content: generatePwaIconSvg(params) },
  ];

  const extParts = renderExportedExtensionsBody(params);
  const extHead = renderExportedExtensionsHead(params);
  const themeColor = escapeHtml(params.primaryColor || '#f59e0b');
  const iconHref = escapeHtml((params as any).faviconUrl?.trim() || './icon-192.svg');

  params.pages.forEach((page, idx) => {
    const fileName = getPageFileName(page, idx);
    const blocks = params.stepsData[page.id] || [];
    const blocksHtml = blocks.map((b) => renderBlockHtml(b, params, 'file')).join('\n');
    const navBar =
      params.pages.length > 1
        ? `<nav class="nf-multipage-bar" aria-label="Navigation des pages">
  ${params.pages
    .map(
      (p, pIdx) =>
        `<a href="./${escapeHtml(getPageFileName(p, pIdx))}" class="nf-multipage-pill${p.id === page.id ? ' is-active' : ''}">${escapeHtml(p.name)}</a>`
    )
    .join('\n  ')}
</nav>`
        : '';

    const pageHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(page.name)} — ${escapeHtml(params.title || 'Mon Application Web')}</title>
  <link rel="manifest" href="./manifest.webmanifest" />
  <link rel="icon" href="${iconHref}" />
  <meta name="theme-color" content="${themeColor}" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  ${extHead}
  <link rel="stylesheet" href="./theme.css" />
</head>
<body>
${extParts.top}
${navBar}
${blocksHtml}
${extParts.bottom}
${getInteractiveRuntimeScript()}
<script>
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }
</script>
</body>
</html>`;

    files.push({ name: fileName, content: pageHtml });
  });

  return buildZipBlob(files);
}

export function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  if (typeof window === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadBlobFile(filename: string, blob: Blob): void {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

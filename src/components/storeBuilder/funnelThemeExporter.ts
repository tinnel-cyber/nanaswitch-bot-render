import { compileScopedCustomCss, FunnelPixelStyle } from './funnelPixelEngine';
import { SAAS_DESIGN_CSS, SAAS_DESIGN_RUNTIME_JS } from './saasDesignEngine';
import { generateFlexStudioHtmlCss } from './FlexStudioProModal';
import { APP_LOGIC_RUNTIME_JS } from './appLogicEngine';
import { buildProductionSecurityHeaders } from './builderSecurityScanner';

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
  surfaceColor?: string;
  textColor?: string;
  mutedColor?: string;
  designPreset?: string;
  heroImage?: string;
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
      const topWa = String(d.topBarWhatsapp || params.whatsappPhone || '').replace(/[^\d]/g, '');
      const topBarHtml = d.topBarText
        ? `<div class="nf-topbar">
  <div class="nf-container nf-topbar-inner">
    <div class="nf-topbar-left">
      <span class="nf-pulse-dot"></span>
      <span>${escapeHtml(d.topBarText)}</span>
    </div>
    <div class="nf-topbar-right">
      ${topWa ? `<a href="https://wa.me/${escapeHtml(topWa)}" target="_blank" rel="noopener noreferrer">💬 WhatsApp Direct</a>` : ''}
      ${d.topBarRightText ? `<span>${escapeHtml(d.topBarRightText)}</span>` : ''}
    </div>
  </div>
</div>`
        : '';
      return `
${topBarHtml}
<header class="nf-block nf-header" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-header-inner">
    <a href="${homeHref}" class="nf-brand">
      ${d.logoUrl ? `<img src="${escapeHtml(d.logoUrl)}" alt="${escapeHtml(d.brandName || params.title)}" class="nf-logo" />` : ''}
      <span>${escapeHtml(d.brandName || params.title || 'Studio')}</span>
    </a>
    <nav class="nf-nav">${navHtml}</nav>
    ${d.ctaText ? `<a href="${escapeHtml(resolveNavHref(d.ctaUrl || '#reservation', params, linkMode))}" class="nf-btn nf-btn-primary">${escapeHtml(d.ctaText)}</a>` : ''}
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

    case 'marquee_partners': {
      const items: string[] = Array.isArray(d.items) ? d.items : [];
      const rowHtml = items.map((it) => `<span>${escapeHtml(it)}</span><span>•</span>`).join('');
      return `
<div class="nf-block nf-marquee-wrap" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-marquee-track">${rowHtml}${rowHtml}</div>
</div>`;
    }

    case 'bento_grid_pro': {
      const cards: Array<Record<string, any>> = Array.isArray(d.cards) ? d.cards : [];
      return `
<section id="expertises" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div class="nf-split-head">
      <div>
        ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
        ${d.headline ? `<h2 class="nf-section-title" style="text-align:left;margin-bottom:0;">${escapeHtml(d.headline)}</h2>` : ''}
      </div>
      ${d.subheadline ? `<p class="nf-section-sub" style="text-align:left;margin:0;max-width:440px;">${escapeHtml(d.subheadline)}</p>` : ''}
    </div>
    <div class="nf-bento-grid">
      ${cards
        .map(
          (c) => `
      <div class="nf-card nf-glass-card ${Number(c.span) === 3 ? 'nf-span-3' : Number(c.span) === 4 ? 'nf-span-4' : Number(c.span) === 5 ? 'nf-span-5' : 'nf-span-7'}${Number(c.rowSpan) === 2 ? ' nf-row-span-2' : ''}">
        <div>
          ${c.badge ? `<div class="nf-bento-icon">${escapeHtml(c.badge)}</div>` : ''}
          <h3>${escapeHtml(c.title || '')}</h3>
          <p>${escapeHtml(c.description || '')}</p>
        </div>
        ${
          Array.isArray(c.tags) && c.tags.length > 0
            ? `<div class="nf-tags-row">${c.tags.map((t: string) => `<span class="nf-tag">${escapeHtml(t)}</span>`).join('')}</div>`
            : ''
        }
      </div>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'case_studies_pro': {
      const cases: Array<Record<string, any>> = Array.isArray(d.cases) ? d.cases : [];
      const cats: string[] = Array.isArray(d.categories) ? d.categories : ['TOUS', ...Array.from(new Set(cases.map((c) => String(c.category || '')).filter(Boolean)))];
      return `
<section id="realisations" class="nf-block nf-section nf-section-alt" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div class="nf-split-head">
      <div>
        ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
        ${d.headline ? `<h2 class="nf-section-title" style="text-align:left;margin-bottom:0;">${escapeHtml(d.headline)}</h2>` : ''}
      </div>
      <div class="nf-filter-bar" data-nf-case-filters>
        ${cats.map((cat, idx) => `<button type="button" class="nf-filter-btn${idx === 0 ? ' is-active' : ''}" data-filter="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`).join('')}
      </div>
    </div>
    <div class="nf-grid nf-grid-3">
      ${cases
        .map(
          (cs) => `
      <article class="nf-card nf-glass-card nf-case-card" data-category="${escapeHtml(cs.category || '')}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
        <div class="nf-case-mockup">
          <div class="nf-case-top">
            <span class="nf-case-pill">${escapeHtml(cs.tag || cs.category || 'PROJET')}</span>
            ${cs.metric ? `<span class="nf-case-metric">${escapeHtml(cs.metric)}</span>` : ''}
          </div>
          <div class="nf-case-widget">
            <div class="nf-case-widget-row">
              <span>${escapeHtml(cs.metricTitle || 'Performance')}</span>
              <span class="nf-case-live">${escapeHtml(cs.metricValue || 'LIVE')}</span>
            </div>
            ${cs.progress ? `<div class="nf-progress-track"><div class="nf-progress-fill" style="width:${Math.min(100, Math.max(10, Number(cs.progress) || 80))}%"></div></div>` : ''}
          </div>
        </div>
        <div style="padding:24px;flex:1;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <h3>${escapeHtml(cs.title || '')}</h3>
            <p>${escapeHtml(cs.description || '')}</p>
          </div>
          <div class="nf-case-foot">
            <span>${escapeHtml(cs.stack || '')}</span>
            <strong>${escapeHtml(cs.year || '2026')}</strong>
          </div>
        </div>
      </article>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'protocol_steps_pro': {
      const steps: Array<Record<string, any>> = Array.isArray(d.steps) ? d.steps : [];
      return `
<section id="methode" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div style="text-align:center;max-width:700px;margin:0 auto 48px;">
      ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
      ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
    </div>
    <div class="nf-grid nf-grid-4">
      ${steps
        .map(
          (st) => `
      <div class="nf-card nf-glass-card">
        <span class="nf-step-num">${escapeHtml(st.stepLabel || '')}</span>
        <h3>${escapeHtml(st.title || '')}</h3>
        <p>${escapeHtml(st.description || '')}</p>
      </div>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'roi_simulator_pro': {
      const modules: Array<Record<string, any>> = Array.isArray(d.modules) ? d.modules : [];
      const curr = d.currencySymbol || '$';
      const initPrice = modules.filter((m) => m.checked).reduce((acc, m) => acc + (Number(m.price) || 0), 0) || (Number(modules[0]?.price) || 15000);
      const initWeeks = modules.filter((m) => m.checked).reduce((acc, m) => acc + (Number(m.weeks) || 0), 0) || (Number(modules[0]?.weeks) || 4);
      return `
<section id="simulateur" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div class="nf-sim-shell" data-nf-sim data-currency="${escapeHtml(curr)}">
      <div style="margin-bottom:28px;">
        ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
        ${d.headline ? `<h2 class="nf-section-title" style="text-align:left;margin-bottom:8px;">${escapeHtml(d.headline)}</h2>` : ''}
        ${d.subheadline ? `<p style="color:var(--nf-muted);margin:0;">${escapeHtml(d.subheadline)}</p>` : ''}
      </div>
      <div class="nf-sim-grid">
        <div class="nf-sim-list">
          ${modules
            .map(
              (mod) => `
          <label class="nf-sim-item">
            <div style="display:flex;align-items:center;gap:12px;">
              <input type="checkbox" class="nf-sim-check" data-price="${escapeHtml(mod.price || 0)}" data-weeks="${escapeHtml(mod.weeks || 0)}" ${mod.checked ? 'checked' : ''} />
              <div>
                <div style="font-weight:700;font-size:0.95rem;">${escapeHtml(mod.title || '')}</div>
                <div style="font-size:0.8rem;color:var(--nf-muted);">${escapeHtml(mod.subtitle || '')}</div>
              </div>
            </div>
            <span class="nf-sim-badge">${escapeHtml(mod.badge || `+${mod.weeks || 2} sem.`)}</span>
          </label>`
            )
            .join('')}
        </div>
        <div class="nf-sim-summary">
          <div>
            <div class="nf-eyebrow" style="color:var(--nf-muted);margin-bottom:4px;">Investissement Estimé</div>
            <div class="nf-sim-total" data-nf-sim-price>${escapeHtml(curr)}${initPrice.toLocaleString('en-US')}</div>
            <div class="nf-sim-meta">
              <span>Délai estimé :</span>
              <strong data-nf-sim-weeks style="color:var(--nf-primary);">${initWeeks} semaines</strong>
            </div>
            <ul class="nf-feature-list" style="margin-bottom:22px;">
              <li>✓ Propriété intellectuelle 100% cédée</li>
              <li>✓ Équipe dédiée (Lead Architect + Senior UI)</li>
              <li>✓ Garantie performance & sécurité SLA</li>
            </ul>
          </div>
          <a href="#offre" class="nf-btn nf-btn-primary" style="width:100%;">${escapeHtml(d.ctaText || 'Verrouiller cette configuration →')}</a>
        </div>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'specialists_grid_pro': {
      const members: Array<Record<string, any>> = Array.isArray(d.members) ? d.members : [];
      return `
<section id="specialistes" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div style="text-align:center;max-width:680px;margin:0 auto 44px;">
      ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
      ${d.headline ? `<h2 class="nf-section-title">${escapeHtml(d.headline)}</h2>` : ''}
      ${d.subheadline ? `<p class="nf-section-sub" style="margin-bottom:0;">${escapeHtml(d.subheadline)}</p>` : ''}
    </div>
    <div class="nf-grid nf-grid-3">
      ${members
        .map(
          (m) => `
      <article class="nf-card nf-spec-card">
        <div class="nf-spec-photo">
          ${m.image ? `<img src="${escapeHtml(m.image)}" alt="${escapeHtml(m.name || 'Spécialiste')}" />` : ''}
          <div class="nf-spec-overlay"></div>
          ${m.badge ? `<span class="nf-spec-badge">${escapeHtml(m.badge)}</span>` : ''}
          <div class="nf-spec-caption">
            <div class="nf-spec-role">${escapeHtml(m.role || '')}</div>
            <h4>${escapeHtml(m.name || '')}</h4>
          </div>
        </div>
        <p style="margin:14px 0 16px;">${escapeHtml(m.bio || '')}</p>
        <div class="nf-spec-foot">
          <span class="nf-spec-lang">${escapeHtml(m.languages || 'FR • EN')}</span>
          <a href="#reservation" class="nf-spec-link">${escapeHtml(m.ctaText || 'Téléconsultation →')}</a>
        </div>
      </article>`
        )
        .join('')}
    </div>
  </div>
</section>`;
    }

    case 'booking_whatsapp_momo': {
      const specialties: string[] = Array.isArray(d.specialties) && d.specialties.length > 0
        ? d.specialties
        : ['Bilan Médical Complet', 'Cardiologie', 'Neurosciences', 'Téléconsultation'];
      const slots: string[] = Array.isArray(d.timeSlots) && d.timeSlots.length > 0
        ? d.timeSlots
        : ['09:00', '11:00', '14:30', '16:30'];
      const waDigits = String(d.whatsappNumber || params.whatsappPhone || '2250700000000').replace(/[^\d]/g, '');
      const feeLabel = d.consultationFee || '25 000 FCFA';
      const momoLabel = d.momoLabel || 'Mobile Money (Orange / Wave / MTN / Moov)';
      return `
<section id="reservation" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-narrow">
    <div class="nf-card nf-booking-card" data-nf-booking data-wa="${escapeHtml(waDigits)}" data-fee="${escapeHtml(feeLabel)}">
      <div style="text-align:center;margin-bottom:24px;">
        ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
        ${d.headline ? `<h2 class="nf-section-title" style="margin-bottom:8px;">${escapeHtml(d.headline)}</h2>` : ''}
        ${d.subheadline ? `<p class="nf-section-sub" style="margin-bottom:0;">${escapeHtml(d.subheadline)}</p>` : ''}
      </div>
      <form class="nf-form" data-nf-booking-form>
        <div class="nf-booking-row">
          <label class="nf-radio-pill">
            <input type="radio" name="visit_type" value="En Clinique" checked />
            <span>🏥 En Clinique</span>
          </label>
          <label class="nf-radio-pill">
            <input type="radio" name="visit_type" value="Téléconsultation Vidéo" />
            <span>📹 Téléconsultation</span>
          </label>
        </div>
        <div class="nf-booking-row">
          <div>
            <label class="nf-field-lbl">Spécialité / Motif</label>
            <select name="specialty" class="nf-select">
              ${specialties.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="nf-field-lbl">Date & Créneau</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input type="date" name="date" required />
              <select name="slot" class="nf-select">
                ${slots.map((sl) => `<option value="${escapeHtml(sl)}">${escapeHtml(sl)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>
        <div>
          <label class="nf-field-lbl">Mode de règlement sécurisé (${escapeHtml(feeLabel)})</label>
          <div class="nf-booking-row">
            <label class="nf-radio-pill">
              <input type="radio" name="payment_method" value="${escapeHtml(momoLabel)}" checked />
              <span>📱 Mobile Money (XOF)</span>
            </label>
            <label class="nf-radio-pill">
              <input type="radio" name="payment_method" value="Carte Bancaire / Stripe" />
              <span>💳 Carte / Stripe</span>
            </label>
          </div>
        </div>
        <div class="nf-booking-row">
          <input type="text" name="patient_name" placeholder="Votre nom complet *" required />
          <input type="tel" name="patient_phone" placeholder="Numéro WhatsApp / Mobile Money *" required />
        </div>
        <input type="text" name="notes" placeholder="Précisions ou symptômes (optionnel)" />
        <button type="submit" class="nf-btn nf-btn-primary" style="width:100%;">
          ${escapeHtml(d.buttonText || 'Confirmer & Payer via Mobile Money / WhatsApp →')}
        </button>
      </form>
      <div class="nf-booking-success" data-nf-booking-success hidden>
        <div style="font-size:2rem;margin-bottom:8px;">✅</div>
        <h3 style="margin:0 0 8px;">Demande de Réservation Enregistrée</h3>
        <p data-nf-booking-summary style="margin:0 0 16px;"></p>
        <div class="nf-actions" style="justify-content:center;">
          <a href="#" target="_blank" rel="noopener noreferrer" class="nf-btn" style="background:#10b981;color:#fff;" data-nf-booking-wa>
            💬 Confirmer sur WhatsApp &amp; Recevoir le lien Mobile Money
          </a>
        </div>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'gastro_menu_cart': {
      const dishes: Array<Record<string, any>> = Array.isArray(d.dishes) ? d.dishes : [];
      const cats: Array<{ id: string; label: string }> = Array.isArray(d.categories) && d.categories.length > 0
        ? d.categories
        : [
            { id: 'all', label: 'TOUTE LA CARTE' },
            { id: 'entrees', label: 'ENTRÉES' },
            { id: 'plats', label: 'PLATS NOBLES' },
            { id: 'desserts', label: 'DESSERTS & CAVE' },
          ];
      const waDigits = String(d.whatsappNumber || params.whatsappPhone || '2250700000000').replace(/[^\d]/g, '');
      const curr = d.currencyLabel || 'FCFA';
      return `
<section id="carte" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}" data-nf-gastro-menu data-wa="${escapeHtml(waDigits)}" data-curr="${escapeHtml(curr)}"${styleAttr}>
  <div class="nf-container">
    <div class="nf-split-head">
      <div>
        ${d.eyebrow ? `<span class="nf-eyebrow">${escapeHtml(d.eyebrow)}</span>` : ''}
        ${d.headline ? `<h2 class="nf-section-title" style="text-align:left;margin-bottom:0;">${escapeHtml(d.headline)}</h2>` : ''}
      </div>
      <div class="nf-filter-bar" data-nf-menu-filters>
        ${cats.map((c, idx) => `<button type="button" class="nf-filter-btn${idx === 0 ? ' is-active' : ''}" data-menu-cat="${escapeHtml(c.id)}">${escapeHtml(c.label)}</button>`).join('')}
      </div>
    </div>

    <div class="nf-grid nf-grid-3">
      ${dishes
        .map(
          (dish) => `
      <article class="nf-card nf-dish-card" data-menu-item data-cat="${escapeHtml(dish.category || 'plats')}" style="padding:0;overflow:hidden;display:flex;flex-direction:column;">
        ${
          dish.image
            ? `<div style="position:relative;height:205px;overflow:hidden;">
          <img src="${escapeHtml(dish.image)}" alt="${escapeHtml(dish.name || 'Plat')}" style="width:100%;height:100%;object-fit:cover;" />
          ${dish.badge ? `<span class="nf-dish-badge">${escapeHtml(dish.badge)}</span>` : ''}
        </div>`
            : ''
        }
        <div style="padding:24px;flex:1;display:flex;flex-direction:column;justify-content:space-between;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:8px;">
              <h3 style="margin:0;">${escapeHtml(dish.name || '')}</h3>
              <span class="nf-dish-price">${Number(dish.price || 0).toLocaleString('fr-FR')} ${escapeHtml(curr)}</span>
            </div>
            <p style="margin-bottom:18px;">${escapeHtml(dish.description || '')}</p>
          </div>
          <button type="button" class="nf-dish-add" data-add-dish data-name="${escapeHtml(dish.name || '')}" data-price="${escapeHtml(dish.price || 0)}">
            + Ajouter à ma commande
          </button>
        </div>
      </article>`
        )
        .join('')}
    </div>

    <div class="nf-cart-bar" data-nf-cart-bar hidden>
      <div>
        <strong data-nf-cart-count>0 article</strong> • Total : <strong style="color:var(--nf-primary);" data-nf-cart-total>0 ${escapeHtml(curr)}</strong>
        <div style="font-size:0.78rem;color:var(--nf-muted);" data-nf-cart-items></div>
      </div>
      <a href="#" target="_blank" rel="noopener noreferrer" class="nf-btn nf-btn-primary" data-nf-cart-wa>
        Commander sur WhatsApp &amp; Mobile Money →
      </a>
    </div>
  </div>
</section>`;
    }

    case 'clinical_telemetry_hero': {
      const kpis: Array<Record<string, any>> = Array.isArray(d.kpis) ? d.kpis : [];
      const waDigits = String(d.whatsappNumber || params.whatsappPhone || '2250700000000').replace(/[^\d]/g, '');
      const waMsg = encodeURIComponent(d.whatsappPrefill || 'Bonjour, je souhaite parler à un coordinateur médical sur WhatsApp.');
      return `
<section class="nf-block nf-clinical-hero" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-clinical-hero-grid">
    <div class="nf-clinical-hero-left">
      ${d.promoBadge ? `<span class="nf-clinical-pill">✨ ${escapeHtml(d.promoBadge)}</span>` : ''}
      <h1>${escapeHtml(d.headline || '')}</h1>
      ${d.subheadline ? `<p class="nf-clinical-lead">${escapeHtml(d.subheadline)}</p>` : ''}
      <div class="nf-actions" style="margin-bottom:32px;">
        <a href="#reservation" class="nf-btn nf-btn-teal">${escapeHtml(d.buttonText || 'Consulter un Spécialiste →')}</a>
        <a href="https://wa.me/${escapeHtml(waDigits)}?text=${waMsg}" target="_blank" rel="noopener noreferrer" class="nf-btn nf-btn-white">💬 ${escapeHtml(d.whatsappText || 'WhatsApp Médical')}</a>
      </div>
      ${
        kpis.length > 0
          ? `<div class="nf-clinical-kpis">${kpis
              .map(
                (k) => `
        <div>
          <div class="nf-clinical-kpi-val">${escapeHtml(k.value || '')}</div>
          <div class="nf-clinical-kpi-lbl">${escapeHtml(k.label || '')}</div>
        </div>`
              )
              .join('')}</div>`
          : ''
      }
    </div>
    <div class="nf-clinical-hero-right">
      <div class="nf-telemetry-card">
        <div class="nf-telemetry-head">
          <div>
            <div class="nf-telemetry-eyebrow">${escapeHtml(d.telemetryEyebrow || 'Télémétrie Clinique Live')}</div>
            <h3>${escapeHtml(d.telemetryTitle || 'Unité de Diagnostic Prédictif')}</h3>
          </div>
          <div class="nf-telemetry-icon">💓</div>
        </div>
        <div class="nf-telemetry-photos">
          ${d.photo1 ? `<div class="nf-telemetry-pic"><img src="${escapeHtml(d.photo1)}" alt="Équipe" /><span>${escapeHtml(d.photo1Label || 'Équipe Internationale')}</span></div>` : ''}
          ${d.photo2 ? `<div class="nf-telemetry-pic"><img src="${escapeHtml(d.photo2)}" alt="Pôle" /><span>${escapeHtml(d.photo2Label || 'Pôle Afro-Européen')}</span></div>` : ''}
        </div>
        <div class="nf-ecg-box">
          <div class="nf-ecg-top">
            <span>RYTHME SINUSAL • 68 BPM</span>
            <span style="color:#34d399;">STABLE</span>
          </div>
          <svg viewBox="0 0 300 60" class="nf-ecg-svg">
            <path class="nf-ecg-path" fill="none" stroke="#14B8A6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"
              d="M0,30 L45,30 L55,20 L65,30 L75,30 L82,5 L92,55 L100,25 L110,30 L160,30 L170,18 L180,30 L190,30 L198,4 L208,54 L216,26 L225,30 L300,30" />
          </svg>
        </div>
        <div class="nf-telemetry-rows">
          <div class="nf-telemetry-row"><span>${escapeHtml(d.status1Label || 'IRM 7 Tesla & Scanner Spectral')}</span><span class="nf-status-ok">${escapeHtml(d.status1Value || 'Disponible')}</span></div>
          <div class="nf-telemetry-row"><span>${escapeHtml(d.status2Label || 'Paiement Stripe & Mobile Money')}</span><span class="nf-status-teal">${escapeHtml(d.status2Value || 'Actif')}</span></div>
        </div>
        <a href="#reservation" class="nf-btn" style="width:100%;background:#14b8a6;color:#071923;">${escapeHtml(d.telemetryCta || 'Réserver un Bilan Complet')}</a>
        ${d.awardTitle ? `<div class="nf-floating-award"><span>🏆</span><div><strong>${escapeHtml(d.awardTitle)}</strong><small>${escapeHtml(d.awardSubtitle || '')}</small></div></div>` : ''}
      </div>
    </div>
  </div>
</section>`;
    }

    case 'clinical_plateau_pro': {
      const equipments: Array<Record<string, any>> = Array.isArray(d.equipments) ? d.equipments : [];
      const schedule: Array<Record<string, any>> = Array.isArray(d.schedule) ? d.schedule : [];
      return `
<section id="technologie" class="nf-block nf-plateau-dark" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-plateau-grid">
    <div>
      ${d.eyebrow ? `<span class="nf-eyebrow" style="color:#5eead4;">${escapeHtml(d.eyebrow)}</span>` : ''}
      <h2 class="nf-section-title" style="text-align:left;color:#ffffff;margin-bottom:14px;">${escapeHtml(d.headline || '')}</h2>
      ${d.subheadline ? `<p style="color:#cbd5e1;margin-bottom:28px;">${escapeHtml(d.subheadline)}</p>` : ''}
      <div style="display:flex;flex-direction:column;gap:14px;">
        ${equipments
          .map(
            (eq) => `
        <div class="nf-plateau-item">
          <div class="nf-plateau-item-top">
            <strong>${escapeHtml(eq.title || '')}</strong>
            <span>${escapeHtml(eq.badge || '')}</span>
          </div>
          <p>${escapeHtml(eq.description || '')}</p>
        </div>`
          )
          .join('')}
      </div>
    </div>
    <div class="nf-checkup-card">
      <div class="nf-checkup-head">
        <div>
          <span class="nf-eyebrow" style="color:#5eead4;margin-bottom:4px;">${escapeHtml(d.checkupEyebrow || 'Protocole Exclusif')}</span>
          <h3 style="margin:0;color:#ffffff;font-size:1.45rem;">${escapeHtml(d.checkupTitle || 'Executive Check-Up')}</h3>
        </div>
        <span class="nf-checkup-pill">${escapeHtml(d.checkupDuration || '1 Journée')}</span>
      </div>
      <div class="nf-checkup-list">
        ${schedule
          .map(
            (sc) => `
        <div class="nf-checkup-row">
          <span class="nf-checkup-time">${escapeHtml(sc.time || '')}</span>
          <div>
            <strong>${escapeHtml(sc.title || '')}</strong>
            <p>${escapeHtml(sc.description || '')}</p>
          </div>
        </div>`
          )
          .join('')}
      </div>
      <div class="nf-checkup-foot">
        <div>
          <small style="color:#94a3b8;display:block;">${escapeHtml(d.checkupNote || 'Accompagnement VIP & Traducteur')}</small>
          <strong style="color:#ffffff;font-size:0.88rem;">Inclus pour tous les patients</strong>
        </div>
        <a href="#reservation" class="nf-btn" style="background:#ffffff;color:#071923;padding:10px 20px;">${escapeHtml(d.checkupCta || 'Planifier')}</a>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'international_desk_banner': {
      const waDigits = String(d.whatsappNumber || params.whatsappPhone || '2250700000000').replace(/[^\d]/g, '');
      const waMsg = encodeURIComponent(d.whatsappPrefill || 'Bonjour, je souhaite un second avis médical.');
      return `
<section id="international" class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div class="nf-intl-banner">
      <div style="max-width:640px;">
        ${d.eyebrow ? `<span class="nf-eyebrow" style="color:#5eead4;">${escapeHtml(d.eyebrow)}</span>` : ''}
        <h2 style="margin:0 0 12px;font-size:clamp(1.6rem,3vw,2.35rem);color:#ffffff;">${escapeHtml(d.headline || '')}</h2>
        ${d.subheadline ? `<p style="margin:0;color:#cbd5e1;font-size:0.98rem;">${escapeHtml(d.subheadline)}</p>` : ''}
      </div>
      <div class="nf-actions">
        <a href="https://wa.me/${escapeHtml(waDigits)}?text=${waMsg}" target="_blank" rel="noopener noreferrer" class="nf-btn" style="background:#10b981;color:#071923;">💬 ${escapeHtml(d.whatsappText || 'WhatsApp Conciergerie')}</a>
        <a href="#reservation" class="nf-btn" style="background:#14b8a6;color:#071923;">${escapeHtml(d.ctaText || 'Demander un Second Avis')}</a>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'flagship_centered_hero': {
      const kpis: Array<Record<string, any>> = Array.isArray(d.kpis) ? d.kpis : [];
      return `
<section class="nf-block nf-flagship-hero" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container" style="text-align:center;">
    ${d.promoBadge ? `<div class="nf-flagship-pill">🌐 ${escapeHtml(d.promoBadge)}</div>` : ''}
    <h1>${escapeHtml(d.headline || '')}</h1>
    ${d.subheadline ? `<p class="nf-flagship-lead">${escapeHtml(d.subheadline)}</p>` : ''}
    <div class="nf-actions" style="justify-content:center;margin-bottom:56px;">
      <button type="button" class="nf-btn nf-btn-primary" data-nf-open-brief>${escapeHtml(d.buttonText || 'Planifier un Audit Stratégique →')}</button>
      ${d.secondaryText ? `<a href="${escapeHtml(d.secondaryHref || '#realisations')}" class="nf-btn nf-btn-glass">${escapeHtml(d.secondaryText)}</a>` : ''}
    </div>
    ${
      kpis.length > 0
        ? `<div class="nf-flagship-kpis">${kpis
            .map(
              (k) => `
      <div>
        <div class="nf-flagship-kpi-val">${escapeHtml(k.value || '')}</div>
        <div class="nf-flagship-kpi-lbl">${escapeHtml(k.label || '')}</div>
      </div>`
            )
            .join('')}</div>`
        : ''
    }
  </div>
  <div class="nf-popup-overlay" data-nf-brief-modal hidden>
    <div class="nf-popup-dialog" style="max-width:480px;text-align:left;background:#090a10;border:1px solid rgba(255,255,255,0.14);">
      <button type="button" class="nf-popup-close" data-nf-brief-close>✕</button>
      <div data-nf-brief-form-wrap>
        <span class="nf-eyebrow" style="margin-bottom:6px;">${escapeHtml(d.modalEyebrow || 'Dossier Confidentiel (NDA inclus)')}</span>
        <h3 style="margin:0 0 8px;font-size:1.5rem;">${escapeHtml(d.modalTitle || 'Initier une collaboration')}</h3>
        <p style="margin:0 0 18px;font-size:0.86rem;color:var(--nf-muted);">${escapeHtml(d.modalSubtitle || 'Un Directeur Technique vous répondra sous 12h ouvrées.')}</p>
        <form class="nf-form" data-nf-brief-form>
          <input type="text" name="name" placeholder="Nom complet & Fonction (Ex: Amadou Diallo — CEO) *" required />
          <input type="email" name="email" placeholder="Email professionnel *" required />
          <input type="text" name="objective" placeholder="Objectif stratégique du projet *" required />
          <button type="submit" class="nf-btn nf-btn-primary" style="width:100%;">${escapeHtml(d.modalCta || 'Transmettre le Brief au Comité Technique')}</button>
        </form>
      </div>
      <div data-nf-brief-success hidden style="text-align:center;padding:20px 0;">
        <div style="font-size:2rem;margin-bottom:8px;">✅</div>
        <h3 style="margin:0 0 8px;">Brief Enregistré</h3>
        <p style="margin:0 0 16px;font-size:0.88rem;color:var(--nf-muted);">Votre dossier a été transmis à notre pôle architecture.</p>
        <button type="button" class="nf-btn nf-btn-primary" data-nf-brief-close>Fermer</button>
      </div>
    </div>
  </div>
</section>`;
    }

    case 'custom_tsx_app': {
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container">
    <div id="mount_${escapeHtml(block.id)}"></div>
  </div>
</section>`;
    }

    case 'flex_container': {
      if (d.flexStudioTree && d.flexStudioTree.kind === 'container') {
        const compiled = generateFlexStudioHtmlCss(d.flexStudioTree);
        return `<section class="nf-section"><div class="nf-container"><style>${compiled.css}</style>${compiled.html}</div></section>`;
      }
      const flexItems: Array<Record<string, any>> = Array.isArray(d.flexItems) ? d.flexItems : [];
      const flexDir = d.flexDirection || 'row';
      const justify = d.justifyContent || 'flex-start';
      const align = d.alignItems || 'stretch';
      const wrap = d.flexWrap || 'wrap';
      const gapPx = typeof d.gapPx === 'number' ? d.gapPx : 16;
      const isBento = Boolean(d.bentoMode);
      const itemExtraClasses = [
        'nf-card',
        isBento ? 'saas-bento-item' : '',
        d.saasGlass ? 'saas-glass' : '',
        d.saasSpotlight ? 'saas-spotlight' : '',
        d.saasReveal ? 'saas-reveal' : '',
      ]
        .filter(Boolean)
        .join(' ');
      const itemsHtml = flexItems
        .map((item) => {
          const growVal = typeof item.flexGrow === 'number' ? item.flexGrow : 1;
          const shrinkVal = typeof item.flexShrink === 'number' ? item.flexShrink : 1;
          const rawBasis = item.basisPercent !== undefined && item.basisPercent !== '' ? String(item.basisPercent).trim() : 'auto';
          const basis = /^\d+(\.\d+)?$/.test(rawBasis) ? `${rawBasis}%` : rawBasis;
          const itemOrder = typeof item.order === 'number' ? item.order : 0;
          const alignSelf = item.alignSelf || 'auto';
          const colSpan = Math.max(1, Number(item.colSpan) || 1);
          const rowSpan = Math.max(1, Number(item.rowSpan) || 1);
          const nested = Array.isArray(item.nestedBlocks) ? item.nestedBlocks : [];
          const nestedHtml = nested.map((child: ExportableBlock) => renderBlockHtml(child, params, linkMode)).join('\n');
          const subPillsHtml =
            Array.isArray(item.subPills) && item.subPills.length > 0
              ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">${item.subPills
                  .map(
                    (pill: string) =>
                      `<span style="padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;border:1px solid ${escapeHtml(primary)};color:${escapeHtml(primary)};">${escapeHtml(pill)}</span>`
                  )
                  .join('')}</div>`
              : '';
          const layoutStyle = isBento
            ? `--col-span:${colSpan};--row-span:${rowSpan};order:${itemOrder};align-self:${escapeHtml(alignSelf)};display:flex;flex-direction:column;gap:10px;`
            : `flex-grow:${growVal};flex-shrink:${shrinkVal};flex-basis:${escapeHtml(basis)};min-width:0;order:${itemOrder};align-self:${escapeHtml(alignSelf)};display:flex;flex-direction:column;gap:10px;`;
          const colorStyle = d.textColor ? `color:${escapeHtml(d.textColor)};` : '';
          const boundFieldHtml = item.bindPath
            ? item.inputType === 'select'
              ? `<select class="saas-select" data-bind-path="${escapeHtml(item.bindPath)}">${(Array.isArray(item.options) && item.options.length > 0
                  ? item.options
                  : [
                      { value: '', label: item.placeholder || 'Choisir...' },
                      { value: 'option1', label: 'Option 1' },
                      { value: 'option2', label: 'Option 2' },
                    ]
                )
                  .map((o: any) => `<option value="${escapeHtml(o.value || '')}">${escapeHtml(o.label || '')}</option>`)
                  .join('')}</select>`
              : `<input type="${escapeHtml(item.inputType || 'text')}" class="saas-input" placeholder="${escapeHtml(item.placeholder || item.bindPath)}" data-bind-path="${escapeHtml(item.bindPath)}" />`
            : '';
          const workflowAttr =
            Array.isArray(d.onClickWorkflow) && d.onClickWorkflow.length > 0
              ? ` data-on-click="${escapeHtml(JSON.stringify(d.onClickWorkflow))}"`
              : '';
          return `
      <div class="${itemExtraClasses}" style="${layoutStyle}${colorStyle}"${workflowAttr}>
        ${item.imageUrl ? `<img src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(item.title || '')}" style="width:100%;height:176px;object-fit:cover;border-radius:12px;" />` : ''}
        ${item.title ? `<h4 style="margin:0;font-size:1rem;font-weight:800;">${escapeHtml(item.title)}</h4>` : ''}
        ${item.text ? `<p style="margin:0;font-size:0.875rem;line-height:1.5;color:var(--nf-muted);">${escapeHtml(item.text)}</p>` : ''}
        ${boundFieldHtml}
        ${subPillsHtml}
        ${nestedHtml}
      </div>`;
        })
        .join('');
      const visibleAttr = d.visibleIf?.path
        ? ` data-visible-if="${escapeHtml(JSON.stringify(d.visibleIf))}"`
        : '';
      const mountAttr =
        Array.isArray(d.onMountWorkflow) && d.onMountWorkflow.length > 0
          ? ` data-on-mount="${escapeHtml(JSON.stringify(d.onMountWorkflow))}"`
          : '';
      const containerAttrs = isBento
        ? `class="saas-bento-grid" style="--bento-cols:${Math.max(1, Number(d.columnsCount) || 4)};--bento-gap:${gapPx}px;"`
        : `style="display:flex;flex-direction:${escapeHtml(flexDir)};justify-content:${escapeHtml(justify)};align-items:${escapeHtml(align)};flex-wrap:${escapeHtml(wrap)};gap:${gapPx}px;"`;
      return `
<section class="nf-block nf-section" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}${visibleAttr}${mountAttr}>
  <div class="nf-container">
    ${d.headline || d.title ? `<h2 class="nf-section-title">${escapeHtml(d.headline || d.title)}</h2>` : ''}
    ${d.subtitle ? `<p class="nf-section-sub">${escapeHtml(d.subtitle)}</p>` : ''}
    <div ${containerAttrs}>
      ${itemsHtml}
    </div>
  </div>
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
  const isLightBg = /^#(f|e|d|c|fff)/i.test(bg.trim());
  const surface = params.surfaceColor || (isLightBg ? '#ffffff' : '#0f172a');
  const text = params.textColor || (isLightBg ? '#111827' : '#f8fafc');
  const muted = params.mutedColor || (isLightBg ? '#4b5563' : '#94a3b8');
  const border = isLightBg ? 'rgba(15, 23, 42, 0.11)' : 'rgba(148, 163, 184, 0.18)';
  const headerBg = isLightBg ? 'rgba(255, 255, 255, 0.92)' : 'rgba(7, 11, 20, 0.88)';
  const footerBg = isLightBg ? '#111827' : '#050811';
  const footerText = isLightBg ? '#f8fafc' : text;
  const footerMuted = isLightBg ? '#9ca3af' : muted;
  const btnText = isLightBg ? '#ffffff' : '#090d16';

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
  --nf-surface: ${surface};
  --nf-border: ${border};
  --nf-text: ${text};
  --nf-muted: ${muted};
  --nf-header-bg: ${headerBg};
  --nf-footer-bg: ${footerBg};
  --nf-footer-text: ${footerText};
  --nf-footer-muted: ${footerMuted};
  --nf-btn-text: ${btnText};
  --nf-font-display: 'Space Grotesk', Inter, system-ui, sans-serif;
  --nf-font-body: Inter, system-ui, -apple-system, sans-serif;
  --nf-radius: 16px;
}

* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; font-family: var(--nf-font-body); background: var(--nf-bg); color: var(--nf-text); line-height: 1.65; -webkit-font-smoothing: antialiased; }
h1, h2, h3, h4, .nf-brand { font-family: var(--nf-font-display); letter-spacing: -0.02em; }
a { color: inherit; text-decoration: none; }
img { max-width: 100%; height: auto; display: block; }

.nf-container { max-width: 1180px; margin: 0 auto; padding: 0 24px; }
.nf-narrow { max-width: 840px; }
.nf-section { padding: 72px 0; }
.nf-section-title { font-size: clamp(1.65rem, 3.2vw, 2.5rem); font-weight: 800; text-align: center; margin: 0 0 14px; line-height: 1.15; }
.nf-section-sub { color: var(--nf-muted); text-align: center; max-width: 660px; margin: 0 auto 38px; font-size: 1.02rem; }

.nf-header { position: sticky; top: 0; z-index: 50; background: var(--nf-header-bg); backdrop-filter: blur(16px); border-bottom: 1px solid var(--nf-border); padding: 15px 0; }
.nf-header-inner { display: flex; align-items: center; justify-content: space-between; gap: 18px; flex-wrap: wrap; }
.nf-brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.15rem; }
.nf-logo { height: 34px; width: auto; border-radius: 8px; }
.nf-nav { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
.nf-nav-link { font-size: 0.9rem; font-weight: 600; color: var(--nf-muted); transition: color 0.2s; }
.nf-nav-link:hover, .nf-nav-link.is-active { color: var(--nf-primary); }

.nf-hero { padding: 84px 0 72px; position: relative; overflow: hidden; }
.nf-hero-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); gap: 44px; align-items: center; }
.nf-hero h1 { font-size: clamp(2.15rem, 4.4vw, 3.35rem); line-height: 1.08; font-weight: 900; margin: 14px 0 18px; }
.nf-lead { font-size: 1.12rem; color: var(--nf-muted); margin: 0 0 28px; max-width: 540px; }
.nf-hero-media img { width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: calc(var(--nf-radius) + 4px); border: 1px solid var(--nf-border); box-shadow: 0 24px 60px rgba(0,0,0,0.22); }
.nf-badge { display: inline-block; padding: 6px 14px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; background: color-mix(in srgb, var(--nf-primary) 14%, transparent); color: var(--nf-primary); border: 1px solid color-mix(in srgb, var(--nf-primary) 32%, transparent); }

.nf-actions { display: flex; gap: 14px; flex-wrap: wrap; }
.nf-btn { display: inline-flex; align-items: center; justify-content: center; padding: 13px 26px; border-radius: calc(var(--nf-radius) - 4px); font-weight: 800; font-size: 0.92rem; cursor: pointer; transition: transform 0.18s ease, box-shadow 0.18s ease, opacity 0.15s; border: none; }
.nf-btn:hover { transform: translateY(-2px); box-shadow: 0 12px 26px color-mix(in srgb, var(--nf-primary) 28%, transparent); }
.nf-btn-primary { background: linear-gradient(135deg, var(--nf-primary), var(--nf-accent)); color: var(--nf-btn-text); }

.nf-grid { display: grid; gap: 24px; }
.nf-grid-3 { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
.nf-card { background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: var(--nf-radius); padding: 28px; transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease; }
.nf-card:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--nf-primary) 45%, var(--nf-border)); box-shadow: 0 16px 36px rgba(0,0,0,0.08); }
.nf-card h3 { margin: 12px 0 8px; font-size: 1.12rem; font-weight: 800; }
.nf-card p { margin: 0; color: var(--nf-muted); font-size: 0.94rem; }
.nf-stat-card { text-align: center; }
.nf-stat-val { font-size: 2.35rem; font-weight: 900; font-family: var(--nf-font-display); }
.nf-stat-label { font-size: 0.86rem; color: var(--nf-muted); margin-top: 6px; font-weight: 600; }
.nf-icon-dot { width: 44px; height: 44px; border-radius: 12px; display: inline-flex; align-items: center; justify-content: center; font-weight: 900; color: #fff; font-size: 1.1rem; }

.nf-video-wrap { position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; border-radius: var(--nf-radius); border: 1px solid var(--nf-border); background: #000; }
.nf-video-wrap iframe, .nf-video-wrap video { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }

.nf-countdown-card { text-align: center; }
.nf-countdown-grid { display: flex; justify-content: center; gap: 14px; margin-top: 16px; }
.nf-cd-box { background: color-mix(in srgb, var(--nf-primary) 8%, var(--nf-surface)); border: 1px solid var(--nf-border); border-radius: 12px; padding: 12px 20px; min-width: 80px; }
.nf-cd-box span { display: block; font-size: 1.85rem; font-weight: 900; color: var(--nf-primary); }
.nf-cd-box small { font-size: 0.72rem; color: var(--nf-muted); text-transform: uppercase; font-weight: 700; }

.nf-form { display: flex; flex-direction: column; gap: 12px; margin-top: 18px; }
.nf-form input { padding: 13px 15px; border-radius: 10px; border: 1px solid var(--nf-border); background: var(--nf-bg); color: var(--nf-text); font-size: 0.94rem; outline: none; }
.nf-form input:focus { border-color: var(--nf-primary); }
.nf-form-status { color: #10b981; font-weight: 700; font-size: 0.9rem; text-align: center; }

.nf-stars { color: #f59e0b; font-size: 0.95rem; margin-bottom: 10px; letter-spacing: 2px; }
.nf-author { display: flex; align-items: center; gap: 12px; }
.nf-avatar { width: 40px; height: 40px; border-radius: 999px; object-fit: cover; }

.nf-pricing-card { text-align: center; display: flex; flex-direction: column; justify-content: space-between; }
.nf-price { font-size: 2rem; font-weight: 900; color: var(--nf-primary); margin: 10px 0 4px; font-family: var(--nf-font-display); }
.nf-old-price { font-size: 0.9rem; color: var(--nf-muted); text-decoration: line-through; margin-bottom: 14px; }
.nf-feature-list { list-style: none; padding: 0; margin: 14px 0 0; display: flex; flex-direction: column; gap: 9px; text-align: left; font-size: 0.9rem; color: var(--nf-text); }

.nf-popup-overlay { position: fixed; inset: 0; z-index: 90; background: rgba(0,0,0,0.75); display: flex; align-items: center; justify-content: center; padding: 20px; }
.nf-popup-overlay[hidden] { display: none; }
.nf-popup-dialog { position: relative; max-width: 440px; width: 100%; background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: 20px; padding: 28px; text-align: center; }
.nf-popup-close { position: absolute; top: 12px; right: 12px; background: transparent; border: none; color: var(--nf-muted); font-size: 1.1rem; cursor: pointer; }

.nf-accordion-list { display: flex; flex-direction: column; gap: 12px; }
.nf-accordion-item { background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: var(--nf-radius); padding: 18px 22px; }
.nf-accordion-item summary { font-weight: 700; cursor: pointer; list-style: none; }
.nf-accordion-body { margin-top: 10px; color: var(--nf-muted); font-size: 0.94rem; }

.nf-tabs-nav { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 20px; justify-content: center; }
.nf-tab-btn { padding: 11px 20px; border-radius: 999px; border: 1px solid var(--nf-border); background: var(--nf-surface); color: var(--nf-muted); font-weight: 700; cursor: pointer; transition: all 0.2s; }
.nf-tab-btn.is-active { background: var(--nf-primary); color: var(--nf-btn-text); border-color: transparent; }
.nf-tab-panel { display: none; background: var(--nf-surface); border: 1px solid var(--nf-border); border-radius: var(--nf-radius); padding: 28px; font-size: 1rem; line-height: 1.75; }
.nf-tab-panel.is-active { display: block; }

.nf-footer { border-top: 1px solid var(--nf-border); padding: 56px 0 28px; background: var(--nf-footer-bg); color: var(--nf-footer-text); }
.nf-footer-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 32px; margin-bottom: 32px; }
.nf-footer-col ul { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-direction: column; gap: 8px; color: var(--nf-footer-muted); font-size: 0.9rem; }
.nf-footer-brand p { color: var(--nf-footer-muted); }
.nf-footer-bottom { border-top: 1px solid rgba(255,255,255,0.1); padding-top: 20px; text-align: center; color: var(--nf-footer-muted); font-size: 0.82rem; }

.nf-page-view { display: none; }
.nf-page-view.is-active { display: block; }
.nf-multipage-bar { background: var(--nf-surface); border-bottom: 1px solid var(--nf-border); padding: 8px 20px; display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
.nf-multipage-pill { padding: 5px 14px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; border: 1px solid var(--nf-border); color: var(--nf-muted); }
.nf-multipage-pill.is-active { background: var(--nf-primary); color: var(--nf-btn-text); border-color: transparent; }

/* === MODULES FLAGSHIP (MARQUEE, BENTO 7/5, ÉTUDES DE CAS, PROTOCOLE, SIMULATEUR) === */
.nf-eyebrow { display: block; font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.22em; color: var(--nf-primary); margin-bottom: 10px; }
.nf-split-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 20px; margin-bottom: 40px; }
.nf-section-alt { background: color-mix(in srgb, var(--nf-surface) 55%, transparent); border-top: 1px solid var(--nf-border); border-bottom: 1px solid var(--nf-border); }

.nf-marquee-wrap { border-top: 1px solid var(--nf-border); border-bottom: 1px solid var(--nf-border); background: color-mix(in srgb, var(--nf-surface) 65%, transparent); padding: 20px 0; overflow: hidden; }
.nf-marquee-track { display: flex; width: max-content; gap: 36px; align-items: center; font-family: var(--nf-font-display); font-size: 0.95rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: var(--nf-muted); animation: nf-marquee 30s linear infinite; }
.nf-marquee-track:hover { animation-play-state: paused; }
@keyframes nf-marquee { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }

.nf-bento-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 20px; }
.nf-span-7 { grid-column: span 7 / span 7; display: flex; flex-direction: column; justify-content: space-between; }
.nf-span-5 { grid-column: span 5 / span 5; display: flex; flex-direction: column; justify-content: space-between; }
@media (max-width: 860px) { .nf-span-7, .nf-span-5 { grid-column: span 12 / span 12; } }
.nf-bento-icon { display: inline-flex; align-items: center; justify-content: center; padding: 6px 12px; border-radius: 10px; background: color-mix(in srgb, var(--nf-primary) 14%, transparent); border: 1px solid color-mix(in srgb, var(--nf-primary) 28%, transparent); color: var(--nf-primary); font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; font-weight: 700; margin-bottom: 14px; }
.nf-tags-row { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 16px; margin-top: 20px; border-top: 1px solid var(--nf-border); }
.nf-tag { font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; padding: 4px 10px; border-radius: 8px; background: color-mix(in srgb, var(--nf-text) 6%, transparent); color: var(--nf-muted); }

.nf-filter-bar { display: flex; flex-wrap: wrap; gap: 8px; }
.nf-filter-btn { padding: 8px 14px; border-radius: 10px; border: 1px solid var(--nf-border); background: var(--nf-surface); color: var(--nf-muted); font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; font-weight: 700; cursor: pointer; transition: all 0.2s; }
.nf-filter-btn.is-active { background: var(--nf-text); color: var(--nf-bg); border-color: transparent; }
.nf-case-mockup { padding: 20px; background: linear-gradient(135deg, color-mix(in srgb, var(--nf-primary) 28%, #090d16), #05050a); border-bottom: 1px solid var(--nf-border); display: flex; flex-direction: column; gap: 18px; }
.nf-case-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; }
.nf-case-pill { padding: 4px 10px; border-radius: 999px; background: rgba(0,0,0,0.45); border: 1px solid rgba(255,255,255,0.12); color: #c7d2fe; }
.nf-case-metric { color: #34d399; font-weight: 700; }
.nf-case-widget { background: rgba(14,15,22,0.75); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 14px; }
.nf-case-widget-row { display: flex; justify-content: space-between; font-size: 0.78rem; color: #e2e8f0; font-weight: 700; }
.nf-case-live { font-family: 'JetBrains Mono', monospace; color: #34d399; font-size: 0.7rem; }
.nf-progress-track { width: 100%; height: 6px; border-radius: 999px; background: rgba(255,255,255,0.1); margin-top: 10px; overflow: hidden; }
.nf-progress-fill { height: 100%; background: linear-gradient(90deg, var(--nf-primary), var(--nf-accent)); border-radius: 999px; }
.nf-case-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 14px; margin-top: 18px; border-top: 1px solid var(--nf-border); font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: var(--nf-muted); }

.nf-grid-4 { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
.nf-step-num { font-family: 'JetBrains Mono', monospace; font-size: 0.78rem; font-weight: 800; color: var(--nf-primary); }

.nf-sim-shell { background: var(--nf-surface); border: 1px solid color-mix(in srgb, var(--nf-primary) 26%, var(--nf-border)); border-radius: 24px; padding: 36px; box-shadow: 0 24px 60px rgba(0,0,0,0.22); }
.nf-sim-grid { display: grid; grid-template-columns: 1.35fr 1fr; gap: 28px; align-items: stretch; }
@media (max-width: 860px) { .nf-sim-grid { grid-template-columns: 1fr; } .nf-sim-shell { padding: 22px; } }
.nf-sim-list { display: flex; flex-direction: column; gap: 12px; }
.nf-sim-item { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--nf-border); background: color-mix(in srgb, var(--nf-bg) 75%, transparent); cursor: pointer; transition: border-color 0.2s; }
.nf-sim-item:hover { border-color: var(--nf-primary); }
.nf-sim-check { width: 18px; height: 18px; accent-color: var(--nf-primary); cursor: pointer; }
.nf-sim-badge { font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; color: var(--nf-muted); white-space: nowrap; }
.nf-sim-summary { background: color-mix(in srgb, var(--nf-bg) 90%, transparent); border: 1px solid var(--nf-border); border-radius: 18px; padding: 24px; display: flex; flex-direction: column; justify-content: space-between; }
.nf-sim-total { font-family: var(--nf-font-display); font-size: 2.35rem; font-weight: 800; color: var(--nf-text); margin: 4px 0 12px; }
.nf-sim-meta { display: flex; justify-content: space-between; padding: 10px 0; border-top: 1px solid var(--nf-border); border-bottom: 1px solid var(--nf-border); font-size: 0.85rem; margin-bottom: 14px; }

#nf-scroll-progress { position: fixed; top: 0; left: 0; height: 2.5px; width: 0; background: linear-gradient(90deg, var(--nf-primary), var(--nf-accent), #f59e0b); z-index: 95; transition: width 0.12s; }

/* === 5 ARCHITECTURES THEMEFOREST DISTINCTES === */

/* 1. ORBITA STUDIO (Agence SaaS & IA — Obsidian Flagship Architecture) */
body.nf-preset-swiss_agency {
  --nf-font-display: 'Syne', 'Space Grotesk', sans-serif;
  --nf-font-body: 'Plus Jakarta Sans', 'Inter', sans-serif;
  --nf-radius: 20px;
  background-size: 64px 64px;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
}
body.nf-preset-swiss_agency .nf-header { background: transparent; border-bottom: none; padding: 14px 0; }
body.nf-preset-swiss_agency .nf-header-inner { background: rgba(14, 15, 22, 0.72); backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.08); border-radius: 18px; padding: 12px 22px; }
body.nf-preset-swiss_agency .nf-hero { background: radial-gradient(circle at 18% 15%, rgba(99, 102, 241, 0.22), transparent 48%), radial-gradient(circle at 82% 75%, rgba(168, 85, 247, 0.16), transparent 50%); }
body.nf-preset-swiss_agency .nf-hero h1 { background: linear-gradient(135deg, #ffffff 0%, #c7d2fe 58%, #818cf8 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
body.nf-preset-swiss_agency .nf-glass-card { background: linear-gradient(145deg, rgba(22, 24, 34, 0.78) 0%, rgba(10, 11, 16, 0.94) 100%); border: 1px solid rgba(255,255,255,0.08); }
body.nf-preset-swiss_agency .nf-glass-card:hover { border-color: rgba(99, 102, 241, 0.5); box-shadow: 0 20px 40px -15px rgba(0,0,0,0.75), 0 0 25px -5px rgba(99,102,241,0.2); }
body.nf-preset-swiss_agency .nf-btn-primary { color: #ffffff; }

.nf-span-3 { grid-column: span 3 / span 3; display: flex; flex-direction: column; justify-content: space-between; }
@media (max-width: 860px) { .nf-span-3 { grid-column: span 12 / span 12; } }
.nf-row-span-2 { grid-row: span 2 / span 2; }
@media (max-width: 860px) { .nf-row-span-2 { grid-row: auto; } }

.nf-flagship-hero { padding: 92px 0 64px; position: relative; overflow: hidden; background: radial-gradient(circle at 20% 15%, rgba(99, 102, 241, 0.22), transparent 48%), radial-gradient(circle at 80% 75%, rgba(168, 85, 247, 0.16), transparent 50%); }
.nf-flagship-pill { display: inline-flex; align-items: center; gap: 8px; padding: 7px 16px; border-radius: 999px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.12); font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.12em; color: #a5b4fc; margin-bottom: 24px; }
.nf-flagship-hero h1 { font-size: clamp(2.4rem, 5.4vw, 4.4rem); line-height: 1.03; font-weight: 800; max-width: 920px; margin: 0 auto 22px; background: linear-gradient(135deg, #ffffff 0%, #c7d2fe 55%, #818cf8 100%); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
.nf-flagship-lead { font-size: 1.12rem; color: var(--nf-muted); max-width: 680px; margin: 0 auto 32px; font-weight: 300; }
.nf-btn-glass { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); color: var(--nf-text); }
.nf-btn-glass:hover { background: rgba(255,255,255,0.12); }
.nf-flagship-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; padding-top: 32px; border-top: 1px solid rgba(255,255,255,0.1); max-width: 980px; margin: 0 auto; }
@media (max-width: 720px) { .nf-flagship-kpis { grid-template-columns: repeat(2, 1fr); } }
.nf-flagship-kpi-val { font-family: var(--nf-font-display); font-size: clamp(1.75rem, 3.2vw, 2.5rem); font-weight: 800; color: #ffffff; }
.nf-flagship-kpi-lbl { font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.1em; color: var(--nf-muted); margin-top: 4px; }

/* 2. TABLE D'OR (Haute Gastronomie — Fond Clair Ivoire #FAF6F0 & Or #B45309 / #D4AF37) */
.nf-dish-card { background: var(--nf-surface); border: 1px solid rgba(180, 83, 9, 0.16); box-shadow: 0 12px 30px rgba(28, 22, 18, 0.06); }
.nf-dish-card:hover { border-color: #d4af37; box-shadow: 0 22px 45px -12px rgba(180, 83, 9, 0.18); }
.nf-dish-badge { position: absolute; top: 12px; right: 12px; padding: 4px 10px; border-radius: 999px; background: rgba(255, 251, 244, 0.94); color: #92400e; border: 1px solid rgba(212, 175, 55, 0.5); font-family: 'JetBrains Mono', monospace; font-size: 0.65rem; font-weight: 700; }
.nf-dish-price { font-family: 'JetBrains Mono', monospace; font-size: 0.85rem; color: var(--nf-primary); font-weight: 800; white-space: nowrap; }
.nf-dish-add { width: 100%; padding: 11px 16px; border-radius: 999px; border: 1px solid rgba(180, 83, 9, 0.35); background: rgba(212, 175, 55, 0.12); color: #92400e; font-family: 'JetBrains Mono', monospace; font-size: 0.74rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; cursor: pointer; transition: all 0.2s; }
.nf-dish-add:hover { background: linear-gradient(135deg, #d4af37, #b45309); color: #ffffff; border-color: transparent; }
.nf-cart-bar { margin-top: 28px; padding: 18px 24px; border-radius: 20px; background: #ffffff; border: 1px solid rgba(212, 175, 55, 0.45); box-shadow: 0 18px 40px rgba(28, 22, 18, 0.08); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 16px; }
.nf-cart-bar[hidden] { display: none; }

body.nf-preset-editorial_bistro {
  --nf-font-display: 'Cormorant Garamond', Georgia, serif;
  --nf-font-body: 'Plus Jakarta Sans', sans-serif;
  --nf-radius: 20px;
}
body.nf-preset-editorial_bistro .nf-topbar { background: #fffaf0; color: #78350f; border-bottom: 1px solid rgba(212, 175, 55, 0.28); }
body.nf-preset-editorial_bistro .nf-topbar-left,
body.nf-preset-editorial_bistro .nf-topbar-right a { color: #92400e; }
body.nf-preset-editorial_bistro .nf-header { background: rgba(250, 246, 240, 0.9); backdrop-filter: blur(20px); border-bottom: 1px solid rgba(212, 175, 55, 0.25); }
body.nf-preset-editorial_bistro .nf-hero { background: radial-gradient(circle at 80% 20%, rgba(212, 175, 55, 0.16), transparent 52%), linear-gradient(180deg, #fffdf9 0%, #faf6f0 100%); border-bottom: 1px solid rgba(212, 175, 55, 0.2); }
body.nf-preset-editorial_bistro .nf-hero h1 { font-weight: 700; font-size: clamp(2.5rem, 5vw, 4rem); line-height: 1.02; color: #1c1612; }
body.nf-preset-editorial_bistro .nf-btn-primary { background: linear-gradient(135deg, #d4af37, #b45309); color: #ffffff; border-radius: 999px; }
body.nf-preset-editorial_bistro .nf-btn-primary:hover { filter: brightness(1.06); }
body.nf-preset-editorial_bistro .nf-intl-banner { background: linear-gradient(125deg, #fffbf2 0%, #fef3c7 100%); color: #1c1612; border: 1px solid rgba(212, 175, 55, 0.45); }
body.nf-preset-editorial_bistro .nf-intl-banner h2 { color: #1c1612 !important; }
body.nf-preset-editorial_bistro .nf-intl-banner p { color: #5c4f45 !important; }

/* 3. CLINIQUE HORIZON (Santé & Précision — Clinical Glass & Cormorant Garamond) */
.nf-topbar { background: #071923; color: #cbd5e1; font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; padding: 9px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
.nf-topbar-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
.nf-topbar-left { display: flex; align-items: center; gap: 10px; color: #6ee7b7; text-transform: uppercase; letter-spacing: 0.06em; }
.nf-topbar-right { display: flex; align-items: center; gap: 18px; }
.nf-topbar-right a { color: #6ee7b7; font-weight: 700; }
.nf-pulse-dot { width: 9px; height: 9px; border-radius: 999px; background: #10b981; box-shadow: 0 0 0 4px rgba(16, 185, 129, 0.28); display: inline-block; }

.nf-span-4 { grid-column: span 4 / span 4; display: flex; flex-direction: column; justify-content: space-between; }
@media (max-width: 860px) { .nf-span-4 { grid-column: span 12 / span 12; } }

.nf-clinical-hero { background: linear-gradient(125deg, #0b4f54 0%, #0d9488 48%, #071923 100%); color: #ffffff; padding: 72px 0 84px; position: relative; overflow: hidden; }
.nf-clinical-hero-grid { display: grid; grid-template-columns: 1.2fr 1fr; gap: 44px; align-items: center; }
@media (max-width: 920px) { .nf-clinical-hero-grid { grid-template-columns: 1fr; } }
.nf-clinical-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 999px; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.25); color: #ccfbf1; font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 16px; }
.nf-clinical-hero h1 { font-size: clamp(2.3rem, 4.6vw, 3.8rem); line-height: 1.03; margin: 0 0 18px; color: #ffffff; }
.nf-clinical-lead { font-size: 1.05rem; color: #e2e8f0; margin: 0 0 28px; max-width: 560px; }
.nf-btn-teal { background: #0f766e; color: #ffffff; border: 1px solid rgba(255,255,255,0.22); }
.nf-btn-white { background: #ffffff; color: #071923; }
.nf-clinical-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; padding-top: 24px; border-top: 1px solid rgba(255,255,255,0.2); }
.nf-clinical-kpi-val { font-family: var(--nf-font-display); font-size: clamp(1.6rem, 3vw, 2.3rem); font-weight: 700; color: #ffffff; }
.nf-clinical-kpi-lbl { font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; text-transform: uppercase; color: #ccfbf1; margin-top: 4px; }

.nf-telemetry-card { background: #071923; border: 1px solid rgba(255,255,255,0.12); border-radius: 26px; padding: 26px; box-shadow: 0 28px 60px rgba(0,0,0,0.45); position: relative; }
.nf-telemetry-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
.nf-telemetry-eyebrow { font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: #2dd4bf; text-transform: uppercase; letter-spacing: 0.14em; }
.nf-telemetry-head h3 { margin: 4px 0 0; font-size: 1.35rem; color: #ffffff; }
.nf-telemetry-icon { width: 42px; height: 42px; border-radius: 12px; background: rgba(20,184,166,0.16); border: 1px solid rgba(20,184,166,0.35); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; }
.nf-telemetry-photos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 16px; }
.nf-telemetry-pic { position: relative; height: 92px; border-radius: 14px; overflow: hidden; border: 1px solid rgba(255,255,255,0.12); }
.nf-telemetry-pic img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.nf-telemetry-pic span { position: absolute; bottom: 6px; left: 8px; font-family: 'JetBrains Mono', monospace; font-size: 0.62rem; color: #5eead4; background: rgba(7,25,35,0.8); padding: 2px 6px; border-radius: 6px; }
.nf-ecg-box { background: #0b2534; border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 14px; margin-bottom: 16px; }
.nf-ecg-top { display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; color: #94a3b8; margin-bottom: 6px; }
.nf-ecg-svg { width: 100%; height: 48px; display: block; }
.nf-ecg-path { stroke-dasharray: 600; stroke-dashoffset: 600; animation: nf-ecg 3.2s linear infinite; }
@keyframes nf-ecg { 0% { stroke-dashoffset: 600; } 100% { stroke-dashoffset: 0; } }
.nf-telemetry-rows { display: flex; flex-direction: column; gap: 8px; margin-bottom: 18px; }
.nf-telemetry-row { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.06); font-size: 0.82rem; color: #e2e8f0; }
.nf-status-ok { font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: #34d399; background: rgba(16,185,129,0.14); padding: 3px 8px; border-radius: 6px; }
.nf-status-teal { font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: #5eead4; background: rgba(20,184,166,0.16); padding: 3px 8px; border-radius: 6px; }
.nf-floating-award { position: absolute; bottom: -16px; left: -16px; background: rgba(255,255,255,0.95); color: #071923; padding: 10px 14px; border-radius: 14px; box-shadow: 0 14px 32px rgba(0,0,0,0.28); display: flex; align-items: center; gap: 10px; font-size: 0.76rem; }
.nf-floating-award strong { display: block; }
.nf-floating-award small { color: #475569; font-size: 0.68rem; }

.nf-plateau-dark { background: #071923; color: #ffffff; padding: 84px 0; }
.nf-plateau-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; align-items: center; }
@media (max-width: 880px) { .nf-plateau-grid { grid-template-columns: 1fr; } }
.nf-plateau-item { padding: 18px 20px; border-radius: 16px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); }
.nf-plateau-item-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; font-size: 0.96rem; }
.nf-plateau-item-top span { font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; color: #2dd4bf; }
.nf-plateau-item p { margin: 0; font-size: 0.84rem; color: #94a3b8; }
.nf-checkup-card { background: #0b2534; border: 1px solid rgba(255,255,255,0.12); border-radius: 24px; padding: 28px; box-shadow: 0 24px 55px rgba(0,0,0,0.35); }
.nf-checkup-head { display: flex; justify-content: space-between; align-items: center; padding-bottom: 18px; margin-bottom: 18px; border-bottom: 1px solid rgba(255,255,255,0.1); }
.nf-checkup-pill { padding: 5px 12px; border-radius: 999px; background: rgba(245,158,11,0.18); color: #fcd34d; font-family: 'JetBrains Mono', monospace; font-size: 0.72rem; }
.nf-checkup-list { display: flex; flex-direction: column; gap: 16px; }
.nf-checkup-row { display: flex; gap: 14px; align-items: flex-start; }
.nf-checkup-time { font-family: 'JetBrains Mono', monospace; font-weight: 800; color: #2dd4bf; font-size: 0.85rem; }
.nf-checkup-row strong { display: block; color: #ffffff; font-size: 0.94rem; }
.nf-checkup-row p { margin: 2px 0 0; font-size: 0.8rem; color: #94a3b8; }
.nf-checkup-foot { margin-top: 22px; padding-top: 18px; border-top: 1px solid rgba(255,255,255,0.1); display: flex; justify-content: space-between; align-items: center; gap: 12px; }

.nf-intl-banner { border-radius: 28px; background: linear-gradient(125deg, #071923 0%, #0e3144 100%); padding: 44px; color: #ffffff; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 28px; }

.nf-spec-card { padding: 20px; display: flex; flex-direction: column; justify-content: space-between; }
.nf-spec-photo { position: relative; height: 210px; border-radius: 14px; overflow: hidden; background: #071923; }
.nf-spec-photo img { width: 100%; height: 100%; object-fit: cover; object-position: top; opacity: 0.86; }
.nf-spec-overlay { position: absolute; inset: 0; background: linear-gradient(to top, #071923 5%, rgba(7,25,35,0.25) 55%, transparent 100%); }
.nf-spec-badge { position: absolute; top: 12px; right: 12px; padding: 4px 10px; border-radius: 999px; background: rgba(255,255,255,0.16); backdrop-filter: blur(8px); color: #fff; font-family: 'JetBrains Mono', monospace; font-size: 0.65rem; font-weight: 700; }
.nf-spec-caption { position: absolute; bottom: 14px; left: 14px; right: 14px; color: #fff; }
.nf-spec-role { font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: #5eead4; }
.nf-spec-caption h4 { margin: 2px 0 0; font-size: 1.25rem; color: #fff; }
.nf-spec-foot { display: flex; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid var(--nf-border); }
.nf-spec-lang { font-family: 'JetBrains Mono', monospace; font-size: 0.7rem; color: var(--nf-muted); }
.nf-spec-link { font-size: 0.8rem; font-weight: 700; color: var(--nf-primary); }

.nf-booking-card { padding: 34px; }
.nf-booking-row { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; }
.nf-field-lbl { display: block; font-family: 'JetBrains Mono', monospace; font-size: 0.68rem; font-weight: 700; text-transform: uppercase; color: var(--nf-muted); margin-bottom: 6px; }
.nf-select { width: 100%; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--nf-border); background: var(--nf-bg); color: var(--nf-text); font-size: 0.9rem; outline: none; }
.nf-radio-pill { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--nf-border); background: var(--nf-bg); font-size: 0.86rem; font-weight: 700; cursor: pointer; }
.nf-radio-pill input { accent-color: var(--nf-primary); width: 16px; height: 16px; }
.nf-booking-success { text-align: center; padding: 24px 12px; }

body.nf-preset-clinical_light {
  --nf-font-display: 'Cormorant Garamond', Georgia, serif;
  --nf-font-body: 'Plus Jakarta Sans', sans-serif;
  --nf-radius: 22px;
}
body.nf-preset-clinical_light .nf-header { background: rgba(255, 255, 255, 0.86); backdrop-filter: blur(20px); }
body.nf-preset-clinical_light .nf-hero { background: linear-gradient(180deg, #ffffff 0%, #f1f7f9 55%, #f8fafc 100%); }
body.nf-preset-clinical_light .nf-hero h1 { font-weight: 700; font-size: clamp(2.4rem, 4.8vw, 3.8rem); line-height: 1.03; }
body.nf-preset-clinical_light .nf-card { box-shadow: 0 14px 36px rgba(7, 25, 35, 0.06); border-color: rgba(7, 25, 35, 0.08); }
body.nf-preset-clinical_light .nf-btn-primary { background: #071923; color: #ffffff; }
body.nf-preset-clinical_light .nf-btn-primary:hover { background: #0d9488; }

/* 4. KORA ATELIER (Mode & Cosmétique D2C — Luxury Ivory & Crimson Editorial) */
body.nf-preset-luxury_atelier {
  --nf-font-display: 'Cormorant Garamond', Georgia, serif;
  --nf-font-body: 'Outfit', sans-serif;
  --nf-radius: 2px;
}
body.nf-preset-luxury_atelier .nf-hero h1 { font-weight: 700; font-size: clamp(2.4rem, 5vw, 3.8rem); line-height: 1.03; }
body.nf-preset-luxury_atelier .nf-hero-media img { border-radius: 0; border: 8px solid #ffffff; box-shadow: 0 25px 50px rgba(24, 24, 27, 0.14); }
body.nf-preset-luxury_atelier .nf-btn-primary { background: #18181b; color: #ffffff; border-radius: 0; letter-spacing: 0.08em; text-transform: uppercase; font-size: 0.78rem; }
body.nf-preset-luxury_atelier .nf-badge { border-radius: 0; }

/* 5. APEX ACADEMY (Coach & Masterclass — Emerald Noir & Champagne Gold) */
body.nf-preset-emerald_academy {
  --nf-font-display: 'Sora', sans-serif;
  --nf-font-body: 'Inter', sans-serif;
  --nf-radius: 18px;
}
body.nf-preset-emerald_academy .nf-hero { background: radial-gradient(circle at 20% 10%, rgba(16, 185, 129, 0.18), transparent 50%); }
body.nf-preset-emerald_academy .nf-card { border-color: rgba(245, 158, 11, 0.22); }
body.nf-preset-emerald_academy .nf-btn-primary { color: #04100d; }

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

  var progressEl = document.getElementById('nf-scroll-progress');
  if (progressEl) {
    window.addEventListener('scroll', function () {
      var doc = document.documentElement;
      var maxScroll = doc.scrollHeight - doc.clientHeight;
      progressEl.style.width = (maxScroll > 0 ? Math.min(100, (window.scrollY / maxScroll) * 100) : 0) + '%';
    }, { passive: true });
  }

  document.querySelectorAll('[data-nf-case-filters]').forEach(function (bar) {
    var section = bar.closest('section');
    if (!section) return;
    bar.querySelectorAll('.nf-filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-filter') || 'TOUS';
        bar.querySelectorAll('.nf-filter-btn').forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        section.querySelectorAll('.nf-case-card').forEach(function (card) {
          var cardCat = card.getAttribute('data-category') || '';
          card.style.display = (cat === 'TOUS' || cat === 'all' || cardCat === cat) ? 'flex' : 'none';
        });
      });
    });
  });

  document.querySelectorAll('[data-nf-sim]').forEach(function (sim) {
    var curr = sim.getAttribute('data-currency') || '$';
    var priceEl = sim.querySelector('[data-nf-sim-price]');
    var weeksEl = sim.querySelector('[data-nf-sim-weeks]');
    function recalc() {
      var total = 0;
      var weeks = 0;
      sim.querySelectorAll('.nf-sim-check').forEach(function (chk) {
        if (chk.checked) {
          total += parseInt(chk.getAttribute('data-price') || '0', 10);
          weeks += parseInt(chk.getAttribute('data-weeks') || '0', 10);
        }
      });
      if (total === 0) { total = 10000; weeks = 3; }
      if (priceEl) priceEl.textContent = curr + total.toLocaleString('en-US');
      if (weeksEl) weeksEl.textContent = weeks + ' semaines';
    }
    sim.querySelectorAll('.nf-sim-check').forEach(function (chk) {
      chk.addEventListener('change', recalc);
    });
  });

  document.querySelectorAll('[data-nf-booking]').forEach(function (box) {
    var form = box.querySelector('[data-nf-booking-form]');
    var success = box.querySelector('[data-nf-booking-success]');
    var summary = box.querySelector('[data-nf-booking-summary]');
    var waLink = box.querySelector('[data-nf-booking-wa]');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var wa = box.getAttribute('data-wa') || '2250700000000';
      var fee = box.getAttribute('data-fee') || '25 000 FCFA';
      var visit = (form.querySelector('input[name="visit_type"]:checked') || {}).value || 'En Clinique';
      var pay = (form.querySelector('input[name="payment_method"]:checked') || {}).value || 'Mobile Money';
      var spec = (form.querySelector('[name="specialty"]') || {}).value || 'Consultation';
      var date = (form.querySelector('[name="date"]') || {}).value || '';
      var slot = (form.querySelector('[name="slot"]') || {}).value || '';
      var name = (form.querySelector('[name="patient_name"]') || {}).value || '';
      var phone = (form.querySelector('[name="patient_phone"]') || {}).value || '';
      var notes = (form.querySelector('[name="notes"]') || {}).value || '';
      if (summary) {
        summary.textContent = 'Réservation enregistrée pour ' + name + ' (' + visit + ' — ' + spec + ', le ' + date + ' à ' + slot + '). Règlement : ' + pay + ' (' + fee + ').';
      }
      if (waLink) {
        var msg = 'Bonjour, je suis ' + name + ' (' + phone + '). Je souhaite confirmer un rendez-vous (' + visit + ' - ' + spec + ') le ' + date + ' à ' + slot + '. Mode de paiement : ' + pay + ' (' + fee + '). ' + notes;
        waLink.setAttribute('href', 'https://wa.me/' + wa + '?text=' + encodeURIComponent(msg));
      }
      form.setAttribute('hidden', '');
      if (success) success.removeAttribute('hidden');
    });
  });

  document.querySelectorAll('[data-nf-gastro-menu]').forEach(function (sec) {
    var wa = sec.getAttribute('data-wa') || '2250700000000';
    var curr = sec.getAttribute('data-curr') || 'FCFA';
    var cartBar = sec.querySelector('[data-nf-cart-bar]');
    var countEl = sec.querySelector('[data-nf-cart-count]');
    var totalEl = sec.querySelector('[data-nf-cart-total]');
    var itemsEl = sec.querySelector('[data-nf-cart-items]');
    var waBtn = sec.querySelector('[data-nf-cart-wa]');
    var cart = [];

    sec.querySelectorAll('[data-menu-cat]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-menu-cat') || 'all';
        sec.querySelectorAll('[data-menu-cat]').forEach(function (b) { b.classList.remove('is-active'); });
        btn.classList.add('is-active');
        sec.querySelectorAll('[data-menu-item]').forEach(function (item) {
          var itemCat = item.getAttribute('data-cat') || '';
          item.style.display = (cat === 'all' || itemCat === cat) ? 'flex' : 'none';
        });
      });
    });

    function renderCart() {
      if (!cartBar) return;
      if (cart.length === 0) { cartBar.setAttribute('hidden', ''); return; }
      cartBar.removeAttribute('hidden');
      var total = cart.reduce(function (sum, it) { return sum + (it.price || 0); }, 0);
      if (countEl) countEl.textContent = cart.length + (cart.length > 1 ? ' plats' : ' plat');
      if (totalEl) totalEl.textContent = total.toLocaleString('fr-FR') + ' ' + curr;
      if (itemsEl) itemsEl.textContent = cart.map(function (it) { return it.name; }).join(' • ');
      if (waBtn) {
        var msg = 'Bonjour, je souhaite commander : ' + cart.map(function (it) { return it.name + ' (' + it.price.toLocaleString('fr-FR') + ' ' + curr + ')'; }).join(', ') + '. Total : ' + total.toLocaleString('fr-FR') + ' ' + curr + '. Règlement via Mobile Money.';
        waBtn.setAttribute('href', 'https://wa.me/' + wa + '?text=' + encodeURIComponent(msg));
      }
    }

    sec.querySelectorAll('[data-add-dish]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.getAttribute('data-name') || 'Plat';
        var price = parseInt(btn.getAttribute('data-price') || '0', 10);
        cart.push({ name: name, price: price });
        renderCart();
      });
    });
  });

  var briefModal = document.querySelector('[data-nf-brief-modal]');
  if (briefModal) {
    var briefFormWrap = briefModal.querySelector('[data-nf-brief-form-wrap]');
    var briefSuccess = briefModal.querySelector('[data-nf-brief-success]');
    var briefForm = briefModal.querySelector('[data-nf-brief-form]');
    document.querySelectorAll('[data-nf-open-brief]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        if (briefFormWrap) briefFormWrap.removeAttribute('hidden');
        if (briefSuccess) briefSuccess.setAttribute('hidden', '');
        briefModal.removeAttribute('hidden');
      });
    });
    briefModal.querySelectorAll('[data-nf-brief-close]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        briefModal.setAttribute('hidden', '');
      });
    });
    if (briefForm) {
      briefForm.addEventListener('submit', function (e) {
        e.preventDefault();
        if (briefFormWrap) briefFormWrap.setAttribute('hidden', '');
        if (briefSuccess) briefSuccess.removeAttribute('hidden');
      });
    }
  }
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

  const stepsMap = params.stepsData || (params as any).blocksByPage || {};
  const pagesHtml = pagesToRender
    .map((page, idx) => {
      const blocks = stepsMap[page.id] || [];
      const blocksHtml = blocks.map((b) => renderBlockHtml(b, params, linkMode)).join('\n');
      if (!isMultiPage) return blocksHtml;
      return `<main id="page-${escapeHtml(page.id)}" class="nf-page-view${idx === 0 ? ' is-active' : ''}" data-nf-page="${escapeHtml(page.id)}">
${blocksHtml}
</main>`;
    })
    .join('\n');

  const firstPageId = pagesToRender[0]?.id || 'sales';

  const presetClass = params.designPreset ? ` class="nf-preset-${escapeHtml(params.designPreset)}"` : '';

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title || 'Mon Site Web')}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=DM+Sans:wght@400;500;700&family=Inter:wght@400;600;700;800&family=JetBrains+Mono:wght@400;600;700&family=Outfit:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,700&family=Plus+Jakarta+Sans:wght@400;600;700;800&family=Sora:wght@600;700;800&family=Space+Grotesk:wght@600;700&family=Syne:wght@600;700;800&display=swap" rel="stylesheet" />
  ${renderExportedExtensionsHead(params)}
  <style>
${css}
${SAAS_DESIGN_CSS}
  </style>
</head>
<body${presetClass}>
<div id="nf-scroll-progress"></div>
${extParts.top}
${multipageSwitcherHtml}
${pagesHtml}
${extParts.bottom}
${getInteractiveRuntimeScript(firstPageId)}
<script>
${SAAS_DESIGN_RUNTIME_JS}
${APP_LOGIC_RUNTIME_JS}
</script>
</body>
</html>`;
}

export function generateThemeKitJson(params: ThemeKitExportParams): string {
  const payload = {
    schemaVersion: '2.0',
    generator: 'NaNaSwitch Appsforger & Theme Studio',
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

export interface PublishResult {
  publicUrl: string;
  deploymentId: string;
}

export function buildSpaHostConfigs(): { _redirects: string; _headers: string; 'vercel.json': string } {
  const sec = buildProductionSecurityHeaders();
  return {
    _redirects: '/*  /index.html  200\n',
    _headers: sec._headers,
    'vercel.json': JSON.stringify(
      {
        rewrites: [{ source: '/(.*)', destination: '/index.html' }],
        headers: sec.vercelHeaders,
      },
      null,
      2
    ),
  };
}

export async function publishFunnelBundle(
  bundleOrFiles: string | Record<string, string | { content: string; encoding?: 'base64' | 'utf8' }>,
  subdomain: string,
  deployEndpoint = '/api/deploy'
): Promise<PublishResult> {
  const spaConfigs = buildSpaHostConfigs();
  const baseFiles =
    typeof bundleOrFiles === 'string'
      ? { 'index.html': bundleOrFiles }
      : bundleOrFiles;
  const res = await fetch(deployEndpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      subdomain,
      files: {
        ...baseFiles,
        ...spaConfigs,
      },
    }),
  });
  if (!res.ok) throw new Error(`Échec du déploiement (${res.status})`);
  return res.json();
}


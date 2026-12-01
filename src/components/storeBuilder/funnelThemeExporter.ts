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

function buildInlinePixelStyle(ps?: FunnelPixelStyle): string {
  if (!ps) return '';
  const styles: string[] = [];
  if (ps.backgroundColor) styles.push(`background-color:${ps.backgroundColor}`);
  if (ps.textColor) styles.push(`color:${ps.textColor}`);
  if (ps.paddingTop !== undefined) styles.push(`padding-top:${ps.paddingTop}px`);
  if (ps.paddingBottom !== undefined) styles.push(`padding-bottom:${ps.paddingBottom}px`);
  if (ps.paddingLeft !== undefined) styles.push(`padding-left:${ps.paddingLeft}px`);
  if (ps.paddingRight !== undefined) styles.push(`padding-right:${ps.paddingRight}px`);
  if (ps.borderRadius !== undefined) styles.push(`border-radius:${ps.borderRadius}px`);
  if (ps.borderWidth && ps.borderColor) {
    styles.push(`border:${ps.borderWidth}px solid ${ps.borderColor}`);
  }
  if (ps.fontSize) styles.push(`font-size:${ps.fontSize}px`);
  if (ps.textAlign) styles.push(`text-align:${ps.textAlign}`);
  return styles.join(';');
}

function renderBlockHtml(
  block: ExportableBlock,
  params: ThemeKitExportParams,
  isMultiPage: boolean
): string {
  const d = block.data || {};
  const inlineStyle = buildInlinePixelStyle(block.pixelStyle);
  const styleAttr = inlineStyle ? ` style="${escapeHtml(inlineStyle)}"` : '';
  const primary = params.primaryColor || params.brandColor || '#f59e0b';

  switch (block.type) {
    case 'funnel_header_pro': {
      const links: Array<{ label?: string; url?: string }> = Array.isArray(d.navLinks)
        ? d.navLinks
        : params.pages.map((p) => ({ label: p.name, url: `#page-${p.id}` }));
      const navHtml = links
        .map((lnk) => {
          const href = isMultiPage && lnk.url?.startsWith('#')
            ? lnk.url
            : (lnk.url || '#');
          return `<a href="${escapeHtml(href)}" class="nf-nav-link">${escapeHtml(lnk.label || 'Lien')}</a>`;
        })
        .join('');
      return `
<header class="nf-block nf-header" data-funnel-block-id="${escapeHtml(block.id)}"${styleAttr}>
  <div class="nf-container nf-header-inner">
    <a href="${isMultiPage ? `#page-${escapeHtml(params.pages[0]?.id || 'sales')}` : '#'}" class="nf-brand">
      ${d.logoUrl ? `<img src="${escapeHtml(d.logoUrl)}" alt="${escapeHtml(d.brandName || params.title)}" class="nf-logo" />` : ''}
      <span>${escapeHtml(d.brandName || params.title || 'NaNa Studio')}</span>
    </a>
    <nav class="nf-nav">${navHtml}</nav>
    ${d.ctaText ? `<a href="${escapeHtml(d.ctaUrl || '#offre')}" class="nf-btn nf-btn-primary">${escapeHtml(d.ctaText)}</a>` : ''}
  </div>
</header>`;
    }

    case 'funnel_footer_pro': {
      const cols: Array<{ title?: string; links?: Array<{ label?: string; url?: string }> }> =
        Array.isArray(d.columns) ? d.columns : [];
      const colsHtml = cols
        .map(
          (col) => `
      <div class="nf-footer-col">
        <h4>${escapeHtml(col.title || 'Navigation')}</h4>
        <ul>
          ${(col.links || [])
            .map((l) => `<li><a href="${escapeHtml(l.url || '#')}">${escapeHtml(l.label || '')}</a></li>`)
            .join('')}
        </ul>
      </div>`
        )
        .join('');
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

export function generateStandaloneSiteHtml(
  params: ThemeKitExportParams,
  options?: { singlePageId?: string }
): string {
  const targetPages = options?.singlePageId
    ? params.pages.filter((p) => p.id === options.singlePageId)
    : params.pages;
  const pagesToRender = targetPages.length > 0 ? targetPages : params.pages.slice(0, 1);
  const isMultiPage = pagesToRender.length > 1;
  const css = generateThemeCss(params);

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
      const blocksHtml = blocks.map((b) => renderBlockHtml(b, params, isMultiPage)).join('\n');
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
  <style>
${css}
  </style>
</head>
<body>
${multipageSwitcherHtml}
${pagesHtml}
<script>
(function () {
  function syncPage() {
    var pages = document.querySelectorAll('[data-nf-page]');
    if (!pages.length) return;
    var hash = (window.location.hash || '').replace(/^#page-/, '');
    var activeId = hash || '${escapeHtml(firstPageId)}';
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
})();
</script>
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
    return { pages, stepsData, themeMeta: parsed.themeMeta };
  } catch {
    return null;
  }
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

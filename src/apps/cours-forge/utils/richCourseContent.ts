/**
 * Rendu sécurisé et unifié des blocs riches (H1-H5, HTML, Shortcodes Nanasore v2)
 * Partagé entre Course Builder Pro v2 (CurriculumDndBuilder) et le Campus Privé (VirtualCampusView).
 */

export function escapeHtmlText(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeCourseHtml(dirty: string): string {
  return String(dirty || '')
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript\s*:/gi, '');
}

export function parseTimestampToSeconds(ts: string): number {
  const parts = String(ts || '')
    .trim()
    .split(':')
    .map((n) => parseInt(n, 10))
    .filter((n) => !Number.isNaN(n));
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 1) return parts[0];
  return 0;
}

/**
 * Transforme les shortcodes Nanasore v2 en composants HTML premium compatibles Tailwind / Campus Privé.
 */
export function renderRichCourseHtml(rawHtml: string): string {
  let html = sanitizeCourseHtml(rawHtml);

  // 1. [alerte_or titre="..."]...[/alerte_or]
  html = html.replace(
    /\[alerte_or(?:\s+titre="([^"]*)")?\]([\s\S]*?)\[\/alerte_or\]/gi,
    (_, titre, body) =>
      `<div class="my-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-slate-800 shadow-2xs">
        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-800 mb-1">💡 ${escapeHtmlText(titre || 'À retenir')}</div>
        <div class="text-sm leading-relaxed text-slate-700">${body}</div>
      </div>`
  );

  // 2. [cta_whatsapp tel="..." texte="..."]
  html = html.replace(
    /\[cta_whatsapp(?:\s+tel="([^"]*)")?(?:\s+texte="([^"]*)")?\]/gi,
    (_, tel, texte) => {
      const cleanTel = String(tel || '').replace(/[^0-9]/g, '');
      const href = cleanTel ? `https://wa.me/${cleanTel}` : '#';
      return `<div class="my-3">
        <a href="${href}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs no-underline transition">
          <span>💬</span>
          <span>${escapeHtmlText(texte || 'Contacter le formateur sur WhatsApp')}</span>
        </a>
      </div>`;
    }
  );

  // 3. [telecharger_pdf titre="..." fichier="..."]
  html = html.replace(
    /\[telecharger_pdf(?:\s+titre="([^"]*)")?(?:\s+fichier="([^"]*)")?\]/gi,
    (_, titre, fichier) => {
      const safeFile = escapeHtmlText(fichier || 'ressource.pdf');
      const isUrl = /^https?:\/\//i.test(String(fichier || ''));
      const btn = isUrl
        ? `<a href="${safeFile}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-blue-700 text-white text-xs font-bold no-underline shrink-0">⬇ Télécharger</a>`
        : `<span data-sc-pdf="${safeFile}" class="px-3 py-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-bold shrink-0">📄 ${safeFile}</span>`;
      return `<div class="my-3 flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8F9FA] px-4 py-3">
        <div class="min-w-0">
          <div class="text-xs font-extrabold text-[#0F172A] truncate">📄 ${escapeHtmlText(titre || 'Support PDF')}</div>
          <div class="text-[11px] text-slate-500 truncate">${safeFile}</div>
        </div>
        ${btn}
      </div>`;
    }
  );

  // 4. [video_saut temps="03:20" label="..."]
  html = html.replace(
    /\[video_saut(?:\s+temps="([^"]*)")?(?:\s+label="([^"]*)")?\]/gi,
    (_, temps, label) => {
      const t = escapeHtmlText(temps || '00:00');
      return `<button type="button" data-video-jump="${t}" class="my-1.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1D4ED8] border border-blue-200 text-xs font-bold transition cursor-pointer">
        <span>⏱ ${t}</span>
        <span>${escapeHtmlText(label || 'Aller à ce moment')}</span>
      </button>`;
    }
  );

  // 5. [badge_xp points="50" label="..."]
  html = html.replace(
    /\[badge_xp(?:\s+points="([^"]*)")?(?:\s+label="([^"]*)")?\]/gi,
    (_, points, label) =>
      `<span class="my-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-extrabold">
        <span>🏆 +${escapeHtmlText(points || '50')} XP</span>
        <span>• ${escapeHtmlText(label || 'Objectif validé')}</span>
      </span>`
  );

  // 6. Mise en forme des listes à étoiles (* / ★) et des listes hiérarchiques (1., A., a.)
  html = html.replace(
    /<ul\s+data-list="stars"[^>]*>([\s\S]*?)<\/ul>/gi,
    (_, inner) => {
      const styledItems = inner.replace(
        /<li([^>]*)>/gi,
        '<li$1 class="flex items-start gap-2 my-1"><span class="text-amber-500 font-black shrink-0">★</span><span class="flex-1">'
      ).replace(/<\/li>/gi, '</span></li>');
      return `<ul class="my-2.5 pl-1 space-y-1 list-none">${styledItems}</ul>`;
    }
  );

  return html;
}

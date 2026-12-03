/* ============================================================================
   MODULE DE SÉCURITÉ COMPLÈTE (HTML SANITIZER + SCANNER SAST + CSP PROD)
   ============================================================================ */
export type SecuritySeverity = 'critical' | 'high' | 'medium';

export interface SecurityFinding {
  id: string;
  severity: SecuritySeverity;
  location: string;
  title: string;
  detail: string;
}

export interface SecurityScanReport {
  safe: boolean; // false dès qu'il y a au moins 1 finding 'critical' ou 'high'
  score: number;
  findings: SecurityFinding[];
}

// Liste blanche stricte des paquets externes autorisés dans importmap / TSX
const ALLOWED_IMPORT_PACKAGES = new Set([
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'lucide-react'
]);

const ALLOWED_CDN_HOSTS = [
  'esm.sh',
  'cdn.jsdelivr.net',
  'cdn.tailwindcss.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

/* ----------------------------------------------------------------------------
   1. ASSAINISSEMENT HTML STRICT (DOMPurify + Fallback DOMParser Allowlist)
   ---------------------------------------------------------------------------- */
export function sanitizeHtmlFragment(rawHtml: string): string {
  if (typeof rawHtml !== 'string') return '';

  // Utilise DOMPurify s'il est installé dans votre projet
  const w = typeof window !== 'undefined' ? (window as any) : null;
  if (w?.DOMPurify?.sanitize) {
    return w.DOMPurify.sanitize(rawHtml, {
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'applet', 'base'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onfocus']
    });
  }

  // Fallback natif basé sur DOMParser (sans regex fragile)
  if (typeof DOMParser === 'undefined') return '';
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  const forbiddenTags = ['script', 'iframe', 'object', 'embed', 'applet', 'base', 'meta'];

  forbiddenTags.forEach((tag) => {
    doc.querySelectorAll(tag).forEach((el) => el.remove());
  });

  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (
        name.startsWith('on') ||
        ((name === 'href' || name === 'src' || name === 'action') &&
          (val.startsWith('javascript:') || val.startsWith('data:text/html') || val.startsWith('vbscript:')))
      ) {
        el.removeAttribute(attr.name);
      }
    }
  });

  return doc.body.innerHTML;
}

/* ----------------------------------------------------------------------------
   2. SCANNER DE CODE STATIQUE (JS / TSX / HTML)
   ---------------------------------------------------------------------------- */
const SECURITY_RULES: Array<{
  id: string;
  severity: SecuritySeverity;
  pattern: RegExp;
  title: string;
  detail: string;
}> = [
  {
    id: 'exec_eval',
    severity: 'critical',
    pattern: /\b(eval|Function)\s*\(|window\s*\[\s*['"`]ev/i,
    title: 'Exécution dynamique de code (eval / Function)',
    detail: 'Permet l’injection et l’exécution de code arbitraire.'
  },
  {
    id: 'exec_string_timer',
    severity: 'high',
    pattern: /\b(setTimeout|setInterval)\s*\(\s*['"`]/,
    title: 'Timer avec chaîne exécutable',
    detail: 'Passez une fonction fléchée au lieu d’une chaîne de caractères.'
  },
  {
    id: 'theft_cookie_storage',
    severity: 'critical',
    pattern: /\bdocument\.cookie\b|\b(window\.)?(parent|top)\.localStorage\b/,
    title: 'Tentative d’accès aux cookies ou au stockage parent',
    detail: 'Risque de vol de session ou d’évasion de sandbox.'
  },
  {
    id: 'dom_xss_sink',
    severity: 'high',
    pattern: /\bdocument\.write(ln)?\s*\(|\bdangerouslySetInnerHTML\b/,
    title: 'Sink XSS dangereux (document.write / dangerouslySetInnerHTML)',
    detail: 'Utilisez du JSX standard ou passez par sanitizeHtmlFragment().'
  },
  {
    id: 'obfuscation_hex_b64',
    severity: 'high',
    pattern: /(\\x[0-9a-fA-F]{2}){6,}|(\\u[0-9a-fA-F]{4}){6,}|atob\s*\(\s*['"`][A-Za-z0-9+/=]{60,}/,
    title: 'Code obfusqué ou Base64 suspect détecté',
    detail: 'Les chaînes encodées massives peuvent masquer un script malveillant.'
  },
  {
    id: 'crypto_miner',
    severity: 'critical',
    pattern: /\b(coinhive|cryptonight|minero|stratum\+tcp)\b/i,
    title: 'Signature de mineur crypto détectée',
    detail: 'Utilisation abusive du processeur visiteur interdite.'
  },
  {
    id: 'raw_ip_url',
    severity: 'high',
    pattern: /https?:\/\/\d{1,3}(\.\d{1,3}){3}(:\d+)?/i,
    title: 'Appel réseau vers une adresse IP brute',
    detail: 'Utilisez un nom de domaine HTTPS vérifié plutôt qu’une IP directe.'
  },
  {
    id: 'secret_leak',
    severity: 'critical',
    pattern: /(sk_live_[0-9a-zA-Z]{16,}|ghp_[0-9a-zA-Z]{20,}|AIza[0-9A-Za-z\-_]{30,}|-----BEGIN (RSA |EC )?PRIVATE KEY-----)/,
    title: 'Clé API ou clé privée exposée en clair',
    detail: 'Déplacez immédiatement ce secret côté serveur (/api/proxy).'
  }
];

export function scanCodeSecurity(code: string, location = 'customCode'): SecurityScanReport {
  const findings: SecurityFinding[] = [];
  if (!code || typeof code !== 'string') return { safe: true, score: 100, findings };

  // A. Vérification des règles statiques
  for (const rule of SECURITY_RULES) {
    if (rule.pattern.test(code)) {
      findings.push({
        id: `${rule.id}_${location}`,
        severity: rule.severity,
        location,
        title: rule.title,
        detail: rule.detail
      });
    }
  }

  // B. Vérification des imports ES Modules (liste blanche)
  const importRegex = /import\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = importRegex.exec(code)) !== null) {
    const pkg = match[1];
    const isRelative = pkg.startsWith('./') || pkg.startsWith('../');
    if (!isRelative && !ALLOWED_IMPORT_PACKAGES.has(pkg)) {
      findings.push({
        id: `untrusted_import_${pkg}`,
        severity: 'high',
        location,
        title: `Import externe non autorisé : "${pkg}"`,
        detail: `Seuls les imports relatifs et les paquets approuvés (${Array.from(ALLOWED_IMPORT_PACKAGES).join(', ')}) sont autorisés.`
      });
    }
  }

  // C. Vérification des scripts/liens externes HTTP non sécurisés ou CDN inconnus
  const urlRegex = /https?:\/\/([a-zA-Z0-9.-]+)/g;
  while ((match = urlRegex.exec(code)) !== null) {
    const full = match[0];
    const host = match[1].toLowerCase();
    if (full.startsWith('http://') && !host.startsWith('localhost')) {
      findings.push({
        id: `insecure_http_${host}`,
        severity: 'medium',
        location,
        title: `URL non chiffrée (http://) : ${host}`,
        detail: 'Passez en HTTPS pour éviter l’interception des requêtes.'
      });
    }
  }

  const penalty = findings.reduce(
    (sum, f) => sum + (f.severity === 'critical' ? 35 : f.severity === 'high' ? 20 : 8),
    0
  );
  const hasBlocking = findings.some((f) => f.severity === 'critical' || f.severity === 'high');

  return {
    safe: !hasBlocking,
    score: Math.max(0, 100 - penalty),
    findings
  };
}

/* ----------------------------------------------------------------------------
   3. SCAN COMPLET D'UN TEMPLATE MARKETPLACE OU D'UN PROJET AVANT PUBLICATION
   ---------------------------------------------------------------------------- */
export function scanBuilderProjectSecurity(
  tree: any,
  appState: Record<string, any> = {},
  filesMap: Record<string, string> = {}
): SecurityScanReport {
  const allFindings: SecurityFinding[] = [];

  // 1. Scan de AppState
  const stateScan = scanCodeSecurity(JSON.stringify(appState), 'AppState');
  allFindings.push(...stateScan.findings);

  // 2. Scan de tous les fichiers virtuels (Monaco / GitHub / Local)
  for (const [filePath, content] of Object.entries(filesMap)) {
    const fileScan = scanCodeSecurity(content, filePath);
    allFindings.push(...fileScan.findings);
  }

  // 3. Scan récursif de l'arbre de nœuds (custom_tsx_app, html, workflows)
  function walk(node: any) {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === 'object' && !node.id && !node.type) {
      // Supporte les maps de pages Record<pageId, Block[]>
      Object.values(node).forEach(walk);
      return;
    }
    const codeStr = node.code || node.data?.code;
    if (typeof codeStr === 'string' && codeStr.trim()) {
      allFindings.push(...scanCodeSecurity(codeStr, node.name || node.id || 'Block').findings);
    }
    if (typeof node.htmlContent === 'string') {
      node.htmlContent = sanitizeHtmlFragment(node.htmlContent);
    }
    if (typeof node.data?.htmlContent === 'string') {
      node.data.htmlContent = sanitizeHtmlFragment(node.data.htmlContent);
    }
    if (typeof node.data?.html === 'string') {
      allFindings.push(...scanCodeSecurity(node.data.html, node.name || node.id || 'HTML').findings);
    }
    const actions = [
      ...(node.onClickWorkflow || node.data?.onClickWorkflow || []),
      ...(node.onSubmitWorkflow || node.data?.onSubmitWorkflow || []),
      ...(node.onMountWorkflow || node.data?.onMountWorkflow || [])
    ];
    for (const act of actions) {
      if (act?.type === 'fetchApi') {
        const apiScan = scanCodeSecurity(JSON.stringify(act), `Workflow(${node.name || node.id})`);
        allFindings.push(...apiScan.findings);
      }
    }
    if (Array.isArray(node.children)) node.children.forEach(walk);
    if (Array.isArray(node.data?.children)) node.data.children.forEach(walk);
  }
  walk(tree);

  const penalty = allFindings.reduce(
    (sum, f) => sum + (f.severity === 'critical' ? 35 : f.severity === 'high' ? 20 : 8),
    0
  );
  const hasBlocking = allFindings.some((f) => f.severity === 'critical' || f.severity === 'high');

  return {
    safe: !hasBlocking,
    score: Math.max(0, 100 - penalty),
    findings: allFindings
  };
}

/* ----------------------------------------------------------------------------
   4. EN-TÊTES DE SÉCURITÉ HTTP & CSP POUR LA PUBLICATION 1-CLIC
   ---------------------------------------------------------------------------- */
export function buildProductionSecurityHeaders() {
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' https://${ALLOWED_CDN_HOSTS.join(' https://')}`,
    `style-src 'self' 'unsafe-inline' https://${ALLOWED_CDN_HOSTS.join(' https://')}`,
    `font-src 'self' https://fonts.gstatic.com data:`,
    `img-src 'self' https: data: blob:`,
    `connect-src 'self' https:`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'"
  ].join('; ');

  return {
    // Pour Netlify / Cloudflare Pages (_headers)
    _headers: [
      '/*',
      `  Content-Security-Policy: ${csp}`,
      '  X-Content-Type-Options: nosniff',
      '  Referrer-Policy: strict-origin-when-cross-origin',
      '  Permissions-Policy: camera=(), microphone=(), geolocation=()'
    ].join('\n'),

    // À fusionner dans vercel.json
    vercelHeaders: [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
        ]
      }
    ]
  };
}

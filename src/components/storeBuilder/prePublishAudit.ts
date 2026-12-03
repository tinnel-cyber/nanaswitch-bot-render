// Moteur d'Audit Pré-Publication (Layout + Logique AppState + Routage SPA + Sécurité + SEO)
import { scanBuilderProjectSecurity } from './builderSecurityScanner';

export type AuditSeverity = 'blocker' | 'warning' | 'info';

export interface PublishAuditIssue {
  id: string;
  category: 'layout' | 'workflow' | 'routing' | 'security' | 'seo';
  severity: AuditSeverity;
  nodeId?: string;
  pageId?: string;
  title: string;
  description: string;
  fixLabel?: string;
  onFix?: () => void;
}

export interface PrePublishContext {
  blocksByPage: Record<string, any[]>;
  appState: Record<string, any>;
  declaredRoutes: string[];
  seo: { title?: string; description?: string };
  subdomain: string;
  hasSpaFallback: boolean;
  onInitStateKey?: (path: string, defaultVal: any) => void;
  onEnableSpaFallback?: () => void;
}

const SECRET_PATTERN = /(sk_live_|sk_test_|ghp_[a-zA-Z0-9]{10,}|xoxb-|AIza[0-9A-Za-z_-]{10,}|AKIA[0-9A-Z]{16}|service_role|secret_key|private_key)/i;

function stripTemplateVars(raw: string): string {
  return raw.replace(/\{\{[^}]+\}\}/g, '');
}

function hasPath(obj: any, path: string): boolean {
  if (!obj || !path) return false;
  return (
    String(path)
      .split('.')
      .reduce((acc, k) => (acc != null ? acc[k] : undefined), obj) !== undefined
  );
}

export function runPrePublishAudit(ctx: PrePublishContext): {
  canPublish: boolean;
  score: number;
  issues: PublishAuditIssue[];
} {
  const issues: PublishAuditIssue[] = [];
  let score = 100;

  // A. SÉCURITÉ : Fuite de clés privées dans AppState + Scanner SAST complet (eval, secrets, obfuscation, XSS)
  const serializedState = JSON.stringify(ctx.appState || {});
  if (SECRET_PATTERN.test(serializedState)) {
    score -= 35;
    issues.push({
      id: 'sec_exposed_secret',
      category: 'security',
      severity: 'blocker',
      title: 'Clé secrète détectée dans AppState',
      description:
        'Une clé privée (sk_live_, secret_key, service_role...) ne doit jamais être stockée côté client. Passez par un proxy serveur.',
    });
  }

  const sastReport = scanBuilderProjectSecurity(ctx.blocksByPage || {}, ctx.appState || {});
  sastReport.findings.forEach((f, idx) => {
    const isBlocker = f.severity === 'critical' || f.severity === 'high';
    score -= f.severity === 'critical' ? 35 : f.severity === 'high' ? 20 : 8;
    issues.push({
      id: `sast_${f.id}_${idx}`,
      category: 'security',
      severity: isBlocker ? 'blocker' : 'warning',
      title: `[SAST] ${f.title}`,
      description: `${f.location} — ${f.detail}`,
    });
  });

  // B. PUBLICATION & ROUTAGE SPA
  if (!/^[a-z0-9][a-z0-9-]{1,40}[a-z0-9]$/.test(ctx.subdomain || '')) {
    score -= 20;
    issues.push({
      id: 'pub_bad_subdomain',
      category: 'routing',
      severity: 'blocker',
      title: 'Sous-domaine invalide',
      description: 'Utilisez uniquement des lettres minuscules, chiffres et tirets (min. 3 caractères).',
    });
  }

  const usesDynamicRoutes = ctx.declaredRoutes.some((r) => r.includes(':') || r !== '/');
  if (usesDynamicRoutes && !ctx.hasSpaFallback) {
    score -= 20;
    issues.push({
      id: 'pub_missing_spa_fallback',
      category: 'routing',
      severity: 'blocker',
      title: 'Fallback SPA manquant (_redirects / vercel.json)',
      description:
        'Sans redirection vers index.html, rafraîchir une route (/produit/:id) renverra une erreur 404.',
      fixLabel: 'Activer Fallback SPA',
      onFix: ctx.onEnableSpaFallback,
    });
  }

  // C. SEO DE BASE
  if (!ctx.seo.title?.trim()) {
    score -= 8;
    issues.push({
      id: 'seo_missing_title',
      category: 'seo',
      severity: 'warning',
      title: 'Titre de page (<title>) manquant',
      description: 'Ajoutez un titre pour le référencement et l’onglet du navigateur.',
    });
  }
  if (!ctx.seo.description?.trim()) {
    score -= 5;
    issues.push({
      id: 'seo_missing_desc',
      category: 'seo',
      severity: 'info',
      title: 'Meta description absente',
      description: 'Recommandée pour le partage sur les réseaux sociaux et Google.',
    });
  }

  // D. PARCOURS RÉCURSIF DES BLOCS PAR PAGE
  const seenKeys = new Set<string>();

  function walkBlock(block: any, pageId: string, depth: number) {
    if (!block) return;
    const d = block.data || {};
    const label = d.title || block.name || block.type || block.id;

    // 1. Profondeur excessive
    if (block.type === 'flex_container' && depth >= 5) {
      score -= 10;
      issues.push({
        id: `layout_depth_${block.id}`,
        category: 'layout',
        severity: 'warning',
        nodeId: block.id,
        pageId,
        title: `Imbrication profonde (Niveau ${depth})`,
        description: `"${label}" dépasse 4 niveaux d'imbrication.`,
      });
    }

    // 2. Boucle repeatOn vers un tableau absent
    if (d.repeatOn && !hasPath(ctx.appState, d.repeatOn) && !seenKeys.has(`repeat_${d.repeatOn}`)) {
      seenKeys.add(`repeat_${d.repeatOn}`);
      score -= 15;
      issues.push({
        id: `data_repeat_${block.id}`,
        category: 'workflow',
        severity: 'blocker',
        nodeId: block.id,
        pageId,
        title: `Source repeatOn introuvable : "${d.repeatOn}"`,
        description: `Le conteneur "${label}" boucle sur une variable absente d'AppState.`,
        fixLabel: 'Initialiser []',
        onFix: () => ctx.onInitStateKey?.(d.repeatOn, []),
      });
    }

    // 3. Champs formulaires bindPath sur flexItems
    const flexItems = Array.isArray(d.flexItems) ? d.flexItems : [];
    flexItems.forEach((item: any, idx: number) => {
      if (item?.bindPath && !hasPath(ctx.appState, item.bindPath) && !seenKeys.has(`bind_${item.bindPath}`)) {
        seenKeys.add(`bind_${item.bindPath}`);
        score -= 8;
        issues.push({
          id: `data_bind_${block.id}_${idx}`,
          category: 'workflow',
          severity: 'warning',
          nodeId: block.id,
          pageId,
          title: `Champ non initialisé : "${item.bindPath}"`,
          description: `Ajoutez "${item.bindPath}" dans AppState pour éviter une valeur undefined.`,
          fixLabel: 'Initialiser ""',
          onFix: () => ctx.onInitStateKey?.(item.bindPath, ''),
        });
      }

      if (Array.isArray(item?.children)) {
        item.children.forEach((child: any) => walkBlock(child, pageId, depth + 1));
      }
    });

    // 4. Formulaire sans soumission
    if (d.isForm && (!Array.isArray(d.onSubmitWorkflow) || d.onSubmitWorkflow.length === 0)) {
      score -= 12;
      issues.push({
        id: `wf_dead_form_${block.id}`,
        category: 'workflow',
        severity: 'blocker',
        nodeId: block.id,
        pageId,
        title: `Formulaire sans soumission : "${label}"`,
        description: 'Ajoutez un workflow onSubmitWorkflow (ex: fetchApi POST ou login).',
      });
    }

    // 5. Vérification des actions navigate & fetchApi
    const allActions = [
      ...(Array.isArray(d.onClickWorkflow) ? d.onClickWorkflow : []),
      ...(Array.isArray(d.onSubmitWorkflow) ? d.onSubmitWorkflow : []),
    ];
    for (const act of allActions) {
      if (act.type === 'navigate' && act.to && !String(act.to).includes('{{')) {
        const baseTo = String(act.to).split('?')[0];
        const exists = ctx.declaredRoutes.some((pattern) => {
          const p = pattern.split('/').filter(Boolean);
          const t = baseTo.split('/').filter(Boolean);
          return p.length === t.length && p.every((seg, i) => seg.startsWith(':') || seg === t[i]);
        });
        if (!exists) {
          score -= 12;
          issues.push({
            id: `route_404_${block.id}_${act.to}`,
            category: 'routing',
            severity: 'warning',
            nodeId: block.id,
            pageId,
            title: `Route cible non déclarée : "${act.to}"`,
            description: `L'action navigate sur "${label}" pointe vers une route absente.`,
          });
        }
      }
      if (
        act.type === 'fetchApi' &&
        SECRET_PATTERN.test(stripTemplateVars(JSON.stringify(act.headers || {})))
      ) {
        score -= 30;
        issues.push({
          id: `sec_header_${block.id}`,
          category: 'security',
          severity: 'blocker',
          nodeId: block.id,
          pageId,
          title: 'Secret exposé dans un header fetchApi',
          description: `Remplacez la clé en dur dans "${label}" par {{auth.token}} ou un proxy.`,
        });
      }
    }
  }

  Object.entries(ctx.blocksByPage || {}).forEach(([pageId, blocks]) => {
    if (Array.isArray(blocks)) {
      blocks.forEach((b) => walkBlock(b, pageId, 1));
    }
  });

  const hasBlocker = issues.some((i) => i.severity === 'blocker');
  return {
    canPublish: !hasBlocker,
    score: Math.max(0, score),
    issues,
  };
}

import React from 'react';
import type { PublishAuditIssue } from './prePublishAudit';

export interface PrePublishChecklistProps {
  audit: {
    canPublish: boolean;
    score: number;
    issues: PublishAuditIssue[];
  };
  isPublishing: boolean;
  onFocusNode: (nodeId: string, pageId?: string) => void;
  onPublish: () => void;
  onClose?: () => void;
  customDomain?: string;
  onChangeCustomDomain?: (val: string) => void;
  onBindCustomDomain?: () => void;
  isBindingDomain?: boolean;
  boundDomainMessage?: string | null;
}

export const PrePublishChecklist: React.FC<PrePublishChecklistProps> = ({
  audit,
  isPublishing,
  onFocusNode,
  onPublish,
  onClose,
  customDomain = '',
  onChangeCustomDomain,
  onBindCustomDomain,
  isBindingDomain = false,
  boundDomainMessage,
}) => {
  const blockers = audit.issues.filter((i) => i.severity === 'blocker');

  return (
    <div className="bg-[#111117] border border-white/10 rounded-2xl p-5 space-y-4 text-xs shadow-2xl w-full max-w-lg">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Contrôle Pré-Publication</h3>
          <p className="text-[11px] text-zinc-400">
            {audit.canPublish
              ? 'Prêt pour la mise en production.'
              : `${blockers.length} erreur(s) bloquante(s) à corriger avant publication.`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-2.5 py-1 rounded-full font-mono font-semibold ${
              audit.score >= 85
                ? 'bg-emerald-500/15 text-emerald-300'
                : audit.score >= 60
                ? 'bg-amber-500/15 text-amber-300'
                : 'bg-rose-500/15 text-rose-300'
            }`}
          >
            {audit.score}/100
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-300 text-[11px] cursor-pointer"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {audit.issues.length === 0 ? (
          <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-300">
            Tous les contrôles (Layout, Workflows, Routage SPA, Sécurité, SEO) sont au vert.
          </div>
        ) : (
          audit.issues.map((issue) => (
            <div
              key={issue.id}
              className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${
                issue.severity === 'blocker'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : issue.severity === 'warning'
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-cyan-500/10 border-cyan-500/25 text-cyan-200'
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <button
                  type="button"
                  onClick={() => issue.nodeId && onFocusNode(issue.nodeId, issue.pageId)}
                  className="font-semibold text-left hover:underline cursor-pointer"
                >
                  [{issue.category.toUpperCase()}] {issue.title}
                </button>
                <p className="text-[11px] opacity-80">{issue.description}</p>
              </div>
              {issue.fixLabel && issue.onFix && (
                <button
                  type="button"
                  onClick={issue.onFix}
                  className="shrink-0 px-2 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-[10px] font-semibold cursor-pointer"
                >
                  {issue.fixLabel}
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {onChangeCustomDomain && onBindCustomDomain && (
        <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
          <div className="text-[10.5px] font-semibold text-zinc-300">
            🌐 Domaine personnalisé (optionnel)
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={customDomain}
              onChange={(e) => onChangeCustomDomain(e.target.value)}
              placeholder="ex: app.mon-domaine.com"
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#09090d] border border-white/10 text-white text-[11px] focus:outline-none focus:border-indigo-500"
            />
            <button
              type="button"
              disabled={isBindingDomain || !customDomain.trim()}
              onClick={onBindCustomDomain}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-600/80 hover:bg-cyan-500 disabled:opacity-50 text-white text-[10.5px] font-semibold cursor-pointer"
            >
              {isBindingDomain ? 'Liaison...' : 'Lier'}
            </button>
          </div>
          {boundDomainMessage && (
            <div className="text-[10px] text-emerald-300">{boundDomainMessage}</div>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={!audit.canPublish || isPublishing}
        onClick={onPublish}
        className={`w-full py-2.5 rounded-xl font-semibold text-xs transition ${
          audit.canPublish && !isPublishing
            ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/25 cursor-pointer'
            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
        }`}
      >
        {isPublishing
          ? 'Déploiement en cours...'
          : audit.canPublish
          ? '🚀 Publier en production'
          : 'Corrigez les blocages pour publier'}
      </button>
    </div>
  );
};

import React, { useState, useEffect } from 'react';

export interface CanvasDebugBarProps {
  currentRoute: string;
  routeParams: Record<string, string>;
  isLoading: boolean;
  apiError: string | null;
  authUser: any;
  onNavigate: (path: string) => void;
  onClearError: () => void;
  onPublish?: () => void;
  onOpenWorkbench?: () => void;
  onSyncLocal?: () => void;
  localDirConnected?: boolean;
  onOpenGithubPush?: () => void;
  isPublishing?: boolean;
  publishedUrl?: string | null;
}

export const CanvasDebugBar: React.FC<CanvasDebugBarProps> = ({
  currentRoute,
  routeParams,
  isLoading,
  apiError,
  authUser,
  onNavigate,
  onClearError,
  onPublish,
  onOpenWorkbench,
  onSyncLocal,
  localDirConnected = false,
  onOpenGithubPush,
  isPublishing = false,
  publishedUrl,
}) => {
  const [draftUrl, setDraftUrl] = useState(currentRoute || '/');

  useEffect(() => {
    setDraftUrl(currentRoute || '/');
  }, [currentRoute]);

  return (
    <div className="w-full max-w-full overflow-hidden flex flex-col gap-2 px-2.5 sm:px-3 py-2 bg-[#0e0e14] border-b border-white/10 text-xs">
      {/* Ligne 1 : Barre d'URL simulée + Badges d'état */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onNavigate(draftUrl.startsWith('/') ? draftUrl : `/${draftUrl}`);
          }}
          className="flex items-center gap-1.5 flex-1 min-w-0 w-full sm:w-auto sm:max-w-md"
        >
          <span className="text-zinc-500 font-mono shrink-0 text-[11px]">app://</span>
          <input
            value={draftUrl}
            onChange={(e) => setDraftUrl(e.target.value)}
            placeholder="/produit/42"
            className="flex-1 min-w-0 px-2 py-1 rounded bg-[#181822] border border-white/10 text-zinc-200 font-mono text-[11px] focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="shrink-0 px-2.5 py-1 rounded bg-indigo-600/80 hover:bg-indigo-500 text-white text-[11px] font-medium cursor-pointer"
          >
            Aller
          </button>
        </form>

        <div className="flex items-center gap-1.5 flex-wrap min-w-0 max-w-full">
          {Object.keys(routeParams || {}).length > 0 && (
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px] truncate max-w-[180px]">
              params: {JSON.stringify(routeParams)}
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded font-mono text-[10px] truncate max-w-[160px] ${
              authUser ? 'bg-emerald-500/15 text-emerald-300' : 'bg-zinc-800 text-zinc-400'
            }`}
          >
            {authUser ? `Auth: ${authUser.email || 'Connecté'}` : 'Visiteur'}
          </span>
          {isLoading && (
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] animate-pulse">
              isLoading...
            </span>
          )}
          {apiError && (
            <button
              type="button"
              onClick={onClearError}
              title="Cliquer pour effacer"
              className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 font-mono text-[10px] cursor-pointer truncate max-w-full"
            >
              Erreur: {apiError} ✕
            </button>
          )}
          {publishedUrl && (
            <a
              href={publishedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] hover:underline shrink-0"
            >
              🌐 En ligne
            </a>
          )}
        </div>
      </div>

      {/* Ligne 2 : Boutons d'actions bien rangés (grille 2 cols sur mobile, inline sur tablette/desktop) */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end gap-1.5 w-full">
        {onSyncLocal && (
          <button
            type="button"
            onClick={onSyncLocal}
            className={`px-2.5 py-1.5 sm:py-1 rounded text-white text-[10.5px] font-bold cursor-pointer truncate ${
              localDirConnected
                ? 'bg-cyan-600/80 hover:bg-cyan-500'
                : 'bg-zinc-700 hover:bg-zinc-600'
            }`}
          >
            {localDirConnected ? '📁 Sync Local' : '📁 Dossier local'}
          </button>
        )}
        {onOpenGithubPush && (
          <button
            type="button"
            onClick={onOpenGithubPush}
            className="px-2.5 py-1.5 sm:py-1 rounded bg-slate-800 hover:bg-slate-700 border border-white/10 text-white text-[10.5px] font-bold cursor-pointer truncate"
          >
            🐙 Push GitHub
          </button>
        )}
        {onOpenWorkbench && (
          <button
            type="button"
            onClick={onOpenWorkbench}
            className="px-2.5 py-1.5 sm:py-1 rounded bg-indigo-600/80 hover:bg-indigo-500 text-white text-[10.5px] font-bold cursor-pointer truncate"
          >
            💻 Code &amp; IA
          </button>
        )}
        {onPublish && (
          <button
            type="button"
            disabled={isPublishing}
            onClick={onPublish}
            className="px-2.5 py-1.5 sm:py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[10.5px] font-bold cursor-pointer truncate"
          >
            {isPublishing ? 'Déploiement...' : '🚀 Publier App'}
          </button>
        )}
      </div>
    </div>
  );
};

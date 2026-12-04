import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  GitPullRequest,
  RefreshCw,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import {
  SentinelIncident,
  fetchSentinelIncidents,
  diagnoseSentinelIncident,
  createSentinelPr
} from '../../services/sentinelService';

export const SentinelWatchPanel: React.FC = () => {
  const [incidents, setIncidents] = useState<SentinelIncident[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchSentinelIncidents();
      setIncidents(list);
    } catch (e: any) {
      setErrorMsg(e?.message || 'Impossible de charger les incidents Sentinelle.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const handleDiagnose = async (id: string) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const updated = await diagnoseSentinelIncident(id);
      setIncidents((prev) => prev.map((it) => (it.id === id ? updated : it)));
    } catch (e: any) {
      setErrorMsg(e?.message || 'Erreur lors du diagnostic IA.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePr = async (id: string) => {
    setBusyId(id);
    setErrorMsg(null);
    try {
      const updated = await createSentinelPr(id);
      setIncidents((prev) => prev.map((it) => (it.id === id ? updated : it)));
    } catch (e: any) {
      setErrorMsg(e?.message || 'Erreur lors de la création de la Pull Request GitHub.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 text-slate-100">
      <div className="p-4 rounded-2xl bg-[#071126] border border-blue-900/60 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-base text-white">Sentinelle IA &amp; Correctifs GitHub</h3>
            <p className="text-xs text-slate-400">
              Capture automatique des crashs React/JS, diagnostic IA et ouverture de Pull Request GitHub avec votre validation.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Actualiser
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      {incidents.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#040a18] border border-blue-900/50 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
          <div className="font-bold text-sm text-white">Aucun crash capturé pour le moment</div>
          <p className="text-xs text-slate-400">
            La Sentinelle écoute en continu les erreurs globales et les modules isolés (`ModuleErrorBoundary`).
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {incidents.map((inc) => (
            <div
              key={inc.id}
              className="p-4 rounded-2xl bg-[#040a18] border border-blue-900/60 space-y-3"
            >
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      {inc.source}
                    </span>
                    {inc.moduleName && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-600/20 text-blue-300 border border-blue-500/30">
                        {inc.moduleName}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400 font-mono">
                      {inc.occurrences}x • {new Date(inc.lastSeenAt).toLocaleString('fr-FR')}
                    </span>
                  </div>
                  <div className="font-bold text-sm text-white break-words">{inc.message}</div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === inc.id}
                    onClick={() => handleDiagnose(inc.id)}
                    className="px-3 py-1.5 rounded-xl bg-[#0d1b38] hover:bg-[#13264d] border border-blue-600/50 text-blue-100 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                    {busyId === inc.id ? 'Analyse...' : 'Diagnostiquer IA'}
                  </button>

                  {inc.prUrl ? (
                    <a
                      href={inc.prUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      PR #{inc.prNumber}
                    </a>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === inc.id}
                      onClick={() => handleCreatePr(inc.id)}
                      className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <GitPullRequest className="w-3.5 h-3.5" />
                      Ouvrir PR GitHub
                    </button>
                  )}
                </div>
              </div>

              {inc.diagnosis && (
                <div className="p-3 rounded-xl bg-[#071126] border border-blue-800/50 space-y-2 text-xs">
                  <div className="font-bold text-blue-300">Diagnostic IA :</div>
                  <p className="text-slate-200 leading-relaxed">{inc.diagnosis.summary}</p>
                  {inc.diagnosis.probableFiles.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {inc.diagnosis.probableFiles.map((f) => (
                        <span key={f} className="px-2 py-0.5 rounded bg-[#040a18] font-mono text-[10.5px] text-cyan-300">
                          {f}
                        </span>
                      ))}
                    </div>
                  )}
                  {inc.diagnosis.recommendedPatch && (
                    <pre className="p-2.5 rounded-lg bg-[#02040a] text-[11px] font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap">
                      {inc.diagnosis.recommendedPatch}
                    </pre>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SentinelWatchPanel;

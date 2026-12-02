import React, { useState, useEffect, useCallback } from 'react';
import {
  Flame,
  Trophy,
  Send,
  RefreshCw,
  MousePointerClick,
  Eye,
  Split,
  CheckCircle2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { fetchLiveApiWithFailover } from '../../config/liveStreamConfig';
import { playTapBeep, playValidationBeep } from '../../utils/audio';

export interface AbTrackedLink {
  id: string;
  url: string;
  label: string;
  clicksA: number;
  clicksB: number;
}

export interface AbCampaignRecord {
  id: string;
  name: string;
  createdAt: string;
  winningMetric: 'OPEN' | 'CLICK';
  splitRatio: number;
  subjectA: string;
  subjectB: string;
  sentA: number;
  sentB: number;
  opensA: number;
  opensB: number;
  clicksA: number;
  clicksB: number;
  links: AbTrackedLink[];
}

export interface EmailAbHeatmapPanelProps {
  tenantId?: string;
  subjectA: string;
  htmlA: string;
  recipientsRaw: string;
  senderName: string;
  senderEmail: string;
}

export const EmailAbHeatmapPanel: React.FC<EmailAbHeatmapPanelProps> = ({
  tenantId = 'default',
  subjectA,
  htmlA,
  recipientsRaw,
  senderName,
  senderEmail,
}) => {
  const [subjectB, setSubjectB] = useState<string>(
    subjectA ? `⚡ Dernière chance : ${subjectA}` : '🔥 Offre spéciale réservée à nos membres'
  );
  const [splitRatio, setSplitRatio] = useState<number>(50);
  const [winningMetric, setWinningMetric] = useState<'OPEN' | 'CLICK'>('CLICK');
  const [campaigns, setCampaigns] = useState<AbCampaignRecord[]>([]);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>('');
  const [isLaunching, setIsLaunching] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadCampaigns = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetchLiveApiWithFailover(
        `/api/email/ab-heatmap?tenantId=${encodeURIComponent(tenantId)}`,
        { method: 'GET' },
        { attachAuth: true }
      );
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data?.campaigns) ? data.campaigns : [];
        setCampaigns(list);
        if (list.length > 0 && !selectedCampaignId) {
          setSelectedCampaignId(list[0].id);
        }
      }
    } catch {} finally {
      setIsRefreshing(false);
    }
  }, [tenantId, selectedCampaignId]);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleLaunchAbTest = async () => {
    const emails = recipientsRaw
      .split(/[,;\n]/)
      .map((e) => e.trim())
      .filter((e) => e && e.includes('@'));

    if (emails.length === 0) {
      setFeedback({ ok: false, text: 'Renseignez au moins 1 destinataire (idéalement 2+) en haut de la fenêtre.' });
      return;
    }
    if (!subjectA.trim() || !subjectB.trim()) {
      setFeedback({ ok: false, text: 'Les sujets A et B sont obligatoires.' });
      return;
    }

    setIsLaunching(true);
    setFeedback(null);
    try {
      const res = await fetchLiveApiWithFailover(
        '/api/email/ab-send',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId,
            name: `Test A/B • ${subjectA.slice(0, 35)}`,
            recipients: emails,
            splitRatio,
            winningMetric,
            subjectA: subjectA.trim(),
            htmlA,
            subjectB: subjectB.trim(),
            htmlB: htmlA,
            senderName,
            senderEmail,
          }),
        },
        { attachAuth: true }
      );
      const data = await res.json();
      if (res.ok && data?.success && data.campaign) {
        playValidationBeep();
        setCampaigns((prev) => [data.campaign, ...prev]);
        setSelectedCampaignId(data.campaign.id);
        setFeedback({
          ok: true,
          text: `Test A/B lancé (${data.campaign.sentA} envois A / ${data.campaign.sentB} envois B) avec tracking Heatmap actif !`,
        });
      } else {
        setFeedback({ ok: false, text: data?.error || 'Impossible de lancer le test A/B.' });
      }
    } catch (e: any) {
      setFeedback({ ok: false, text: e?.message || 'Erreur réseau.' });
    } finally {
      setIsLaunching(false);
    }
  };

  const activeCamp = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0] || null;

  const pct = (part: number, total: number) =>
    total > 0 ? `${Math.round((part / total) * 100)}%` : '0%';

  const winnerSide = activeCamp
    ? activeCamp.winningMetric === 'OPEN'
      ? (activeCamp.opensB / Math.max(1, activeCamp.sentB)) > (activeCamp.opensA / Math.max(1, activeCamp.sentA))
        ? 'B'
        : 'A'
      : (activeCamp.clicksB / Math.max(1, activeCamp.sentB)) > (activeCamp.clicksA / Math.max(1, activeCamp.sentA))
        ? 'B'
        : 'A'
    : null;

  const totalHeatmapClicks = activeCamp
    ? activeCamp.links.reduce((sum, l) => sum + Number(l.clicksA || 0) + Number(l.clicksB || 0), 0)
    : 0;

  return (
    <div className="space-y-3">
      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            feedback.ok
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* 1. CONFIGURATION DU TEST A/B */}
        <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3">
          <div className="text-xs font-black uppercase tracking-wider text-purple-300 flex items-center gap-1.5">
            <Split className="w-4 h-4" />
            <span>Configuration Test A/B</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-xl bg-slate-950 border border-blue-500/30">
              <div className="text-[10px] font-black text-blue-300 uppercase mb-1">Variante A (Sujet actuel)</div>
              <div className="text-white font-semibold truncate">{subjectA || 'Sujet A'}</div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950 border border-purple-500/30 space-y-1">
              <label className="block text-[10px] font-black text-purple-300 uppercase">Variante B (Sujet alternatif)</label>
              <input
                type="text"
                value={subjectB}
                onChange={(e) => setSubjectB(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">
                  Répartition ({splitRatio}% A / {100 - splitRatio}% B)
                </label>
                <input
                  type="range"
                  min={20}
                  max={80}
                  step={10}
                  value={splitRatio}
                  onChange={(e) => setSplitRatio(Number(e.target.value))}
                  className="w-full"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Critère gagnant</label>
                <select
                  value={winningMetric}
                  onChange={(e) => setWinningMetric(e.target.value as 'OPEN' | 'CLICK')}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1.5 text-xs text-white"
                >
                  <option value="CLICK">Taux de Clics (Heatmap)</option>
                  <option value="OPEN">Taux d'Ouverture</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLaunchAbTest}
              disabled={isLaunching}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              {isLaunching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{isLaunching ? 'Envoi A/B en cours...' : 'Lancer le Test A/B avec Heatmap'}</span>
            </button>
          </div>
        </div>

        {/* 2. RÉSULTATS A/B & HEATMAP DE CLICS */}
        <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3 max-h-[450px] overflow-y-auto">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-black uppercase tracking-wider text-orange-300 flex items-center gap-1.5">
              <Flame className="w-4 h-4" />
              <span>Résultats A/B &amp; Heatmap des Clics</span>
            </div>
            <div className="flex items-center gap-1.5">
              {campaigns.length > 0 && (
                <select
                  value={activeCamp?.id || ''}
                  onChange={(e) => setSelectedCampaignId(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-slate-200 max-w-[180px]"
                >
                  {campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  loadCampaigns();
                }}
                disabled={isRefreshing}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                title="Actualiser les statistiques en direct"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {!activeCamp ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Aucun test A/B lancé pour le moment. Lancez un test à gauche pour mesurer l'ouverture et la Heatmap de clics !
            </div>
          ) : (
            <div className="space-y-3">
              {/* Cartes comparatives A vs B */}
              <div className="grid grid-cols-2 gap-2.5">
                {(['A', 'B'] as const).map((side) => {
                  const isA = side === 'A';
                  const sent = isA ? activeCamp.sentA : activeCamp.sentB;
                  const opens = isA ? activeCamp.opensA : activeCamp.opensB;
                  const clicks = isA ? activeCamp.clicksA : activeCamp.clicksB;
                  const subj = isA ? activeCamp.subjectA : activeCamp.subjectB;
                  const isWinner = winnerSide === side && (opens > 0 || clicks > 0);
                  return (
                    <div
                      key={side}
                      className={`p-3 rounded-xl border ${
                        isWinner
                          ? 'bg-emerald-950/30 border-emerald-500/50'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className={`text-[11px] font-black ${isA ? 'text-blue-300' : 'text-purple-300'}`}>
                          VARIANTE {side} ({sent} envois)
                        </span>
                        {isWinner && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9px] font-black flex items-center gap-0.5">
                            <Trophy className="w-2.5 h-2.5" /> Gagnante
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 truncate mb-2" title={subj}>
                        {subj}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-center">
                        <div className="bg-slate-900/90 rounded-lg p-1.5">
                          <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                            <Eye className="w-3 h-3 text-cyan-400" /> Ouvertures
                          </div>
                          <div className="text-sm font-black text-white">
                            {opens} <span className="text-[10px] text-cyan-300">({pct(opens, sent)})</span>
                          </div>
                        </div>
                        <div className="bg-slate-900/90 rounded-lg p-1.5">
                          <div className="text-[10px] text-slate-400 flex items-center justify-center gap-1">
                            <MousePointerClick className="w-3 h-3 text-orange-400" /> Clics
                          </div>
                          <div className="text-sm font-black text-white">
                            {clicks} <span className="text-[10px] text-orange-300">({pct(clicks, sent)})</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Heatmap Visuelle par Lien / Bouton */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 space-y-2">
                <div className="text-[11px] font-bold text-slate-300 flex items-center justify-between">
                  <span>Zones cliquées (Heatmap des liens)</span>
                  <span className="text-[10px] text-slate-400">{totalHeatmapClicks} clic(s) total</span>
                </div>

                {activeCamp.links.length === 0 ? (
                  <p className="text-[11px] text-slate-500">Aucun lien cliquable détecté dans cet e-mail.</p>
                ) : (
                  <div className="space-y-2">
                    {activeCamp.links.map((link) => {
                      const total = Number(link.clicksA || 0) + Number(link.clicksB || 0);
                      const share = totalHeatmapClicks > 0 ? Math.round((total / totalHeatmapClicks) * 100) : 0;
                      const heatColor =
                        share >= 50
                          ? 'from-orange-500 to-rose-500'
                          : share >= 20
                            ? 'from-amber-400 to-orange-500'
                            : 'from-blue-500 to-cyan-400';
                      return (
                        <div key={link.id} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-200 truncate max-w-[260px]" title={link.url}>
                              [{link.id}] {link.label}
                            </span>
                            <span className="font-mono text-[10px] text-slate-300">
                              {total} clic(s) • <strong>{share}%</strong> (A:{link.clicksA} / B:{link.clicksB})
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${heatColor} transition-all duration-300`}
                              style={{ width: `${Math.max(4, share)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

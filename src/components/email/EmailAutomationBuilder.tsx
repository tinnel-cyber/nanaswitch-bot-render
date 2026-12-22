import React, { useState, useEffect } from 'react';
import {
  Zap,
  Plus,
  Trash2,
  Clock,
  Play,
  Pause,
  Save,
  CheckCircle2,
  Mail,
  Send,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { fetchLiveApiWithFailover } from '../../config/liveStreamConfig';
import { playTapBeep, playValidationBeep } from '../../utils/audio';

export type AutomationTriggerType =
  | 'ABANDONED_CART'
  | 'ORDER_PAID'
  | 'COURSE_ENROLLED'
  | 'DEBT_DUE'
  | 'NEW_LEAD';

export interface AutomationStep {
  id: string;
  delayHours: number;
  subject: string;
  htmlBody: string;
}

export interface EmailAutomationSequence {
  id: string;
  name: string;
  trigger: AutomationTriggerType;
  active: boolean;
  sentCount?: number;
  steps: AutomationStep[];
}

const TRIGGER_LABELS: Record<AutomationTriggerType, string> = {
  ABANDONED_CART: '🛒 Panier Abandonné',
  ORDER_PAID: '✅ Commande Payée (Post-Achat)',
  COURSE_ENROLLED: '🎓 Inscription Formation / Cours',
  DEBT_DUE: '💳 Relance Dette / Solde Mobile Money',
  NEW_LEAD: '✨ Nouveau Prospect / Inscription',
};

const DEFAULT_AUTOMATIONS: EmailAutomationSequence[] = [
  {
    id: 'seq_abandoned_cart',
    name: 'Récupération Panier Abandonné (-10%)',
    trigger: 'ABANDONED_CART',
    active: true,
    sentCount: 0,
    steps: [
      {
        id: 'st_cart_1',
        delayHours: 1,
        subject: '👀 {{first_name}}, votre panier vous attend chez {{store_name}}',
        htmlBody: '<p>Bonjour {{first_name}},</p><p>Vous avez laissé un article de <strong>{{order_total}}</strong> dans votre panier. Finalisez votre commande en 1 clic par Wave ou Orange Money !</p>',
      },
      {
        id: 'st_cart_2',
        delayHours: 24,
        subject: '🎁 -10% offerts avec le code {{promo_code}} (24h restantes)',
        htmlBody: '<p>Bonjour {{first_name}},</p><p>Utilisez le code <strong>{{promo_code}}</strong> aujourd’hui pour économiser immédiatement sur votre panier chez {{store_name}}.</p>',
      },
    ],
  },
  {
    id: 'seq_course_onboarding',
    name: 'Onboarding Élève & Formation VIP',
    trigger: 'COURSE_ENROLLED',
    active: false,
    sentCount: 0,
    steps: [
      {
        id: 'st_course_1',
        delayHours: 0,
        subject: '🎓 Bienvenue dans votre formation {{store_name}} !',
        htmlBody: '<p>Félicitations {{first_name}} !</p><p>Votre accès est activé. Connectez-vous dès maintenant pour suivre le Module 1.</p>',
      },
      {
        id: 'st_course_2',
        delayHours: 48,
        subject: '🚀 Comment avancer 2x plus vite cette semaine ?',
        htmlBody: '<p>Bonjour {{first_name}},</p><p>Avez-vous terminé les premiers exercices ? N’hésitez pas à poser vos questions dans l’espace VIP.</p>',
      },
    ],
  },
  {
    id: 'seq_debt_reminder',
    name: 'Relance Solde & Paiement Mobile Money',
    trigger: 'DEBT_DUE',
    active: false,
    sentCount: 0,
    steps: [
      {
        id: 'st_debt_1',
        delayHours: 24,
        subject: '💳 Rappel courtois : règlement de votre solde ({{order_total}})',
        htmlBody: '<p>Bonjour {{first_name}},</p><p>Voici votre rappel concernant votre solde de <strong>{{order_total}}</strong> chez {{store_name}}. Réglez en toute sécurité par Wave, Orange Money ou MTN.</p>',
      },
    ],
  },
];

export interface EmailAutomationBuilderProps {
  tenantId?: string;
  testRecipientEmail?: string;
}

export const EmailAutomationBuilder: React.FC<EmailAutomationBuilderProps> = ({
  tenantId = 'default',
  testRecipientEmail = '',
}) => {
  const [sequences, setSequences] = useState<EmailAutomationSequence[]>(DEFAULT_AUTOMATIONS);
  const [selectedSeqId, setSelectedSeqId] = useState<string>(DEFAULT_AUTOMATIONS[0].id);
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await fetchLiveApiWithFailover(
          `/api/email/automations?tenantId=${encodeURIComponent(tenantId)}`,
          { method: 'GET' },
          { attachAuth: true }
        );
        if (res.ok) {
          const data = await res.json();
          if (mounted && Array.isArray(data?.automations) && data.automations.length > 0) {
            setSequences(data.automations);
            setSelectedSeqId(data.automations[0].id);
          }
        }
      } catch {}
    })();
    return () => {
      mounted = false;
    };
  }, [tenantId]);

  const selectedSeq = sequences.find((s) => s.id === selectedSeqId) || sequences[0] || null;

  const updateSelectedSeq = (patch: Partial<EmailAutomationSequence>) => {
    if (!selectedSeq) return;
    setSequences((prev) => prev.map((s) => (s.id === selectedSeq.id ? { ...s, ...patch } : s)));
  };

  const handleAddSequence = () => {
    playTapBeep();
    const newSeq: EmailAutomationSequence = {
      id: `seq_${Date.now().toString(36)}`,
      name: 'Nouvelle Séquence Auto',
      trigger: 'NEW_LEAD',
      active: true,
      sentCount: 0,
      steps: [
        {
          id: `st_${Date.now().toString(36)}`,
          delayHours: 0,
          subject: 'Bienvenue chez {{store_name}} !',
          htmlBody: '<p>Bonjour {{first_name}}, merci pour votre confiance !</p>',
        },
      ],
    };
    setSequences((prev) => [newSeq, ...prev]);
    setSelectedSeqId(newSeq.id);
  };

  const handleAddStep = () => {
    if (!selectedSeq) return;
    playTapBeep();
    const lastDelay = selectedSeq.steps[selectedSeq.steps.length - 1]?.delayHours ?? 0;
    const newStep: AutomationStep = {
      id: `st_${Date.now().toString(36)}`,
      delayHours: lastDelay + 24,
      subject: `Relance J+${Math.max(1, Math.round((lastDelay + 24) / 24))} — {{store_name}}`,
      htmlBody: '<p>Bonjour {{first_name}}, profitez de notre offre spéciale dès aujourd’hui !</p>',
    };
    updateSelectedSeq({ steps: [...selectedSeq.steps, newStep] });
  };

  const handleUpdateStep = (stepId: string, patch: Partial<AutomationStep>) => {
    if (!selectedSeq) return;
    updateSelectedSeq({
      steps: selectedSeq.steps.map((st) => (st.id === stepId ? { ...st, ...patch } : st)),
    });
  };

  const handleRemoveStep = (stepId: string) => {
    if (!selectedSeq) return;
    playTapBeep();
    updateSelectedSeq({ steps: selectedSeq.steps.filter((st) => st.id !== stepId) });
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetchLiveApiWithFailover(
        '/api/email/automations',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId, automations: sequences }),
        },
        { attachAuth: true }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        playValidationBeep();
        setStatusMsg({ ok: true, text: 'Séquences enregistrées et activées sur le serveur !' });
      } else {
        setStatusMsg({ ok: false, text: data?.error || 'Erreur lors de la sauvegarde.' });
      }
    } catch (e: any) {
      setStatusMsg({ ok: false, text: e?.message || 'Erreur réseau.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestTrigger = async () => {
    if (!selectedSeq) return;
    const email = testRecipientEmail.trim() || 'contact@nanasore.com';
    setIsTesting(true);
    setStatusMsg(null);
    try {
      await handleSaveAll();
      const res = await fetchLiveApiWithFailover(
        '/api/email/automations/trigger',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tenantId,
            trigger: selectedSeq.trigger,
            recipientEmail: email,
            recipientName: 'Client Test',
          }),
        },
        { attachAuth: true }
      );
      const data = await res.json();
      if (res.ok && data?.success) {
        playValidationBeep();
        setStatusMsg({
          ok: true,
          text: `Déclencheur "${TRIGGER_LABELS[selectedSeq.trigger]}" exécuté (${data.scheduledSteps || 0} étape(s) planifiée(s) pour ${email}).`,
        });
      } else {
        setStatusMsg({ ok: false, text: data?.error || 'Impossible de déclencher le test.' });
      }
    } catch (e: any) {
      setStatusMsg({ ok: false, text: e?.message || 'Erreur réseau.' });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-3">
      {statusMsg && (
        <div
          className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
            statusMsg.ok
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
          }`}
        >
          {statusMsg.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Liste des séquences */}
        <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-2xl p-3 space-y-2 max-h-[450px] overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Séquences Automatiques
            </span>
            <button
              type="button"
              onClick={handleAddSequence}
              className="px-2 py-1 rounded-lg bg-blue-600/25 hover:bg-blue-600/45 text-blue-300 border border-blue-500/40 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Nouvelle</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {sequences.map((seq) => (
              <div
                key={seq.id}
                onClick={() => setSelectedSeqId(seq.id)}
                className={`p-2.5 rounded-xl border cursor-pointer transition ${
                  seq.id === selectedSeq?.id
                    ? 'bg-blue-950/50 border-blue-500/60'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">{seq.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                      seq.active
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {seq.active ? 'Actif' : 'Pause'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1 flex items-center justify-between">
                  <span>{TRIGGER_LABELS[seq.trigger]}</span>
                  <span>{seq.steps.length} étape(s)</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Éditeur du Workflow */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-3 max-h-[450px] overflow-y-auto">
          {selectedSeq && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex-1 min-w-[200px] space-y-1.5">
                  <input
                    type="text"
                    value={selectedSeq.name}
                    onChange={(e) => updateSelectedSeq({ name: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white"
                  />
                  <select
                    value={selectedSeq.trigger}
                    onChange={(e) => updateSelectedSeq({ trigger: e.target.value as AutomationTriggerType })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-[11px] text-blue-300 font-bold"
                  >
                    {Object.entries(TRIGGER_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        Déclencheur : {lbl}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      updateSelectedSeq({ active: !selectedSeq.active });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 border cursor-pointer ${
                      selectedSeq.active
                        ? 'bg-emerald-600/25 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    {selectedSeq.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{selectedSeq.active ? 'Mettre en pause' : 'Activer'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTestTrigger}
                    disabled={isTesting}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Tester</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    disabled={isSaving}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                    <span>Enregistrer</span>
                  </button>
                </div>
              </div>

              {/* Étapes chronologiques */}
              <div className="space-y-2.5">
                {selectedSeq.steps.map((step, idx) => (
                  <div key={step.id} className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
                        <span className="px-2 py-0.5 rounded-full bg-blue-600/25 text-blue-300 text-[10px]">
                          Étape #{idx + 1}
                        </span>
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-[11px] text-slate-400">Délai après déclenchement :</span>
                        <input
                          type="number"
                          min={0}
                          max={720}
                          value={step.delayHours}
                          onChange={(e) => handleUpdateStep(step.id, { delayHours: Number(e.target.value) })}
                          className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-0.5 text-xs text-white text-center"
                        />
                        <span className="text-[11px] text-slate-400">heure(s)</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(step.id)}
                        className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                        title="Supprimer l'étape"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={step.subject}
                      onChange={(e) => handleUpdateStep(step.id, { subject: e.target.value })}
                      placeholder="Objet de l'e-mail"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white font-semibold"
                    />
                    <textarea
                      rows={2}
                      value={step.htmlBody}
                      onChange={(e) => handleUpdateStep(step.id, { htmlBody: e.target.value })}
                      placeholder="Contenu HTML de l'e-mail..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px] text-slate-300 font-mono"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddStep}
                  className="w-full py-2 rounded-xl border border-dashed border-slate-700 hover:border-blue-500/60 text-xs font-bold text-slate-300 hover:text-blue-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>+ Ajouter une étape à la séquence</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Sparkles, Send, X, Zap, ShieldCheck, Loader2 } from 'lucide-react';
import {
  getMarketingQuota,
  consumeMarketingQuota,
  MarketingQuotaInfo
} from '../../services/marketingAiService';
import { StoreSubscription } from '../../types';
import { ExportableBlock, ExportablePage } from './funnelThemeExporter';

export interface CanvasAiGeneratedPayload {
  themeMeta?: {
    title?: string;
    subtitle?: string;
    primaryColor?: string;
    accentColor?: string;
    bgColor?: string;
  };
  pages?: ExportablePage[];
  stepsData?: Record<string, ExportableBlock[]>;
}

interface CanvasAiChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentTitle: string;
  currentPages: ExportablePage[];
  activePageId?: string;
  userId?: string;
  subscription?: StoreSubscription | null;
  onApplyGeneratedSite: (payload: CanvasAiGeneratedPayload) => void;
  onAppendBlocks?: (blocks: ExportableBlock[], targetPageId?: string) => void;
  onNotify?: (msg: string) => void;
}

interface ChatEntry {
  id: string;
  from: 'bot' | 'user';
  text: string;
  applied?: boolean;
  source?: string;
}

const QUICK_PROMPTS = [
  'Explique-moi comment structurer une app web ou SaaS performante',
  'Génère uniquement une section Hero haute conversion pour ma page active',
  'Ajoute une grille de Tarifs claire sur cette page',
  'Comment corriger et optimiser mon layout responsive mobile ?'
];

export const CanvasAiChatDrawer: React.FC<CanvasAiChatDrawerProps> = ({
  isOpen,
  onClose,
  currentTitle,
  currentPages,
  activePageId = 'sales',
  userId,
  subscription = null,
  onApplyGeneratedSite,
  onAppendBlocks,
  onNotify
}) => {
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      from: 'bot',
      text: 'Bonjour ! Je suis **Mentor code**, votre guide et mentor en programmation, architecture web & UI/UX. Posez-moi vos questions de code ou demandez-moi une partie essentielle ciblée pour votre Canvas. (Pour coder un site ou une application complète de A à Z, utilisez l’Agent.)'
    }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [quota, setQuota] = useState<MarketingQuotaInfo>({
    used: 0,
    limit: 5,
    remaining: 5,
    isUnlimited: false
  });

  useEffect(() => {
    if (!isOpen) return;
    getMarketingQuota(userId, subscription)
      .then(setQuota)
      .catch(() => {});
  }, [isOpen, userId, subscription]);

  if (!isOpen) return null;

  const handleSend = async (preset?: string) => {
    const promptText = (preset || input).trim();
    if (!promptText || isLoading) return;

    // Vérification stricte des crédits IA généraux
    const latestQuota = await getMarketingQuota(userId, subscription).catch(() => quota);
    setQuota(latestQuota);
    if (!latestQuota.isUnlimited && latestQuota.remaining <= 0) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          from: 'bot',
          text: `⚠️ Vos crédits IA gratuits (${latestQuota.limit}/${latestQuota.limit}) sont épuisés. Passez au plan Pro ou rechargez vos crédits IA pour continuer.`
        }
      ]);
      if (onNotify) onNotify('⚠️ Crédits IA épuisés. Rechargez ou passez au plan Pro.');
      return;
    }

    const userMsg: ChatEntry = { id: `u-${Date.now()}`, from: 'user', text: promptText };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!preset) setInput('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/ai/canvas-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          currentTitle,
          currentPages,
          activePageId,
          messages: nextHistory.slice(-8).map((m) => ({ from: m.from, text: m.text }))
        })
      });

      const data = await res.json().catch(() => ({}));
      const hasBlocksPayload = data?.action === 'apply_blocks' && Array.isArray(data?.blocks) && data.blocks.length > 0;
      const hasSitePayload = Boolean(data?.stepsData && Array.isArray(data?.pages) && data.pages.length > 0);

      if (res.ok && data?.reply) {
        // Consommer 1 crédit IA général uniquement après réponse réussie
        const updatedQuota = await consumeMarketingQuota(userId, subscription).catch(() => latestQuota);
        setQuota(updatedQuota);

        let applied = false;
        if (hasBlocksPayload && onAppendBlocks) {
          onAppendBlocks(data.blocks, data.targetPageId || activePageId);
          applied = true;
        } else if (hasSitePayload) {
          onApplyGeneratedSite({
            themeMeta: data.themeMeta,
            pages: data.pages,
            stepsData: data.stepsData
          });
          applied = true;
        }

        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            from: 'bot',
            text: data.reply,
            applied,
            source: data.source
          }
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-err-${Date.now()}`,
            from: 'bot',
            text: data?.error || 'Impossible de contacter Mentor code pour le moment. Réessayez dans quelques secondes.'
          }
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-net-${Date.now()}`,
          from: 'bot',
          text: 'Erreur réseau lors de la connexion à Mentor code.'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-[145] w-full max-w-md bg-[#040a18] border-l border-blue-900/60 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="p-4 border-b border-blue-900/50 bg-[#071126] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center text-white shadow-lg shadow-blue-900/40">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-white">Mentor code • Guide & Architecture</h3>
            <div className="flex items-center gap-1.5 text-[10px] text-blue-200/80">
              <Zap className="w-3 h-3 text-blue-400" />
              <span>
                {quota.isUnlimited
                  ? 'Crédits IA : Illimité (Pro)'
                  : `Crédits IA : ${quota.remaining} / ${quota.limit} restants`}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-full hover:bg-blue-900/40 text-blue-200/70 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick prompts */}
      <div className="px-4 py-2.5 border-b border-blue-900/40 bg-[#071126]/60 flex gap-1.5 overflow-x-auto no-scrollbar">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            disabled={isLoading}
            onClick={() => handleSend(qp)}
            className="px-2.5 py-1 rounded-full bg-[#0d1b38] hover:bg-blue-600/25 border border-blue-800/60 hover:border-blue-500 text-[10px] font-bold text-blue-100 whitespace-nowrap shrink-0 cursor-pointer transition"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.from === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap ${
                m.from === 'user'
                  ? 'bg-blue-600 text-white font-bold rounded-br-sm'
                  : 'bg-[#071126] border border-blue-900/60 text-slate-200 rounded-bl-sm'
              }`}
            >
              {m.text}
              {m.applied && (
                <div className="mt-2 pt-1.5 border-t border-blue-900/50 flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Partie essentielle ajoutée au Canvas</span>
                </div>
              )}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-blue-300 font-bold">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Mentor code réfléchit et prépare votre réponse...</span>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 border-t border-blue-900/50 bg-[#071126]/90 flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSend();
          }}
          placeholder="Posez une question de code ou demandez une section..."
          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#040a18] border border-blue-900/60 text-xs text-white focus:outline-none focus:border-blue-500"
        />
        <button
          type="button"
          disabled={isLoading || !input.trim()}
          onClick={() => handleSend()}
          className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-black cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

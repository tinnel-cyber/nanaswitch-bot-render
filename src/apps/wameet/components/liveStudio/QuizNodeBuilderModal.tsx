import React, { useState, useRef } from 'react';
import { Zap, Plus, Check, X, Trash2 } from 'lucide-react';
import { playTapBeep, playValidationBeep } from '../../../../utils/audio';

export interface QuizNodeData {
  id: string;
  kind: 'trigger' | 'quiz' | 'reward';
  title: string;
  x: number;
  y: number;
  question?: string;
  options?: string[];
  correctIndex?: number;
  durationSec?: number;
  rewardText?: string;
}

export interface PublishedLiveQuizPayload {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  durationSec: number;
  rewardText?: string;
  isActive: boolean;
  createdAt: number;
}

interface QuizNodeBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublishQuiz: (quiz: PublishedLiveQuizPayload) => void;
  activeQuiz?: {
    id?: string;
    question?: string;
    options?: string[];
    correctIndex?: number;
    isActive?: boolean;
  } | null;
}

const DEFAULT_TEMPLATES: Record<string, QuizNodeData[]> = {
  formation: [
    {
      id: 'n-trig',
      kind: 'trigger',
      title: 'Déclencheur Direct',
      x: 40,
      y: 120,
    },
    {
      id: 'n-quiz-1',
      kind: 'quiz',
      title: 'Question Quiz #1',
      x: 310,
      y: 100,
      question: 'Quelle étape est prioritaire avant de lancer votre offre ?',
      options: ['Valider le besoin client', 'Acheter un stock massif', 'Attendre 6 mois', 'Copier un concurrent'],
      correctIndex: 0,
      durationSec: 45,
    },
    {
      id: 'n-rew',
      kind: 'reward',
      title: 'Récompense / Certificat',
      x: 610,
      y: 120,
      rewardText: 'Accès au support PDF & bonus de session débloqué !',
    },
  ],
  shopping: [
    {
      id: 'n-trig',
      kind: 'trigger',
      title: 'Déclencheur Offre Flash',
      x: 40,
      y: 120,
    },
    {
      id: 'n-quiz-1',
      kind: 'quiz',
      title: 'Quiz Produit',
      x: 310,
      y: 100,
      question: 'Quel avantage accompagne votre commande pendant ce direct ?',
      options: ['Livraison suivie & paiement sécurisé', 'Aucun suivi', 'Délai inconnu', 'Paiement hors plateforme'],
      correctIndex: 0,
      durationSec: 30,
    },
    {
      id: 'n-rew',
      kind: 'reward',
      title: 'Récompense Acheteur',
      x: 610,
      y: 120,
      rewardText: 'Accès prioritaire sur le lot présenté en direct !',
    },
  ],
};

export const QuizNodeBuilderModal: React.FC<QuizNodeBuilderModalProps> = ({
  isOpen,
  onClose,
  onPublishQuiz,
  activeQuiz,
}) => {
  const [nodes, setNodes] = useState<QuizNodeData[]>(() => {
    if (activeQuiz?.question && Array.isArray(activeQuiz.options) && activeQuiz.options.length >= 2) {
      return [
        DEFAULT_TEMPLATES.formation[0],
        {
          id: activeQuiz.id || 'n-quiz-1',
          kind: 'quiz',
          title: 'Question Active',
          x: 310,
          y: 100,
          question: activeQuiz.question,
          options: activeQuiz.options,
          correctIndex: typeof activeQuiz.correctIndex === 'number' ? activeQuiz.correctIndex : 0,
          durationSec: 45,
        },
        DEFAULT_TEMPLATES.formation[2],
      ];
    }
    return DEFAULT_TEMPLATES.formation;
  });

  const [selectedId, setSelectedId] = useState<string>('n-quiz-1');
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  if (!isOpen) return null;

  const selectedNode = nodes.find((n) => n.id === selectedId) || nodes.find((n) => n.kind === 'quiz') || nodes[0];

  const handleLoadTemplate = (tplKey: string) => {
    playTapBeep();
    const tpl = DEFAULT_TEMPLATES[tplKey] || DEFAULT_TEMPLATES.formation;
    setNodes(tpl.map((n) => ({ ...n, options: n.options ? [...n.options] : undefined })));
    setSelectedId('n-quiz-1');
  };

  const handleAddQuizNode = () => {
    playTapBeep();
    const quizCount = nodes.filter((n) => n.kind === 'quiz').length;
    const newNode: QuizNodeData = {
      id: `n-quiz-${Date.now().toString(36)}`,
      kind: 'quiz',
      title: `Question Quiz #${quizCount + 1}`,
      x: 310,
      y: 100 + quizCount * 145,
      question: 'Nouvelle question interactive...',
      options: ['Réponse A', 'Réponse B', 'Réponse C', 'Réponse D'],
      correctIndex: 0,
      durationSec: 45,
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedId(newNode.id);
  };

  const handleUpdateSelected = (patch: Partial<QuizNodeData>) => {
    if (!selectedNode) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedNode.id ? { ...n, ...patch } : n)));
  };

  const handlePointerDown = (e: React.PointerEvent, node: QuizNodeData) => {
    e.stopPropagation();
    setSelectedId(node.id);
    dragRef.current = {
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const { id, startX, startY, origX, origY } = dragRef.current;
    const nx = Math.max(16, origX + (e.clientX - startX));
    const ny = Math.max(16, origY + (e.clientY - startY));
    setNodes((prev) => prev.map((n) => (n.id === id ? { ...n, x: nx, y: ny } : n)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleActivateOnStage = () => {
    const targetQuiz =
      (selectedNode?.kind === 'quiz' ? selectedNode : null) ||
      nodes.find((n) => n.kind === 'quiz');
    if (!targetQuiz) return;
    const rewardNode = nodes.find((n) => n.kind === 'reward');
    playValidationBeep();
    onPublishQuiz({
      id: targetQuiz.id,
      question: (targetQuiz.question || '').trim() || 'Question en direct',
      options: (targetQuiz.options || ['Oui', 'Non']).filter((o) => o.trim().length > 0),
      correctIndex: targetQuiz.correctIndex ?? 0,
      durationSec: targetQuiz.durationSec ?? 45,
      rewardText: rewardNode?.rewardText,
      isActive: true,
      createdAt: Date.now(),
    });
    onClose();
  };

  const trigNode = nodes.find((n) => n.kind === 'trigger');
  const quizNodes = nodes.filter((n) => n.kind === 'quiz');
  const rewNode = nodes.find((n) => n.kind === 'reward');

  const buildCurve = (ax: number, ay: number, bx: number, by: number) => {
    const dx = Math.max(40, Math.abs(bx - ax) * 0.5);
    return `M ${ax} ${ay} C ${ax + dx} ${ay}, ${bx - dx} ${by}, ${bx} ${by}`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex flex-col" style={{ background: 'var(--nlp-bg-app)', color: 'var(--nlp-text-main)' }}>
      {/* Toolbar */}
      <div
        className="h-14 px-3.5 flex items-center justify-between gap-2 shrink-0"
        style={{ background: 'var(--nlp-bg-surface)', borderBottom: '1px solid var(--nlp-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <div className="nlp-brand-icon" style={{ width: 28, height: 28, fontSize: 13 }}>
            <Zap className="w-3.5 h-3.5" />
          </div>
          <strong className="text-xs sm:text-sm font-extrabold truncate">Constructeur Quiz Nœuds LMS</strong>
          <select
            onChange={(e) => handleLoadTemplate(e.target.value)}
            defaultValue="formation"
            className="nlp-hide-mob rounded-lg px-2.5 py-1 text-xs font-semibold outline-none"
            style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
          >
            <option value="formation">Modèle Formation / Webinaire</option>
            <option value="shopping">Modèle Live Shopping Interactif</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" onClick={handleAddQuizNode} className="nlp-btn nlp-btn-sm nlp-btn-ghost nlp-hide-mob">
            <Plus className="w-3.5 h-3.5" />
            <span>Nœud</span>
          </button>
          <button type="button" onClick={handleActivateOnStage} className="nlp-btn nlp-btn-sm nlp-btn-emerald">
            <Check className="w-3.5 h-3.5" />
            <span>Activer sur Scène</span>
          </button>
          <button type="button" onClick={onClose} className="nlp-btn nlp-btn-sm nlp-btn-ghost" title="Fermer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Canvas + Inspector */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        {/* Canvas */}
        <div className="flex-1 overflow-auto relative nlp-node-canvas nlp-scroll">
          <div className="relative" style={{ width: 960, height: 520 }}>
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              {trigNode &&
                quizNodes.map((qn) => (
                  <path
                    key={`w-t-${qn.id}`}
                    d={buildCurve(trigNode.x + 215, trigNode.y + 42, qn.x, qn.y + 42)}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth={2.5}
                    strokeDasharray="6 6"
                  />
                ))}
              {rewNode &&
                quizNodes.map((qn) => (
                  <path
                    key={`w-r-${qn.id}`}
                    d={buildCurve(qn.x + 215, qn.y + 42, rewNode.x, rewNode.y + 42)}
                    fill="none"
                    stroke="#059669"
                    strokeWidth={2.5}
                    strokeDasharray="6 6"
                  />
                ))}
            </svg>

            {nodes.map((node) => {
              const isSel = selectedNode?.id === node.id;
              const headBg =
                node.kind === 'trigger'
                  ? 'linear-gradient(90deg, #0F296D, #1D4ED8)'
                  : node.kind === 'reward'
                  ? 'linear-gradient(90deg, #065F46, #10B981)'
                  : 'linear-gradient(90deg, #1E3A8A, #C88A2E)';
              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handlePointerDown(e, node)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  style={{
                    position: 'absolute',
                    left: node.x,
                    top: node.y,
                    width: 215,
                    background: 'var(--nlp-node-card)',
                    border: isSel ? '2px solid #C88A2E' : '1.5px solid var(--nlp-border-strong)',
                    borderRadius: 12,
                    boxShadow: 'var(--nlp-shadow-md)',
                    cursor: 'grab',
                    userSelect: 'none',
                    touchAction: 'none',
                  }}
                >
                  <div
                    className="px-2.5 py-1.5 rounded-t-[10px] text-[10.5px] font-extrabold text-white flex items-center justify-between"
                    style={{ background: headBg }}
                  >
                    <span className="truncate">{node.title}</span>
                    <span className="opacity-80 uppercase text-[9px]">{node.kind}</span>
                  </div>
                  <div className="p-2.5 text-[11px] leading-snug">
                    {node.kind === 'trigger' && (
                      <p className="opacity-80">Diffusion en temps réel sur l’écran de tous les spectateurs.</p>
                    )}
                    {node.kind === 'quiz' && (
                      <>
                        <p className="font-bold line-clamp-2">{node.question}</p>
                        <p className="text-[10px] opacity-70 mt-1">
                          {(node.options || []).length} choix • {node.durationSec || 45}s
                        </p>
                      </>
                    )}
                    {node.kind === 'reward' && (
                      <p className="opacity-85 line-clamp-2">{node.rewardText || 'Validation réussie'}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Inspector */}
        <aside
          className="w-full md:w-80 shrink-0 flex flex-col overflow-y-auto nlp-scroll"
          style={{ background: 'var(--nlp-bg-surface)', borderLeft: '1px solid var(--nlp-border)', borderTop: '1px solid var(--nlp-border)' }}
        >
          <div className="px-3.5 py-2.5 flex items-center justify-between" style={{ borderBottom: '1px solid var(--nlp-border)' }}>
            <span className="text-xs font-extrabold">Inspecteur de Nœud</span>
            {selectedNode?.kind === 'quiz' && quizNodes.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setNodes((prev) => prev.filter((n) => n.id !== selectedNode.id));
                  setSelectedId(quizNodes[0]?.id || 'n-trig');
                }}
                className="text-rose-500 hover:text-rose-600 p-1 cursor-pointer"
                title="Supprimer ce nœud"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="p-3.5 space-y-3 text-xs">
            {selectedNode?.kind === 'quiz' ? (
              <>
                <div className="space-y-1">
                  <label className="font-bold opacity-80">Question interactive</label>
                  <textarea
                    rows={2}
                    value={selectedNode.question || ''}
                    onChange={(e) => handleUpdateSelected({ question: e.target.value })}
                    className="w-full rounded-xl px-2.5 py-2 text-xs outline-none"
                    style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="font-bold opacity-80">Options (cochez la bonne réponse)</label>
                  {(selectedNode.options || []).map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name="correct-opt"
                        checked={(selectedNode.correctIndex ?? 0) === idx}
                        onChange={() => handleUpdateSelected({ correctIndex: idx })}
                        className="cursor-pointer"
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => {
                          const next = [...(selectedNode.options || [])];
                          next[idx] = e.target.value;
                          handleUpdateSelected({ options: next });
                        }}
                        className="flex-1 rounded-lg px-2 py-1.5 text-xs outline-none"
                        style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                      />
                    </div>
                  ))}
                </div>

                <div className="space-y-1">
                  <label className="font-bold opacity-80">Durée du chrono (secondes)</label>
                  <input
                    type="number"
                    min={10}
                    max={300}
                    value={selectedNode.durationSec || 45}
                    onChange={(e) => handleUpdateSelected({ durationSec: Math.max(10, Number(e.target.value) || 45) })}
                    className="w-full rounded-xl px-2.5 py-1.5 text-xs outline-none"
                    style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                  />
                </div>
              </>
            ) : selectedNode?.kind === 'reward' ? (
              <div className="space-y-1">
                <label className="font-bold opacity-80">Message de récompense</label>
                <textarea
                  rows={3}
                  value={selectedNode.rewardText || ''}
                  onChange={(e) => handleUpdateSelected({ rewardText: e.target.value })}
                  className="w-full rounded-xl px-2.5 py-2 text-xs outline-none"
                  style={{ background: 'var(--nlp-bg-subtle)', border: '1px solid var(--nlp-border-strong)' }}
                />
              </div>
            ) : (
              <p className="opacity-75 leading-relaxed">
                Cliquez sur un nœud <strong>Quiz</strong> pour éditer la question et ses réponses, puis cliquez sur <strong>« Activer sur Scène »</strong> pour la pousser en direct vers tous les spectateurs.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default QuizNodeBuilderModal;

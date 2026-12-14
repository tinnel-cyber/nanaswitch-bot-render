import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { HelpCircle, Award, Check, AlertTriangle, Edit3, Trash2, GitBranch } from 'lucide-react';
import { CourseNodeData } from '../../../../../../types';

export const InteractiveQuizNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as unknown as CourseNodeData;
  const questionsCount = nodeData.quizQuestions?.length || 4;
  const passingScore = nodeData.quizPassingScore || 70;

  return (
    <div
      className={`min-w-[260px] max-w-[290px] rounded-2xl p-3.5 shadow-sm transition-all duration-200 border text-[#0F172A] bg-white ${
        selected
          ? 'ring-2 ring-amber-400/40 border-amber-400 shadow-md'
          : 'border-[#E2E8F0] hover:border-amber-300'
      }`}
    >
      {/* Target Handle (Entrée) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-amber-500 !border-2 !border-white -top-1.5"
      />

      {/* En-tête du Nœud Quiz */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
            <HelpCircle className="w-3.5 h-3.5" />
          </div>
          <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
            Quiz Adaptatif
          </span>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 text-[9.5px] font-black border border-amber-200">
          <GitBranch className="w-2.5 h-2.5" />
          <span>IRT N1-N5</span>
        </span>
      </div>

      {/* Contenu Principal */}
      <div className="py-2.5 space-y-1.5">
        <h4 className="text-xs font-bold text-[#0F172A] leading-snug line-clamp-2">
          {nodeData.title || 'Évaluation des Connaissances'}
        </h4>

        <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-0.5">
          <span>{questionsCount} questions calibrées</span>
          <span className="font-bold text-amber-700">Seuil : {passingScore}%</span>
        </div>
      </div>

      {/* Actions Inférieures du Nœud */}
      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={() => nodeData.onEditNode && nodeData.onEditNode(id)}
          className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-amber-50 border border-[#E2E8F0] hover:border-amber-200 text-[#0F172A] text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer"
        >
          <Edit3 className="w-3 h-3 text-amber-600" />
          <span>Gérer IRT</span>
        </button>

        {nodeData.onDeleteNode && (
          <button
            type="button"
            onClick={() => nodeData.onDeleteNode && nodeData.onDeleteNode(id)}
            className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
            title="Supprimer le nœud"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* DOUBLE CONNECTEURS CONDITIONNELS EN BAS */}
      <div className="flex items-center justify-between text-[9.5px] font-black px-1 text-slate-500 pt-1 border-t border-[#E2E8F0]">
        {/* Branche Succès (Vert) */}
        <div className="flex items-center gap-1 text-emerald-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Succès (≥{passingScore}%)</span>
        </div>

        {/* Branche Échec / Remédiation (Rose) */}
        <div className="flex items-center gap-1 text-rose-600">
          <span>Échec ({'<'}70%)</span>
          <span className="w-2 h-2 rounded-full bg-rose-500" />
        </div>
      </div>

      {/* Handle Succès (Gauche bas) */}
      <Handle
        id="pass"
        type="source"
        position={Position.Bottom}
        style={{ left: '25%' }}
        className="!w-3 !h-3 !bg-emerald-500 !border-2 !border-white -bottom-1.5"
      />

      {/* Handle Échec (Droite bas) */}
      <Handle
        id="fail"
        type="source"
        position={Position.Bottom}
        style={{ left: '75%' }}
        className="!w-3 !h-3 !bg-rose-500 !border-2 !border-white -bottom-1.5"
      />
    </div>
  );
};

export default InteractiveQuizNode;

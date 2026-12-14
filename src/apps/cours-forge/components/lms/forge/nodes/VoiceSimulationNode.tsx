import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Mic, Bot, Sparkles, Edit3, Trash2, GitBranch, Clock, Award } from 'lucide-react';
import { CourseNodeData, VoiceSimulationScenarioConfig } from '../../../../../../types';

export const VoiceSimulationNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as unknown as CourseNodeData;
  const config = (nodeData as any).voiceSimulationConfig as VoiceSimulationScenarioConfig | undefined;
  const title = config?.title || (nodeData as any).title || 'Simulation Vocale IA NaNa';
  const persona = config?.persona || 'Client mécontent exigeant un remboursement';
  const maxDuration = config?.maxDurationSeconds ? Math.round(config.maxDurationSeconds / 60) : 3;
  const passingScore = config?.passingScore || 70;

  return (
    <div
      className={`min-w-[270px] max-w-[300px] rounded-2xl p-3.5 shadow-sm transition-all duration-200 border text-[#0F172A] bg-white ${
        selected
          ? 'ring-2 ring-[#1D4ED8]/30 border-[#1D4ED8] shadow-md'
          : 'border-[#E2E8F0] hover:border-blue-300'
      }`}
    >
      {/* Target Handle (Entrée) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-[#1D4ED8] !border-2 !border-white -top-1.5"
      />

      {/* En-tête du Nœud Simulation */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center border border-sky-200">
            <Mic className="w-3.5 h-3.5" />
          </div>
          <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
            Arène Vocale IA
          </span>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[9.5px] font-black border border-blue-200">
          <Bot className="w-2.5 h-2.5" />
          <span>Gemini 3.8</span>
        </span>
      </div>

      {/* Contenu Principal */}
      <div className="py-2.5 space-y-2">
        <h4 className="text-xs font-bold text-[#0F172A] leading-snug line-clamp-2">
          {title}
        </h4>

        <p className="text-[10.5px] text-slate-600 line-clamp-2 bg-[#F8F9FA] p-2 rounded-lg border border-[#E2E8F0]">
          <span className="font-semibold text-[#1D4ED8]">Persona : </span>
          {persona}
        </p>

        <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-0.5">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-400" />
            {maxDuration} min max
          </span>
          <span className="font-bold text-emerald-700 flex items-center gap-1">
            <Award className="w-3 h-3 text-emerald-600" />
            Seuil : {passingScore}%
          </span>
        </div>
      </div>

      {/* Actions Inférieures du Nœud */}
      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between mb-3.5">
        <button
          type="button"
          onClick={() => nodeData.onEditNode && nodeData.onEditNode(id)}
          className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-blue-50 text-[#0F172A] hover:text-[#1D4ED8] text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer border border-[#E2E8F0] hover:border-blue-200"
        >
          <Edit3 className="w-3 h-3 text-[#1D4ED8]" />
          <span>Configurer Scénario</span>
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
          <span>Validé (≥{passingScore}%)</span>
        </div>

        {/* Branche Échec / Remédiation (Rose) */}
        <div className="flex items-center gap-1 text-rose-600">
          <span>Remédiation (&lt;{passingScore}%)</span>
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

      {/* Handle Échec / Remédiation (Droite bas) */}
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

export default VoiceSimulationNode;

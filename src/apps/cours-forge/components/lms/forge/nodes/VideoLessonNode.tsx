import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { Video, Sparkles, Clock, Edit3, Trash2, CheckCircle2, ShieldAlert, Youtube, ShieldCheck } from 'lucide-react';
import { CourseNodeData } from '../../../../../../types';

export const VideoLessonNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as unknown as CourseNodeData;
  const isAiAvatar = nodeData.videoConfig?.mode === 'AI_AVATAR';
  const isYouTube = nodeData.videoConfig?.mode === 'YOUTUBE_EMBED' || !!nodeData.videoConfig?.youtubeUrl;
  const isRemedial = nodeData.isRemedial;
  const hideBranding = nodeData.videoConfig?.hideBranding !== false;

  return (
    <div
      className={`min-w-[240px] max-w-[280px] rounded-2xl p-3.5 shadow-sm transition-all duration-200 border text-[#0F172A] bg-white ${
        selected
          ? 'ring-2 ring-[#1D4ED8]/30 border-[#1D4ED8] shadow-md'
          : isRemedial
            ? 'border-amber-300 bg-amber-50/40'
            : 'border-[#E2E8F0] hover:border-blue-300'
      }`}
    >
      {/* Target Handle (Entrée) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-[#1D4ED8] !border-2 !border-white -top-1.5"
      />

      {/* En-tête du Nœud */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-1.5">
          <div className={`w-7 h-7 rounded-xl flex items-center justify-center border ${
            isRemedial 
              ? 'bg-amber-50 text-amber-600 border-amber-200' 
              : 'bg-blue-50 text-[#1D4ED8] border-blue-200'
          }`}>
            <Video className="w-3.5 h-3.5" />
          </div>
          <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
            {isRemedial ? 'Rattrapage' : 'Leçon Vidéo'}
          </span>
        </div>

        {/* Badge Mode */}
        {isAiAvatar ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[9.5px] font-black border border-rose-200">
            <Sparkles className="w-2.5 h-2.5" />
            <span>Avatar IA</span>
          </span>
        ) : isYouTube ? (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-50 text-red-700 text-[9.5px] font-black border border-red-200">
            <Youtube className="w-2.5 h-2.5" />
            <span>YouTube</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-[#1D4ED8] text-[9.5px] font-bold border border-blue-200">
            <span>MP4 Manuel</span>
          </span>
        )}
      </div>

      {/* Contenu Principal */}
      <div className="py-2.5 space-y-1.5">
        <div className="flex items-center justify-between gap-1">
          <h4 className="text-xs font-bold text-[#0F172A] leading-snug line-clamp-2">
            {nodeData.title || 'Nouvelle Leçon Vidéo'}
          </h4>
        </div>

        {hideBranding && (
          <div className="flex items-center gap-1 text-[9px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 w-fit">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            <span>Branding Masqué</span>
          </div>
        )}

        <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-0.5">
          <span className="flex items-center gap-1">
            <Clock className="w-3 h-3 text-slate-400" />
            <span>{nodeData.durationMinutes || 15} min</span>
          </span>

          {nodeData.videoConfig?.isUploaded ? (
            <span className="text-emerald-600 font-bold flex items-center gap-0.5">
              <CheckCircle2 className="w-3 h-3" />
              <span>Prête</span>
            </span>
          ) : (
            <span className="text-amber-600 font-medium">À configurer</span>
          )}
        </div>
      </div>

      {/* Actions Inférieures du Nœud */}
      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
        <button
          type="button"
          onClick={() => nodeData.onEditNode && nodeData.onEditNode(id)}
          className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-blue-50 border border-[#E2E8F0] hover:border-blue-200 text-[#0F172A] hover:text-[#1D4ED8] text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer"
        >
          <Edit3 className="w-3 h-3 text-[#1D4ED8]" />
          <span>Configurer</span>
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

      {/* Source Handle (Sortie) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-[#1D4ED8] !border-2 !border-white -bottom-1.5"
      />
    </div>
  );
};

export default VideoLessonNode;

import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { FileText, Download, Edit3, Trash2, CheckCircle2 } from 'lucide-react';
import { CourseNodeData } from '../../../../../../types';

export const PdfResourceNode: React.FC<NodeProps> = ({ id, data, selected }) => {
  const nodeData = data as unknown as CourseNodeData;

  return (
    <div
      className={`min-w-[240px] max-w-[280px] rounded-2xl p-3.5 shadow-sm transition-all duration-200 border text-[#0F172A] bg-white ${
        selected
          ? 'ring-2 ring-rose-400/40 border-rose-400 shadow-md'
          : 'border-[#E2E8F0] hover:border-rose-300'
      }`}
    >
      {/* Target Handle (Entrée) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-rose-500 !border-2 !border-white -top-1.5"
      />

      {/* En-tête */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
        <div className="flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">
            Document PDF
          </span>
        </div>

        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[9.5px] font-bold border border-rose-200">
          <span>{nodeData.pdfFileSize || '2.4 MB'}</span>
        </span>
      </div>

      {/* Contenu */}
      <div className="py-2.5 space-y-1.5">
        <h4 className="text-xs font-bold text-[#0F172A] leading-snug line-clamp-2">
          {nodeData.title || 'Support de Cours & Guide Pratique'}
        </h4>

        <p className="text-[10.5px] text-slate-500 truncate">
          {nodeData.pdfFileName || 'Documentation_Officielle.pdf'}
        </p>
      </div>

      {/* Actions */}
      <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between">
        <button
          type="button"
          onClick={() => nodeData.onEditNode && nodeData.onEditNode(id)}
          className="px-2.5 py-1 rounded-lg bg-[#F8F9FA] hover:bg-rose-50 border border-[#E2E8F0] hover:border-rose-200 text-[#0F172A] text-[10.5px] font-bold transition flex items-center gap-1 cursor-pointer"
        >
          <Edit3 className="w-3 h-3 text-rose-600" />
          <span>Fichier</span>
        </button>

        {nodeData.onDeleteNode && (
          <button
            type="button"
            onClick={() => nodeData.onDeleteNode && nodeData.onDeleteNode(id)}
            className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition cursor-pointer"
            title="Supprimer"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Source Handle (Sortie) */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-3 !h-3 !bg-rose-500 !border-2 !border-white -bottom-1.5"
      />
    </div>
  );
};

export default PdfResourceNode;

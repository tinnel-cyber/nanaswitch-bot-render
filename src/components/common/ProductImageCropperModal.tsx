import React, { useState, useRef, useEffect } from 'react';
import { X, Check, RotateCw, ZoomIn, ZoomOut, RefreshCw, Crop } from 'lucide-react';

export type CropAspectOption = {
  id: '1:1' | '4:5' | '16:9' | '4:3';
  label: string;
  ratio: number; // width / height
};

const ASPECT_OPTIONS: CropAspectOption[] = [
  { id: '1:1', label: 'Carré 1:1', ratio: 1 },
  { id: '4:5', label: 'Portrait 4:5', ratio: 4 / 5 },
  { id: '4:3', label: 'Standard 4:3', ratio: 4 / 3 },
  { id: '16:9', label: 'Cinéma 16:9', ratio: 16 / 9 },
];

export interface ProductImageCropperModalProps {
  isOpen: boolean;
  imageSrc: string;
  fileName?: string;
  defaultAspect?: '1:1' | '4:5' | '16:9' | '4:3';
  onCancel: () => void;
  onSkipCrop?: () => void;
  onConfirm: (croppedFile: File) => void;
}

export const ProductImageCropperModal: React.FC<ProductImageCropperModalProps> = ({
  isOpen,
  imageSrc,
  fileName = 'produit.jpg',
  defaultAspect = '1:1',
  onCancel,
  onSkipCrop,
  onConfirm,
}) => {
  const [aspectId, setAspectId] = useState<'1:1' | '4:5' | '16:9' | '4:3'>(defaultAspect);
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [isExporting, setIsExporting] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setRotation(0);
      setOffset({ x: 0, y: 0 });
      setAspectId(defaultAspect);
    }
  }, [isOpen, imageSrc, defaultAspect]);

  if (!isOpen || !imageSrc) return null;

  const activeAspect = ASPECT_OPTIONS.find((a) => a.id === aspectId) || ASPECT_OPTIONS[0];

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset({
      x: dragRef.current.origX + dx,
      y: dragRef.current.origY + dy,
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (dragRef.current.active) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
    }
    dragRef.current.active = false;
  };

  const handleExportCropped = async () => {
    const imgEl = imgRef.current;
    const stageEl = stageRef.current;
    if (!imgEl || !stageEl || !naturalSize.w || !naturalSize.h) return;

    setIsExporting(true);
    try {
      const stageRect = stageEl.getBoundingClientRect();
      const stageW = Math.max(1, stageRect.width);
      const stageH = Math.max(1, stageRect.height);

      // Résolution HD de sortie
      const outW = activeAspect.ratio >= 1 ? 1200 : Math.round(1200 * activeAspect.ratio);
      const outH = Math.round(outW / activeAspect.ratio);

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas indisponible');

      // Fond foncé propre si l'utilisateur dézoome ou décale un bord
      ctx.fillStyle = '#121722';
      ctx.fillRect(0, 0, outW, outH);

      // Calculer l'échelle "cover" de base dans la zone de recadrage
      const isQuarterTurn = Math.abs(rotation) % 180 === 90;
      const effNatW = isQuarterTurn ? naturalSize.h : naturalSize.w;
      const effNatH = isQuarterTurn ? naturalSize.w : naturalSize.h;
      const baseCoverScale = Math.max(stageW / effNatW, stageH / effNatH);
      const displayScale = baseCoverScale * zoom;
      const canvasFactor = outW / stageW;

      ctx.save();
      ctx.translate(outW / 2 + offset.x * canvasFactor, outH / 2 + offset.y * canvasFactor);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(displayScale * canvasFactor, displayScale * canvasFactor);
      ctx.drawImage(imgEl, -naturalSize.w / 2, -naturalSize.h / 2, naturalSize.w, naturalSize.h);
      ctx.restore();

      const blob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
      );
      if (!blob) throw new Error('Impossible de générer l’image recadrée');

      const cleanBaseName = fileName.replace(/\.[^.]+$/, '') || 'produit';
      const croppedFile = new File([blob], `${cleanBaseName}-cropped.jpg`, {
        type: 'image/jpeg',
      });
      onConfirm(croppedFile);
    } catch (err) {
      console.warn('[ProductImageCropperModal] Erreur recadrage:', err);
      if (onSkipCrop) onSkipCrop();
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg bg-[#0F1524] text-white rounded-3xl border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0B0F19]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Crop className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black leading-tight">Recadrer la photo produit</h3>
              <p className="text-[10.5px] text-slate-400">Glissez l&apos;image pour centrer • Zoomez ou tournez</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sélecteur de format */}
        <div className="px-4 pt-3 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {ASPECT_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setAspectId(opt.id);
                setOffset({ x: 0, y: 0 });
              }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition cursor-pointer border ${
                aspectId === opt.id
                  ? 'bg-[#0056D2] text-white border-blue-400 shadow-xs'
                  : 'bg-white/[0.05] text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Zone interactive de recadrage */}
        <div className="p-4 flex items-center justify-center flex-1 min-h-0">
          <div
            ref={stageRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ aspectRatio: String(activeAspect.ratio) }}
            className="relative w-full max-w-[340px] max-h-[340px] bg-[#121722] rounded-2xl overflow-hidden border-2 border-blue-500/80 shadow-xl select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Aperçu recadrage"
              crossOrigin="anonymous"
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
              }}
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="w-full h-full object-cover pointer-events-none select-none"
            />

            {/* Grille des tiers */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/15" />
              ))}
            </div>
          </div>
        </div>

        {/* Contrôles Zoom & Rotation */}
        <div className="px-4 pb-3 space-y-3">
          <div className="flex items-center gap-2.5 bg-white/[0.04] border border-white/10 rounded-2xl px-3 py-2">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Dézoomer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1 accent-[#0056D2] cursor-pointer"
            />
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Zoomer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setRotation((r) => (r + 90) % 360)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Pivoter de 90°"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setRotation(0);
                setOffset({ x: 0, y: 0 });
              }}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 cursor-pointer"
              title="Réinitialiser"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Boutons d'action */}
          <div className="flex items-center justify-between gap-2">
            {onSkipCrop ? (
              <button
                type="button"
                onClick={onSkipCrop}
                disabled={isExporting}
                className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Utiliser telle quelle
              </button>
            ) : (
              <button
                type="button"
                onClick={onCancel}
                className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-300 text-xs font-bold transition cursor-pointer"
              >
                Annuler
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCropped}
              disabled={isExporting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0056D2] hover:bg-blue-600 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 shadow-lg shadow-blue-600/30 transition cursor-pointer disabled:opacity-60"
            >
              <Check className="w-4 h-4" />
              <span>{isExporting ? 'Recadrage en cours...' : 'Valider le recadrage'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProductImageCropperModal;

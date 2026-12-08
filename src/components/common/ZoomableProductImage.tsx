import React, { useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';

interface ZoomableProductImageProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  zoomScale?: number;
}

/**
 * Image produit avec zoom loupe automatique à la souris (survol) et au toucher du doigt (glisser),
 * permettant d'inspecter facilement tous les recoins de l'image sur mobile comme sur ordinateur.
 */
export const ZoomableProductImage: React.FC<ZoomableProductImageProps> = ({
  src,
  alt,
  className = 'w-full h-full',
  imgClassName = 'w-full h-full object-cover',
  zoomScale = 2.4
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isTouchHolding, setIsTouchHolding] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const updateOriginFromClientCoords = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    setOrigin({ x, y });
  };

  const handleMouseEnter = (e: React.MouseEvent<HTMLDivElement>) => {
    updateOriginFromClientCoords(e.clientX, e.clientY);
    setIsZoomed(true);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    updateOriginFromClientCoords(e.clientX, e.clientY);
    if (!isZoomed) setIsZoomed(true);
  };

  const handleMouseLeave = () => {
    if (!isTouchHolding) {
      setIsZoomed(false);
      setOrigin({ x: 50, y: 50 });
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    updateOriginFromClientCoords(touch.clientX, touch.clientY);
    setIsTouchHolding(true);
    setIsZoomed(true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    updateOriginFromClientCoords(touch.clientX, touch.clientY);
    if (!isZoomed) setIsZoomed(true);
  };

  const handleTouchEnd = () => {
    setIsTouchHolding(false);
    setIsZoomed(false);
    setOrigin({ x: 50, y: 50 });
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      style={{ touchAction: isZoomed ? 'none' : 'manipulation' }}
      className={`relative overflow-hidden select-none ${isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'} ${className}`}
    >
      <img
        src={src}
        alt={alt}
        draggable={false}
        style={{
          transformOrigin: `${origin.x}% ${origin.y}%`,
          transform: isZoomed ? `scale(${zoomScale})` : 'scale(1)',
          transition: isZoomed ? 'transform 120ms ease-out' : 'transform 220ms ease-out'
        }}
        className={`${imgClassName} will-change-transform`}
      />

      {/* Indicateur discret Zoom */}
      <div
        className={`pointer-events-none absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold backdrop-blur-xs transition-all ${
          isZoomed
            ? 'bg-[#0056D2]/90 text-white shadow-md'
            : 'bg-black/55 text-white/90'
        }`}
      >
        {isZoomed ? <ZoomOut className="w-3 h-3" /> : <ZoomIn className="w-3 h-3" />}
        <span>{isZoomed ? `${zoomScale.toFixed(1)}x` : 'Zoom'}</span>
      </div>
    </div>
  );
};

export default ZoomableProductImage;

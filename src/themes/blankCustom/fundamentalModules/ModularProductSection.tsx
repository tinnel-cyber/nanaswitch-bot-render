import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  ArrowLeft,
  Star,
  Flame,
  ShoppingBag,
  MessageCircle,
  Truck,
  ShieldCheck,
  CheckCircle2,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
  Mic,
  Play,
  Pause,
  CheckCheck
} from 'lucide-react';
import { CustomSectionInstance, SectionChildBlock } from '../../../types';
import { StoreProductItem } from '../../../apps/studio/components/storeBuilder/types';
import { MoodStyleTokens } from '../moodStyles';
import { DEFAULT_PDP_CHILD_BLOCKS } from '../architectModules';
import { resolveProductGalleryImages, resolveActiveVariant } from '../../../utils/productGallery';
import { AdaptiveProductRichText, getSmartShortDescription, getSmartRichDescription } from '../../../components/storeBuilder/AdaptiveProductRichText';
import { formatCFA, playTapBeep, playValidationBeep } from '../../../utils/audio';
import { useStoreCurrency, formatStorePrice } from '../../../utils/currencyEngine';
import { WhatsAppQuickOrderModal, WhatsAppQuickOrderPayload } from '../../../components/common/WhatsAppQuickOrderModal';

interface ModularProductSectionProps {
  section: CustomSectionInstance;
  product: StoreProductItem;
  moodStyle: MoodStyleTokens;
  buttonRadiusClass: string;
  storeId?: string;
  storeName?: string;
  whatsappPhone?: string;
  onBack?: () => void;
  onAddToCart?: (product: StoreProductItem, quantity: number) => void;
  onBuyNow?: (product: StoreProductItem, quantity: number) => void;
  isPublicView?: boolean;
  isAdminPreview?: boolean;
}

export const ModularProductSection: React.FC<ModularProductSectionProps> = ({
  section,
  product,
  moodStyle,
  buttonRadiusClass,
  storeId,
  storeName,
  whatsappPhone,
  onBack,
  onAddToCart,
  onBuyNow,
  isAdminPreview = false
}) => {
  const galleryImages = useMemo(() => resolveProductGalleryImages(product), [product]);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>(product.sizeOptions?.[0] || '');
  const [selectedColor, setSelectedColor] = useState<string>(product.colorSwatches?.[0]?.name || '');
  const [waOrderPayload, setWaOrderPayload] = useState<WhatsAppQuickOrderPayload | null>(null);

  // Audio vendeur style WhatsApp bleuâtre
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isAudioPlaying, setIsAudioPlaying] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(15);
  const [audioAnimTick, setAudioAnimTick] = useState(0);
  const WAVE_BARS = [35, 65, 45, 85, 55, 95, 40, 75, 90, 50, 70, 100, 60, 80, 45, 90, 65, 50, 85, 70, 40, 75, 95, 55];

  useEffect(() => {
    setActiveImageIndex(0);
    setQuantity(1);
    setSelectedVariantId('');
    setSelectedSize(product.sizeOptions?.[0] || '');
    setSelectedColor(product.colorSwatches?.[0]?.name || '');
  }, [product.id]);

  useEffect(() => {
    if (!isAudioPlaying) return;
    const t = setInterval(() => setAudioAnimTick((v) => (v + 1) % 1000), 120);
    return () => clearInterval(t);
  }, [isAudioPlaying]);

  const activeVariant = useMemo(
    () =>
      resolveActiveVariant(product, {
        variantId: selectedVariantId,
        colorName: selectedColor,
        size: selectedSize
      }),
    [product, selectedVariantId, selectedColor, selectedSize]
  );

  const activeCurrency = useStoreCurrency();
  const formatCFA = (val?: number) => formatStorePrice(val, activeCurrency);
  const effectivePrice = activeVariant ? activeVariant.price : product.price;
  const effectiveStock = activeVariant ? activeVariant.stock : product.stock;
  const activeImageUrl =
    (activeVariant?.imageUrl && activeImageIndex === 0)
      ? activeVariant.imageUrl
      : galleryImages[activeImageIndex] || galleryImages[0] || '';

  const blocks: SectionChildBlock[] =
    section.blocks && section.blocks.length > 0 ? section.blocks : DEFAULT_PDP_CHILD_BLOCKS;

  const getVisibilityClass = (vis?: 'all' | 'mobile' | 'desktop') => {
    if (vis === 'mobile') return 'block lg:hidden';
    if (vis === 'desktop') return 'hidden lg:block';
    return 'block';
  };

  const buildOrderProduct = (): StoreProductItem => {
    if (!activeVariant) return product;
    return {
      ...product,
      name: `${product.name} (${activeVariant.label})`,
      price: effectivePrice,
      stock: effectiveStock,
      image: activeVariant.imageUrl || product.image
    };
  };

  const renderChildBlock = (block: SectionChildBlock) => {
    const s = block.settings || {};
    const visClass = getVisibilityClass(block.visibility);

    switch (block.type) {
      case 'pdp_rating':
        return (
          <div key={block.id} className={`${visClass} flex items-center gap-2`}>
            <div className="flex items-center gap-0.5 text-amber-400">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-current" />
              ))}
            </div>
            <span className={`text-xs font-semibold ${moodStyle.textSecondary}`}>
              {product.rating || '4.9'} ({product.reviewCount || 42} avis vérifiés)
            </span>
          </div>
        );

      case 'pdp_title':
        return (
          <h1
            key={block.id}
            className={`${visClass} text-2xl sm:text-3xl font-black tracking-tight ${moodStyle.textPrimary}`}
          >
            {product.name}
          </h1>
        );

      case 'pdp_price':
        return (
          <div key={block.id} className={`${visClass} flex items-baseline gap-3 flex-wrap`}>
            <span className="text-2xl sm:text-3xl font-black text-blue-600">
              {formatCFA(effectivePrice)}
            </span>
            {product.originalPrice && product.originalPrice > effectivePrice && (
              <>
                <span className="text-base text-slate-400 line-through">
                  {formatCFA(product.originalPrice)}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 text-xs font-black">
                  -{Math.round(((product.originalPrice - effectivePrice) / product.originalPrice) * 100)}%
                </span>
              </>
            )}
          </div>
        );

      case 'pdp_short_desc':
        return (
          <p key={block.id} className={`${visClass} text-sm leading-relaxed ${moodStyle.textSecondary}`}>
            {getSmartShortDescription(product, 220)}
          </p>
        );

      case 'pdp_variants':
        return (
          <div key={block.id} className={`${visClass} space-y-3`}>
            {Array.isArray(product.variants) && product.variants.length > 0 && (
              <div className="space-y-1.5">
                <span className={`text-xs font-bold uppercase tracking-wider ${moodStyle.textSecondary}`}>
                  Variante : <strong className={moodStyle.textPrimary}>{activeVariant?.label}</strong>
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const isSel = activeVariant?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={v.stock <= 0}
                        onClick={() => {
                          playTapBeep();
                          setSelectedVariantId(v.id);
                          if (v.imageUrl) {
                            const idx = galleryImages.indexOf(v.imageUrl);
                            if (idx >= 0) setActiveImageIndex(idx);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                          isSel
                            ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                            : v.stock <= 0
                            ? 'border-slate-200 bg-slate-100 text-slate-400 line-through cursor-not-allowed'
                            : 'border-slate-300 bg-white text-slate-800 hover:border-blue-500'
                        }`}
                      >
                        {v.imageUrl && (
                          <img src={v.imageUrl} alt={v.label} className="w-5 h-5 rounded object-cover" />
                        )}
                        <span>{v.label}</span>
                        <span className="opacity-80 text-[10px]">({formatCFA(v.price)})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {Array.isArray(product.colorSwatches) && product.colorSwatches.length > 0 && (
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className={`text-xs font-bold ${moodStyle.textSecondary}`}>Couleur :</span>
                {product.colorSwatches.map((sw, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setSelectedColor(sw.name);
                    }}
                    style={{ backgroundColor: sw.hex }}
                    className={`w-7 h-7 rounded-full border cursor-pointer transition ${
                      selectedColor === sw.name ? 'ring-2 ring-offset-2 ring-blue-600 scale-110' : 'border-slate-300'
                    }`}
                    title={sw.name}
                  />
                ))}
              </div>
            )}

            {Array.isArray(product.sizeOptions) && product.sizeOptions.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-xs font-bold ${moodStyle.textSecondary}`}>Taille :</span>
                {product.sizeOptions.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setSelectedSize(sz);
                    }}
                    className={`px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${
                      selectedSize === sz
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-slate-900'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            )}
          </div>
        );

      case 'pdp_stock_urgency':
        return (
          <div
            key={block.id}
            className={`${visClass} p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-xs font-bold text-amber-800`}
          >
            <Flame className="w-4 h-4 text-rose-500 shrink-0 animate-pulse" />
            <span>
              {effectiveStock > 0
                ? `Plus que ${effectiveStock} unité${effectiveStock > 1 ? 's' : ''} en stock !`
                : 'Rupture de stock momentanée'}
            </span>
          </div>
        );

      case 'pdp_buy_buttons':
        return (
          <div key={block.id} className={`${visClass} space-y-2.5 pt-1`}>
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center border border-slate-300 rounded-xl bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 text-sm font-black text-slate-900">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                  className="p-2.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  playValidationBeep();
                  onBuyNow?.(buildOrderProduct(), quantity);
                }}
                className={`flex-1 min-w-[160px] py-3 px-5 bg-blue-600 hover:bg-blue-700 text-white font-black text-sm ${buttonRadiusClass} shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition cursor-pointer active:scale-98`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{s.ctaLabel || 'Commander Maintenant'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playValidationBeep();
                  onAddToCart?.(buildOrderProduct(), quantity);
                }}
                className={`py-3 px-4 border-2 border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white font-bold text-xs ${buttonRadiusClass} transition cursor-pointer`}
              >
                + Panier
              </button>
            </div>

            {whatsappPhone && (
              <button
                type="button"
                onClick={() => {
                  playValidationBeep();
                  const orderProd = buildOrderProduct();
                  setWaOrderPayload({
                    storeId: storeId || '',
                    storeName: storeName || 'Boutique',
                    vendorWhatsapp: whatsappPhone.replace(/\D/g, ''),
                    productId: orderProd.id,
                    productName: orderProd.name,
                    productPrice: Number(effectivePrice) || 0,
                    productImage: orderProd.image || galleryImages[0],
                    quantity,
                    variantLabel: [selectedColor, selectedSize].filter(Boolean).join(' / ') || undefined,
                    productUrl: typeof window !== 'undefined' ? window.location.href : undefined,
                  });
                }}
                className={`w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs ${buttonRadiusClass} flex items-center justify-center gap-2 transition cursor-pointer`}
              >
                <MessageCircle className="w-4 h-4" />
                <span>Commander par WhatsApp</span>
              </button>
            )}
          </div>
        );

      case 'pdp_vendor_audio': {
        const audioUrl = s.audioUrl || '';
        const audioLabel = s.label || "Écoutez l'audio";
        return (
          <div key={block.id} className={`${visClass} p-3 rounded-2xl bg-gradient-to-r from-sky-50 via-blue-50 to-indigo-50 border border-blue-200`}>
            {audioUrl && (
              <audio
                ref={audioRef}
                src={audioUrl}
                preload="metadata"
                onLoadedMetadata={(e) => {
                  if (Number.isFinite(e.currentTarget.duration)) setAudioDuration(e.currentTarget.duration);
                }}
                onTimeUpdate={(e) => setAudioCurrentTime(e.currentTarget.currentTime || 0)}
                onEnded={() => {
                  setIsAudioPlaying(false);
                  setAudioCurrentTime(0);
                }}
              />
            )}
            <div className="flex items-center gap-2.5 bg-white/95 rounded-xl px-3 py-2 border border-blue-200">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shrink-0">
                <Mic className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (audioUrl && audioRef.current) {
                    if (isAudioPlaying) {
                      audioRef.current.pause();
                      setIsAudioPlaying(false);
                    } else {
                      audioRef.current.play().catch(() => {});
                      setIsAudioPlaying(true);
                    }
                  } else {
                    setIsAudioPlaying((p) => !p);
                  }
                }}
                className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                {isAudioPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="text-[11px] font-bold text-blue-950 truncate">{audioLabel}</div>
                <div className="flex items-center gap-[2px] h-5">
                  {WAVE_BARS.map((h, i) => {
                    const pct = audioDuration > 0 ? audioCurrentTime / audioDuration : 0;
                    const passed = (i + 1) / WAVE_BARS.length <= pct;
                    const boost = isAudioPlaying ? (Math.sin(audioAnimTick * 0.9 + i * 0.7) + 1) * 14 : 0;
                    return (
                      <div
                        key={i}
                        className={`flex-1 rounded-full ${passed ? 'bg-blue-600' : isAudioPlaying ? 'bg-sky-300' : 'bg-blue-200'}`}
                        style={{ height: `${Math.min(100, Math.max(22, h * 0.75 + boost))}%` }}
                      />
                    );
                  })}
                </div>
              </div>
              <CheckCheck className="w-3.5 h-3.5 text-sky-500 shrink-0" />
            </div>
          </div>
        );
      }

      case 'pdp_trust_badges':
        return (
          <div key={block.id} className={`${visClass} grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2`}>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-700">
              <Truck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Livraison Express 24h</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-700">
              <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Mobile Money Sécurisé</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2 text-xs font-bold text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>Qualité Garantie</span>
            </div>
          </div>
        );

      case 'pdp_rich_description':
        return (
          <div key={block.id} className={`${visClass} pt-3 border-t border-slate-200/80`}>
            <AdaptiveProductRichText html={getSmartRichDescription(product)} />
          </div>
        );

      case 'custom_text':
        return (
          <div
            key={block.id}
            className={`${visClass} p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900`}
          >
            {s.text || 'Offre spéciale disponible aujourd\'hui'}
          </div>
        );

      case 'custom_divider':
        return <hr key={block.id} className={`${visClass} border-slate-200/80 my-1`} />;

      default:
        return null;
    }
  };

  return (
    <section className={`py-8 sm:py-12 ${moodStyle.sectionAltBg}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {onBack && (
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              onBack();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-blue-500 text-xs font-bold text-slate-700 hover:text-blue-600 shadow-xs transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour à la boutique</span>
          </button>
        )}

        {isAdminPreview && (
          <div className="px-3.5 py-2 rounded-xl bg-blue-600/10 border border-blue-500/30 text-blue-700 text-xs font-bold flex items-center justify-between">
            <span>🧩 Page Produit Modulaire — Modifiez et réordonnez les sous-blocs dans la barre latérale</span>
            <span className="font-mono text-[10px]">{blocks.filter((b) => b.visible !== false).length} blocs actifs</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Colonne Gauche : Galerie d'images réelles */}
          <div className="lg:col-span-6 space-y-3">
            <div className="relative aspect-square rounded-3xl overflow-hidden bg-white border border-slate-200 shadow-sm flex items-center justify-center">
              {activeImageUrl ? (
                <img
                  src={activeImageUrl}
                  alt={product.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-slate-100 via-sky-50 to-slate-100 flex items-center justify-center text-slate-400 text-xs font-bold">
                  Aucune image
                </div>
              )}

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveImageIndex((p) => (p - 1 + galleryImages.length) % galleryImages.length)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white shadow border border-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveImageIndex((p) => (p + 1) % galleryImages.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 hover:bg-white shadow border border-slate-200 flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {galleryImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer bg-white ${
                      activeImageIndex === idx ? 'border-blue-600' : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img src={img} alt={`Vue ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Colonne Droite : Sous-Blocs Enfants Réorganisables */}
          <div className="lg:col-span-6 space-y-4">
            {blocks.filter((b) => b.visible !== false).map((block) => renderChildBlock(block))}
          </div>
        </div>
      </div>

      <WhatsAppQuickOrderModal
        isOpen={Boolean(waOrderPayload)}
        onClose={() => setWaOrderPayload(null)}
        payload={waOrderPayload}
      />
    </section>
  );
};

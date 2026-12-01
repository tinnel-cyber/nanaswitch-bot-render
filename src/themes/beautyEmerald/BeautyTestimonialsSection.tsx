import React, { useState } from 'react';
import { Star, ChevronLeft, ChevronRight, CheckCircle2, Quote, Video } from 'lucide-react';
import { playTapBeep } from '../../utils/audio';
import { LiveEditable } from '../../components/storeBuilder/LiveEditable';
import { AdminSectionEditTrigger } from '../../components/storeBuilder/AdminSectionEditTrigger';
import {
  BEAUTY_TESTIMONIAL_OLIVIA_IMG,
  BEAUTY_TESTIMONIAL_OLIVIA_AVATAR,
  BEAUTY_TESTIMONIAL_EMMA_IMG,
  BEAUTY_TESTIMONIAL_EMMA_AVATAR,
  BEAUTY_TESTIMONIAL_SOPHIA_IMG,
  BEAUTY_TESTIMONIAL_SOPHIA_AVATAR,
  BEAUTY_FLACON_SERUM_SVG,
  BEAUTY_FLACON_CREAM_SVG,
  BEAUTY_FLACON_PARFUM_SVG
} from './beautyEmeraldAssets';

export interface BeautyTestimonialItem {
  id: string;
  name: string;
  location: string;
  rating: number;
  productName: string;
  productImage: string;
  image: string;
  videoUrl?: string;
  avatar: string;
  quote: string;
  tag: string;
  badgeIcon?: string;
  verified: boolean;
}

export const DEFAULT_BEAUTY_TESTIMONIALS: BeautyTestimonialItem[] = [
  {
    id: 't-olivia',
    name: 'Olivia',
    location: 'Abidjan, Cocody',
    rating: 5,
    productName: 'Sérum Éclat Botanique C+',
    productImage: BEAUTY_FLACON_SERUM_SVG,
    image: BEAUTY_TESTIMONIAL_OLIVIA_IMG,
    videoUrl: '',
    avatar: BEAUTY_TESTIMONIAL_OLIVIA_AVATAR,
    quote: "Ce soin est devenu mon rituel quotidien incontournable. La texture soyeuse pénètre immédiatement sans effet gras et apporte une fraîcheur instantanée. Après trois semaines, mon teint est visiblement unifié, lumineux et reposé.",
    tag: 'Résultat 14 Jours',
    badgeIcon: '✨',
    verified: true
  },
  {
    id: 't-emma',
    name: 'Emma',
    location: 'Dakar, Almadies',
    rating: 5,
    productName: 'Crème Royale Régénérante Nuit',
    productImage: BEAUTY_FLACON_CREAM_SVG,
    image: BEAUTY_TESTIMONIAL_EMMA_IMG,
    videoUrl: '',
    avatar: BEAUTY_TESTIMONIAL_EMMA_AVATAR,
    quote: "Après quelques semaines d'utilisation, j'ai constaté une véritable transformation du grain de ma peau. Elle s'applique avec fluidité, protège l'hydratation toute la journée et laisse un toucher velouté d'une douceur incroyable.",
    tag: 'Teint Repulpé',
    badgeIcon: '💎',
    verified: true
  },
  {
    id: 't-sophia',
    name: 'Sophia',
    location: 'Cotonou, Haie Vive',
    rating: 5,
    productName: 'Extrait Pur - Oud & Rose Précieuse',
    productImage: BEAUTY_FLACON_PARFUM_SVG,
    image: BEAUTY_TESTIMONIAL_SOPHIA_IMG,
    videoUrl: '',
    avatar: BEAUTY_TESTIMONIAL_SOPHIA_AVATAR,
    quote: "Ma peau était sujette aux tiraillements et aux rougeurs dues au climat. Cette formule a rééquilibré ma barrière cutanée tout en douceur sans aucune irritation. La texture est luxueuse et le sillage délicat est d'un raffinement rare.",
    tag: 'Éclat Naturel',
    badgeIcon: '🌿',
    verified: true
  }
];

function resolveEmbedVideo(rawUrl?: string): { type: 'direct' | 'iframe'; src: string } | null {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  // YouTube / YouTube Shorts
  const ytMatch = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch?.[1]) {
    return { type: 'iframe', src: `https://www.youtube.com/embed/${ytMatch[1]}?rel=0&playsinline=1` };
  }

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeoMatch?.[1]) {
    return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeoMatch[1]}` };
  }

  // TikTok
  const ttMatch = url.match(/tiktok\.com\/@[^/]+\/video\/(\d+)/);
  if (ttMatch?.[1]) {
    return { type: 'iframe', src: `https://www.tiktok.com/embed/v2/${ttMatch[1]}` };
  }

  return { type: 'direct', src: url };
}

export interface BeautyTestimonialsSectionProps {
  testimonials?: BeautyTestimonialItem[];
  title?: string;
  subtitle?: string;
  isAdminPreview?: boolean;
  isPublicView?: boolean;
  onSelectCustomizerSection?: (accordionIndex: number) => void;
}

export const BeautyTestimonialsSection: React.FC<BeautyTestimonialsSectionProps> = ({
  testimonials,
  title = "Ce que disent nos clientes",
  subtitle = "Résultats Visibles & Témoignages",
  isAdminPreview = false,
  isPublicView = false,
  onSelectCustomizerSection
}) => {
  const effectiveTestimonials = (testimonials && testimonials.length > 0) ? testimonials : DEFAULT_BEAUTY_TESTIMONIALS;
  const [currentIndex, setCurrentIndex] = useState(0);

  const dispatchTestimonialsUpdate = (nextList: BeautyTestimonialItem[]) => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('nana_update_theme_field', {
          detail: {
            field: 'beautyTestimonials',
            value: nextList
          }
        })
      );
    }
  };

  const handleItemFieldChange = (idx: number, key: keyof BeautyTestimonialItem, val: any) => {
    const nextList = effectiveTestimonials.map((it, i) => (i === idx ? { ...it, [key]: val } : it));
    dispatchTestimonialsUpdate(nextList);
  };

  const handlePrev = () => {
    playTapBeep();
    setCurrentIndex((prev) => (prev === 0 ? effectiveTestimonials.length - 1 : prev - 1));
  };

  const handleNext = () => {
    playTapBeep();
    setCurrentIndex((prev) => (prev === effectiveTestimonials.length - 1 ? 0 : prev + 1));
  };

  return (
    <section className="beauty-testimonials-section relative group max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 w-full">
      <AdminSectionEditTrigger
        label="✏️ Personnaliser Témoignages & Vidéos 9:16"
        targetAccordion={3}
        onSelectSection={onSelectCustomizerSection}
        isPublicView={isPublicView}
        isAdminPreview={isAdminPreview}
        position="top-right"
      />

      {/* En-tête de section avec navigation flèches rondes */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
        <div>
          <LiveEditable
            label="Sous-titre Témoignages"
            field="testimonialsSubtitle"
            value={subtitle}
            targetAccordion={3}
            isAdminPreview={isAdminPreview}
          >
            <span className="font-['Bodoni_Moda'] italic text-[#C59B27] font-semibold text-xl sm:text-2xl block tracking-wide">
              {subtitle}
            </span>
          </LiveEditable>
          <LiveEditable
            label="Titre Témoignages"
            field="testimonialsTitle"
            value={title}
            targetAccordion={3}
            isAdminPreview={isAdminPreview}
          >
            <h2 className="font-['Syne'] font-extrabold text-2xl sm:text-3xl lg:text-4xl text-[#111C18] mt-1 tracking-tight">
              {title}
            </h2>
          </LiveEditable>
        </div>

        {/* Flèches rondes de contrôle en haut à droite en #0F4C3A */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            className="w-11 h-11 rounded-full bg-[#0F4C3A] hover:bg-[#093326] text-white flex items-center justify-center transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer"
            aria-label="Témoignage précédent"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="w-11 h-11 rounded-full bg-[#0F4C3A] hover:bg-[#093326] text-white flex items-center justify-center transition-all shadow-md hover:scale-105 active:scale-95 cursor-pointer"
            aria-label="Témoignage suivant"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Grille / Carrousel de Grandes Cartes 50/50 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* On affiche le témoignage actif et le suivant (ou répétition responsive) */}
        {[0, 1].map((offset) => {
          const itemIndex = (currentIndex + offset) % effectiveTestimonials.length;
          const item = effectiveTestimonials[itemIndex];
          const resolvedVideo = resolveEmbedVideo(item.videoUrl);

          return (
            <div
              key={`${item.id}-${offset}`}
              className="beauty-testimonial-card shadow-sm hover:shadow-md transition-shadow"
            >
              {/* Moitié Gauche : Espace Vidéo 9:16 ou Photo Lifestyle avec Avatar & Prénom */}
              <div className="beauty-testimonial-left relative overflow-hidden bg-[#EFECE6] aspect-[9/16]">
                {resolvedVideo ? (
                  resolvedVideo.type === 'iframe' ? (
                    <iframe
                      src={resolvedVideo.src}
                      title={`Témoignage vidéo ${item.name}`}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      src={resolvedVideo.src}
                      poster={item.image || undefined}
                      controls
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  )
                ) : (
                  <img
                    src={item.image}
                    alt={`Résultat soin ${item.name}`}
                    className="w-full h-full object-cover"
                  />
                )}

                {/* Avatar rond incrusté en haut à gauche (48px x 48px, bordure blanche) */}
                <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
                  <div className="w-12 h-12 rounded-full border-2 border-white overflow-hidden shadow-md bg-white">
                    <img
                      src={item.avatar}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {resolvedVideo && (
                    <span className="px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-bold flex items-center gap-1 backdrop-blur-sm">
                      <Video className="w-3 h-3 text-[#C59B27]" />
                      9:16
                    </span>
                  )}
                </div>

                {/* Badge résultat + Icône personnalisable en haut à droite */}
                <div className="absolute top-4 right-4 z-10">
                  <LiveEditable
                    label={`Badge Témoignage ${itemIndex + 1}`}
                    value={item.tag}
                    targetAccordion={3}
                    isAdminPreview={isAdminPreview}
                    onValueChange={(val) => handleItemFieldChange(itemIndex, 'tag', val)}
                  >
                    <span className="px-2.5 py-1 rounded-full bg-[#111C18]/80 backdrop-blur-sm text-[#C59B27] font-['Outfit'] font-bold text-[11px] uppercase tracking-wider border border-[#C59B27]/40 inline-flex items-center gap-1">
                      {item.badgeIcon && <span>{item.badgeIcon}</span>}
                      <span>{item.tag}</span>
                    </span>
                  </LiveEditable>
                </div>

                {/* Bouton rapide Admin pour coller URL Image / Vidéo 9:16 */}
                {isAdminPreview && !isPublicView && (
                  <div className="absolute top-16 left-4 z-20 flex flex-col gap-1.5">
                    <LiveEditable
                      label={`URL Vidéo 9:16 (${item.name})`}
                      value={item.videoUrl || ''}
                      targetAccordion={3}
                      isAdminPreview={isAdminPreview}
                      onValueChange={(val) => handleItemFieldChange(itemIndex, 'videoUrl', val)}
                    >
                      <span className="px-2 py-1 rounded-lg bg-slate-900/85 text-white text-[10px] font-bold border border-white/25 shadow cursor-pointer">
                        🎬 Vidéo 9:16
                      </span>
                    </LiveEditable>
                    <LiveEditable
                      label={`URL Image (${item.name})`}
                      type="image"
                      value={item.image}
                      targetAccordion={3}
                      isAdminPreview={isAdminPreview}
                      onValueChange={(val) => handleItemFieldChange(itemIndex, 'image', val)}
                    >
                      <span className="px-2 py-1 rounded-lg bg-slate-900/85 text-white text-[10px] font-bold border border-white/25 shadow cursor-pointer">
                        🖼️ Photo
                      </span>
                    </LiveEditable>
                  </div>
                )}

                {/* Prénom en bas à gauche avec dégradé sombre protecteur */}
                <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-12 flex flex-col justify-end pointer-events-auto">
                  <LiveEditable
                    label={`Nom Client (${itemIndex + 1})`}
                    value={item.name}
                    targetAccordion={3}
                    isAdminPreview={isAdminPreview}
                    onValueChange={(val) => handleItemFieldChange(itemIndex, 'name', val)}
                  >
                    <span className="font-['Syne'] font-bold text-white text-lg tracking-wide">
                      {item.name}
                    </span>
                  </LiveEditable>
                  <LiveEditable
                    label={`Ville / Lieu (${itemIndex + 1})`}
                    value={item.location}
                    targetAccordion={3}
                    isAdminPreview={isAdminPreview}
                    onValueChange={(val) => handleItemFieldChange(itemIndex, 'location', val)}
                  >
                    <span className="font-['Outfit'] text-xs text-white/80">
                      {item.location}
                    </span>
                  </LiveEditable>
                </div>
              </div>

              {/* Moitié Droite : Témoignage sur fond doux #F4F7F4 */}
              <div className="beauty-testimonial-right bg-[#F4F7F4] p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  {/* Miniature produit acheté + Étoiles Or Champagne #C59B27 */}
                  <div className="flex items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-200/60">
                    <div className="flex items-center gap-3 min-w-0">
                      <LiveEditable
                        label={`Image Produit (${item.name})`}
                        type="image"
                        value={item.productImage}
                        targetAccordion={3}
                        isAdminPreview={isAdminPreview}
                        onValueChange={(val) => handleItemFieldChange(itemIndex, 'productImage', val)}
                      >
                        <div className="w-[50px] h-[50px] rounded-lg bg-[#EFECE6] p-1.5 flex items-center justify-center shrink-0 border border-[#C59B27]/30 shadow-xs">
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      </LiveEditable>
                      <div className="min-w-0">
                        <span className="font-['Outfit'] text-[11px] text-slate-500 block uppercase tracking-wider font-semibold">
                          Produit Acheté :
                        </span>
                        <LiveEditable
                          label={`Produit Acheté (${item.name})`}
                          value={item.productName}
                          targetAccordion={3}
                          isAdminPreview={isAdminPreview}
                          onValueChange={(val) => handleItemFieldChange(itemIndex, 'productName', val)}
                        >
                          <h4 className="font-['Outfit'] font-bold text-xs sm:text-sm text-[#111C18] line-clamp-1">
                            {item.productName}
                          </h4>
                        </LiveEditable>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {[...Array(item.rating)].map((_, i) => (
                        <Star
                          key={i}
                          className="w-4 h-4 fill-[#C59B27] text-[#C59B27]"
                        />
                      ))}
                    </div>
                  </div>

                  {/* Citation d'avis entre guillemets */}
                  <div className="relative mb-6">
                    <Quote className="w-8 h-8 text-[#0F4C3A]/15 absolute -top-3 -left-2 rotate-180 pointer-events-none" />
                    <LiveEditable
                      label={`Texte Témoignage (${item.name})`}
                      type="textarea"
                      value={item.quote}
                      targetAccordion={3}
                      isAdminPreview={isAdminPreview}
                      onValueChange={(val) => handleItemFieldChange(itemIndex, 'quote', val)}
                    >
                      <p className="font-['Outfit'] text-sm sm:text-[15px] text-[#333333] leading-relaxed italic relative z-10 pl-2">
                        "{item.quote}"
                      </p>
                    </LiveEditable>
                  </div>
                </div>

                {/* Pied de carte avec authenticité */}
                <div className="pt-4 border-t border-slate-200/60 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-1.5 text-[#0F4C3A] font-['Outfit'] font-bold">
                    <CheckCircle2 className="w-4 h-4 text-[#0F4C3A]" />
                    <span>Avis Client Vérifié</span>
                  </div>
                  <span className="font-['Outfit'] text-slate-400 font-medium">
                    {item.name}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Indicateur de pagination doux */}
      <div className="flex items-center justify-center gap-2 mt-8">
        {effectiveTestimonials.map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              playTapBeep();
              setCurrentIndex(idx);
            }}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              currentIndex === idx
                ? 'w-8 bg-[#0F4C3A]'
                : 'w-2 bg-slate-300 hover:bg-slate-400'
            }`}
            aria-label={`Aller au témoignage ${idx + 1}`}
          />
        ))}
      </div>
    </section>
  );
};

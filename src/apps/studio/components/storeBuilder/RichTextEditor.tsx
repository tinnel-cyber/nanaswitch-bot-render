import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Bold, Italic, Underline, Heading2, Heading3, 
  List, ListOrdered, Palette, Highlighter, Tag, 
  Sparkles, Eye, Edit3, Wand2, Check, RotateCcw,
  AlignLeft, AlignCenter, AlignRight, Image as ImageIcon,
  Link2, Video, Share2, ExternalLink, Table2, Shapes, Upload, Layers, Loader2
} from 'lucide-react';
import { playTapBeep, playValidationBeep } from '../../../../utils/audio';
import { sanitizeRichHtml } from '../../../../utils/security';
import { generateAIMedia } from '../../../../services/aiStudioService';
import { uploadProductImageToCloud } from '../../../../utils/cloudImageUpload';
import { parseCatalogMediaUrl } from '../../../../utils/socialVideoEmbed';

interface RichTextEditorProps {
  value: string;
  onChange: (htmlValue: string) => void;
  placeholder?: string;
  minHeight?: string;
  productContext?: {
    name?: string;
    category?: string;
    price?: number | string;
    offerType?: string;
    storeId?: string;
  };
}

// Couleurs e-commerce préréglées selon les instructions
const ECOMMERCE_COLORS = [
  { name: 'Vert Émeraude (Garantie / Fraîcheur)', hex: '#10b981', border: '#059669' },
  { name: 'Orange Solaire (Promo / Alerte)', hex: '#f97316', border: '#ea580c' },
  { name: 'Indigo Moderne (Titres / Marque)', hex: '#6366f1', border: '#4f46e5' },
  { name: 'Ambre Doré (Prestige / Qualité)', hex: '#f59e0b', border: '#d97706' },
  { name: 'Rouge Corail (Urgence / Flash)', hex: '#ef4444', border: '#dc2626' },
  { name: 'Blanc Pur (Corps clair)', hex: '#f8fafc', border: '#e2e8f0' },
  { name: 'Gris Cendré (Subtil)', hex: '#94a3b8', border: '#64748b' },
];

// Nuances de surlignage
const HIGHLIGHT_COLORS = [
  { name: 'Jaune Fluo', bg: 'rgba(234, 179, 8, 0.35)', border: '#eab308', text: '#fef08a' },
  { name: 'Vert Menthe', bg: 'rgba(16, 185, 129, 0.35)', border: '#10b981', text: '#a7f3d0' },
  { name: 'Orange Doux', bg: 'rgba(249, 115, 22, 0.35)', border: '#f97316', text: '#fed7aa' },
  { name: 'Indigo Pastel', bg: 'rgba(99, 102, 241, 0.35)', border: '#6366f1', text: '#c7d2fe' },
];

// Badges stylisés préconçus pour l'e-commerce africain
const PRESET_BADGES = [
  { 
    label: '🌿 100% Naturel', 
    color: '#10b981', 
    bg: 'rgba(16, 185, 129, 0.18)', 
    border: 'rgba(16, 185, 129, 0.4)' 
  },
  { 
    label: '⚡ Stock Limité', 
    color: '#f97316', 
    bg: 'rgba(249, 115, 22, 0.18)', 
    border: 'rgba(249, 115, 22, 0.4)' 
  },
  { 
    label: '📍 Origine Locale', 
    color: '#6366f1', 
    bg: 'rgba(99, 102, 241, 0.18)', 
    border: 'rgba(99, 102, 241, 0.4)' 
  },
  { 
    label: '⭐ Qualité Supérieure', 
    color: '#f59e0b', 
    bg: 'rgba(245, 158, 11, 0.18)', 
    border: 'rgba(245, 158, 11, 0.4)' 
  },
  { 
    label: '🚚 Livraison Express 30m', 
    color: '#38bdf8', 
    bg: 'rgba(56, 189, 248, 0.18)', 
    border: 'rgba(56, 189, 248, 0.4)' 
  },
];

// Icônes vectorielles premium e-commerce & prestation de service (colorables à la volée)
const PREMIUM_SVG_ICONS: Array<{ id: string; label: string; category: string; path: string }> = [
  { id: 'shield-escrow', label: 'Séquestre', category: 'Confiance', path: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>' },
  { id: 'verified', label: 'Vérifié', category: 'Confiance', path: '<circle cx="12" cy="12" r="9"/><path d="m9 12 2 2 4-4"/>' },
  { id: 'lock', label: 'Sécurisé', category: 'Confiance', path: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>' },
  { id: 'trophy', label: 'Top Qualité', category: 'Prestige', path: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>' },
  { id: 'diamond', label: 'Premium', category: 'Prestige', path: '<path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>' },
  { id: 'star', label: '5 Étoiles', category: 'Prestige', path: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>' },
  { id: 'rocket', label: 'Rapide', category: 'Livraison', path: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>' },
  { id: 'clock', label: 'Délai', category: 'Livraison', path: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>' },
  { id: 'package', label: 'Livrable', category: 'E-com', path: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>' },
  { id: 'gift', label: 'Bonus', category: 'E-com', path: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>' },
  { id: 'tag', label: 'Offre', category: 'E-com', path: '<path d="M12 2H2v10l9.29 9.29c.94.94 2.48.94 3.42 0l6.58-6.58c.94-.94.94-2.48 0-3.42L12 2Z"/><path d="M7 7h.01"/>' },
  { id: 'video', label: 'Vidéo', category: 'Service', path: '<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>' },
  { id: 'palette', label: 'Design', category: 'Service', path: '<circle cx="13.5" cy="6.5" r=".5"/><circle cx="17.5" cy="10.5" r=".5"/><circle cx="8.5" cy="7.5" r=".5"/><circle cx="6.5" cy="12.5" r=".5"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>' },
  { id: 'code', label: 'Dev / Web', category: 'Service', path: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>' },
  { id: 'megaphone', label: 'Marketing', category: 'Service', path: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>' },
  { id: 'chart', label: 'Croissance', category: 'Service', path: '<polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/>' },
  { id: 'briefcase', label: 'Conseil', category: 'Service', path: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>' },
  { id: 'calendar', label: 'Rendez-vous', category: 'Service', path: '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>' },
  { id: 'headset', label: 'Support 7/7', category: 'Service', path: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>' },
  { id: 'globe', label: 'International', category: 'Service', path: '<circle cx="12" cy="12" r="10"/><line x1="2" x2="22" y1="12" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>' },
];

const ICON_PRESET_COLORS = ['#f59e0b', '#10b981', '#6366f1', '#0ea5e9', '#ef4444', '#ec4899', '#f8fafc', '#0f172a'];
const TABLE_HEADER_COLORS = [
  { name: 'Noir Onyx', bg: '#0f172a', text: '#ffffff', border: '#334155' },
  { name: 'Or Prestige', bg: '#b45309', text: '#ffffff', border: '#f59e0b' },
  { name: 'Indigo Royal', bg: '#4338ca', text: '#ffffff', border: '#6366f1' },
  { name: 'Émeraude', bg: '#047857', text: '#ffffff', border: '#10b981' },
  { name: 'Bordeaux', bg: '#9f1239', text: '#ffffff', border: '#f43f5e' },
];

// Modèle de description riche professionnel
const TEMPLATE_EXAMPLE = `<h2>✨ Points Forts & Avantages</h2>
<p><span style="display:inline-block; padding:2px 9px; border-radius:9999px; font-size:10.5px; font-weight:800; color:#10b981; background-color:rgba(16, 185, 129, 0.18); border:1px solid rgba(16, 185, 129, 0.4); margin-right:4px;">🌿 100% Naturel</span> <span style="display:inline-block; padding:2px 9px; border-radius:9999px; font-size:10.5px; font-weight:800; color:#6366f1; background-color:rgba(99, 102, 241, 0.18); border:1px solid rgba(99, 102, 241, 0.4); margin-right:4px;">📍 Origine Locale</span></p>
<p>Sélection de première qualité choisie avec soin pour vous apporter fraîcheur et authenticité au quotidien.</p>
<h3>📦 Caractéristiques</h3>
<ul>
  <li><strong>Format & Conditionnement :</strong> Emballage protecteur hermétique</li>
  <li><strong>Disponibilité :</strong> <span style="color:#10b981; font-weight:bold;">En stock immédiat</span></li>
  <li><strong>Conseil de conservation :</strong> À conserver dans un endroit sec et frais</li>
</ul>
<p><mark style="background-color:rgba(234, 179, 8, 0.35); color:#fef08a; padding:3px 8px; border-radius:6px; font-weight:bold;">🚚 Livraison express en 30 minutes sur toute la ville !</mark></p>`;

export const RichTextEditor: React.FC<RichTextEditorProps> = ({
  value,
  onChange,
  placeholder = "Rédigez ici la description détaillée du produit...",
  minHeight = "160px",
  productContext
}) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const [showColorPalette, setShowColorPalette] = useState(false);
  const [showHighlightPalette, setShowHighlightPalette] = useState(false);
  const [showBadgesMenu, setShowBadgesMenu] = useState(false);
  const [showLinkMenu, setShowLinkMenu] = useState(false);
  const [showImageMenu, setShowImageMenu] = useState(false);
  const [showVideoMenu, setShowVideoMenu] = useState(false);
  const [showSlideMenu, setShowSlideMenu] = useState(false);
  const [showSocialMenu, setShowSocialMenu] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);
  const [showIconsMenu, setShowIconsMenu] = useState(false);

  // Assistant IA intégré au Rich Text (Description sur-mesure Gemini + Image IA)
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [aiBrief, setAiBrief] = useState('');
  const [aiTone, setAiTone] = useState<'persuasif' | 'luxe' | 'court' | 'service' | 'digital'>('persuasif');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [isAiImageGenerating, setIsAiImageGenerating] = useState(false);
  const [aiFeedback, setAiFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkTextInput, setLinkTextInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [slideTitleInput, setSlideTitleInput] = useState('');
  const [slideUrlsInput, setSlideUrlsInput] = useState('');
  const [slideUploadedUrls, setSlideUploadedUrls] = useState<string[]>([]);
  const slideFileInputRef = useRef<HTMLInputElement>(null);
  const [selectedSocialId, setSelectedSocialId] = useState('whatsapp');
  const [socialUrlInput, setSocialUrlInput] = useState('');

  // Constructeur de tableau stylé
  const [tableRows, setTableRows] = useState(4);
  const [tableCols, setTableCols] = useState(3);
  const [tableHeaderTheme, setTableHeaderTheme] = useState(TABLE_HEADER_COLORS[0]);
  const [tableStriped, setTableStriped] = useState(true);

  // Bibliothèque d'icônes & import SVG uniquement
  const [iconColor, setIconColor] = useState('#f59e0b');
  const [customSvgPaste, setCustomSvgPaste] = useState('');
  const [svgImportError, setSvgImportError] = useState<string | null>(null);
  const svgFileInputRef = useRef<HTMLInputElement>(null);

  const savedRangeRef = useRef<Range | null>(null);
  const [selectedColor, setSelectedColor] = useState('#10b981');
  const [isUpdatingFromProps, setIsUpdatingFromProps] = useState(false);

  const handleAiGenerateDescription = async (mode: 'generate' | 'improve') => {
    playTapBeep();
    setAiFeedback(null);
    const currentHtml = editorRef.current?.innerHTML || value || '';
    const subjectName = productContext?.name?.trim() || aiBrief.trim();
    if (!subjectName && !currentHtml.trim()) {
      setAiFeedback({ type: 'error', text: 'Saisissez un nom de produit ou un petit brief pour lancer la rédaction IA.' });
      return;
    }

    setIsAiGenerating(true);
    try {
      const res = await fetch('/api/ai/product-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productName: productContext?.name || '',
          category: productContext?.category || '',
          price: productContext?.price || 0,
          offerType: productContext?.offerType || (aiTone === 'service' ? 'service' : aiTone === 'digital' ? 'digital' : 'ecommerce'),
          tone: aiTone,
          userPrompt: aiBrief.trim(),
          existingDescription: mode === 'improve' ? currentHtml : '',
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.html) {
        throw new Error(data?.error || 'Impossible de générer la description pour le moment.');
      }
      if (editorRef.current) {
        editorRef.current.innerHTML = data.html;
      }
      onChange(data.html);
      setActiveTab('edit');
      playValidationBeep();
      setAiFeedback({
        type: 'success',
        text: data.source === 'gemini'
          ? '✨ Description unique générée par Gemini IA !'
          : '✨ Description structurée générée à partir de vos arguments.',
      });
    } catch (err: any) {
      setAiFeedback({ type: 'error', text: err?.message || 'Erreur lors de la génération IA.' });
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAiInsertImage = async () => {
    playTapBeep();
    setAiFeedback(null);
    const promptSubject = aiBrief.trim() || productContext?.name?.trim();
    if (!promptSubject) {
      setAiFeedback({ type: 'error', text: 'Décrivez l’image souhaitée dans le champ brief ci-dessus.' });
      return;
    }
    setIsAiImageGenerating(true);
    try {
      const result = await generateAIMedia({
        type: 'image',
        prompt: `Photographie commerciale haute définition 4K de ${promptSubject}, éclairage studio élégant, rendu professionnel e-commerce`,
        options: { storeId: productContext?.storeId },
      });
      if (!result?.mediaUrl) {
        throw new Error("Aucune image retournée par le moteur IA.");
      }
      const figureHtml = `<figure style="margin:12px 0; text-align:center;"><img src="${result.mediaUrl}" alt="${promptSubject.replace(/"/g, '&quot;')}" style="max-width:100%; border-radius:14px; display:inline-block; object-fit:cover;" /></figure><p><br/></p>`;
      if (editorRef.current) {
        editorRef.current.innerHTML = `${editorRef.current.innerHTML}${figureHtml}`;
        onChange(editorRef.current.innerHTML);
      } else {
        onChange(`${value || ''}${figureHtml}`);
      }
      playValidationBeep();
      setAiFeedback({ type: 'success', text: '🎨 Image IA insérée dans votre description !' });
    } catch (err: any) {
      setAiFeedback({
        type: 'error',
        text: `Image IA indisponible (${err?.message || 'vérifiez la connexion serveur'}). Utilisez le bouton Image pour importer votre photo.`,
      });
    } finally {
      setIsAiImageGenerating(false);
    }
  };

  const closeAllMenus = () => {
    setShowColorPalette(false);
    setShowHighlightPalette(false);
    setShowBadgesMenu(false);
    setShowLinkMenu(false);
    setShowImageMenu(false);
    setShowVideoMenu(false);
    setShowSlideMenu(false);
    setShowSocialMenu(false);
    setShowTableMenu(false);
    setShowIconsMenu(false);
  };

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      const text = sel.toString().trim();
      if (text) setLinkTextInput(text);
    }
  };

  const restoreSelection = () => {
    if (editorRef.current) editorRef.current.focus();
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  // Synchronisation initiale du contenu
  useEffect(() => {
    if (editorRef.current && !isUpdatingFromProps) {
      const safeHtml = sanitizeRichHtml(value || '');
      if (editorRef.current.innerHTML !== safeHtml) {
        editorRef.current.innerHTML = safeHtml;
      }
    }
  }, [value, isUpdatingFromProps]);

  // Sauvegarde et notification du parent
  const handleInput = useCallback(() => {
    if (editorRef.current) {
      setIsUpdatingFromProps(true);
      const html = editorRef.current.innerHTML;
      onChange(html);
      setTimeout(() => setIsUpdatingFromProps(false), 50);
    }
  }, [onChange]);

  // Exécution de commande de formatage sécurisée
  const executeCommand = (command: string, arg: string | undefined = undefined) => {
    playTapBeep();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand(command, false, arg);
    handleInput();
  };

  // Insertion d'un badge stylisé
  const insertBadge = (badge: typeof PRESET_BADGES[0]) => {
    playTapBeep();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const badgeHtml = `&nbsp;<span style="display:inline-block; padding:2px 9px; border-radius:9999px; font-size:10.5px; font-weight:800; color:${badge.color}; background-color:${badge.bg}; border:1px solid ${badge.border}; margin-right:4px;">${badge.label}</span>&nbsp;`;
    document.execCommand('insertHTML', false, badgeHtml);
    setShowBadgesMenu(false);
    handleInput();
  };

  // Upload multiple photos compressées WebP Haute Fidélité + Direct S3 pour le Slide / Carrousel
  const handleSlidePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 8);
    e.target.value = '';
    if (files.length === 0) return;
    for (const file of files) {
      try {
        const { url } = await uploadProductImageToCloud(file, 1400, { folder: 'richtext-slides' });
        if (url) setSlideUploadedUrls((prev) => [...prev, url]);
      } catch (err) {
        console.warn('[RichTextEditor] Erreur upload slide S3:', err);
      }
    }
  };

  // Insertion d'un bloc Slide / Carrousel horizontal (Prestations, Avant/Après, Galerie)
  const handleInsertSlideConfirm = () => {
    const pastedUrls = slideUrlsInput
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter((s) => /^https?:\/\//i.test(s) || /^data:image\//i.test(s));
    const allSlides = [...slideUploadedUrls, ...pastedUrls];
    if (allSlides.length === 0) return;

    playValidationBeep();
    restoreSelection();

    const safeTitle = slideTitleInput.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const titleHtml = safeTitle
      ? `<p style="font-weight:800; font-size:13px; margin:8px 0 6px 0;">🎞️ ${safeTitle}</p>`
      : '';
    const imgsHtml = allSlides
      .map(
        (src, i) =>
          `<img src="${src.replace(/"/g, '&quot;')}" alt="${safeTitle || 'Slide'} ${i + 1}" style="width:240px; height:170px; object-fit:cover; border-radius:12px; flex:0 0 auto; scroll-snap-align:start; margin:0;" />`
      )
      .join('');
    const slideBlockHtml = `${titleHtml}<div data-nana-slide="true" style="display:flex; gap:10px; overflow-x:auto; scroll-snap-type:x mandatory; padding:10px; border-radius:14px; background-color:rgba(15,23,42,0.06); border:1px solid rgba(148,163,184,0.28); margin:10px 0;">${imgsHtml}</div><p><br/></p>`;

    document.execCommand('insertHTML', false, slideBlockHtml);
    setSlideTitleInput('');
    setSlideUrlsInput('');
    setSlideUploadedUrls([]);
    setShowSlideMenu(false);
    handleInput();
  };

  const handleInsertStyledTable = (preset?: 'comparison') => {
    playValidationBeep();
    restoreSelection();
    const cols = preset === 'comparison' ? 4 : Math.max(2, Math.min(6, tableCols));
    const rows = preset === 'comparison' ? 4 : Math.max(2, Math.min(12, tableRows));
    const thStyle = `background-color:${tableHeaderTheme.bg}; color:${tableHeaderTheme.text}; padding:10px 12px; text-align:left; font-size:12px; font-weight:800; border:1px solid ${tableHeaderTheme.border};`;
    const headers = preset === 'comparison'
      ? ['Prestation / Inclus', 'ESSENTIEL', 'AVANCÉ', 'PRESTIGE']
      : Array.from({ length: cols }, (_, i) => `Colonne ${i + 1}`);

    const sampleRows = preset === 'comparison'
      ? [
          ['Délai de réalisation', '5 jours', '3 jours', '48 heures'],
          ['Révisions incluses', '2 retouches', '5 retouches', 'Illimitées'],
          ['Fichiers sources', '—', 'Inclus', 'Inclus + Accompagnement'],
        ]
      : Array.from({ length: rows - 1 }, (_, rIdx) =>
          Array.from({ length: cols }, (__, cIdx) => (cIdx === 0 ? `Élément ${rIdx + 1}` : 'Détail'))
        );

    const theadHtml = `<thead><tr>${headers.map((h) => `<th style="${thStyle}">${h}</th>`).join('')}</tr></thead>`;
    const tbodyHtml = `<tbody>${sampleRows
      .map((row, rIdx) => {
        const bg = tableStriped && rIdx % 2 === 1 ? 'rgba(148, 163, 184, 0.08)' : 'transparent';
        return `<tr style="background-color:${bg};">${row
          .map(
            (cell, cIdx) =>
              `<td style="padding:9px 12px; font-size:12px; border:1px solid ${tableHeaderTheme.border}40; ${cIdx === 0 ? 'font-weight:700;' : ''}">${cell}</td>`
          )
          .join('')}</tr>`;
      })
      .join('')}</tbody>`;

    const tableHtml = `<div style="overflow-x:auto; margin:12px 0; border-radius:12px; border:1px solid ${tableHeaderTheme.border};"><table style="width:100%; border-collapse:collapse; overflow:hidden;">${theadHtml}${tbodyHtml}</table></div><p><br/></p>`;
    document.execCommand('insertHTML', false, tableHtml);
    setShowTableMenu(false);
    handleInput();
  };

  const handleInsertPremiumIcon = (icon: typeof PREMIUM_SVG_ICONS[0]) => {
    playValidationBeep();
    restoreSelection();
    const svgHtml = `<span style="display:inline-flex; align-items:center; vertical-align:middle; margin:0 4px 0 0;"><svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="${iconColor}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${icon.path}</svg></span>&nbsp;`;
    document.execCommand('insertHTML', false, svgHtml);
    setShowIconsMenu(false);
    handleInput();
  };

  const insertSanitizedCustomSvg = (rawSvg: string) => {
    const trimmed = rawSvg.trim();
    if (!trimmed.toLowerCase().includes('<svg')) {
      setSvgImportError('Seul le format SVG (<svg>...</svg>) est autorisé.');
      return;
    }
    const cleanSvg = sanitizeRichHtml(trimmed);
    if (!cleanSvg.toLowerCase().includes('<svg')) {
      setSvgImportError('SVG invalide ou bloqué par la sécurité.');
      return;
    }
    const styledSvg = cleanSvg.replace(
      /<svg([^>]*)>/i,
      `<svg$1 width="20" height="20" style="display:inline-block; vertical-align:middle; color:${iconColor};">`
    );
    playValidationBeep();
    restoreSelection();
    document.execCommand('insertHTML', false, `<span style="display:inline-flex; align-items:center; vertical-align:middle; margin:0 4px 0 0; color:${iconColor};">${styledSvg}</span>&nbsp;`);
    setCustomSvgPaste('');
    setSvgImportError(null);
    setShowIconsMenu(false);
    handleInput();
  };

  const handleSvgFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.svg') && file.type !== 'image/svg+xml') {
      setSvgImportError('Format refusé : importez uniquement un fichier .svg.');
      e.target.value = '';
      return;
    }
    const text = await file.text();
    insertSanitizedCustomSvg(text);
    e.target.value = '';
  };

  // Modèle de Description Complète
  const applyTextColor = (hexColor: string) => {
    playTapBeep();
    setSelectedColor(hexColor);
    executeCommand('foreColor', hexColor);
    setShowColorPalette(false);
  };

  // Application du surlignage
  const applyHighlight = (hl: typeof HIGHLIGHT_COLORS[0]) => {
    playTapBeep();
    if (editorRef.current) {
      editorRef.current.focus();
    }
    const selection = window.getSelection();
    if (selection && selection.toString()) {
      const text = selection.toString();
      const highlightHtml = `<mark style="background-color:${hl.bg}; color:${hl.text}; padding:2px 6px; border-radius:4px; font-weight:bold;">${text}</mark>`;
      document.execCommand('insertHTML', false, highlightHtml);
    } else {
      const highlightHtml = `&nbsp;<mark style="background-color:${hl.bg}; color:${hl.text}; padding:2px 6px; border-radius:4px; font-weight:bold;">Argument clé</mark>&nbsp;`;
      document.execCommand('insertHTML', false, highlightHtml);
    }
    setShowHighlightPalette(false);
    handleInput();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const SOCIAL_NETWORKS = [
    { id: 'whatsapp', name: 'WhatsApp', emoji: '💬', bg: '#16a34a', placeholder: 'https://wa.me/226...' },
    { id: 'facebook', name: 'Facebook', emoji: '📘', bg: '#2563eb', placeholder: 'https://facebook.com/...' },
    { id: 'instagram', name: 'Instagram', emoji: '📸', bg: '#db2777', placeholder: 'https://instagram.com/...' },
    { id: 'tiktok', name: 'TikTok', emoji: '🎵', bg: '#0f172a', placeholder: 'https://tiktok.com/@...' },
    { id: 'youtube', name: 'YouTube', emoji: '▶️', bg: '#dc2626', placeholder: 'https://youtube.com/@...' },
    { id: 'x', name: 'X / Twitter', emoji: '𝕏', bg: '#1e293b', placeholder: 'https://x.com/...' },
    { id: 'linkedin', name: 'LinkedIn', emoji: '💼', bg: '#0284c7', placeholder: 'https://linkedin.com/in/...' },
    { id: 'telegram', name: 'Telegram', emoji: '✈️', bg: '#0ea5e9', placeholder: 'https://t.me/...' }
  ];

  const handleInsertLinkConfirm = () => {
    const rawUrl = linkUrlInput.trim();
    if (!rawUrl) return;
    const finalUrl = /^https?:\/\//i.test(rawUrl) || rawUrl.startsWith('mailto:') || rawUrl.startsWith('tel:')
      ? rawUrl
      : `https://${rawUrl}`;
    playValidationBeep();
    restoreSelection();
    const sel = window.getSelection();
    const selectedText = sel?.toString().trim() || linkTextInput.trim() || finalUrl;
    const linkHtml = `<a href="${finalUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8; text-decoration:underline; font-weight:700;">${selectedText}</a>`;
    document.execCommand('insertHTML', false, linkHtml);
    setLinkUrlInput('');
    setLinkTextInput('');
    setShowLinkMenu(false);
    handleInput();
  };

  const handleInsertImageUrlConfirm = () => {
    const url = imageUrlInput.trim();
    if (!url) return;
    playValidationBeep();
    restoreSelection();
    const imgHtml = `<p><img src="${url}" alt="Illustration produit" style="max-width:100%; height:auto; border-radius:14px; margin:8px 0; box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);" /></p><p><br></p>`;
    document.execCommand('insertHTML', false, imgHtml);
    setImageUrlInput('');
    setShowImageMenu(false);
    handleInput();
  };

  const handleInsertVideoConfirm = () => {
    const rawUrl = videoUrlInput.trim();
    if (!rawUrl) return;
    playValidationBeep();

    const parsed = parseCatalogMediaUrl(rawUrl, 'video');
    let embedHtml = '';

    if (parsed.isDirectVideo) {
      embedHtml = `<p><video src="${parsed.url}" controls playsinline controlsList="nodownload" style="width:100%;max-height:70vh;object-fit:contain;border-radius:14px;margin:10px auto;display:block;background:#000;"></video></p><p><br></p>`;
    } else if (parsed.embedUrl) {
      const lowerUrl = rawUrl.toLowerCase();
      const isVertical = parsed.platform === 'tiktok' || lowerUrl.includes('instagram.com/reel') || lowerUrl.includes('youtube.com/shorts/');
      const isSquarePost = lowerUrl.includes('instagram.com/p/');
      const containerStyle = isVertical
        ? 'position:relative;width:100%;max-width:340px;aspect-ratio:9/16;margin:12px auto;overflow:hidden;border-radius:14px;background:#000;'
        : isSquarePost
          ? 'position:relative;width:100%;max-width:420px;aspect-ratio:4/5;margin:12px auto;overflow:hidden;border-radius:14px;background:#000;'
          : 'position:relative;width:100%;aspect-ratio:16/9;margin:12px 0;overflow:hidden;border-radius:14px;background:#000;';
      const stealthSrc =
        parsed.platform === 'youtube'
          ? `${parsed.embedUrl}&autoplay=1&mute=1&loop=1`
          : parsed.embedUrl;
      const iframeStyle =
        parsed.platform === 'youtube'
          ? 'position:absolute;top:50%;left:0;transform:translateY(-50%);width:100%;height:150%;border:0;pointer-events:none;'
          : 'position:absolute;top:50%;left:0;transform:translateY(-50%);width:100%;height:136%;border:0;pointer-events:none;';
      embedHtml = `<div style="${containerStyle}"><iframe src="${stealthSrc}" title="Vidéo produit" style="${iframeStyle}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"></iframe></div><p><br></p>`;
    } else {
      embedHtml = `<p><video src="${parsed.url}" controls playsinline controlsList="nodownload" style="width:100%;max-height:70vh;object-fit:contain;border-radius:14px;margin:10px auto;display:block;background:#000;"></video></p><p><br></p>`;
    }

    const editor = editorRef.current;
    if (editor) {
      editor.focus();
      try {
        const range = savedRangeRef.current;
        if (range && editor.contains(range.commonAncestorContainer)) {
          const sel = window.getSelection();
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
          range.deleteContents();
          const frag = range.createContextualFragment(embedHtml);
          const lastNode = frag.lastChild;
          range.insertNode(frag);
          if (lastNode && sel) {
            const nextRange = document.createRange();
            nextRange.setStartAfter(lastNode);
            nextRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(nextRange);
          }
        } else {
          const frag = document.createRange().createContextualFragment(embedHtml);
          editor.appendChild(frag);
        }
      } catch {
        editor.insertAdjacentHTML('beforeend', embedHtml);
      }
      handleInput();
    } else {
      onChange(`${value || ''}${embedHtml}`);
    }

    setVideoUrlInput('');
    setShowVideoMenu(false);
  };

  const handleInsertSocialConfirm = () => {
    const rawUrl = socialUrlInput.trim();
    if (!rawUrl) return;
    const net = SOCIAL_NETWORKS.find((s) => s.id === selectedSocialId) || SOCIAL_NETWORKS[0];
    const finalUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    playValidationBeep();
    restoreSelection();
    const socialHtml = `&nbsp;<a href="${finalUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:9999px;background:${net.bg};color:#ffffff;font-weight:800;font-size:12px;text-decoration:none;margin:2px 4px;">${net.emoji} ${net.name}</a>&nbsp;`;
    document.execCommand('insertHTML', false, socialHtml);
    setSocialUrlInput('');
    setShowSocialMenu(false);
    handleInput();
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      if (base64 && editorRef.current) {
        editorRef.current.focus();
        const imgHtml = `<p><img src="${base64}" alt="${file.name}" style="max-width:100%; height:auto; border-radius:14px; margin:8px 0; box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);" /></p><p><br></p>`;
        document.execCommand('insertHTML', false, imgHtml);
        handleInput();
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Insérer un modèle de fiche e-commerce complet
  const insertTemplate = () => {
    playValidationBeep();
    if (editorRef.current) {
      editorRef.current.innerHTML = TEMPLATE_EXAMPLE;
      onChange(TEMPLATE_EXAMPLE);
    }
  };

  return (
    <div className="w-full rounded-2xl border border-slate-700/80 bg-slate-900 overflow-hidden shadow-lg transition flex flex-col">
      {/* -------------------------------------------------------------------
          BARRE D'OUTILS STICKY AVEC FOND SOMBRE DÉGRADÉ & ICÔNES MODERNES
         ------------------------------------------------------------------- */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 px-3 py-2 border-b border-slate-700/80 flex flex-wrap items-center justify-between gap-1.5 shrink-0 select-none">
        
        {/* Groupe 1 : Typographie (Gras, Italique, Souligné, Titres H2/H3) */}
        <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('bold'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Gras (Ctrl+B)"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('italic'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Italique (Ctrl+I)"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('underline'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Souligné (Ctrl+U)"
          >
            <Underline className="w-3.5 h-3.5" />
          </button>

          <div className="h-4 w-px bg-slate-800 mx-0.5" />

          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('formatBlock', '<h2>'); }}
            className="px-2 py-1 rounded-lg text-[11px] font-black text-indigo-400 hover:bg-slate-800 active:scale-95 transition flex items-center gap-0.5 cursor-pointer"
            title="Titre de section principal H2"
          >
            <Heading2 className="w-3.5 h-3.5" />
            <span className="text-[10px]">H2</span>
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('formatBlock', '<h3>'); }}
            className="px-2 py-1 rounded-lg text-[11px] font-black text-amber-400 hover:bg-slate-800 active:scale-95 transition flex items-center gap-0.5 cursor-pointer"
            title="Sous-titre H3"
          >
            <Heading3 className="w-3.5 h-3.5" />
            <span className="text-[10px]">H3</span>
          </button>
        </div>

        {/* Groupe 2 : Listes (Puces & Numérotée) */}
        <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertUnorderedList'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Liste à puces"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertOrderedList'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Liste ordonnée numérotée"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Groupe 2b : Alignement de texte */}
        <div className="flex items-center gap-1 bg-slate-950/70 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyLeft'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Aligner à gauche"
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyCenter'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Centrer le texte"
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyRight'); }}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 active:scale-95 transition cursor-pointer"
            title="Aligner à droite"
          >
            <AlignRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Groupe Média & Liens : Lien texte, Image (ImgBB/Postimages), Vidéo, Réseaux sociaux */}
        <div className="flex items-center gap-1 relative">
          {/* 1. Inséreur de Lien sur n'importe quel texte */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showLinkMenu;
                closeAllMenus();
                setShowLinkMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-sky-400 border border-slate-800 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
              title="Transformer le texte sélectionné en lien cliquable"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[10px]">Lien</span>
            </button>

            {showLinkMenu && (
              <div className="absolute top-full mt-1.5 left-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-72 space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[11px] font-black text-sky-300 uppercase tracking-wider">
                  🔗 Insérer un lien sur le texte
                </div>
                <input
                  type="text"
                  value={linkTextInput}
                  onChange={(e) => setLinkTextInput(e.target.value)}
                  placeholder="Texte affiché (ou sélectionnez avant)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:border-sky-500 focus:outline-none"
                />
                <input
                  type="url"
                  value={linkUrlInput}
                  onChange={(e) => setLinkUrlInput(e.target.value)}
                  placeholder="https://votre-lien.com"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleInsertLinkConfirm}
                  className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-black cursor-pointer"
                >
                  Appliquer le lien
                </button>
              </div>
            )}
          </div>

          {/* 2. Insérer Image (URL + ImgBB & Postimages + Fichier) */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showImageMenu;
                closeAllMenus();
                setShowImageMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-emerald-400 border border-slate-800 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
              title="Insérer une image (ImgBB, Postimages, URL ou fichier)"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[10px]">Image</span>
            </button>

            {showImageMenu && (
              <div className="absolute top-full mt-1.5 left-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-80 space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[11px] font-black text-emerald-300 uppercase tracking-wider">
                  🖼️ Insérer une image par lien
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Hébergez gratuitement votre image sur <strong>ImgBB</strong> ou <strong>Postimages</strong>, copiez le lien direct et collez-le ici :
                </p>
                <div className="flex items-center gap-2">
                  <a
                    href="https://imgbb.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-1 px-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500 text-[10px] font-bold text-emerald-300 flex items-center justify-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" /> ImgBB
                  </a>
                  <a
                    href="https://postimages.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-1 px-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-sky-500 text-[10px] font-bold text-sky-300 flex items-center justify-center gap-1"
                  >
                    <ExternalLink className="w-3 h-3" /> Postimages
                  </a>
                </div>
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://i.ibb.co/... ou https://i.postimg.cc/..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:border-emerald-500 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleInsertImageUrlConfirm}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
                  >
                    Insérer le lien
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImageMenu(false);
                      fileInputRef.current?.click();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    Fichier
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. Insérer Vidéo (YouTube, Vimeo, TikTok, MP4) */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showVideoMenu;
                closeAllMenus();
                setShowVideoMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-rose-400 border border-slate-800 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
              title="Coller le lien d'une vidéo dans la description"
            >
              <Video className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[10px]">Vidéo</span>
            </button>

            {showVideoMenu && (
              <div className="absolute top-full mt-1.5 left-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-72 max-w-[calc(100vw-2rem)] space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[11px] font-black text-rose-300 uppercase tracking-wider">
                  🎬 Coller le lien d&apos;une vidéo
                </div>
                <p className="text-[10px] text-slate-400">
                  Compatible YouTube / Shorts, TikTok, Instagram Reels, Vimeo ou lien direct `.mp4` / `.webm`.
                </p>
                <input
                  type="url"
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleInsertVideoConfirm();
                    }
                  }}
                  placeholder="https://youtu.be/... ou TikTok / Instagram / .mp4"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:border-rose-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleInsertVideoConfirm}
                  disabled={!videoUrlInput.trim()}
                  className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-xs font-black cursor-pointer"
                >
                  Intégrer la vidéo
                </button>
              </div>
            )}
          </div>

          {/* 3-bis. Insérer un Slide / Carrousel Photos (Prestations, Avant-Après, Galerie) */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showSlideMenu;
                closeAllMenus();
                setShowSlideMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-cyan-400 border border-slate-800 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
              title="Insérer un Slide / Carrousel de photos (Prestations, Réalisations, Avant/Après)"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[10px]">Slide</span>
            </button>

            {showSlideMenu && (
              <div className="absolute top-full mt-1.5 left-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-80 space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[11px] font-black text-cyan-300 uppercase tracking-wider">
                  🎞️ Insérer un Slide / Carrousel Photos
                </div>
                <p className="text-[10px] text-slate-400">
                  Idéal pour les prestations de service, réalisations avant/après ou galeries produits.
                </p>
                <input
                  type="text"
                  value={slideTitleInput}
                  onChange={(e) => setSlideTitleInput(e.target.value)}
                  placeholder="Titre du slide (ex: Nos réalisations)"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:border-cyan-500 focus:outline-none"
                />

                <input
                  ref={slideFileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleSlidePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => slideFileInputRef.current?.click()}
                  className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-dashed border-cyan-500/50 text-cyan-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Ajouter des photos depuis le téléphone</span>
                </button>

                {slideUploadedUrls.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {slideUploadedUrls.map((src, idx) => (
                      <div key={idx} className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border border-slate-700">
                        <img src={src} alt={`Slide ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setSlideUploadedUrls((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-0 right-0 bg-black/70 text-white text-[9px] px-1 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={slideUrlsInput}
                  onChange={(e) => setSlideUrlsInput(e.target.value)}
                  placeholder="Ou collez des liens d'images (1 par ligne)..."
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-white font-mono focus:border-cyan-500 focus:outline-none"
                />

                <button
                  type="button"
                  onClick={handleInsertSlideConfirm}
                  disabled={slideUploadedUrls.length === 0 && !slideUrlsInput.trim()}
                  className="w-full py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-black cursor-pointer"
                >
                  Intégrer le Slide ({slideUploadedUrls.length + slideUrlsInput.split(/[\n,]+/).filter((s) => /^https?:\/\//i.test(s.trim())).length} photo(s))
                </button>
              </div>
            )}
          </div>

          {/* 4. Insérer Logo Réseau Social + Lien */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showSocialMenu;
                closeAllMenus();
                setShowSocialMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-amber-400 border border-slate-800 text-xs font-bold transition cursor-pointer shadow-xs active:scale-95"
              title="Insérer un logo de réseau social avec lien"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-[10px]">Réseaux</span>
            </button>

            {showSocialMenu && (
              <div className="absolute top-full mt-1.5 right-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-72 space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[11px] font-black text-amber-300 uppercase tracking-wider">
                  📱 Logo Réseau Social + Lien
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {SOCIAL_NETWORKS.map((net) => (
                    <button
                      key={net.id}
                      type="button"
                      onClick={() => setSelectedSocialId(net.id)}
                      className={`p-1.5 rounded-lg border text-center text-[10px] font-bold cursor-pointer transition ${
                        selectedSocialId === net.id
                          ? 'border-amber-400 bg-slate-800 text-white'
                          : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                      }`}
                      title={net.name}
                    >
                      <div className="text-sm">{net.emoji}</div>
                      <div className="truncate">{net.name.split(' ')[0]}</div>
                    </button>
                  ))}
                </div>
                <input
                  type="url"
                  value={socialUrlInput}
                  onChange={(e) => setSocialUrlInput(e.target.value)}
                  placeholder={SOCIAL_NETWORKS.find((s) => s.id === selectedSocialId)?.placeholder || 'https://...'}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleInsertSocialConfirm}
                  className="w-full py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-black cursor-pointer"
                >
                  Insérer le bouton social
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Groupe 3 : Couleurs e-commerce, Surlignage et Badges */}
        <div className="flex items-center gap-1.5 relative">
          
          {/* Sélecteur de Couleurs Textes */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowColorPalette(!showColorPalette);
                setShowHighlightPalette(false);
                setShowBadgesMenu(false);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-slate-300 border border-slate-800 text-xs font-bold transition cursor-pointer"
              title="Couleur de texte"
            >
              <Palette className="w-3.5 h-3.5 text-emerald-400" />
              <span className="w-2.5 h-2.5 rounded-full inline-block border border-white/20" style={{ backgroundColor: selectedColor }} />
            </button>

            {/* Menu Popover Couleurs */}
            {showColorPalette && (
              <div className="absolute top-full mt-1.5 left-0 z-30 bg-slate-950 border border-slate-700 rounded-2xl p-2.5 shadow-2xl w-48 space-y-2 animate-in fade-in-50 zoom-in-95">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                  Couleurs E-commerce
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {ECOMMERCE_COLORS.map(c => (
                    <button
                      key={c.hex}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        applyTextColor(c.hex);
                      }}
                      className="w-8 h-8 rounded-xl flex items-center justify-center transition hover:scale-110 active:scale-95 cursor-pointer relative"
                      style={{ backgroundColor: c.hex }}
                      title={c.name}
                    >
                      {selectedColor === c.hex && <Check className="w-4 h-4 text-slate-950 font-black" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Surlignage (Highlight) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowHighlightPalette(!showHighlightPalette);
                setShowColorPalette(false);
                setShowBadgesMenu(false);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-slate-300 border border-slate-800 text-xs font-bold transition cursor-pointer"
              title="Surligner le texte (arguments de vente)"
            >
              <Highlighter className="w-3.5 h-3.5 text-amber-400" />
            </button>

            {/* Menu Popover Surlignage */}
            {showHighlightPalette && (
              <div className="absolute top-full mt-1.5 left-0 z-30 bg-slate-950 border border-slate-700 rounded-2xl p-2.5 shadow-2xl w-44 space-y-1.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                  Surlignage Clé
                </div>
                {HIGHLIGHT_COLORS.map(hl => (
                  <button
                    key={hl.name}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyHighlight(hl);
                    }}
                    className="w-full text-left px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-between transition hover:opacity-90 cursor-pointer"
                    style={{ backgroundColor: hl.bg, color: hl.text, border: `1px solid ${hl.border}` }}
                  >
                    <span>{hl.name}</span>
                    <Sparkles className="w-3 h-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Badges Rapides */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowBadgesMenu(!showBadgesMenu);
                setShowColorPalette(false);
                setShowHighlightPalette(false);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-indigo-300 border border-slate-800 text-xs font-bold transition cursor-pointer"
              title="Insérer un badge stylisé"
            >
              <Tag className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden sm:inline text-[10px]">Badges</span>
            </button>

            {/* Menu Popover Badges */}
            {showBadgesMenu && (
              <div className="absolute top-full mt-1.5 right-0 sm:left-0 z-30 bg-slate-950 border border-slate-700 rounded-2xl p-2.5 shadow-2xl w-52 space-y-1.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                  Badges Stylisés
                </div>
                {PRESET_BADGES.map(b => (
                  <button
                    key={b.label}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      insertBadge(b);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-xl text-[11px] font-black flex items-center justify-between transition hover:scale-102 cursor-pointer"
                    style={{ color: b.color, backgroundColor: b.bg, border: `1px solid ${b.border}` }}
                  >
                    <span>{b.label}</span>
                    <Check className="w-3 h-3 opacity-60" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Constructeur de Tableau Stylé & Coloré */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showTableMenu;
                closeAllMenus();
                setShowTableMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-cyan-300 border border-slate-800 text-xs font-bold transition cursor-pointer"
              title="Créer un tableau stylé et coloré"
            >
              <Table2 className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline text-[10px]">Tableau</span>
            </button>

            {showTableMenu && (
              <div className="absolute top-full mt-1.5 right-0 sm:left-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-72 space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="text-[11px] font-black text-cyan-300 uppercase tracking-wider">
                  Tableau Stylé & Coloré
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10px] text-slate-400 font-bold">
                    Lignes
                    <input
                      type="number"
                      min={2}
                      max={12}
                      value={tableRows}
                      onChange={(e) => setTableRows(Number(e.target.value) || 3)}
                      className="mt-1 w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400 font-bold">
                    Colonnes
                    <input
                      type="number"
                      min={2}
                      max={6}
                      value={tableCols}
                      onChange={(e) => setTableCols(Number(e.target.value) || 3)}
                      className="mt-1 w-full px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                  </label>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400 font-bold mb-1">Couleur d&apos;en-tête</div>
                  <div className="flex flex-wrap gap-1.5">
                    {TABLE_HEADER_COLORS.map((th) => (
                      <button
                        key={th.name}
                        type="button"
                        onClick={() => setTableHeaderTheme(th)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer transition ${
                          tableHeaderTheme.name === th.name ? 'ring-2 ring-white/70 scale-105' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: th.bg, color: th.text, borderColor: th.border }}
                      >
                        {th.name}
                      </button>
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tableStriped}
                    onChange={(e) => setTableStriped(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  Lignes alternées colorées
                </label>
                <div className="flex gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => handleInsertStyledTable()}
                    className="flex-1 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-black cursor-pointer"
                  >
                    Insérer tableau
                  </button>
                  <button
                    type="button"
                    onClick={() => handleInsertStyledTable('comparison')}
                    className="flex-1 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[11px] font-black cursor-pointer"
                  >
                    Comparatif 3 offres
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bibliothèque d'Icônes Premium & Import SVG uniquement */}
          <div className="relative">
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                saveSelection();
              }}
              onClick={() => {
                playTapBeep();
                const next = !showIconsMenu;
                closeAllMenus();
                setShowIconsMenu(next);
              }}
              className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-950 text-amber-300 border border-slate-800 text-xs font-bold transition cursor-pointer"
              title="Icônes e-commerce & services colorables ou import SVG uniquement"
            >
              <Shapes className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline text-[10px]">Icônes SVG</span>
            </button>

            {showIconsMenu && (
              <div className="absolute top-full mt-1.5 right-0 z-40 bg-slate-950 border border-slate-700 rounded-2xl p-3 shadow-2xl w-80 space-y-2.5 animate-in fade-in-50 zoom-in-95">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-amber-300 uppercase tracking-wider">
                    Icônes Pro & Import SVG
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-slate-400">Couleur :</span>
                    <input
                      type="color"
                      value={iconColor}
                      onChange={(e) => setIconColor(e.target.value)}
                      className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
                      title="Couleur personnalisée de l'icône"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  {ICON_PRESET_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setIconColor(hex)}
                      className={`w-5 h-5 rounded-full border cursor-pointer transition ${
                        iconColor === hex ? 'ring-2 ring-white scale-110' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-1.5 max-h-44 overflow-y-auto pr-1">
                  {PREMIUM_SVG_ICONS.map((icon) => (
                    <button
                      key={icon.id}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleInsertPremiumIcon(icon);
                      }}
                      className="flex flex-col items-center justify-center p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/50 transition cursor-pointer"
                      title={`${icon.label} (${icon.category})`}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={iconColor}
                        strokeWidth="2.1"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        dangerouslySetInnerHTML={{ __html: icon.path }}
                      />
                      <span className="text-[8px] text-slate-400 truncate max-w-full mt-1">{icon.label}</span>
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-300">Importer un icône (.svg uniquement)</span>
                    <button
                      type="button"
                      onClick={() => svgFileInputRef.current?.click()}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3 h-3" /> Fichier .SVG
                    </button>
                    <input
                      ref={svgFileInputRef}
                      type="file"
                      accept=".svg,image/svg+xml"
                      onChange={handleSvgFileChange}
                      className="hidden"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={customSvgPaste}
                      onChange={(e) => {
                        setCustomSvgPaste(e.target.value);
                        setSvgImportError(null);
                      }}
                      placeholder="Ou collez <svg>...</svg>"
                      className="flex-1 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-[10px] text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => insertSanitizedCustomSvg(customSvgPaste)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black cursor-pointer"
                    >
                      OK
                    </button>
                  </div>
                  {svgImportError && (
                    <p className="text-[10px] text-rose-400 font-semibold">{svgImportError}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Assistant IA Rédaction & Image sur-mesure (Gemini) */}
          <button
            type="button"
            onClick={() => {
              playTapBeep();
              closeAllMenus();
              setShowAiPanel((prev) => !prev);
            }}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-black transition cursor-pointer ${
              showAiPanel
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white border-indigo-400 shadow-sm'
                : 'bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border-indigo-400/40'
            }`}
            title="Générer une description unique ou une image grâce à l'IA"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span className="text-[10.5px]">IA Rédaction</span>
          </button>

          {/* Modèle de Description Complète */}
          <button
            type="button"
            onClick={insertTemplate}
            className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-xs font-bold transition cursor-pointer"
            title="Insérer une structure e-commerce complète prête à l'emploi"
          >
            <Wand2 className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline text-[10px]">Modèle</span>
          </button>
        </div>

        {/* Groupe 4 : Bascule Édition / Aperçu en Direct */}
        <div className="flex items-center bg-slate-950/80 p-0.5 rounded-xl border border-slate-800 ml-auto">
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer ${
              activeTab === 'edit'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Edit3 className="w-3 h-3" />
            <span>Éditer</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold flex items-center gap-1 transition cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Aperçu</span>
          </button>
        </div>
      </div>

      {/* -------------------------------------------------------------------
          PANNEAU ASSISTANT IA INTÉGRÉ (DESCRIPTION UNIQUE GEMINI + IMAGE IA)
         ------------------------------------------------------------------- */}
      {showAiPanel && (
        <div className="p-3 bg-gradient-to-br from-slate-900 via-indigo-950/60 to-slate-900 border-b border-indigo-500/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-black text-indigo-200">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Assistant IA Rédaction & Visuel sur-mesure</span>
            </div>
            {productContext?.name && (
              <span className="text-[10px] font-bold text-slate-400 truncate max-w-[180px]">
                Offre : {productContext.name}
              </span>
            )}
          </div>

          <textarea
            rows={2}
            value={aiBrief}
            onChange={(e) => setAiBrief(e.target.value)}
            placeholder="Décrivez en 1 phrase vos points clés (ex: montre étanche acier inox, garantie 1 an, livraison 24h, promo -20%...)"
            className="w-full rounded-xl bg-slate-950/90 border border-indigo-500/30 focus:border-indigo-400 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none resize-none"
          />

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'persuasif', label: '🔥 Persuasif' },
                { id: 'luxe', label: '💎 Luxe' },
                { id: 'court', label: '⚡ Court' },
                { id: 'service', label: '🛠️ Prestation' },
                { id: 'digital', label: '💻 Digital' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  playTapBeep();
                  setAiTone(t.id);
                }}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
                  aiTone === t.id
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : 'bg-slate-900/80 text-slate-300 border-slate-700 hover:border-indigo-400/50'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={isAiGenerating || isAiImageGenerating}
              onClick={() => handleAiGenerateDescription('generate')}
              className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 disabled:opacity-50 text-white text-[11px] font-black flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              {isAiGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-amber-300" />}
              <span>{isAiGenerating ? 'Rédaction IA...' : 'Générer la description'}</span>
            </button>

            <button
              type="button"
              disabled={isAiGenerating || isAiImageGenerating}
              onClick={() => handleAiGenerateDescription('improve')}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 border border-slate-700 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Améliorer mon texte</span>
            </button>

            <button
              type="button"
              disabled={isAiGenerating || isAiImageGenerating}
              onClick={handleAiInsertImage}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 disabled:opacity-50 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              {isAiImageGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
              <span>{isAiImageGenerating ? 'Création image...' : 'Insérer image IA'}</span>
            </button>
          </div>

          {aiFeedback && (
            <div
              className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg border ${
                aiFeedback.type === 'success'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
              }`}
            >
              {aiFeedback.text}
            </div>
          )}
        </div>
      )}

      {/* -------------------------------------------------------------------
          ZONE D'ÉDITION & APERÇU EN DIRECT SYNCHRONISÉ
         ------------------------------------------------------------------- */}
      <div className="relative p-3.5 bg-slate-950/90 text-slate-200 text-xs min-h-[160px] flex-1">
        {activeTab === 'edit' ? (
          <div
            ref={editorRef}
            contentEditable
            onInput={handleInput}
            onBlur={handleInput}
            style={{ minHeight }}
            className="w-full h-full focus:outline-none leading-relaxed text-slate-200 text-xs space-y-1.5 selection:bg-indigo-500/30 [&_h2]:text-sm [&_h2]:font-black [&_h2]:text-indigo-400 [&_h2]:mt-2.5 [&_h2]:mb-1 [&_h3]:text-xs [&_h3]:font-black [&_h3]:text-amber-400 [&_h3]:mt-2 [&_h3]:mb-0.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1 [&_li]:text-slate-300 [&_p]:mb-1"
            data-placeholder={placeholder}
          />
        ) : (
          <div style={{ minHeight }} className="space-y-2">
            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 mb-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                <Check className="w-3 h-3" />
                Rendu exact sur la fiche client
              </span>
              <span className="text-[9.5px] text-slate-500 font-mono">HTML Sauvegardé</span>
            </div>
            {value ? (
              <ProductRichDescription content={value} />
            ) : (
              <p className="text-slate-500 italic text-xs">
                Aucun contenu saisi. Rédigez votre description ou cliquez sur "Modèle Pro".
              </p>
            )}
          </div>
        )}
      </div>

      {/* Pied d'éditeur informatif */}
      <div className="px-3 py-1.5 bg-slate-950 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500 shrink-0">
        <span>💡 Mettez en avant les points forts, bienfaits et garanties pour maximiser vos commandes WhatsApp.</span>
        <span className="font-mono">{value ? `${value.length} caractères` : '0 car.'}</span>
      </div>

      {/* Input fichier caché pour l'insertion d'images dans l'éditeur */}
      <input 
        type="file" 
        ref={fileInputRef} 
        accept="image/*" 
        className="hidden" 
        onChange={handleImageFileChange} 
      />
    </div>
  );
};

// =========================================================================
// COMPOSANT D'AFFICHAGE DU TEXTE ENRICHI CÔTÉ CLIENT (Fiche Produit)
// =========================================================================
interface ProductRichDescriptionProps {
  content?: string;
  storeName?: string;
  className?: string;
  theme?: 'light' | 'dark' | 'blue';
}

export const ProductRichDescription: React.FC<ProductRichDescriptionProps> = ({
  content,
  storeName = "notre boutique",
  className = "",
  theme = 'light'
}) => {
  const isDark = theme === 'dark';
  const baseTextClass = isDark ? 'text-slate-100' : 'text-slate-800';
  const mutedTextClass = isDark ? 'text-slate-300' : 'text-slate-600';
  const headingClass = isDark
    ? '[&_h2]:text-blue-300 [&_h3]:text-sky-300 [&_strong]:text-white [&_b]:text-white [&_li]:text-slate-100 [&_p]:text-slate-100 [&_th]:bg-slate-800 [&_th]:text-white [&_th]:border-slate-700 [&_td]:border-slate-700 [&_td]:text-slate-200'
    : '[&_h2]:text-blue-700 [&_h3]:text-slate-900 [&_strong]:text-slate-950 [&_b]:text-slate-950 [&_li]:text-slate-800 [&_p]:text-slate-800 [&_th]:bg-blue-50 [&_th]:text-blue-950 [&_th]:border-blue-100 [&_td]:border-slate-200 [&_td]:text-slate-800';

  if (!content || !content.trim()) {
    return (
      <p className={`leading-relaxed text-sm ${mutedTextClass} ${className}`}>
        Produit de qualité supérieure sélectionné par {storeName}. Idéal pour votre consommation quotidienne, emballé soigneusement et prêt à être livré en express.
      </p>
    );
  }

  // Si le contenu contient des balises HTML (<p>, <h2>, <span>, <ul>, etc.)
  const isHtml = /<[a-z][\s\S]*>/i.test(content);

  if (isHtml) {
    return (
      <div 
        className={`rich-description-render text-sm leading-relaxed space-y-2 ${baseTextClass} ${headingClass} [&_strong]:font-bold [&_b]:font-bold [&_h2]:text-base [&_h2]:font-black [&_h2]:mt-4 [&_h2]:mb-1.5 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:mt-3 [&_h3]:mb-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:space-y-1.5 [&_p]:mb-2 [&_table]:w-full [&_table]:border-collapse [&_th]:p-2 [&_th]:border [&_td]:p-2 [&_td]:border [&_img]:max-w-full [&_img]:rounded-xl [&_img]:my-3 ${className}`}
        dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(content) }}
      />
    );
  }

  // Sinon affichage texte avec conservation des retours à la ligne
  return (
    <p className={`leading-relaxed text-sm whitespace-pre-line ${baseTextClass} ${className}`}>
      {content}
    </p>
  );
};
export default RichTextEditor;

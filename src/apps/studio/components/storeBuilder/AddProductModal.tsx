import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { 
  X, Plus, Camera, Bot, FileText, Users, Check, AlertCircle, 
  Upload, Tag, ShoppingBag, Package, RefreshCw, Trash2, Edit3,
  Crown, Radio, Copy, ChevronDown, ChevronUp, Layers, CheckCircle2,
  Tv, Video, Palette, Percent, ExternalLink, Zap, Sliders, GraduationCap, Crop
} from 'lucide-react';
import { ProductImageCropperModal } from '../../../../components/common/ProductImageCropperModal';
import { InventoryProduct, StoreUser, StoreSubscription } from '../../../../types';
import { StoreProductItem, ProductVariant } from './types';
import { uploadProductImageToCloud } from '../../../../utils/cloudImageUpload';
import { supabase } from '../../../../lib/supabase';
import { formatCFA, playTapBeep, playValidationBeep, playCancelSound } from '../../../../utils/audio';
import { RichTextEditor } from './RichTextEditor';
import { stripHtmlToPlainText } from './AdaptiveProductRichText';
import { isLimitReached, triggerLimitReachedUpsell, triggerProFeatureUpsell, isFreePlan } from '../../../../utils/planFeatures';
import { useFeatureGate } from '../../../../hooks/useFeatureGate';
import { generateAIMedia } from '../../../../services/aiStudioService';
import { checkAndBlockDemoAction } from '../../../../utils/demoSecurityGuard';
import {
  fetchVendorFunnels,
  VendorFunnelSummary,
  saveProductModularFunnelRTDB,
  saveProductUltimateFunnelRTDB
} from '../../../../services/omniFunnelService';
import { buildPublicShopUrl } from '../../../../config/domains';
import { ensureMandatoryProductSlug } from '../../../../utils/slugEngine';
import { isSocialOrDirectVideoUrl, parseCatalogMediaUrl } from '../../../../utils/socialVideoEmbed';
import { CatalogMediaSourceModal } from './CatalogMediaSourceModal';
import {
  MerchantDiagnosticBuilder,
  createSupabaseDiagnosticService,
} from '../../../../modules/express-product-diagnostic';
import {
  MerchantNegotiationSettings,
  createSupabaseNegotiationService,
} from '../../../../modules/pro-negotiation-cookie';

const MarketingAIAssistantModal = React.lazy(() => import('../../../../components/MarketingAIAssistantModal').then(m => ({ default: m.MarketingAIAssistantModal })));
const AcademicUploadView = React.lazy(() => import('../../../../components/upload/AcademicUploadView').then(m => ({ default: m.AcademicUploadView || m.default })));

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductAdded: (product: InventoryProduct) => void;
  productToEdit?: InventoryProduct | null;
  onProductUpdated?: (product: InventoryProduct) => void;
  storeId: string;
  storeSlug?: string;
  existingCategories?: string[];
  currentUser?: StoreUser | null;
  subscription?: StoreSubscription | null;
  onOpenUpgrade?: () => void;
  currentProductCount?: number;
  availableProducts?: (InventoryProduct | StoreProductItem)[];
  initialCard?: number;
}

const COMMON_CATEGORIES = [
  'Alimentation',
  'Boissons',
  'Entretien',
  'Hygiène & Soins',
  'Épicerie',
  'Cosmétiques',
  'High-Tech',
  'Mode & Vêtements',
  'Snacks',
  'Divers'
];

const PRESET_SIZES = ['50ml', '100ml', 'S', 'M', 'L', 'XL', '128 Go', '256 Go'];

interface BulkProductDraft {
  id: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  description: string;
  richDescription?: string;
  badge?: string;
  keyFeatures?: string[];
  imageUrl: string;
  imageRef?: string;
  gallery: string[];
  galleryRefs?: string[];
  status: 'draft' | 'ready';
  selected: boolean;
  aiLoading?: boolean;
  aiError?: string;
}

function mergeSelectedDrafts(drafts: BulkProductDraft[]): BulkProductDraft[] {
  const selected = drafts.filter((d) => d.selected);
  if (selected.length < 2) return drafts;

  const [primary, ...rest] = selected;
  const extraImages = rest.flatMap((item) => [item.imageUrl, ...item.gallery]).filter(Boolean);
  const removedIds = new Set(rest.map((r) => r.id));

  return drafts
    .filter((d) => !removedIds.has(d.id))
    .map((d) =>
      d.id === primary.id
        ? {
            ...d,
            gallery: Array.from(new Set([...d.gallery, ...extraImages])),
            selected: false,
          }
        : d
    );
}

function parseCsvRows(csvText: string): Record<string, string>[] {
  const lines = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return [];
  const delim = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';

  const splitLine = (line: string) => {
    const out: string[] = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') { cur += '"'; i++; }
        else quoted = !quoted;
      } else if (ch === delim && !quoted) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().trim());
  return lines.slice(1).map((line) => {
    const vals = splitLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = vals[i] ?? ''; });
    return row;
  });
}

async function extractZipImages(zipFile: File): Promise<Map<string, Blob>> {
  const w = window as any;
  if (!w.JSZip) {
    await new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js';
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Chargement JSZip impossible'));
      document.body.appendChild(s);
    });
  }
  const zip = await w.JSZip.loadAsync(zipFile);
  const map = new Map<string, Blob>();
  for (const entry of Object.values(zip.files) as any[]) {
    if (entry.dir || !/\.(jpe?g|png|webp|gif)$/i.test(entry.name)) continue;
    const blob: Blob = await entry.async('blob');
    const base = (entry.name.split('/').pop() || entry.name).toLowerCase();
    map.set(base, blob);
    map.set(base.replace(/\.[^.]+$/, ''), blob);
  }
  return map;
}

function resolveCsvField(row: Record<string, string>, aliases: string[]): string {
  for (const key of aliases) {
    if (row[key] !== undefined && String(row[key]).trim() !== '') {
      return String(row[key]).trim();
    }
  }
  return '';
}

function inferCategoryFromText(text: string, categories: string[]): string {
  const low = text.toLowerCase();
  const exact = categories.find((c) => c && c !== 'Divers' && low.includes(c.toLowerCase()));
  if (exact) return exact;
  const keywordMap: Array<[string, RegExp]> = [
    ['Alimentation', /(riz|huile|pain|farine|pate|pâte|conserve|epice|épice|sucre|viande|poisson|miel|cafe|café|thé|aliment)/i],
    ['Boissons', /(jus|eau|soda|boisson|bouteille|vin|sirop|nectar)/i],
    ['Cosmétiques', /(serum|sérum|creme|crème|maquillage|rouge|parfum|huile corporelle|beaute|beauté|lotion|masque|gloss|fond de teint)/i],
    ['Hygiène & Soins', /(savon|shampoing|dentifrice|deodorant|déodorant|gel douche|soin|hygiene|hygiène|brosse)/i],
    ['High-Tech', /(telephone|téléphone|iphone|samsung|ecouteur|écouteur|casque|chargeur|cable|câble|pc|laptop|montre|tablette|tech|airpods|usb|bluetooth|batterie)/i],
    ['Mode & Vêtements', /(robe|t-shirt|tshirt|chemise|pantalon|jean|chaussure|basket|sneaker|sac|veste|pull|casquette|chapeau|mode|wax|boubou|hijab|bijou|bague|collier)/i],
    ['Entretien', /(lessive|javel|detergent|détergent|balai|serpillere|ménage|menage|nettoyant|liquide vaisselle)/i],
    ['Snacks', /(biscuit|chips|chocolat|bonbon|snack|gateau|gâteau|noix|arachide)/i],
  ];
  for (const [cat, regex] of keywordMap) {
    if (regex.test(low) && categories.includes(cat)) return cat;
  }
  return categories.includes('Divers') ? 'Divers' : (categories[0] || 'Divers');
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Lecture fichier impossible'));
    reader.readAsDataURL(file);
  });
}

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  onProductAdded,
  productToEdit = null,
  onProductUpdated,
  storeId,
  storeSlug,
  existingCategories = [],
  currentUser,
  subscription,
  onOpenUpgrade,
  currentProductCount = 0,
  availableProducts = [],
  initialCard
}) => {
  const { handlePremiumAction } = useFeatureGate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const catalogFileInputRef = useRef<HTMLInputElement>(null);
  const [catalogImageUrlInput, setCatalogImageUrlInput] = useState('');
  const [isCatalogSourceModalOpen, setIsCatalogSourceModalOpen] = useState(false);
  const card2Ref = useRef<HTMLDivElement>(null);
  const card3Ref = useRef<HTMLDivElement>(null);

  // CARTE 1 : Informations Essentielles
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Alimentation');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustomCat, setIsCustomCat] = useState(false);
  const [sellingPrice, setSellingPrice] = useState<string>('');
  const [originalPrice, setOriginalPrice] = useState<string>('');
  const [costPrice, setCostPrice] = useState<string>('');
  const [stock, setStock] = useState<number>(10);
  const [unit, setUnit] = useState('pièce');
  const [description, setDescription] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [richDescription, setRichDescription] = useState('');
  const [badge, setBadge] = useState<string>('');
  const [photoUrl, setPhotoUrl] = useState<string>('');
  const [hasLiveDemo, setHasLiveDemo] = useState(false);
  const [showDigitalVideoPreview, setShowDigitalVideoPreview] = useState(false);
  const [isAcademicUploadOpen, setIsAcademicUploadOpen] = useState(false);
  const [digitalFileUrl, setDigitalFileUrl] = useState('');
  const [digitalFileKey, setDigitalFileKey] = useState('');
  const [digitalFileName, setDigitalFileName] = useState('');
  const [linkedToLiveCoaching, setLinkedToLiveCoaching] = useState(true);
  const [codOnly, setCodOnly] = useState(false);
  const [mediaSlides, setMediaSlides] = useState<Array<{ id: string; type: 'image' | 'video'; url: string; title?: string }>>([]);
  const [catalogThumbShape, setCatalogThumbShape] = useState<'alternate' | 'rectangle' | 'round' | 'star'>('alternate');
  const [hasSavedDraft, setHasSavedDraft] = useState<boolean>(false);
  const [isDiagnosticBuilderOpen, setIsDiagnosticBuilderOpen] = useState<boolean>(false);
  const [isNegotiationSettingsOpen, setIsNegotiationSettingsOpen] = useState<boolean>(false);
  const resolvedProductId = productToEdit?.id || `prod_${storeId}_${(name || 'nouveau').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 24)}`;
  const [slideTypeInput, setSlideTypeInput] = useState<'image' | 'video'>('image');
  const [slideUrlInput, setSlideUrlInput] = useState('');
  const [slideTitleInput, setSlideTitleInput] = useState('');
  const [faqs, setFaqs] = useState<Array<{ id: string; question: string; answer: string }>>([]);
  const [faqQuestionInput, setFaqQuestionInput] = useState('');
  const [faqAnswerInput, setFaqAnswerInput] = useState('');
  const [affiliateEnabled, setAffiliateEnabled] = useState(false);
  const [affiliateCommissionPercent, setAffiliateCommissionPercent] = useState<number>(10);

  // CARTE 2 : Tunnel Dépliable (Optionnel : désactivé par défaut, activé uniquement si coché/sélectionné par le marchand)
  const [linkedFunnelId, setLinkedFunnelId] = useState<string | null>(null);
  const [hasModularFunnel, setHasModularFunnel] = useState<boolean>(false);
  const [useUltimateFunnel, setUseUltimateFunnel] = useState<boolean>(false);
  const [funnelDisplayMode, setFunnelDisplayMode] = useState<'drawer' | 'page'>('drawer');
  const [vendorFunnels, setVendorFunnels] = useState<VendorFunnelSummary[]>([]);
  const [loadingFunnels, setLoadingFunnels] = useState(false);
  const [copyFunnelToast, setCopyFunnelToast] = useState(false);

  // CARTE 3 : Boosters Thèmes Premium (Metafields Nanasore)
  const [isBoostersOpen, setIsBoostersOpen] = useState(false);
  const [isExpressMode, setIsExpressMode] = useState<boolean>(() => {
    if (productToEdit) return false;
    if (typeof window !== 'undefined') {
      return Boolean(localStorage.getItem('nana_express_onboarding_track'));
    }
    return false;
  });
  const [colorSwatches, setColorSwatches] = useState<Array<{ name: string; hex: string }>>([]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#0F4C3A');
  const [sizeOptions, setSizeOptions] = useState<string[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [keyFeatures, setKeyFeatures] = useState<string[]>(['', '', '']);
  const [routineVideoUrls, setRoutineVideoUrls] = useState<string[]>(['']);
  const [liveLotBadge, setLiveLotBadge] = useState<string>('');
  const [bundleProductIds, setBundleProductIds] = useState<string[]>([]);
  const [bundleDiscountPercent, setBundleDiscountPercent] = useState<number>(10);

  // UI State
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const activeStoreThemeId = useMemo(() => {
    try {
      const sid = currentUser?.storeId || storeId;
      return (
        (sid ? localStorage.getItem(`nana_tenant_${sid}_active_theme`) : null) ||
        localStorage.getItem('nana_express_onboarding_track') ||
        ''
      );
    } catch {
      return '';
    }
  }, [currentUser?.storeId, storeId]);
  const [isMarketingAIOpen, setIsMarketingAIOpen] = useState(false);
  const [isGeneratingFullAi, setIsGeneratingFullAi] = useState(false);

  // État de génération d'image produit IA
  const [isAiImageModalOpen, setIsAiImageModalOpen] = useState(false);
  const [aiImagePrompt, setAiImagePrompt] = useState('');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [aiImageError, setAiImageError] = useState<string | null>(null);

  // Ajout en masse : Mode Téléphone (multi-photos) & Mode Ordinateur (CSV + ZIP)
  const bulkCsvInputRef = useRef<HTMLInputElement>(null);
  const bulkZipInputRef = useRef<HTMLInputElement>(null);
  const bulkZipBlobsRef = useRef<Map<string, Blob>>(new Map());
  const bulkPreviewBlobMapRef = useRef<Map<string, Blob>>(new Map());
  const [bulkMode, setBulkMode] = useState<'none' | 'mobile' | 'desktop'>('none');
  const [bulkDrafts, setBulkDrafts] = useState<BulkProductDraft[]>([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkStatusMsg, setBulkStatusMsg] = useState<string | null>(null);
  const [bulkZipCount, setBulkZipCount] = useState(0);

  const availableCategories = useMemo(
    () => Array.from(new Set([...COMMON_CATEGORIES, ...existingCategories.filter((c) => c && c !== 'TOUS')])),
    [existingCategories]
  );

  // Chargement des tunnels du vendeur
  useEffect(() => {
    if (isOpen) {
      setLoadingFunnels(true);
      const effectiveStoreId = storeId || currentUser?.storeId || 'store-nana-1';
      fetchVendorFunnels(effectiveStoreId)
        .then((funnels) => {
          setVendorFunnels(funnels);
        })
        .catch((err) => {
          console.warn('Erreur chargement tunnels du vendeur:', err);
        })
        .finally(() => {
          setLoadingFunnels(false);
        });
    }
  }, [isOpen, storeId, currentUser]);

  // Support du ciblage in-context Studio (Carte 2 : Tunnel ou Carte 3 : Boosters)
  useEffect(() => {
    if (isOpen) {
      if (initialCard === 2) {
        setTimeout(() => {
          card2Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
      } else if (initialCard === 3) {
        setIsBoostersOpen(true);
        setTimeout(() => {
          card3Ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
      }
    }
  }, [isOpen, initialCard]);

  // Synchronisation avec productToEdit si mode modification
  useEffect(() => {
    if (isOpen) {
      if (productToEdit) {
        const rawEdit = productToEdit as any;
        const resolvedPrice = rawEdit.sellingPrice ?? rawEdit.price ?? rawEdit.salePrice;
        const resolvedPhoto = rawEdit.photoUrl || rawEdit.image || rawEdit.imageUrl || '';
        const existingMediaSlides = Array.isArray(rawEdit.mediaSlides) && rawEdit.mediaSlides.length > 0
          ? rawEdit.mediaSlides
          : Array.isArray(rawEdit.images || rawEdit.gallery)
            ? (rawEdit.images || rawEdit.gallery)
                .filter((u: any) => typeof u === 'string' && u.trim() && u.trim() !== resolvedPhoto)
                .map((u: string, i: number) => ({
                  id: `edit_img_${i}_${Date.now()}`,
                  type: 'image' as const,
                  url: u.trim(),
                  title: `Image ${i + 1}`,
                }))
            : [];

        setName(rawEdit.name || rawEdit.title || '');
        setCategory(rawEdit.category || 'Alimentation');
        setSellingPrice(resolvedPrice !== undefined && resolvedPrice !== null && resolvedPrice !== '' ? String(resolvedPrice) : '');
        setOriginalPrice(rawEdit.originalPrice ? String(rawEdit.originalPrice) : '');
        setCostPrice(rawEdit.costPrice ? String(rawEdit.costPrice) : '');
        setStock(rawEdit.stock !== undefined ? rawEdit.stock : (rawEdit.currentStock ?? 10));
        setUnit(rawEdit.unit || 'pièce');
        setDescription(rawEdit.richDescription || rawEdit.description || '');
        setRichDescription(rawEdit.richDescription || rawEdit.description || '');
        setShortDescription(rawEdit.shortDescription || '');
        setBadge(rawEdit.badge || '');
        setPhotoUrl(resolvedPhoto);
        setHasLiveDemo(Boolean(rawEdit.hasLiveDemo));
        setShowDigitalVideoPreview(Boolean(rawEdit.showDigitalVideoPreview));
        setDigitalFileUrl(String(rawEdit.digitalFileUrl || rawEdit.downloadUrl || ''));
        setDigitalFileKey(String(rawEdit.digitalFileKey || ''));
        setDigitalFileName(String(rawEdit.digitalFileName || ''));
        setLinkedToLiveCoaching(rawEdit.linkedToLiveCoaching !== false);
        setCodOnly(Boolean(rawEdit.codOnly));
        setMediaSlides(existingMediaSlides);
        setCatalogThumbShape((rawEdit.catalogThumbShape as any) || 'alternate');
        setHasSavedDraft(false);
        setFaqs(Array.isArray((productToEdit as any).faqs) ? (productToEdit as any).faqs : []);
        setAffiliateEnabled(Boolean((productToEdit as any).affiliateEnabled));
        setAffiliateCommissionPercent(Number((productToEdit as any).affiliateCommissionPercent) || 10);
        setLinkedFunnelId(productToEdit.linkedFunnelId || null);
        setHasModularFunnel(productToEdit.hasModularFunnel === true);
        setUseUltimateFunnel(productToEdit.hasModularFunnel !== true && Boolean(productToEdit.useUltimateFunnel));
        setFunnelDisplayMode(productToEdit.funnelDisplayMode || 'drawer');
        setIsCustomCat(false);
        setCustomCategory('');

        // Boosters
        setColorSwatches(productToEdit.colorSwatches || []);
        setSizeOptions(productToEdit.sizeOptions || []);
        setVariants(Array.isArray((productToEdit as any).variants) ? (productToEdit as any).variants : []);
        setKeyFeatures(
          productToEdit.keyFeatures && productToEdit.keyFeatures.length > 0 
            ? [...productToEdit.keyFeatures, '', '', ''].slice(0, 3) 
            : ['', '', '']
        );
        setRoutineVideoUrls(
          productToEdit.routineVideoUrls && productToEdit.routineVideoUrls.length > 0 
            ? productToEdit.routineVideoUrls 
            : ['']
        );
        setLiveLotBadge(productToEdit.liveLotBadge || '');
        setBundleProductIds(productToEdit.bundleProductIds || []);
        setBundleDiscountPercent(productToEdit.bundleDiscountPercent || 10);

        if (
          (productToEdit.colorSwatches && productToEdit.colorSwatches.length > 0) ||
          (productToEdit.sizeOptions && productToEdit.sizeOptions.length > 0) ||
          ((productToEdit as any).variants && (productToEdit as any).variants.length > 0) ||
          (productToEdit.keyFeatures && productToEdit.keyFeatures.length > 0) ||
          (productToEdit.routineVideoUrls && productToEdit.routineVideoUrls.length > 0) ||
          (productToEdit.bundleProductIds && productToEdit.bundleProductIds.length > 0) ||
          productToEdit.liveLotBadge
        ) {
          setIsBoostersOpen(true);
        } else {
          setIsBoostersOpen(false);
        }
      } else {
        // Restaurer automatiquement le brouillon localStorage (anti-perte lors d'un changement d'onglet sur mobile)
        let restored: any = null;
        try {
          const rawDraft = localStorage.getItem(`nana_add_product_draft_${storeId || 'default'}`);
          if (rawDraft) {
            const parsed = JSON.parse(rawDraft);
            if (parsed && (parsed.name || parsed.sellingPrice || parsed.photoUrl || parsed.description || (Array.isArray(parsed.mediaSlides) && parsed.mediaSlides.length > 0))) {
              restored = parsed;
            }
          }
        } catch {}

        setName(restored?.name || '');
        setCategory(restored?.category || 'Alimentation');
        setSellingPrice(restored?.sellingPrice || '');
        setOriginalPrice(restored?.originalPrice || '');
        setCostPrice(restored?.costPrice || '');
        setStock(typeof restored?.stock === 'number' ? restored.stock : 10);
        setUnit(restored?.unit || 'pièce');
        setDescription(restored?.description || '');
        setRichDescription(restored?.richDescription || '');
        setShortDescription(restored?.shortDescription || '');
        setBadge(restored?.badge || '');
        setPhotoUrl(restored?.photoUrl || '');
        setHasLiveDemo(Boolean(restored?.hasLiveDemo));
        setLinkedToLiveCoaching(true);
        setCodOnly(Boolean(restored?.codOnly));
        setMediaSlides(Array.isArray(restored?.mediaSlides) ? restored.mediaSlides : []);
        setCatalogThumbShape(restored?.catalogThumbShape || 'alternate');
        setHasSavedDraft(Boolean(restored));
        setFaqs(Array.isArray(restored?.faqs) ? restored.faqs : []);
        setLinkedFunnelId(null);
        setHasModularFunnel(true);
        setUseUltimateFunnel(false);
        setFunnelDisplayMode('drawer');
        setIsCustomCat(false);
        setCustomCategory('');

        // Reset boosters
        setColorSwatches([]);
        setSizeOptions([]);
        setVariants([]);
        setKeyFeatures(['', '', '']);
        setRoutineVideoUrls(['']);
        setLiveLotBadge('');
        setBundleProductIds([]);
        setBundleDiscountPercent(10);
        setIsBoostersOpen(false);
      }
      setErrorMsg(null);
    }
  }, [isOpen, productToEdit]);

  const draftStorageKey = `nana_add_product_draft_${storeId || 'default'}`;
  const modalOpenFlagKey = `nana_add_product_modal_open_${storeId || 'default'}`;

  const clearProductDraft = () => {
    try {
      localStorage.removeItem(draftStorageKey);
      localStorage.removeItem(modalOpenFlagKey);
    } catch {}
    setHasSavedDraft(false);
  };

  // Sauvegarde automatique en temps réel (anti-perte sur mobile lors d'un changement d'onglet ou d'application)
  useEffect(() => {
    if (!isOpen || productToEdit) return;
    try {
      localStorage.setItem(modalOpenFlagKey, '1');
    } catch {}

    const saveNow = () => {
      const hasContent = Boolean(
        name.trim() ||
          sellingPrice.trim() ||
          photoUrl.trim() ||
          description.trim() ||
          richDescription.trim() ||
          mediaSlides.length > 0
      );
      try {
        if (!hasContent) return;
        const payload = {
          name,
          category,
          sellingPrice,
          originalPrice,
          costPrice,
          stock,
          unit,
          description,
          richDescription,
          shortDescription,
          badge,
          photoUrl,
          hasLiveDemo,
          codOnly,
          mediaSlides,
          catalogThumbShape,
          faqs,
          updatedAt: Date.now(),
        };
        localStorage.setItem(draftStorageKey, JSON.stringify(payload));
        setHasSavedDraft(true);
      } catch {}
    };

    saveNow();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    window.addEventListener('pagehide', saveNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', saveNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    isOpen,
    productToEdit,
    draftStorageKey,
    modalOpenFlagKey,
    name,
    category,
    sellingPrice,
    originalPrice,
    costPrice,
    stock,
    unit,
    description,
    richDescription,
    shortDescription,
    badge,
    photoUrl,
    hasLiveDemo,
    codOnly,
    mediaSlides,
    catalogThumbShape,
    faqs,
  ]);

  // Liste des produits disponibles pour le bundle (Cross-sell)
  const candidateBundleProducts = useMemo(() => {
    let prods: any[] = [];
    if (availableProducts && availableProducts.length > 0) {
      prods = availableProducts;
    } else {
      try {
        const resolvedStoreId = storeId || currentUser?.storeId || 'store-nana-1';
        const cachedRaw = localStorage.getItem(`nana_tenant_${resolvedStoreId}_custom_store_products`);
        if (cachedRaw) prods = JSON.parse(cachedRaw);
      } catch {}
    }
    // Exclure le produit en cours d'édition
    const currentId = productToEdit?.id;
    return prods.filter((p: any) => p && p.id !== currentId).slice(0, 10);
  }, [availableProducts, storeId, currentUser, productToEdit]);

  // Nettoyage des URLs d'aperçu locales créées pour les brouillons en masse
  useEffect(() => {
    if (!isOpen) {
      bulkPreviewBlobMapRef.current.forEach((_, url) => {
        if (url.startsWith('blob:')) {
          try { URL.revokeObjectURL(url); } catch {}
        }
      });
      bulkPreviewBlobMapRef.current.clear();
    }
  }, [isOpen]);

  const detectOfferType = () =>
    activeStoreThemeId?.includes('service') || localStorage.getItem('nana_express_onboarding_track') === 'service'
      ? 'service'
      : activeStoreThemeId?.includes('digital') || localStorage.getItem('nana_express_onboarding_track') === 'digital'
      ? 'digital'
      : activeStoreThemeId?.includes('livestream') || localStorage.getItem('nana_express_onboarding_track') === 'livestream'
      ? 'livestream'
      : 'ecommerce';

  // Appel centralisé vers la vraie IA Gemini existante (/api/ai/product-description)
  const requestProductAi = async (params: {
    productName?: string;
    category?: string;
    price?: number;
    userPrompt?: string;
    existingDescription?: string;
    imageUrl?: string;
    imageBase64?: string;
    tone?: string;
  }) => {
    const aiRes = await fetch('/api/ai/product-description', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productName: (params.productName || '').trim(),
        category: params.category || '',
        price: Number(params.price) || 0,
        offerType: detectOfferType(),
        tone: params.tone || 'court',
        userPrompt: params.userPrompt || '',
        existingDescription: params.existingDescription || '',
        imageUrl: params.imageUrl || '',
        imageBase64: params.imageBase64 || '',
        mode: 'generate',
      }),
    });
    if (!aiRes.ok) {
      const errData = await aiRes.json().catch(() => ({}));
      throw new Error(errData?.error || 'Impossible de générer la description IA pour le moment.');
    }
    return aiRes.json();
  };

  // Génération complète en 1 clic grâce à la vraie IA Gemini (/api/ai/product-description)
  const handleGenerateAllWithAi = async () => {
    playTapBeep();
    setIsGeneratingFullAi(true);
    setErrorMsg(null);
    try {
      const prodName = name.trim();
      try {
        const aiData = await requestProductAi({
          productName: prodName,
          category,
          price: Number(sellingPrice) || 0,
          userPrompt: keyFeatures.filter(Boolean).join(', '),
          existingDescription: richDescription || description || '',
          imageUrl: photoUrl || '',
          tone: 'court',
        });
        if (!prodName && aiData?.suggestedName) {
          setName(aiData.suggestedName);
        }
        if (aiData?.html) {
          setDescription(aiData.html);
          setRichDescription(aiData.html);
        }
        if (Array.isArray(aiData?.keyFeatures) && aiData.keyFeatures.length > 0) {
          setKeyFeatures(aiData.keyFeatures);
        }
        if (!badge && aiData?.badge) {
          setBadge(aiData.badge);
        }
      } catch (aiErr: any) {
        setErrorMsg(aiErr?.message || 'Impossible de générer la description IA pour le moment.');
      }

      if (!photoUrl) {
        try {
          const prompt = `Photo studio professionnelle 4K de ${prodName} (${category || 'e-commerce'}), packshot commercial haut de gamme sur fond neutre épuré, éclairage publicitaire doux`;
          const result = await generateAIMedia({
            type: 'image',
            prompt,
            options: { storeId: currentUser?.storeId || storeId }
          });
          if (result && result.mediaUrl) {
            setPhotoUrl(result.mediaUrl);
          }
        } catch (imgErr: any) {
          console.warn("Génération photo IA directe indisponible :", imgErr);
          setErrorMsg(`Description IA générée ! Note : la génération d'image IA est momentanément indisponible (${imgErr?.message || 'service image hors ligne'}). Vous pouvez téléverser votre photo.`);
        }
      }
      playValidationBeep();
    } catch (err: any) {
      console.error("Erreur génération IA :", err);
      setErrorMsg(err?.message || 'Erreur lors de la génération IA.');
    } finally {
      setIsGeneratingFullAi(false);
    }
  };

  // Compression WebP Haute Fidélité (1600px) + Upload Direct Amazon S3
  const [pendingCrop, setPendingCrop] = useState<{
    src: string;
    file?: File;
    fileName?: string;
    isObjectUrl?: boolean;
  } | null>(null);

  const closePendingCrop = () => {
    if (pendingCrop?.isObjectUrl && pendingCrop.src) {
      try {
        URL.revokeObjectURL(pendingCrop.src);
      } catch {}
    }
    setPendingCrop(null);
  };

  const uploadFinalProductPhoto = async (file: File) => {
    setIsUploadingPhoto(true);
    try {
      const res = await uploadProductImageToCloud(file, 1600, { folder: 'product-images' });
      if (res?.url) {
        setPhotoUrl(res.url);
        playValidationBeep();
      }
    } catch (err) {
      console.warn('[AddProductModal] Erreur upload photo:', err);
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const updateBulkDraft = (id: string, patch: Partial<BulkProductDraft>) => {
    setBulkDrafts((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeBulkDraft = (id: string) => {
    playTapBeep();
    setBulkDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const generateAiForDraft = async (draft: BulkProductDraft, idx: number, total: number, file?: File) => {
    updateBulkDraft(draft.id, { aiLoading: true, aiError: undefined });
    try {
      let imageBase64 = '';
      if (file) {
        try {
          imageBase64 = await readFileAsDataUrl(file);
        } catch {}
      }
      const cleanBaseName = file
        ? file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()
        : draft.name;
      const aiData = await requestProductAi({
        productName: file ? '' : draft.name,
        category: '',
        price: draft.price || 0,
        userPrompt: `Article #${idx + 1}/${total}${cleanBaseName ? ` (indice: ${cleanBaseName})` : ''}. Rédige un titre, une description et des arguments UNIQUES et distincts des autres articles du lot. Catégories disponibles: ${availableCategories.join(', ')}.`,
        imageUrl: draft.imageUrl.startsWith('blob:') ? '' : draft.imageUrl,
        imageBase64,
        tone: 'court',
      });
      const plainDesc = stripHtmlToPlainText(aiData?.html || '').trim();
      const suggestedTitle = (aiData?.suggestedName || '').trim() || cleanBaseName || `Produit ${idx + 1}`;
      const inferredCategory =
        (typeof aiData?.category === 'string' && aiData.category.trim()) ||
        inferCategoryFromText(`${suggestedTitle} ${plainDesc} ${cleanBaseName}`, availableCategories);
      updateBulkDraft(draft.id, {
        name: suggestedTitle,
        category: inferredCategory,
        description: plainDesc,
        richDescription: aiData?.html || '',
        badge: typeof aiData?.badge === 'string' ? aiData.badge : '',
        keyFeatures: Array.isArray(aiData?.keyFeatures) ? aiData.keyFeatures : [],
        status: 'ready',
        aiLoading: false,
      });
      return { suggestedTitle };
    } catch (err: any) {
      updateBulkDraft(draft.id, {
        aiLoading: false,
        aiError: err?.message || 'IA indisponible',
      });
      return null;
    }
  };

  const handleBulkMobilePhotos = async (files: File[]) => {
    if (!files.length) return;
    setBulkMode('mobile');
    setErrorMsg(null);
    setBulkProcessing(true);
    setBulkStatusMsg(`Préparation de ${files.length} photo(s) et analyse IA individuelle...`);

    const created: Array<{ draft: BulkProductDraft; file: File }> = files.map((file, i) => {
      const previewUrl = URL.createObjectURL(file);
      bulkPreviewBlobMapRef.current.set(previewUrl, file);
      const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
      const draft: BulkProductDraft = {
        id: `bulk_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        sku: '',
        name: baseTitle || `Produit ${i + 1}`,
        price: 0,
        stock: 10,
        category: inferCategoryFromText(baseTitle, availableCategories),
        description: '',
        imageUrl: previewUrl,
        gallery: [],
        status: 'draft',
        selected: false,
        aiLoading: true,
      };
      return { draft, file };
    });

    setBulkDrafts((prev) => [...prev, ...created.map((c) => c.draft)]);

    const seenNames = new Set<string>(bulkDrafts.map((d) => d.name.trim().toLowerCase()).filter(Boolean));
    for (let i = 0; i < created.length; i++) {
      const { draft, file } = created[i];
      setBulkStatusMsg(`IA en cours : image ${i + 1}/${created.length} (${file.name})...`);

      // Upload image via le pipeline cloud existant
      let finalUrl = draft.imageUrl;
      try {
        const res = await uploadProductImageToCloud(file, 1600, { folder: 'product-images' });
        if (res?.url) {
          finalUrl = res.url;
          updateBulkDraft(draft.id, { imageUrl: res.url });
        }
      } catch (upErr) {
        console.warn('[AddProductModal] Upload multi-photo différé:', upErr);
      }

      // Appel IA distinct par image pour titre, catégorie & description uniques
      const aiResult = await generateAiForDraft({ ...draft, imageUrl: finalUrl }, i, created.length, file);
      if (aiResult?.suggestedTitle) {
        const lower = aiResult.suggestedTitle.toLowerCase();
        if (seenNames.has(lower)) {
          updateBulkDraft(draft.id, { name: `${aiResult.suggestedTitle} (${i + 1})` });
        } else {
          seenNames.add(lower);
        }
      }
    }

    setBulkProcessing(false);
    setBulkStatusMsg(`${created.length} brouillon(s) prêt(s). Cochez les photos d'un même produit pour les regrouper.`);
    playValidationBeep();
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    playTapBeep();
    if (!productToEdit && (files.length > 1 || bulkMode === 'mobile')) {
      await handleBulkMobilePhotos(files);
      return;
    }

    const file = files[0];
    const previewUrl = URL.createObjectURL(file);
    setPendingCrop({
      src: previewUrl,
      file,
      fileName: file.name,
      isObjectUrl: true,
    });
  };

  const registerZipBlobPreview = (blob: Blob): string => {
    const url = URL.createObjectURL(blob);
    bulkPreviewBlobMapRef.current.set(url, blob);
    return url;
  };

  const matchImagesFromZipMap = (
    sku: string,
    imageRef: string,
    galleryRefs: string[],
    zipMap: Map<string, Blob>
  ): { imageUrl: string; gallery: string[] } => {
    const findBlob = (raw: string): Blob | undefined => {
      const k = raw.trim().toLowerCase();
      if (!k) return undefined;
      const base = (k.split('/').pop() || k).toLowerCase();
      return zipMap.get(base) || zipMap.get(base.replace(/\.[^.]+$/, ''));
    };

    let mainUrl = /^https?:\/\//i.test(imageRef) ? imageRef : '';
    const extraUrls: string[] = [];

    if (!mainUrl && imageRef) {
      const b = findBlob(imageRef);
      if (b) mainUrl = registerZipBlobPreview(b);
    }

    if (sku) {
      const skuLow = sku.trim().toLowerCase();
      if (!mainUrl) {
        const direct = zipMap.get(skuLow);
        if (direct) mainUrl = registerZipBlobPreview(direct);
      }
      // Appariement des vues secondaires : SKU_1, SKU-2, etc.
      const seenBlobs = new Set<Blob>();
      const sortedEntries = Array.from(zipMap.entries())
        .filter(([k]) => !k.includes('.') && (k === skuLow || k.startsWith(`${skuLow}_`) || k.startsWith(`${skuLow}-`)))
        .sort(([a], [b]) => a.localeCompare(b));
      for (const [, blob] of sortedEntries) {
        if (seenBlobs.has(blob)) continue;
        seenBlobs.add(blob);
        if (!mainUrl) mainUrl = registerZipBlobPreview(blob);
        else extraUrls.push(registerZipBlobPreview(blob));
      }
    }

    for (const ref of galleryRefs) {
      if (/^https?:\/\//i.test(ref)) extraUrls.push(ref);
      else {
        const b = findBlob(ref);
        if (b) extraUrls.push(registerZipBlobPreview(b));
      }
    }

    return { imageUrl: mainUrl, gallery: Array.from(new Set(extraUrls.filter(Boolean))) };
  };

  const handleBulkCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    playTapBeep();
    setErrorMsg(null);
    setBulkMode('desktop');
    try {
      const text = await file.text();
      const rows = parseCsvRows(text);
      if (rows.length === 0) {
        setErrorMsg('CSV vide ou invalide. Vérifiez la ligne d’en-tête et le séparateur (, ou ;).');
        return;
      }
      const zipMap = bulkZipBlobsRef.current;
      const imported: BulkProductDraft[] = rows.map((row, i) => {
        const sku = resolveCsvField(row, ['sku', 'ref', 'reference', 'référence', 'code']);
        const nameVal = resolveCsvField(row, ['name', 'nom', 'title', 'titre', 'produit', 'article']);
        const catVal = resolveCsvField(row, ['category', 'categorie', 'catégorie']);
        const priceRaw = resolveCsvField(row, ['price', 'prix', 'sellingprice', 'tarif', 'montant']).replace(/\s/g, '').replace(',', '.');
        const stockRaw = resolveCsvField(row, ['stock', 'qty', 'quantite', 'quantité']);
        const descVal = resolveCsvField(row, ['description', 'desc', 'details', 'détails']);
        const imgRef = resolveCsvField(row, ['image', 'image_url', 'imageurl', 'photo', 'filename', 'fichier']);
        const galRaw = resolveCsvField(row, ['gallery', 'galerie', 'images']);
        const galRefs = galRaw ? galRaw.split(/[|;]/).map((s) => s.trim()).filter(Boolean) : [];
        const matched = matchImagesFromZipMap(sku, imgRef, galRefs, zipMap);
        return {
          id: `csv_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          sku,
          name: nameVal || sku || `Produit CSV ${i + 1}`,
          price: Math.max(0, Number(priceRaw) || 0),
          stock: Math.max(0, parseInt(stockRaw, 10) || 0),
          category: catVal || inferCategoryFromText(`${nameVal} ${descVal}`, availableCategories),
          description: descVal,
          imageUrl: matched.imageUrl || (!/^https?:\/\//i.test(imgRef) ? '' : imgRef),
          imageRef: imgRef || undefined,
          gallery: matched.gallery,
          galleryRefs: galRefs.length > 0 ? galRefs : undefined,
          status: nameVal && Number(priceRaw) > 0 ? 'ready' : 'draft',
          selected: false,
        };
      });
      setBulkDrafts(imported);
      const matchedCount = imported.filter((d) => Boolean(d.imageUrl)).length;
      setBulkStatusMsg(`${imported.length} ligne(s) CSV importée(s)${zipMap.size > 0 ? ` • ${matchedCount} image(s) appariée(s) depuis le ZIP` : ''}.`);
      playValidationBeep();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la lecture du CSV.');
    }
  };

  const handleBulkZipImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    playTapBeep();
    setErrorMsg(null);
    setBulkMode('desktop');
    setBulkProcessing(true);
    setBulkStatusMsg('Extraction du ZIP d’images en cours...');
    try {
      const zipMap = await extractZipImages(file);
      bulkZipBlobsRef.current = zipMap;
      const uniqueFiles = new Set(Array.from(zipMap.values())).size;
      setBulkZipCount(uniqueFiles);

      let matchedCount = 0;
      setBulkDrafts((prev) =>
        prev.map((d) => {
          if (d.imageUrl && d.imageUrl.startsWith('http')) return d;
          const m = matchImagesFromZipMap(d.sku, d.imageRef || d.name, d.galleryRefs || [], zipMap);
          const nextImg = d.imageUrl || m.imageUrl;
          const nextGal = Array.from(new Set([...d.gallery, ...m.gallery.filter((u) => u !== nextImg)]));
          if (nextImg) matchedCount++;
          return { ...d, imageUrl: nextImg, gallery: nextGal };
        })
      );
      setBulkStatusMsg(`${uniqueFiles} image(s) extraite(s) du ZIP${bulkDrafts.length > 0 ? ` • ${matchedCount}/${bulkDrafts.length} produit(s) apparié(s)` : '. Importez maintenant votre CSV.'}`);
      playValidationBeep();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de l’extraction du ZIP.');
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleMergeBulkSelection = () => {
    const count = bulkDrafts.filter((d) => d.selected).length;
    if (count < 2) return;
    playTapBeep();
    setBulkDrafts((prev) => mergeSelectedDrafts(prev));
    setBulkStatusMsg(`${count} brouillons regroupés : les images supplémentaires sont dans la galerie.`);
    playValidationBeep();
  };

  const handleRunAiOnBulkDrafts = async () => {
    const targets = bulkDrafts.filter((d) => d.selected || !d.description.trim());
    if (targets.length === 0) return;
    playTapBeep();
    setBulkProcessing(true);
    for (let i = 0; i < targets.length; i++) {
      setBulkStatusMsg(`IA sur ${i + 1}/${targets.length} : ${targets[i].name}...`);
      await generateAiForDraft(targets[i], i, targets.length);
    }
    setBulkProcessing(false);
    setBulkStatusMsg(`Enrichissement IA terminé sur ${targets.length} ligne(s).`);
    playValidationBeep();
  };

  const handlePublishBulkDrafts = async () => {
    if (checkAndBlockDemoAction(currentUser)) {
      onClose();
      return;
    }
    setErrorMsg(null);
    if (bulkDrafts.length === 0) return;

    const invalid = bulkDrafts.find((d) => !d.name.trim() || !(Number(d.price) > 0));
    if (invalid) {
      setErrorMsg(`Complétez le nom et un prix > 0 F CFA pour : « ${invalid.name || 'Sans nom'} ».`);
      return;
    }

    if (isFreePlan(subscription) && (currentProductCount || 0) + bulkDrafts.length > 3) {
      triggerLimitReachedUpsell('PRODUCTS', currentProductCount || 0, 3, 'produits');
      return;
    }

    setBulkProcessing(true);
    playTapBeep();
    try {
      const resolvedStoreId = storeId || currentUser?.storeId || 'store-nana-1';
      const uploadIfLocalBlob = async (url: string, fallbackName: string): Promise<string> => {
        if (!url || !url.startsWith('blob:')) return url;
        const blob = bulkPreviewBlobMapRef.current.get(url);
        if (!blob) return '';
        const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        const safeName = `${fallbackName.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 32) || 'product'}.${ext}`;
        const f = blob instanceof File ? blob : new File([blob], safeName, { type: blob.type || 'image/jpeg' });
        const res = await uploadProductImageToCloud(f, 1600, { folder: 'product-images' });
        return res?.url || '';
      };

      const builtProducts: Array<InventoryProduct & { sku?: string; gallery?: string[]; status?: string }> = [];
      for (let i = 0; i < bulkDrafts.length; i++) {
        const d = bulkDrafts[i];
        setBulkStatusMsg(`Publication ${i + 1}/${bulkDrafts.length} : ${d.name}...`);
        const trimmedName = d.name.trim();
        const priceNum = Number(d.price);
        const resolvedCat = d.category.trim() || 'Divers';
        const productId = typeof crypto !== 'undefined' && crypto.randomUUID
          ? `prod-${crypto.randomUUID()}`
          : `prod-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}`;
        const finalSlug = ensureMandatoryProductSlug({ id: productId, name: trimmedName });
        const uploadedMain = await uploadIfLocalBlob(d.imageUrl, d.sku || trimmedName);
        const uploadedGallery: string[] = [];
        for (let g = 0; g < d.gallery.length; g++) {
          const gu = await uploadIfLocalBlob(d.gallery[g], `${d.sku || trimmedName}_g${g + 1}`);
          if (gu && gu !== uploadedMain && !uploadedGallery.includes(gu)) uploadedGallery.push(gu);
        }
        const plainDesc = stripHtmlToPlainText(d.description || d.richDescription || '').trim();
        const richHtml = d.richDescription && plainDesc === stripHtmlToPlainText(d.richDescription).trim()
          ? d.richDescription
          : plainDesc ? `<p>${plainDesc.replace(/\n/g, '<br/>')}</p>` : '';

        builtProducts.push({
          id: productId,
          storeId: resolvedStoreId,
          slug: finalSlug,
          productSlug: finalSlug,
          name: trimmedName,
          category: resolvedCat,
          sellingPrice: priceNum,
          costPrice: Math.round(priceNum * 0.75),
          stock: Math.max(0, Number(d.stock) || 0),
          unit: 'pièce',
          keywords: [trimmedName.toLowerCase(), resolvedCat.toLowerCase(), d.sku.toLowerCase(), ...trimmedName.toLowerCase().split(/\s+/)].filter(Boolean),
          photoUrl: uploadedMain || '',
          description: plainDesc,
          richDescription: richHtml,
          shortDescription: plainDesc.slice(0, 160),
          badge: d.badge || '',
          keyFeatures: d.keyFeatures && d.keyFeatures.length > 0 ? d.keyFeatures : undefined,
          mediaSlides: uploadedGallery.map((url, idx) => ({ id: `gal_${Date.now()}_${i}_${idx}`, type: 'image' as const, url })),
          images: Array.from(new Set([uploadedMain, ...uploadedGallery].filter(Boolean))),
          sku: d.sku || undefined,
          gallery: uploadedGallery,
          status: 'published',
        } as any);
      }

      // 1. Sauvegarde locale groupée sans écrasement
      try {
        const customKey = `nana_tenant_${resolvedStoreId}_custom_store_products`;
        const existingCustom: InventoryProduct[] = JSON.parse(localStorage.getItem(customKey) || '[]');
        const newIds = new Set(builtProducts.map((p) => p.id));
        const updatedCustom = [...builtProducts, ...existingCustom.filter((p) => !newIds.has(p.id))];
        localStorage.setItem(customKey, JSON.stringify(updatedCustom));

        const invKey = `nana_tenant_${resolvedStoreId}_inventory`;
        const existingInv: InventoryProduct[] = JSON.parse(localStorage.getItem(invKey) || '[]');
        const updatedInv = [...builtProducts, ...existingInv.filter((p) => !newIds.has(p.id))];
        localStorage.setItem(invKey, JSON.stringify(updatedInv));

        // 2. Persistance Supabase app_registry + table products (avec fallback si sku/gallery/status absents)
        try {
          await supabase.from('app_registry').upsert({
            key: `products_${resolvedStoreId}`,
            name: 'store_products',
            tenant_id: resolvedStoreId,
            module_key: 'products',
            config_json: { products: updatedCustom, updated_at: new Date().toISOString() },
            updated_at: new Date().toISOString(),
          }, { onConflict: 'key' });

          const cleanSlug = (storeSlug || resolvedStoreId).replace(/^store-/, '');
          if (cleanSlug && cleanSlug !== resolvedStoreId) {
            await supabase.from('app_registry').upsert({
              key: `products_${cleanSlug}`,
              name: 'store_products',
              tenant_id: cleanSlug,
              module_key: 'products',
              config_json: { products: updatedCustom, updated_at: new Date().toISOString() },
              updated_at: new Date().toISOString(),
            }, { onConflict: 'key' });
          }

          const isStoreUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedStoreId);
          for (const prod of builtProducts) {
            const prodUuid = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : undefined;
            if (!prodUuid) continue;
            const baseRow: Record<string, any> = {
              id: prodUuid,
              name: prod.name,
              price: prod.sellingPrice,
              stock: prod.stock,
              image_url: prod.photoUrl || '',
              vendor_id: resolvedStoreId,
              slug: prod.slug,
              ...(isStoreUUID ? { tenant_id: resolvedStoreId } : {}),
            };
            const { error: upErr } = await supabase.from('products').upsert({
              ...baseRow,
              sku: prod.sku || null,
              gallery: prod.gallery || [],
              status: 'published',
            }, { onConflict: 'id' });
            if (upErr && /sku|gallery|status|PGRST204|42703/i.test(`${upErr.code || ''} ${upErr.message || ''}`)) {
              await supabase.from('products').upsert(baseRow, { onConflict: 'id' });
            }
          }
        } catch (sbErr) {
          console.warn('[Studio Supabase] Erreur persistance lot produits :', sbErr);
        }
      } catch {}

      playValidationBeep();
      builtProducts.forEach((p) => onProductAdded(p));
      setBulkDrafts([]);
      setBulkStatusMsg(null);
      setBulkMode('none');
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de la publication groupée.');
    } finally {
      setBulkProcessing(false);
    }
  };

  const handleCopyFunnelLink = async () => {
    if (!linkedFunnelId) return;
    playTapBeep();
    const storeSlug = (currentUser?.storeId || storeId || 'boutique').replace(/^store-/, '');
    const urlToCopy = buildPublicShopUrl(storeSlug, { funnelSlugOrId: linkedFunnelId });

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(urlToCopy);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = urlToCopy;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      playValidationBeep();
      setCopyFunnelToast(true);
      setTimeout(() => setCopyFunnelToast(false), 2500);
    } catch (err) {
      console.warn("Erreur copie lien tunnel :", err);
    }
  };

  // Gestion des couleurs
  const handleAddColor = () => {
    if (!newColorName.trim()) return;
    playTapBeep();
    setColorSwatches(prev => [...prev, { name: newColorName.trim(), hex: newColorHex }]);
    setNewColorName('');
  };

  const handleRemoveColor = (idx: number) => {
    playTapBeep();
    setColorSwatches(prev => prev.filter((_, i) => i !== idx));
  };

  // Gestion des tailles
  const handleToggleSize = (size: string) => {
    playTapBeep();
    setSizeOptions(prev => 
      prev.includes(size) ? prev.filter(s => s !== size) : [...prev, size]
    );
  };

  const handleAddCustomSize = () => {
    const trimmed = customSizeInput.trim();
    if (!trimmed) return;
    playTapBeep();
    if (!sizeOptions.includes(trimmed)) {
      setSizeOptions(prev => [...prev, trimmed]);
    }
    setCustomSizeInput('');
  };

  // Gestion du bundle sélectionné
  const handleToggleBundleProduct = (prodId: string) => {
    playTapBeep();
    setBundleProductIds(prev => {
      if (prev.includes(prodId)) {
        return prev.filter(id => id !== prodId);
      }
      if (prev.length >= 2) {
        // Remplacer le 2ème élément si déjà 2
        return [prev[0], prodId];
      }
      return [...prev, prodId];
    });
  };

  // Calcul du prix total du pack bundle
  const bundleCalculation = useMemo(() => {
    const mainPrice = Number(sellingPrice) || 0;
    const selectedProds = candidateBundleProducts.filter((p: any) => bundleProductIds.includes(p.id));
    const extraTotal = selectedProds.reduce((sum: number, p: any) => sum + (Number(p.sellingPrice || p.price) || 0), 0);
    const regularTotal = mainPrice + extraTotal;
    const discountFactor = (100 - (bundleDiscountPercent || 0)) / 100;
    const discountedTotal = Math.round(regularTotal * discountFactor);
    const savings = regularTotal - discountedTotal;
    return {
      selectedProds,
      regularTotal,
      discountedTotal,
      savings
    };
  }, [sellingPrice, candidateBundleProducts, bundleProductIds, bundleDiscountPercent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checkAndBlockDemoAction(currentUser)) {
      onClose();
      return;
    }
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg("Veuillez saisir le nom de l'article.");
      return;
    }

    if (!productToEdit && isLimitReached(subscription, 'PRODUCTS', currentProductCount || 0)) {
      triggerLimitReachedUpsell('PRODUCTS', currentProductCount || 0, 3, 'produits');
      return;
    }

    const priceNum = Number(sellingPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      setErrorMsg("Veuillez renseigner un prix de vente valide supérieur à 0 F CFA.");
      return;
    }

    const resolvedCategory = isCustomCat && customCategory.trim() 
      ? customCategory.trim() 
      : category;

    setLoading(true);
    playTapBeep();

    try {
      const productId = productToEdit?.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? `prod-${crypto.randomUUID()}` : `prod-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`);
      const originalPriceNum = originalPrice ? Number(originalPrice) : undefined;
      const costPriceNum = costPrice ? Number(costPrice) : Math.round(priceNum * 0.75);

      const resolvedStoreId = storeId || currentUser?.storeId || 'store-nana-1';

      // Filtrer les keyFeatures, routineVideoUrls et exclure les URLs blob: éphémères
      const isPersistableMediaUrl = (u?: string) => {
        const clean = String(u || '').trim();
        return Boolean(clean) && !clean.toLowerCase().startsWith('blob:');
      };
      const safePhotoUrl = isPersistableMediaUrl(photoUrl) ? photoUrl.trim() : '';
      const safeMediaSlides = mediaSlides.filter((s) => s && isPersistableMediaUrl(s.url));
      const cleanKeyFeatures = keyFeatures.map(f => f.trim()).filter(Boolean);
      const cleanRoutineUrls = routineVideoUrls.map(u => u.trim()).filter(isPersistableMediaUrl);
      const primaryVideoUrl =
        safeMediaSlides.find((s) => s.type === 'video' || isSocialOrDirectVideoUrl(s.url))?.url ||
        cleanRoutineUrls[0] ||
        undefined;

      const finalSlug = ensureMandatoryProductSlug({
        id: productId,
        name: trimmedName,
        slug: productToEdit?.slug || productToEdit?.productSlug
      });

      const cleanPlainDescription = stripHtmlToPlainText(richDescription || description).trim();

      const resolvedProduct: InventoryProduct = {
        id: productId,
        storeId: resolvedStoreId,
        slug: finalSlug,
        productSlug: finalSlug,
        name: trimmedName,
        category: resolvedCategory,
        sellingPrice: priceNum,
        originalPrice: originalPriceNum && originalPriceNum > priceNum ? originalPriceNum : undefined,
        costPrice: costPriceNum,
        stock: Number(stock) || 0,
        unit: unit.trim() || 'pièce',
        keywords: [
          trimmedName.toLowerCase(),
          resolvedCategory.toLowerCase(),
          ...trimmedName.toLowerCase().split(/\s+/)
        ].filter(Boolean),
        photoUrl: safePhotoUrl,
        ...(primaryVideoUrl ? { videoUrl: primaryVideoUrl } : {}),
        description: cleanPlainDescription || (richDescription || description).trim() || '',
        richDescription: (richDescription || description).trim() || '',
        shortDescription: (stripHtmlToPlainText(shortDescription) || cleanPlainDescription).slice(0, 160) || '',
        badge: badge.trim() || '',
        hasLiveDemo: Boolean(hasLiveDemo),
        showDigitalVideoPreview: Boolean(showDigitalVideoPreview),
        digitalFileUrl: digitalFileUrl || undefined,
        digitalFileKey: digitalFileKey || undefined,
        digitalFileName: digitalFileName || undefined,
        isDigital: Boolean(digitalFileUrl || activeStoreThemeId?.includes('digital')),
        linkedToLiveCoaching: Boolean(linkedToLiveCoaching),
        codOnly: Boolean(codOnly),
        mediaSlides: safeMediaSlides,
        catalogThumbShape,
        images: Array.from(
          new Set(
            [
              safePhotoUrl,
              ...safeMediaSlides
                .filter((s) => s && s.type === 'image' && s.url)
                .map((s) => String(s.url).trim())
            ].filter(Boolean)
          )
        ),
        faqs,
        affiliateEnabled: Boolean(affiliateEnabled),
        affiliateCommissionPercent: Boolean(affiliateEnabled) ? Math.max(1, Math.min(80, Number(affiliateCommissionPercent) || 10)) : 0,
        linkedFunnelId: linkedFunnelId || (hasModularFunnel ? finalSlug : null),
        hasModularFunnel: Boolean(hasModularFunnel),
        useUltimateFunnel: !hasModularFunnel && Boolean(useUltimateFunnel),
        modular_funnel: productToEdit?.modular_funnel || (hasModularFunnel ? {
          id: linkedFunnelId || finalSlug,
          slug: linkedFunnelId || finalSlug,
          funnelType: 'modular',
          funnelStudio: 'nana_studio_3',
          linkPrefix: 't',
          title: trimmedName,
          description: cleanPlainDescription,
          salePrice: priceNum,
          originalPrice: originalPriceNum || Math.round(priceNum * 1.5),
          active: true
        } : undefined),
        ultimate_funnel: productToEdit?.ultimate_funnel || (!hasModularFunnel && useUltimateFunnel ? {
          id: linkedFunnelId || finalSlug,
          slug: linkedFunnelId || finalSlug,
          funnelType: 'ultimate',
          linkPrefix: 'f',
          title: trimmedName,
          salePrice: priceNum,
          originalPrice: originalPriceNum || Math.round(priceNum * 1.5),
          active: true
        } : undefined),
        funnelDisplayMode: funnelDisplayMode || 'drawer',
        // Boosters Multi-Thèmes (Metafields Nanasore)
        colorSwatches: colorSwatches.length > 0 ? colorSwatches : undefined,
        sizeOptions: sizeOptions.length > 0 ? sizeOptions : undefined,
        variants: variants.length > 0 ? variants : undefined,
        keyFeatures: cleanKeyFeatures.length > 0 ? cleanKeyFeatures : undefined,
        routineVideoUrls: cleanRoutineUrls.length > 0 ? cleanRoutineUrls : undefined,
        bundleProductIds: bundleProductIds.length > 0 ? bundleProductIds : undefined,
        bundleDiscountPercent: bundleProductIds.length > 0 && bundleDiscountPercent > 0 ? bundleDiscountPercent : undefined,
        liveLotBadge: liveLotBadge.trim() ? liveLotBadge.trim() : undefined
      };

      // 1. Sauvegarde locale immédiate dans le cache boutique
      try {
        const customKey = `nana_tenant_${resolvedStoreId}_custom_store_products`;
        const existingRaw = localStorage.getItem(customKey);
        const existing: InventoryProduct[] = existingRaw ? JSON.parse(existingRaw) : [];
        const updatedCustom = [resolvedProduct, ...existing.filter((p) => p.id !== productId)];
        localStorage.setItem(customKey, JSON.stringify(updatedCustom));

        const invKey = `nana_tenant_${resolvedStoreId}_inventory`;
        const existingInvRaw = localStorage.getItem(invKey);
        const existingInv: InventoryProduct[] = existingInvRaw ? JSON.parse(existingInvRaw) : [];
        const updatedInv = [resolvedProduct, ...existingInv.filter((p) => p.id !== productId)];
        localStorage.setItem(invKey, JSON.stringify(updatedInv));

        // 1-bis. Persistance Supabase SQL instantanée (accessible de tous les navigateurs & nsore.shop)
        try {
          await supabase
            .from('app_registry')
            .upsert({
              key: `products_${resolvedStoreId}`,
              name: 'store_products',
              tenant_id: resolvedStoreId,
              module_key: 'products',
              config_json: {
                products: updatedCustom,
                updated_at: new Date().toISOString()
              },
              updated_at: new Date().toISOString()
            }, { onConflict: 'key' });

          const cleanSlug = (storeSlug || resolvedStoreId).replace(/^store-/, '');
          if (cleanSlug && cleanSlug !== resolvedStoreId) {
            await supabase
              .from('app_registry')
              .upsert({
                key: `products_${cleanSlug}`,
                name: 'store_products',
                tenant_id: cleanSlug,
                module_key: 'products',
                config_json: {
                  products: updatedCustom,
                  updated_at: new Date().toISOString()
                },
                updated_at: new Date().toISOString()
              }, { onConflict: 'key' });
          }

          const isStoreUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(resolvedStoreId);
          const isProdUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId);
          if (isProdUUID) {
            await supabase.from('products').upsert({
              id: productId,
              name: trimmedName,
              price: priceNum,
              stock: Number(stock) || 0,
              image_url: safePhotoUrl,
              vendor_id: resolvedStoreId,
              slug: finalSlug,
              ...(isStoreUUID ? { tenant_id: resolvedStoreId } : {})
            }, { onConflict: 'id' });
          }
        } catch (sbErr) {
          console.warn("[Studio Supabase] Erreur persistance produit :", sbErr);
        }
      } catch {}

      playValidationBeep();
      clearProductDraft();
      if (productToEdit && onProductUpdated) {
        onProductUpdated(resolvedProduct);
      } else {
        onProductAdded(resolvedProduct);
      }
      onClose();
    } catch (err: any) {
      console.error("Erreur enregistrement produit :", err);
      setErrorMsg(err?.message || "Une erreur est survenue lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  // Catégories fusionnées
  const allCategories = Array.from(
    new Set([...COMMON_CATEGORIES, ...existingCategories.filter(c => c && c !== 'TOUS')])
  );

  // Calcul du rabais promo en direct
  const calculatedDiscount = originalPrice && sellingPrice && Number(originalPrice) > Number(sellingPrice)
    ? Math.round(((Number(originalPrice) - Number(sellingPrice)) / Number(originalPrice)) * 100)
    : null;

  const promoSavingAmount = originalPrice && sellingPrice && Number(originalPrice) > Number(sellingPrice)
    ? Number(originalPrice) - Number(sellingPrice)
    : 0;

  const effectiveStoreSlug = (storeSlug || currentUser?.storeId || storeId || 'boutique').replace(/^store-/, '');
  const publicProductAdUrl = linkedFunnelId 
    ? buildPublicShopUrl(effectiveStoreSlug, { funnelSlugOrId: linkedFunnelId })
    : buildPublicShopUrl(effectiveStoreSlug);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 sm:p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-product-dialog-title"
        style={{
          '--bg-primary': '#F8F9FA',
          '--bg-secondary': '#F8F9FA',
          '--bg-card': '#FFFFFF',
          '--bg-card-hover': '#F1F5F9',
          '--bg-input': '#FFFFFF',
          '--text-body': '#0F172A',
          '--text-muted': '#64748B',
          '--border-color': '#E2E8F0',
          '--border-subtle': '#F1F5F9',
          '--brand-primary': '#1D4ED8',
          '--brand-hover': '#1E40AF',
          '--accent-badge': '#EFF6FF',
          colorScheme: 'light',
        } as React.CSSProperties}
        className={`w-full ${bulkMode === 'desktop' ? 'max-w-5xl' : 'max-w-2xl'} bg-[#F8F9FA] border border-[#E2E8F0] rounded-3xl overflow-hidden shadow-2xl relative max-h-[94vh] flex flex-col text-[#0F172A] antialiased selection:bg-[#1D4ED8] selection:text-white transition-all`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* En-tête de la Modale — même style propre que le Tableau de Bord Étudiant */}
        <div className="bg-white px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold bg-blue-50 text-[#1D4ED8] border border-blue-200">
              {productToEdit ? <Edit3 className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="add-product-dialog-title" className="text-sm sm:text-base font-extrabold text-[#0F172A]">
                {productToEdit ? "Modifier l'article & Metafields Thèmes" : "Catalogue Universel : Ajouter un article"}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <p className="text-[10.5px] text-slate-500">
                  Création express 30s • Multi-thèmes & Tunnels de vente
                </p>
                {isFreePlan(subscription) && !productToEdit && (
                  <span className="text-[9.5px] font-bold text-[#1D4ED8] bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                    {Math.min(currentProductCount, 3)}/3 produits
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => { playCancelSound(); onClose(); }}
            className="p-2 rounded-full bg-[#F8F9FA] hover:bg-slate-100 text-slate-500 hover:text-[#0F172A] border border-[#E2E8F0] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Corps du Formulaire Scrollable */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1 text-xs bg-[#F8F9FA]">
          {/* Sélecteur Mode Ajout (Fiche unique / Multi-photos Mobile / Import CSV+ZIP PC) */}
          {!productToEdit && (
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <button
                type="button"
                onClick={() => { playTapBeep(); setBulkMode('none'); }}
                className={`flex-1 min-w-[110px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold transition cursor-pointer ${
                  bulkMode === 'none' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                Fiche unique
              </button>
              <button
                type="button"
                onClick={() => { playTapBeep(); setBulkMode('mobile'); }}
                className={`flex-1 min-w-[130px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                  bulkMode === 'mobile' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Multi-photos (Mobile)</span>
              </button>
              <button
                type="button"
                onClick={() => { playTapBeep(); setBulkMode('desktop'); }}
                className={`flex-1 min-w-[140px] py-1.5 px-2.5 rounded-xl text-[11px] font-bold transition cursor-pointer flex items-center justify-center gap-1 ${
                  bulkMode === 'desktop' ? 'bg-[#1D4ED8] text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import CSV + ZIP (PC)</span>
              </button>
            </div>
          )}

          {/* Inputs cachés pour l'import CSV + ZIP */}
          <input ref={bulkCsvInputRef} type="file" accept=".csv,.tsv,text/csv" className="hidden" onChange={handleBulkCsvImport} />
          <input ref={bulkZipInputRef} type="file" accept=".zip,application/zip" className="hidden" onChange={handleBulkZipImport} />

          {/* Panneau Bulk (Mobile Multi-photos & Ordinateur CSV+ZIP) */}
          {!productToEdit && bulkMode !== 'none' && (
            <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 space-y-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0]">
                <div>
                  <h3 className="font-extrabold text-sm text-[#0F172A]">
                    {bulkMode === 'mobile' ? 'Ajout rapide multi-photos (Téléphone)' : 'Import en masse CSV + ZIP (Ordinateur)'}
                  </h3>
                  <p className="text-[10.5px] text-slate-500">
                    {bulkMode === 'mobile'
                      ? 'Sélectionnez plusieurs photos : l’IA pré-remplit chaque brouillon séparément.'
                      : 'CSV (, ou ;) + ZIP d’images appariées automatiquement par SKU ou nom de fichier.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {bulkMode === 'mobile' ? (
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={() => { playTapBeep(); fileInputRef.current?.click(); }}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>+ Sélectionner des photos</span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={bulkProcessing}
                        onClick={() => { playTapBeep(); bulkCsvInputRef.current?.click(); }}
                        className="bg-[#1D4ED8] hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Importer CSV</span>
                      </button>
                      <button
                        type="button"
                        disabled={bulkProcessing}
                        onClick={() => { playTapBeep(); bulkZipInputRef.current?.click(); }}
                        className="bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Importer ZIP{bulkZipCount > 0 ? ` (${bulkZipCount})` : ''}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {errorMsg && (
                <div className="bg-rose-50 border border-rose-200 rounded-xl px-3 py-2 flex items-center gap-2 text-rose-700 text-[11px] font-semibold">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {bulkStatusMsg && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl px-3 py-2 text-[11px] font-semibold text-[#1D4ED8] flex items-center gap-2">
                  {bulkProcessing && <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span>{bulkStatusMsg}</span>
                </div>
              )}

              {bulkDrafts.length > 0 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-[#E2E8F0] rounded-xl px-3 py-2">
                    <span className="text-[11px] font-bold text-slate-700">
                      {bulkDrafts.length} produit(s) • {bulkDrafts.filter((d) => d.selected).length} coché(s)
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={bulkDrafts.filter((d) => d.selected).length < 2 || bulkProcessing}
                        onClick={handleMergeBulkSelection}
                        className="bg-amber-500 hover:bg-amber-600 text-white px-2.5 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Layers className="w-3.5 h-3.5" />
                        <span>Regrouper la sélection</span>
                      </button>
                      {bulkMode === 'desktop' && (
                        <button
                          type="button"
                          disabled={bulkProcessing}
                          onClick={handleRunAiOnBulkDrafts}
                          className="bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] px-2.5 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer disabled:opacity-40"
                        >
                          <Bot className="w-3.5 h-3.5" />
                          <span>IA (sélection / vides)</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={bulkProcessing}
                        onClick={() => { setBulkDrafts([]); setBulkStatusMsg(null); }}
                        className="text-rose-600 hover:bg-rose-50 px-2 py-1.5 rounded-lg font-bold text-[11px] cursor-pointer disabled:opacity-40"
                      >
                        Vider
                      </button>
                    </div>
                  </div>

                  {bulkMode === 'mobile' ? (
                    <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
                      {bulkDrafts.map((d, idx) => (
                        <div key={d.id} className={`border rounded-2xl p-3 space-y-2 ${d.selected ? 'border-amber-400 bg-amber-50/40' : 'border-[#E2E8F0] bg-white'}`}>
                          <div className="flex items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={d.selected}
                              onChange={(e) => updateBulkDraft(d.id, { selected: e.target.checked })}
                              className="mt-1 w-4 h-4 accent-amber-500 cursor-pointer shrink-0"
                            />
                            <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-100 border border-[#E2E8F0] shrink-0">
                              {d.imageUrl ? (
                                <img src={d.imageUrl} alt={d.name} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-400"><Camera className="w-4 h-4" /></div>
                              )}
                              {d.gallery.length > 0 && (
                                <span className="absolute bottom-0 right-0 bg-slate-900/80 text-white text-[9px] font-black px-1 rounded-tl">
                                  +{d.gallery.length}
                                </span>
                              )}
                            </div>
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <input
                                type="text"
                                value={d.name}
                                onChange={(e) => updateBulkDraft(d.id, { name: e.target.value })}
                                placeholder="Nom du produit"
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-bold bg-white focus:border-[#1D4ED8] focus:outline-none"
                              />
                              <div className="grid grid-cols-3 gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={d.price || ''}
                                  onChange={(e) => updateBulkDraft(d.id, { price: Number(e.target.value) || 0 })}
                                  placeholder="Prix F CFA"
                                  className="px-2 py-1 rounded-lg border border-[#E2E8F0] text-[11px] font-bold bg-white focus:border-[#1D4ED8] focus:outline-none"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={d.stock}
                                  onChange={(e) => updateBulkDraft(d.id, { stock: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                                  placeholder="Stock"
                                  className="px-2 py-1 rounded-lg border border-[#E2E8F0] text-[11px] bg-white focus:border-[#1D4ED8] focus:outline-none"
                                />
                                <select
                                  value={d.category}
                                  onChange={(e) => updateBulkDraft(d.id, { category: e.target.value })}
                                  className="px-1.5 py-1 rounded-lg border border-[#E2E8F0] text-[11px] bg-white focus:border-[#1D4ED8] focus:outline-none"
                                >
                                  {Array.from(new Set([...availableCategories, d.category].filter(Boolean))).map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={d.aiLoading || bulkProcessing}
                                onClick={() => generateAiForDraft(d, idx, bulkDrafts.length)}
                                title="Regénérer avec l'IA"
                                className="p-1.5 rounded-lg bg-blue-50 text-[#1D4ED8] hover:bg-blue-100 cursor-pointer disabled:opacity-40"
                              >
                                {d.aiLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeBulkDraft(d.id)}
                                title="Supprimer"
                                className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={d.description}
                            onChange={(e) => updateBulkDraft(d.id, { description: e.target.value })}
                            placeholder={d.aiLoading ? 'Analyse IA en cours...' : 'Description du produit...'}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-[11px] bg-white focus:border-[#1D4ED8] focus:outline-none"
                          />
                          {d.gallery.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[10px] font-bold text-slate-500">Galerie :</span>
                              {d.gallery.map((gUrl, gi) => (
                                <img key={gi} src={gUrl} alt="" className="w-8 h-8 rounded-md object-cover border border-[#E2E8F0]" />
                              ))}
                            </div>
                          )}
                          {d.aiError && <p className="text-[10px] text-rose-600">{d.aiError}</p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[52vh] overflow-y-auto border border-[#E2E8F0] rounded-xl">
                      <table className="w-full text-[11px] border-collapse">
                        <thead className="bg-slate-50 sticky top-0 z-10 text-left text-slate-600 font-bold border-b border-[#E2E8F0]">
                          <tr>
                            <th className="p-2 w-8"></th>
                            <th className="p-2 w-14">Photo</th>
                            <th className="p-2 min-w-[90px]">SKU</th>
                            <th className="p-2 min-w-[160px]">Nom</th>
                            <th className="p-2 min-w-[125px]">Catégorie</th>
                            <th className="p-2 min-w-[90px]">Prix</th>
                            <th className="p-2 min-w-[65px]">Stock</th>
                            <th className="p-2 min-w-[200px]">Description</th>
                            <th className="p-2 w-10"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] bg-white">
                          {bulkDrafts.map((d) => (
                            <tr key={d.id} className={d.selected ? 'bg-amber-50/40' : ''}>
                              <td className="p-2">
                                <input
                                  type="checkbox"
                                  checked={d.selected}
                                  onChange={(e) => updateBulkDraft(d.id, { selected: e.target.checked })}
                                  className="w-3.5 h-3.5 accent-amber-500 cursor-pointer"
                                />
                              </td>
                              <td className="p-2">
                                <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-[#E2E8F0]">
                                  {d.imageUrl ? (
                                    <img src={d.imageUrl} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300"><Camera className="w-3.5 h-3.5" /></div>
                                  )}
                                  {d.gallery.length > 0 && (
                                    <span className="absolute bottom-0 right-0 bg-slate-900/80 text-white text-[8px] font-bold px-1">+{d.gallery.length}</span>
                                  )}
                                </div>
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={d.sku}
                                  onChange={(e) => updateBulkDraft(d.id, { sku: e.target.value })}
                                  className="w-full px-1.5 py-1 rounded border border-[#E2E8F0] font-mono text-[10.5px]"
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={d.name}
                                  onChange={(e) => updateBulkDraft(d.id, { name: e.target.value })}
                                  className="w-full px-1.5 py-1 rounded border border-[#E2E8F0] font-bold"
                                />
                              </td>
                              <td className="p-1.5">
                                <select
                                  value={d.category}
                                  onChange={(e) => updateBulkDraft(d.id, { category: e.target.value })}
                                  className="w-full px-1 py-1 rounded border border-[#E2E8F0] bg-white"
                                >
                                  {Array.from(new Set([...availableCategories, d.category].filter(Boolean))).map((c) => (
                                    <option key={c} value={c}>{c}</option>
                                  ))}
                                </select>
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={d.price || ''}
                                  onChange={(e) => updateBulkDraft(d.id, { price: Number(e.target.value) || 0 })}
                                  className="w-full px-1.5 py-1 rounded border border-[#E2E8F0] font-bold"
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={d.stock}
                                  onChange={(e) => updateBulkDraft(d.id, { stock: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                                  className="w-full px-1.5 py-1 rounded border border-[#E2E8F0]"
                                />
                              </td>
                              <td className="p-1.5">
                                <input
                                  type="text"
                                  value={d.description}
                                  onChange={(e) => updateBulkDraft(d.id, { description: e.target.value })}
                                  placeholder="Description..."
                                  className="w-full px-1.5 py-1 rounded border border-[#E2E8F0]"
                                />
                              </td>
                              <td className="p-1.5">
                                <button
                                  type="button"
                                  onClick={() => removeBulkDraft(d.id)}
                                  className="p-1 rounded bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <div className="flex gap-2 pt-2 border-t border-[#E2E8F0]">
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={() => { playCancelSound(); setBulkMode('none'); }}
                      className="flex-1 bg-slate-100 hover:bg-slate-200 border border-[#E2E8F0] py-2.5 rounded-xl font-bold text-xs text-slate-700 cursor-pointer disabled:opacity-50"
                    >
                      Retour fiche unique
                    </button>
                    <button
                      type="button"
                      disabled={bulkProcessing}
                      onClick={handlePublishBulkDrafts}
                      className="flex-[2] bg-emerald-600 hover:bg-emerald-500 text-white py-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20 disabled:opacity-50"
                    >
                      {bulkProcessing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      <span>Tout confirmer et publier ({bulkDrafts.length})</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <div className={!productToEdit && bulkMode !== 'none' ? 'hidden' : 'space-y-5'}>
          {/* Sélecteur Mode Express (jusqu'au Rich Text : Photo, Vidéo, Slide) vs Mode Complet (Pro) */}
          <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-white border border-[#E2E8F0] shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsExpressMode(true);
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                isExpressMode
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-500 hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Mode Express (Essentiel + Rich Text)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsExpressMode(false);
              }}
              className={`flex-1 py-2 px-3 rounded-xl text-[11px] sm:text-xs font-extrabold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                !isExpressMode
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-slate-500 hover:text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Mode Complet (Pro)</span>
            </button>
          </div>

          {errorMsg && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 flex items-center gap-2 text-rose-700 text-xs font-semibold animate-in slide-in-from-top-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Bouton Magique IA 1-Clic */}
          <button
            type="button"
            onClick={handleGenerateAllWithAi}
            disabled={isGeneratingFullAi}
            className="w-full py-3 px-4 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1D4ED8] font-extrabold text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-2xs group disabled:opacity-50"
          >
            {isGeneratingFullAi ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-[#1D4ED8]" />
                <span>Génération automatique en cours (Image & Metafields)...</span>
              </>
            ) : (
              <>
                <Bot className="w-4 h-4 text-[#1D4ED8]" />
                <span>Générer avec l'IA (Image + Titre + Arguments + Description Rich Text)</span>
              </>
            )}
          </button>

          {/* =========================================================================
              CARTE 1 : Informations Essentielles (Création Express 30s)
             ========================================================================= */}
          <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 sm:p-5 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2">
                <span className="bg-blue-50 text-[#1D4ED8] font-black text-[11px] px-2.5 py-0.5 rounded-full border border-blue-200">
                  CARTE 1
                </span>
                <h3 className="font-extrabold text-sm text-[#0F172A]">
                  Informations Essentielles (Création Express 30s)
                </h3>
              </div>
              <span className="text-[10px] text-slate-500">Indispensable pour les 6 thèmes</span>
            </div>

            {/* Photo du Produit */}
            <div>
              <label className="text-body font-bold block mb-1.5 flex items-center justify-between">
                <span>Photos de l'article</span>
                <span className="text-[10px] text-muted font-normal">Compression Canvas automatique</span>
              </label>

              <input 
                type="file" 
                ref={fileInputRef} 
                accept="image/*" 
                multiple={!productToEdit}
                className="hidden" 
                onChange={handlePhotoUpload} 
              />

              {photoUrl ? (
                <div className="space-y-2">
                  <div className="relative w-full h-44 bg-[#121722] rounded-2xl overflow-hidden border border-theme flex items-center justify-center group">
                    <img 
                      src={photoUrl} 
                      alt="Aperçu article" 
                      className="w-full h-full object-cover" 
                    />
                  </div>
                  <div className="flex items-center flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setPendingCrop({
                          src: photoUrl,
                          fileName: `${name || 'produit'}.jpg`,
                          isObjectUrl: false,
                        });
                      }}
                      className="bg-[#0056D2] hover:bg-blue-700 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                    >
                      <Crop className="w-3.5 h-3.5" />
                      <span>Recadrer</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleGenerateAllWithAi}
                      disabled={isGeneratingFullAi}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition disabled:opacity-60"
                      title="Scanner cette photo avec Gemini Vision pour rédiger une courte description promo à puces"
                    >
                      <Zap className={`w-3.5 h-3.5 ${isGeneratingFullAi ? 'animate-pulse' : ''}`} />
                      <span>{isGeneratingFullAi ? 'Analyse image...' : 'Scanner & Décrire (IA)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-card hover:bg-card-hover text-body border border-theme px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Changer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        if (isFreePlan(subscription)) {
                          if (onOpenUpgrade) onOpenUpgrade();
                          else triggerProFeatureUpsell('AI_STUDIO');
                          return;
                        }
                        setAiImagePrompt(name ? `Photo studio 4K professionnelle de ${name}, fond blanc épuré, éclairage publicitaire commercial` : 'Photo studio 4K professionnelle d\'article e-commerce, fond épuré');
                        setIsAiImageModalOpen(true);
                      }}
                      className="bg-blue-600/15 hover:bg-blue-600/25 text-blue-600 border border-blue-500/30 px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
                      title="Générer avec l'IA"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>IA Image</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="bg-red-600/15 hover:bg-red-600 text-red-600 hover:text-white border border-red-500/30 p-1.5 rounded-xl cursor-pointer transition ml-auto"
                      title="Supprimer la photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div 
                    onClick={() => { playTapBeep(); fileInputRef.current?.click(); }}
                    className="w-full h-28 bg-secondary hover:bg-card border-2 border-dashed border-theme hover:border-emerald-500/60 rounded-2xl flex flex-col items-center justify-center gap-1.5 cursor-pointer transition text-muted hover:text-body"
                  >
                    <div className="w-9 h-9 rounded-full bg-card border border-theme flex items-center justify-center text-emerald-500">
                      <Camera className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-xs">📷 Cliquez pour ajouter la photo principale</span>
                    <span className="text-[10px] text-muted">JPG, PNG, WebP • Optimisé pour mobile</span>
                  </div>

                  <div className="flex items-center justify-between px-1">
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        handlePremiumAction('pro', () => {
                          setAiImagePrompt(name ? `Photo studio 4K professionnelle de ${name}, fond blanc épuré` : 'Photo studio 4K d\'article e-commerce');
                          setIsAiImageModalOpen(true);
                        }, {
                          featureType: 'IMAGE',
                          featureName: 'Génération d\'Images Produits IA',
                          featureKey: 'AI_IMAGE_GENERATION',
                          customTitle: 'Créez vos Images Produits avec l\'IA 👑',
                          customMessage: 'Générez des photos de packshots studio époustouflantes.'
                        });
                      }}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-500 flex items-center gap-1 cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>Créer avec l'IA</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Champ lien image direct + Liens ImgBB / Postimages + Explication */}
              <div className="p-3 rounded-xl bg-secondary/70 border border-theme space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-body">
                    🔗 Lien direct de l'image (ImgBB, Postimages, URL)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <a
                      href="https://imgbb.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold hover:bg-emerald-500/25 transition"
                    >
                      ImgBB ↗
                    </a>
                    <a
                      href="https://postimages.org"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-400 text-[10px] font-bold hover:bg-sky-500/25 transition"
                    >
                      Postimages ↗
                    </a>
                  </div>
                </div>
                <input
                  type="url"
                  value={photoUrl.startsWith('data:image/') ? '' : photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value.trim())}
                  placeholder="Collez ici le lien direct (ex: https://i.ibb.co/... ou https://i.postimg.cc/...)"
                  className="w-full px-3 py-2 rounded-lg bg-card border border-theme text-xs text-body font-mono focus:border-emerald-500 focus:outline-none"
                />
                <p className="text-[10px] text-muted leading-relaxed">
                  Astuce : Téléversez votre photo gratuitement sur <strong>ImgBB</strong> ou <strong>Postimages</strong>, copiez le <em>« Lien direct »</em> et collez-le ci-dessus (ou utilisez le bouton d'import depuis votre appareil).
                </p>
              </div>

              {/* Catalogue d'images du produit (Galerie multi-vues : Upload + URLs) */}
              <div className="p-3 rounded-xl bg-secondary/70 border border-theme space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-extrabold text-body flex items-center gap-1.5">
                    <span>📸 Catalogue photos &amp; vidéos</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 text-[10px] font-black">
                      {mediaSlides.length} média{mediaSlides.length > 1 ? 's' : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => { playTapBeep(); setIsCatalogSourceModalOpen(true); }}
                      className="px-2.5 py-1 rounded-lg bg-[#0056D2] hover:bg-[#0044A8] text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition shadow-xs"
                      title="Ouvrir Studio Pub IA, YouTube, TikTok ou Instagram pour copier un lien vidéo"
                    >
                      <Video className="w-3 h-3" />
                      <span>Vidéo / Pub</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { playTapBeep(); catalogFileInputRef.current?.click(); }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition shadow-xs"
                    >
                      <Camera className="w-3 h-3" />
                      <span>+ Uploader images</span>
                    </button>
                  </div>
                  <input
                    ref={catalogFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files || []);
                      e.target.value = '';
                      if (files.length === 0) return;
                      setIsUploadingPhoto(true);
                      try {
                        for (const file of files) {
                          const { url } = await uploadProductImageToCloud(file, 1400, { folder: 'product-gallery' });
                          if (url) {
                            setMediaSlides((prev) => [
                              ...prev,
                              { id: `cat_img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, type: 'image', url, title: file.name }
                            ]);
                          }
                        }
                        playValidationBeep();
                      } finally {
                        setIsUploadingPhoto(false);
                      }
                    }}
                  />
                </div>

                {/* Choix de la forme d'affichage des miniatures du catalogue (Rectangle, Rond, Étoile, Alterné) */}
                <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                  <span className="text-[10.5px] font-bold text-muted">Forme d&apos;affichage du catalogue :</span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[
                      { id: 'alternate', label: 'Alterné' },
                      { id: 'rectangle', label: 'Rectangle' },
                      { id: 'round', label: 'Rond' },
                      { id: 'star', label: 'Étoile ★' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setCatalogThumbShape(opt.id as any);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold border transition cursor-pointer ${
                          catalogThumbShape === opt.id
                            ? 'bg-[#0056D2] text-white border-blue-500 shadow-2xs'
                            : 'bg-card text-body border-theme hover:border-blue-400'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Indicateur sauvegarde automatique anti-perte sur mobile */}
                {!productToEdit && hasSavedDraft && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[10.5px]">
                    <span className="text-emerald-600 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Brouillon sauvegardé automatiquement (anti-perte mobile)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        clearProductDraft();
                        setName('');
                        setSellingPrice('');
                        setOriginalPrice('');
                        setDescription('');
                        setRichDescription('');
                        setPhotoUrl('');
                        setMediaSlides([]);
                        setCatalogThumbShape('alternate');
                      }}
                      className="text-[10px] font-extrabold text-slate-500 hover:text-red-500 underline cursor-pointer shrink-0"
                    >
                      Vider
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  <input
                    type="url"
                    value={catalogImageUrlInput}
                    onChange={(e) => setCatalogImageUrlInput(e.target.value)}
                    placeholder="Coller un lien image ou vidéo (YouTube, TikTok, Instagram...)"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-card border border-theme text-xs text-body font-mono focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsCatalogSourceModalOpen(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer transition shrink-0 flex items-center gap-1"
                    title="Ouvrir YouTube, TikTok, Instagram ou le Studio Pub IA"
                  >
                    <Video className="w-3 h-3" />
                    <span className="hidden sm:inline">Sources</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const clean = catalogImageUrlInput.trim();
                      if (!clean) return;
                      playTapBeep();
                      const detectedType: 'image' | 'video' = isSocialOrDirectVideoUrl(clean) ? 'video' : 'image';
                      setMediaSlides((prev) => [
                        ...prev,
                        { id: `cat_url_${Date.now()}`, type: detectedType, url: clean }
                      ]);
                      setCatalogImageUrlInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold cursor-pointer transition shrink-0"
                  >
                    + Ajouter
                  </button>
                </div>

                {mediaSlides.length > 0 && (
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {mediaSlides.map((slide, idx) => {
                      const parsed = parseCatalogMediaUrl(slide.url, slide.type);
                      return (
                        <div key={slide.id || idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-theme bg-slate-900 group">
                          {parsed.isVideo ? (
                            <>
                              {parsed.thumbnailUrl ? (
                                <img src={parsed.thumbnailUrl} alt={parsed.label} className="w-full h-full object-cover opacity-80" />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center">
                                  <Video className="w-5 h-5 text-white/80" />
                                </div>
                              )}
                              <div className="absolute inset-x-0 bottom-0 bg-black/75 text-white text-[8.5px] font-black text-center py-0.5 truncate px-1">
                                ▶ {parsed.label}
                              </div>
                            </>
                          ) : (
                            <img src={slide.url} alt={`Catalogue ${idx + 1}`} className="w-full h-full object-cover" />
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              playTapBeep();
                              setMediaSlides((prev) => prev.filter((_, i) => i !== idx));
                            }}
                            className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-600 text-white text-[9px] font-black flex items-center justify-center opacity-90 hover:opacity-100 cursor-pointer"
                            title="Retirer ce média"
                          >
                            ✕
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="text-[10px] text-muted">
                  Ces photos et vidéos (YouTube, TikTok, Instagram, MP4) s&apos;affichent dans la vue large du produit.
                </p>
              </div>
            </div>

            {/* Titre & Catégorie */}
            <div className="space-y-3">
              <div>
                <label className="text-body font-bold block mb-1">
                  Titre du produit <span className="text-emerald-500">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Sérum Botanique Éclat C+ ou Casque Audio Sans Fil Pro"
                  required
                  className="w-full bg-input border border-theme rounded-xl px-3.5 py-2.5 text-body font-bold text-xs focus:border-emerald-500 focus:outline-none placeholder:text-muted"
                />
              </div>

              <div>
                <label className="text-body font-bold block mb-1.5">
                  Rayon / Catégorie (alimente filtres et menus)
                </label>

                <div className="flex flex-wrap gap-1.5 mb-2">
                  {allCategories.map(cat => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setCategory(cat);
                        setIsCustomCat(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        !isCustomCat && category === cat
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-secondary text-muted hover:text-body border border-theme'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsCustomCat(!isCustomCat);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      isCustomCat
                        ? 'bg-blue-600 text-white'
                        : 'bg-secondary text-blue-600 hover:text-blue-500 border border-theme'
                    }`}
                  >
                    + Autre...
                  </button>
                </div>

                {isCustomCat && (
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Saisissez une nouvelle catégorie personnalisée..."
                    className="w-full bg-input border border-blue-500/50 rounded-xl px-3.5 py-2 text-body text-xs focus:border-blue-400 focus:outline-none animate-in fade-in duration-150"
                    autoFocus
                  />
                )}
              </div>
            </div>

            {/* Tarification & Calculateur de Promo en Direct */}
            <div className="bg-secondary/70 p-3.5 rounded-2xl border border-theme space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-body font-bold block mb-1">
                    Prix de vente (FCFA) <span className="text-emerald-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                      placeholder="Ex: 15000"
                      required
                      min="1"
                      className="w-full bg-input border border-theme rounded-xl px-3.5 py-2 text-emerald-600 font-black text-sm focus:border-emerald-500 focus:outline-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted text-[10px] font-bold">
                      FCFA
                    </span>
                  </div>
                  {sellingPrice && !isNaN(Number(sellingPrice)) && Number(sellingPrice) > 0 && (
                    <span className="text-[10px] text-emerald-600 font-bold block mt-1">
                      = {formatCFA(Number(sellingPrice))}
                    </span>
                  )}
                </div>

                <div>
                  <label className="text-body font-bold block mb-1 flex items-center justify-between">
                    <span>Prix barré avant promo (FCFA)</span>
                    <span className="text-[10px] text-muted font-normal">Optionnel</span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={originalPrice}
                      onChange={(e) => setOriginalPrice(e.target.value)}
                      placeholder="Ex: 25000"
                      min="1"
                      className="w-full bg-input border border-theme rounded-xl px-3.5 py-2 text-body text-xs focus:border-amber-500 focus:outline-none placeholder:text-muted"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted text-[10px] font-bold">
                      FCFA
                    </span>
                  </div>
                </div>
              </div>

              {/* Badge vert Promo Détectée en direct */}
              {Boolean(calculatedDiscount && calculatedDiscount > 0) && (
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-2 text-emerald-700 font-bold text-xs animate-in fade-in">
                  <Percent className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    Promo détectée : Économie de <strong>{formatCFA(promoSavingAmount)}</strong> (-{calculatedDiscount}%) affichée automatiquement sur la boutique !
                  </span>
                </div>
              )}
            </div>

            {/* Stock, Unité & Accroche */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-body font-bold block mb-1">
                  Quantité en stock
                </label>
                <div className="flex items-center bg-input border border-theme rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => { playTapBeep(); setStock(s => Math.max(0, s - 1)); }}
                    className="w-7 h-7 rounded-lg bg-secondary hover:bg-card-hover text-body font-bold flex items-center justify-center cursor-pointer border border-theme"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    value={stock}
                    onChange={(e) => setStock(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full text-center bg-transparent font-black text-body text-xs focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => { playTapBeep(); setStock(s => s + 1); }}
                    className="w-7 h-7 rounded-lg bg-secondary hover:bg-card-hover text-body font-bold flex items-center justify-center cursor-pointer border border-theme"
                  >
                    +
                  </button>
                </div>
                <span className="text-[9.5px] text-muted block mt-1">
                  Alimente l'urgence "Plus que {stock} en stock"
                </span>
              </div>

              <div>
                <label className="text-body font-bold block mb-1">
                  Unité de vente
                </label>
                <input
                  type="text"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="pièce, flacon, kg..."
                  className="w-full bg-input border border-theme rounded-xl px-3 py-2 text-body text-xs focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-body font-bold block mb-1">
                  Badge d'accroche (optionnel)
                </label>
                <input
                  type="text"
                  value={badge}
                  onChange={(e) => setBadge(e.target.value)}
                  placeholder="Ex: Top Vente, Bestseller, -30%"
                  className="w-full bg-input border border-theme rounded-xl px-3 py-2 text-body text-xs focus:border-amber-500 focus:outline-none placeholder:text-muted"
                />
              </div>
            </div>

            {/* Toggle Live Voir en direct */}
            <div className="p-3 bg-secondary/60 border border-theme rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  hasLiveDemo ? 'bg-rose-500/20 text-rose-500' : 'bg-input text-muted'
                }`}>
                  <Radio className={`w-3.5 h-3.5 ${hasLiveDemo ? 'text-rose-500 animate-pulse' : 'text-muted'}`} />
                </div>
                <div>
                  <div className="font-bold text-body text-xs">🔴 Afficher Voir en Direct (Live)</div>
                  <p className="text-[10px] text-muted">Affiche le bouton live shopping sur la fiche produit</p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={hasLiveDemo}
                  onChange={(e) => setHasLiveDemo(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-input border border-theme peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600"></div>
              </label>
            </div>

            {/* Toggle Paiement à la livraison uniquement (Masquer Mobile Money) */}
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  codOnly ? 'bg-emerald-500/20 text-emerald-600' : 'bg-input text-muted'
                }`}>
                  <span className="text-sm">🚚</span>
                </div>
                <div>
                  <div className="font-bold text-body text-xs">Paiement à la livraison uniquement (Masquer Mobile Money)</div>
                  <p className="text-[10px] text-muted">Affiche seulement le Paiement à la livraison au checkout (produits physiques)</p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={codOnly}
                  onChange={(e) => setCodOnly(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-input border border-theme peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {/* Toggle Lier au Live Coaching 1-to-1 (Prise de Rendez-vous & Appel Vidéo Direct) */}
            <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  linkedToLiveCoaching ? 'bg-amber-500/20 text-amber-400' : 'bg-input text-muted'
                }`}>
                  <Video className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="font-bold text-body text-xs">📅 Lier au Live Coaching 1-to-1 (RDV & Voir Direct)</div>
                  <p className="text-[10px] text-muted">Active les boutons Prendre Rendez-vous et Appel Vidéo Direct sur le thème Prestataire</p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={linkedToLiveCoaching}
                  onChange={(e) => setLinkedToLiveCoaching(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-input border border-theme peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500"></div>
              </label>
            </div>

            {/* Toggle Affiliation Produit (% commission pour affiliés & liens partagés) */}
            <div className="p-3 bg-secondary/60 border border-theme rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    affiliateEnabled ? 'bg-blue-600/20 text-blue-600' : 'bg-input text-muted'
                  }`}>
                    <Users className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <div className="font-bold text-body text-xs">🤝 Activer l&apos;Affiliation sur ce produit</div>
                    <p className="text-[10px] text-muted">Reconnaît et rémunère automatiquement les affiliés qui partagent ce produit ou votre Live</p>
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={affiliateEnabled}
                    onChange={(e) => setAffiliateEnabled(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-input border border-theme peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                </label>
              </div>

              {affiliateEnabled && (
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-theme/50">
                  <label className="text-[11px] font-bold text-body">
                    Commission affilié (%) :
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={affiliateCommissionPercent}
                      onChange={(e) => setAffiliateCommissionPercent(Math.max(1, Math.min(80, Number(e.target.value) || 10)))}
                      className="w-20 bg-input border border-theme rounded-lg px-2.5 py-1 text-body text-xs font-bold text-right focus:border-blue-600 focus:outline-none"
                    />
                    <span className="text-xs font-bold text-muted">%</span>
                  </div>
                </div>
              )}
            </div>

            {/* 1. Courte Description (Pitch d'accroche pour cartes Grid et haut de fiche) */}
            <div className="space-y-1.5 pt-2 border-t border-theme/40">
              <div className="flex items-center justify-between">
                <label className="text-body font-bold text-xs flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-blue-500 fill-blue-500/20" />
                  <span>⚡ Courte Description (Pitch d&apos;accroche sous le prix &amp; cartes Grid)</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    const extracted = stripHtmlToPlainText(richDescription || description).slice(0, 140);
                    if (extracted) {
                      setShortDescription(extracted);
                    }
                  }}
                  className="bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-600 font-bold px-2 py-0.5 rounded-lg text-[10.5px] flex items-center gap-1 transition cursor-pointer"
                  title="Extraire les 140 premiers caractères de la description longue en texte pur"
                >
                  <FileText className="w-3 h-3 text-blue-500" />
                  <span>Extraire depuis la description longue</span>
                </button>
              </div>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                maxLength={200}
                placeholder="Une phrase percutante pour donner envie de cliquer (affichée sur la carte produit et le haut de la vue Shopify)..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-theme bg-input text-body outline-none focus:ring-2 focus:ring-blue-500/20 transition resize-none"
              />
              <div className="flex justify-between text-[10px] text-muted px-1">
                <span>Accroche en 1 à 2 phrases pour les cartes catalogue et mobiles.</span>
                <span>{shortDescription.length}/200 car.</span>
              </div>
            </div>

            {/* 2. Longue Description Détaillée (Rich Text - Fiche Produit complète) */}
            <div className="space-y-1.5 pt-2">
              <div className="flex items-center justify-between">
                <label className="text-body font-bold block flex items-center gap-1.5 text-xs">
                  <FileText className="w-3.5 h-3.5 text-amber-500" />
                  <span>Longue Description Détaillée (Rich Text - Fiche Produit complète)</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    playTapBeep();
                    handlePremiumAction('pro', () => {
                      setIsMarketingAIOpen(true);
                    }, {
                      featureType: 'DESCRIPTION',
                      featureName: 'Générateur de Fiche Produit IA',
                      featureKey: 'AI_PRODUCT_DESCRIPTION',
                      customTitle: 'Rédigez vos Fiches Produits avec l\'IA 👑',
                      customMessage: 'Générez des argumentaires de vente ultra-persuasifs.'
                    });
                  }}
                  className="bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-600 font-bold px-2.5 py-1 rounded-xl text-[11px] flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5 text-amber-600" />
                  <span>IA Description</span>
                  <Crown className="w-3 h-3 text-amber-500 fill-amber-500/20" />
                </button>
              </div>

              <RichTextEditor
                value={richDescription || description}
                onChange={(val) => {
                  setRichDescription(val);
                  setDescription(val);
                }}
                productContext={{
                  name,
                  category,
                  price: Number(sellingPrice) || 0,
                  offerType:
                    activeStoreThemeId?.includes('service')
                      ? 'service'
                      : activeStoreThemeId?.includes('digital')
                      ? 'digital'
                      : activeStoreThemeId?.includes('livestream')
                      ? 'livestream'
                      : 'ecommerce',
                  storeId: currentUser?.storeId || storeId,
                }}
                placeholder="Rédigez la description produit avec titres, puces, badges et mise en gras..."
                minHeight="140px"
              />

              {/* Toggle Vidéo Produit dans le Thème Digital Pro */}
              <div className="mt-2.5 p-3 rounded-xl border border-blue-200 bg-blue-50/70 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900">
                    🎬 Afficher la vidéo du produit (Thème Digital Pro)
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                    Toggler ce bouton pour afficher une vidéo du produit dans le thème Digital Pro. Sinon, seule l&apos;image large du produit s&apos;affiche.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={showDigitalVideoPreview}
                  onClick={() => {
                    playTapBeep();
                    setShowDigitalVideoPreview((prev) => !prev);
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                    showDigitalVideoPreview ? 'bg-blue-600' : 'bg-slate-300'
                  }`}
                >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                        showDigitalVideoPreview ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                </button>
              </div>

              {/* Bouton Upload Académique (Produits Digitaux & Formations : PDF, Ebooks, Cours, ZIP) */}
              <div className="mt-2.5 p-3.5 rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-blue-50/70 to-emerald-50/70 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>Upload Académique — Produits Digitaux &amp; Formations</span>
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                      Réservé aux créateurs de produits digitaux et formations : uploadez votre Ebook (PDF), Pack ZIP, support de cours ou vidéo de formation sécurisée.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsAcademicUploadOpen(true);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm shadow-indigo-600/25 transition cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>{digitalFileUrl ? 'Remplacer le fichier' : 'Uploader un fichier'}</span>
                  </button>
                </div>

                {digitalFileUrl && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 text-[11px] font-bold">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="truncate">
                        Fichier lié : {digitalFileName || 'Document digital sécurisé'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setDigitalFileUrl('');
                        setDigitalFileKey('');
                        setDigitalFileName('');
                      }}
                      className="text-rose-500 hover:text-rose-400 font-black text-[10px] px-1.5 py-0.5 rounded cursor-pointer shrink-0"
                      title="Retirer ce fichier"
                    >
                      Retirer
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!isExpressMode && (
            <>
            {/* 3. Module Slide / Carrousel Médias (Liens Images & Vidéos uniquement, sans upload) */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h4 className="text-xs font-extrabold text-body flex items-center gap-2">
                    🎞️ Slide / Carrousel Médias (Liens uniquement)
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/30 text-[10px] font-black">
                      {mediaSlides.length} média{mediaSlides.length > 1 ? 's' : ''}
                    </span>
                  </h4>
                  <p className="text-[11px] text-subtext">
                    Collez vos liens d&apos;images ou de vidéos (YouTube, TikTok, Instagram, Vimeo, MP4). Le client voit la vue principale avec les vignettes juste à côté et le compteur total.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => { playTapBeep(); setIsCatalogSourceModalOpen(true); }}
                  className="px-2.5 py-1 rounded-lg bg-[#0056D2] hover:bg-[#0044A8] text-white text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition shadow-xs"
                >
                  <Video className="w-3 h-3" />
                  <span>Vidéo / Pub</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={slideTypeInput}
                  onChange={(e) => setSlideTypeInput(e.target.value as 'image' | 'video')}
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-body"
                >
                  <option value="image">🖼️ Image (Lien)</option>
                  <option value="video">🎬 Vidéo (Lien)</option>
                </select>
                <input
                  type="url"
                  value={slideUrlInput}
                  onChange={(e) => setSlideUrlInput(e.target.value)}
                  placeholder="https://... (image ou YouTube, TikTok, Instagram, MP4)"
                  className="sm:col-span-5 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-body font-mono"
                />
                <input
                  type="text"
                  value={slideTitleInput}
                  onChange={(e) => setSlideTitleInput(e.target.value)}
                  placeholder="Titre court (optionnel)"
                  className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-300 bg-white text-xs text-body"
                />
                <button
                  type="button"
                  onClick={() => {
                    const url = slideUrlInput.trim();
                    if (!url) return;
                    const resolvedType: 'image' | 'video' =
                      slideTypeInput === 'video' || isSocialOrDirectVideoUrl(url) ? 'video' : 'image';
                    setMediaSlides((prev) => [
                      ...prev,
                      {
                        id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        type: resolvedType,
                        url,
                        title: slideTitleInput.trim() || undefined,
                      },
                    ]);
                    setSlideUrlInput('');
                    setSlideTitleInput('');
                  }}
                  className="sm:col-span-2 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black cursor-pointer transition"
                >
                  + Ajouter
                </button>
              </div>

              {mediaSlides.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {mediaSlides.map((slide, idx) => (
                    <div
                      key={slide.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-slate-200"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 text-[10px] font-black shrink-0">
                          #{idx + 1} {slide.type === 'video' ? '🎬' : '🖼️'}
                        </span>
                        <span className="text-[11px] font-semibold text-body truncate">
                          {slide.title || slide.url}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setMediaSlides((prev) => prev.filter((s) => s.id !== slide.id))}
                        className="text-[11px] font-bold text-rose-500 hover:text-rose-400 px-2 py-0.5 cursor-pointer shrink-0"
                      >
                        Retirer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Constructeur de FAQ (Questions Fréquentes) */}
            <div className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-extrabold text-body flex items-center gap-2">
                    ❓ Constructeur de FAQ (Questions / Réponses)
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-400 border border-indigo-500/30 text-[10px] font-black">
                      {faqs.length} question{faqs.length > 1 ? 's' : ''}
                    </span>
                  </h4>
                  <p className="text-[11px] text-subtext">
                    Ajoutez vos questions fréquentes pour rassurer vos clients avant la commande.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <input
                  type="text"
                  value={faqQuestionInput}
                  onChange={(e) => setFaqQuestionInput(e.target.value)}
                  placeholder="Question (ex: Quels fichiers dois-je fournir au démarrage ?)"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-body font-semibold"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={faqAnswerInput}
                    onChange={(e) => setFaqAnswerInput(e.target.value)}
                    placeholder="Réponse claire et rassurante..."
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-body"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!faqQuestionInput.trim() || !faqAnswerInput.trim()) return;
                      setFaqs((prev) => [
                        ...prev,
                        {
                          id: `faq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          question: faqQuestionInput.trim(),
                          answer: faqAnswerInput.trim(),
                        },
                      ]);
                      setFaqQuestionInput('');
                      setFaqAnswerInput('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black cursor-pointer transition shrink-0"
                  >
                    + Ajouter FAQ
                  </button>
                </div>
              </div>

              {faqs.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {faqs.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-body">
                          Q{idx + 1}. {item.question}
                        </div>
                        <div className="text-[10.5px] text-subtext mt-0.5">{item.answer}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFaqs((prev) => prev.filter((f) => f.id !== item.id))}
                        className="text-[11px] font-bold text-rose-500 hover:text-rose-400 px-2 py-0.5 cursor-pointer shrink-0"
                      >
                        Suppr.
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            </>
            )}
          </div>

          {!isExpressMode ? (
          <>
          {/* =========================================================================
              CARTE 2 : Connexion au Tunnel Dépliable à 12 Blocs (Mise en valeur Premium)
             ========================================================================= */}
          <div ref={card2Ref} className="bg-gradient-to-br from-blue-50/90 via-white to-blue-50/40 border-2 border-blue-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-blue-200/60">
              <div className="flex items-center gap-2">
                <span className="bg-blue-600 text-white font-black text-[10px] px-2.5 py-0.5 rounded-full shadow-sm">
                  ⚡ CONVERSION MAXIMALE
                </span>
                <h3 className="font-extrabold text-sm text-blue-950">
                  🔗 Tunnel de Vente Dépliable (12 Blocs & Vidéo)
                </h3>
              </div>
              <span className="text-[10.5px] text-blue-600 font-bold">
                Boost x3 du panier moyen
              </span>
            </div>

            {/* Hiérarchie de Sélection du Moteur de Tunnel (Règle d'Or : 12 Blocs Priorité 1 par défaut) */}
            <div className="p-3.5 rounded-xl bg-white border border-blue-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-xs text-body flex items-center gap-1.5">
                    <span className="bg-emerald-500/15 text-emerald-600 text-[10px] font-black px-2 py-0.5 rounded-full border border-emerald-500/30">
                      OPTIONNEL • 12 BLOCS
                    </span>
                    <span>🧱 Funnel Builder Modulaire à 12 Blocs</span>
                  </div>
                  <p className="text-[10.5px] text-muted mt-0.5">
                    Cochez pour afficher le bouton « Voir tunnel » sur ce produit. Sinon, seul l&apos;achat direct / panier s&apos;affiche.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={hasModularFunnel}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setHasModularFunnel(checked);
                      if (checked) {
                        setUseUltimateFunnel(false);
                      }
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-input border border-theme peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                </label>
              </div>

              {!hasModularFunnel && (
                <div className="pt-2.5 border-t border-slate-200 flex items-center justify-between gap-2 animate-in fade-in">
                  <div>
                    <div className="font-bold text-xs text-body flex items-center gap-1.5">
                      <span className="bg-amber-500/15 text-amber-600 text-[9.5px] font-black px-2 py-0.5 rounded-full border border-amber-500/30">
                        PRIORITÉ 2 • FALLBACK
                      </span>
                      <span>Utiliser Ultimate Funnel pour ce produit</span>
                    </div>
                    <p className="text-[10px] text-muted mt-0.5">
                      Activé uniquement si ce produit n&apos;utilise pas le Funnel Modulaire 12 blocs. Stocké séparément dans /ultimate_funnel.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={useUltimateFunnel}
                    onChange={(e) => setUseUltimateFunnel(e.target.checked)}
                    className="w-4 h-4 accent-indigo-600 rounded cursor-pointer shrink-0"
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-800 flex items-center justify-between">
                <span>Tunnel personnalisé spécifique (optionnel) :</span>
                {loadingFunnels && (
                  <span className="text-[10px] text-muted animate-pulse">Chargement des tunnels...</span>
                )}
              </label>
              <select
                value={linkedFunnelId || ''}
                onChange={(e) => setLinkedFunnelId(e.target.value || null)}
                className="w-full bg-white border border-blue-300 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-body focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer shadow-xs"
              >
                <option value="">{hasModularFunnel ? 'Auto : Funnel Modulaire 12 Blocs du produit (Recommandé)' : 'Aucun tunnel lié'}</option>
                {vendorFunnels.map((funnel) => (
                  <option key={funnel.id} value={funnel.slug || funnel.id}>
                    {funnel.title || funnel.slug || funnel.id}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-muted">
                {hasModularFunnel
                  ? "Le Funnel Modulaire à 12 blocs est actif en Priorité 1 pour ce produit."
                  : useUltimateFunnel
                  ? "Ultimate Funnel (Priorité 2) est assigné à ce produit."
                  : "Le produit s'affiche avec son bouton d'achat direct et panier classique."}
              </p>
            </div>

            {/* Sélecteur Visuel Mode d'Affichage (2 Cartes Radio) */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-800 block">
                Mode d'affichage du tunnel :
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => { playTapBeep(); setFunnelDisplayMode('drawer'); }}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3 ${
                    funnelDisplayMode === 'drawer'
                      ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                    funnelDisplayMode === 'drawer' ? 'border-blue-600' : 'border-slate-400'
                  }`}>
                    {funnelDisplayMode === 'drawer' && (
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-extrabold text-xs text-body flex items-center gap-1.5">
                      <span>⚡ Tiroir Dépliable Instantané (0ms)</span>
                    </div>
                    <p className="text-[10.5px] text-muted leading-tight">
                      Recommandé : s'ouvre par-dessus la boutique sans rechargement.
                    </p>
                  </div>
                </div>

                <div
                  onClick={() => { playTapBeep(); setFunnelDisplayMode('page'); }}
                  className={`p-3.5 rounded-xl border-2 cursor-pointer transition flex items-start gap-3 ${
                    funnelDisplayMode === 'page'
                      ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                      : 'border-slate-200 bg-white hover:border-blue-300'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                    funnelDisplayMode === 'page' ? 'border-blue-600' : 'border-slate-400'
                  }`}>
                    {funnelDisplayMode === 'page' && (
                      <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-extrabold text-xs text-body flex items-center gap-1.5">
                      <span>🌐 Page de Vente Plein Écran</span>
                    </div>
                    <p className="text-[10.5px] text-muted leading-tight">
                      Redirige directement vers l'URL dédiée du tunnel.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Générateur de Lien Pub (nsore.shop) intégré */}
            {Boolean(linkedFunnelId) && (
              <div className="pt-2 space-y-2 border-t border-blue-200/80">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Lien Publicitaire Prêt à l'Emploi :</span>
                  <span className="text-[10px] text-blue-600 font-mono">nsore.shop/s/...</span>
                </div>

                <div className="text-[11px] font-mono bg-white border border-blue-200 rounded-xl px-3 py-2 truncate select-all text-body">
                  {publicProductAdUrl}
                </div>

                <button
                  type="button"
                  onClick={handleCopyFunnelLink}
                  className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-extrabold text-xs flex items-center justify-center gap-2 transition shadow-md shadow-blue-600/20 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>📋 Copier le lien direct du Tunnel (Pub Facebook / WhatsApp / TikTok)</span>
                </button>

                {copyFunnelToast && (
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-1.5 animate-in fade-in">
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>✅ Lien nsore.shop copié dans le presse-papier !</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* =========================================================================
              CARTE 3 : Accordéon Dépliable "✨ Boosters Thèmes Premium (Metafields)"
             ========================================================================= */}
          <div ref={card3Ref} className="border border-blue-200/80 bg-blue-500/5 rounded-2xl overflow-hidden transition-all">
            {/* Header Accordéon */}
            <button
              type="button"
              onClick={() => { playTapBeep(); setIsBoostersOpen(!isBoostersOpen); }}
              className="w-full p-4 flex items-center justify-between bg-card hover:bg-card-hover transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-600/15 text-blue-600 flex items-center justify-center font-bold">
                  <Palette className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-extrabold text-xs sm:text-sm text-body flex items-center gap-2">
                    <span>Boosters Thèmes Premium</span>
                    <span className="text-[10px] bg-blue-600/15 text-blue-600 px-2 py-0.2 rounded-full font-bold">
                      Variantes, Vidéos, Cross-sell
                    </span>
                  </div>
                  <p className="text-[10.5px] text-muted">
                    {isBoostersOpen ? "Cliquez pour replier l'accordéon" : "➕ Activer les options avancées (Couleurs, Tailles, Points clés, Packs...)"}
                  </p>
                </div>
              </div>

              <div className="p-1 rounded-lg bg-secondary text-muted">
                {isBoostersOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </div>
            </button>

            {/* Contenu de l'Accordéon Dépliable */}
            {isBoostersOpen && (
              <div className="p-4 sm:p-5 space-y-5 border-t border-theme/60 bg-card/60 animate-in fade-in duration-150">

                {/* Sous-Bloc A : Pastilles de Couleurs & Tailles/Contenances */}
                <div className="space-y-3 p-3.5 rounded-xl bg-secondary/50 border border-theme">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-xs text-body flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-blue-600" />
                      <span>Pastilles de Couleurs & Tailles / Contenances</span>
                    </label>
                    <span className="text-[10px] text-muted">Beauté, Mode & High-Tech</span>
                  </div>

                  {/* Ajout de Couleurs */}
                  <div className="space-y-2">
                    <span className="text-[11px] font-semibold text-muted block">Nuancier de couleurs :</span>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={newColorHex}
                        onChange={(e) => setNewColorHex(e.target.value)}
                        className="w-8 h-8 rounded-lg border border-theme cursor-pointer p-0.5 bg-card"
                      />
                      <input 
                        type="text" 
                        value={newColorName}
                        onChange={(e) => setNewColorName(e.target.value)}
                        placeholder="Nom de la couleur (ex: Or Rose, Vert Émeraude)"
                        className="flex-1 bg-input border border-theme rounded-xl px-3 py-1.5 text-xs text-body"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddColor();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleAddColor}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer"
                      >
                        + Ajouter
                      </button>
                    </div>

                    {/* Liste des Pastilles Ajoutées */}
                    {colorSwatches.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {colorSwatches.map((swatch, idx) => (
                          <div 
                            key={idx}
                            className="flex items-center gap-1.5 bg-card border border-theme px-2.5 py-1 rounded-full text-xs"
                          >
                            <span 
                              className="w-3.5 h-3.5 rounded-full border border-black/20" 
                              style={{ backgroundColor: swatch.hex }} 
                            />
                            <span className="font-semibold text-body">{swatch.name}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveColor(idx)}
                              className="text-muted hover:text-red-500 ml-0.5"
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Ajout de Tailles / Contenances */}
                  <div className="space-y-2 pt-2 border-t border-theme/60">
                    <span className="text-[11px] font-semibold text-muted block">
                      Tailles & Contenances (cliquez pour ajouter en 1 clic) :
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_SIZES.map((sz) => {
                        const isSelected = sizeOptions.includes(sz);
                        return (
                          <button
                            key={sz}
                            type="button"
                            onClick={() => handleToggleSize(sz)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                              isSelected
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-card text-muted hover:text-body border border-theme'
                            }`}
                          >
                            {isSelected ? `✓ ${sz}` : `+ ${sz}`}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <input 
                        type="text" 
                        value={customSizeInput}
                        onChange={(e) => setCustomSizeInput(e.target.value)}
                        placeholder="Autre contenance sur-mesure (ex: 200ml, XXL, 512 Go)..."
                        className="flex-1 bg-input border border-theme rounded-xl px-3 py-1.5 text-xs text-body"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSize();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomSize}
                        className="bg-secondary hover:bg-card-hover border border-theme font-bold px-3 py-1.5 rounded-xl text-xs cursor-pointer text-body"
                      >
                        Ajouter
                      </button>
                    </div>

                    {sizeOptions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {sizeOptions.map((sz, idx) => (
                          <span 
                            key={idx}
                            className="bg-card text-body border border-theme px-2 py-0.5 rounded-md text-[11px] font-bold flex items-center gap-1"
                          >
                            <span>{sz}</span>
                            <button
                              type="button"
                              onClick={() => handleToggleSize(sz)}
                              className="text-muted hover:text-red-500"
                            >
                              ✕
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Sous-Bloc A2 : Matrice des Variantes (Prix, Stock & Image par variante) */}
                <div className="space-y-2.5 p-3.5 rounded-xl bg-secondary/50 border border-theme">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="font-bold text-xs text-body flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-sky-500" />
                      <span>Matrice des Variantes (Prix, Stock & Photo par variante)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        playTapBeep();
                        setVariants((prev) => [
                          ...prev,
                          {
                            id: `var_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                            label: `Variante ${prev.length + 1}`,
                            colorName: colorSwatches[0]?.name || '',
                            colorHex: colorSwatches[0]?.hex || '',
                            size: sizeOptions[0] || '',
                            price: Number(sellingPrice) || 0,
                            stock: Number(stock) || 5,
                            imageUrl: photoUrl || ''
                          }
                        ]);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Ajouter une variante</span>
                    </button>
                  </div>
                  <p className="text-[10.5px] text-muted">
                    Chaque variante possède son propre prix, son propre stock réel et sa propre image (comme sur Shopify/WooCommerce).
                  </p>

                  {variants.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {variants.map((v, vIdx) => (
                        <div key={v.id} className="p-2.5 rounded-xl bg-card border border-theme space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={v.label}
                              onChange={(e) =>
                                setVariants((prev) => prev.map((it, i) => (i === vIdx ? { ...it, label: e.target.value } : it)))
                              }
                              placeholder="Nom (ex: Rouge / XL ou 100ml)"
                              className="flex-1 px-2 py-1 rounded-lg border border-theme bg-secondary text-xs font-bold text-body outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setVariants((prev) => prev.filter((_, i) => i !== vIdx))}
                              className="text-rose-500 hover:text-rose-400 p-1 cursor-pointer"
                              title="Supprimer cette variante"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div>
                              <label className="text-[9.5px] text-muted block mb-0.5">Prix (FCFA)</label>
                              <input
                                type="number"
                                value={v.price}
                                onChange={(e) =>
                                  setVariants((prev) => prev.map((it, i) => (i === vIdx ? { ...it, price: Number(e.target.value) || 0 } : it)))
                                }
                                className="w-full px-2 py-1 rounded-lg border border-theme bg-secondary text-xs font-bold text-body outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-muted block mb-0.5">Stock réel</label>
                              <input
                                type="number"
                                value={v.stock}
                                onChange={(e) =>
                                  setVariants((prev) => prev.map((it, i) => (i === vIdx ? { ...it, stock: Math.max(0, Number(e.target.value) || 0) } : it)))
                                }
                                className="w-full px-2 py-1 rounded-lg border border-theme bg-secondary text-xs font-bold text-body outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-muted block mb-0.5">Couleur / Taille</label>
                              <input
                                type="text"
                                value={v.size || v.colorName || ''}
                                onChange={(e) =>
                                  setVariants((prev) => prev.map((it, i) => (i === vIdx ? { ...it, size: e.target.value, colorName: e.target.value } : it)))
                                }
                                placeholder="ex: XL / 50ml"
                                className="w-full px-2 py-1 rounded-lg border border-theme bg-secondary text-xs text-body outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[9.5px] text-muted block mb-0.5">URL Photo Variante</label>
                              <input
                                type="url"
                                value={v.imageUrl || ''}
                                onChange={(e) =>
                                  setVariants((prev) => prev.map((it, i) => (i === vIdx ? { ...it, imageUrl: e.target.value } : it)))
                                }
                                placeholder="https://..."
                                className="w-full px-2 py-1 rounded-lg border border-theme bg-secondary text-xs text-body font-mono outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sous-Bloc B : Points Clés Techniques (keyFeatures) */}
                <div className="space-y-2 p-3.5 rounded-xl bg-secondary/50 border border-theme">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-xs text-body flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      <span>3 Points Clés Techniques & Arguments (keyFeatures)</span>
                    </label>
                    <span className="text-[10px] text-muted">Electro, MegaStore & Digital Pro</span>
                  </div>

                  <p className="text-[10.5px] text-muted">
                    Affichés en liste à puces sous le titre produit pour déclencher l'achat immédiat.
                  </p>

                  <div className="space-y-2 pt-1">
                    {[0, 1, 2].map((idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center font-bold text-xs shrink-0">
                          ✓
                        </span>
                        <input 
                          type="text" 
                          value={keyFeatures[idx] || ''}
                          onChange={(e) => {
                            const updated = [...keyFeatures];
                            updated[idx] = e.target.value;
                            setKeyFeatures(updated);
                          }}
                          placeholder={
                            idx === 0 
                              ? "Ex: Garantie 12 mois constructeur avec échange immédiat" 
                              : idx === 1 
                              ? "Ex: Livraison express en 30 minutes à Abidjan" 
                              : "Ex: Formule 100% Bio & Naturelle certifiée"
                          }
                          className="w-full bg-input border border-theme rounded-xl px-3 py-1.5 text-xs text-body placeholder:text-muted"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Sous-Bloc C : Vidéos de Routine & Numéro de Lot Live */}
                <div className="space-y-3 p-3.5 rounded-xl bg-secondary/50 border border-theme">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-xs text-body flex items-center gap-1.5">
                      <Video className="w-3.5 h-3.5 text-rose-500" />
                      <span>Vidéos Démo Routine & Lot Live Shopping</span>
                    </label>
                    <span className="text-[10px] text-muted">Thèmes Beauté & LiveStream</span>
                  </div>

                  {/* Vidéos routine */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold text-muted block">
                      URL de courte vidéo (Démo / Rituel Beauté) :
                    </span>
                    <input 
                      type="url" 
                      value={routineVideoUrls[0] || ''}
                      onChange={(e) => setRoutineVideoUrls([e.target.value])}
                      placeholder="https://... (Lien vidéo MP4 ou YouTube Short)"
                      className="w-full bg-input border border-theme rounded-xl px-3 py-1.5 text-xs text-body placeholder:text-muted"
                    />
                  </div>

                  {/* Numéro de Lot Live */}
                  <div className="space-y-1.5 pt-1">
                    <span className="text-[11px] font-semibold text-muted block">
                      Numéro de Lot Live Stream :
                    </span>
                    <input 
                      type="text" 
                      value={liveLotBadge}
                      onChange={(e) => setLiveLotBadge(e.target.value)}
                      placeholder="Ex: #LOT 01 ou #LOT EXCLUSIF"
                      className="w-full sm:w-48 bg-input border border-theme rounded-xl px-3 py-1.5 text-xs text-body font-mono uppercase"
                    />
                  </div>
                </div>

                {/* Sous-Bloc D : Pack "Fréquemment Achetés Ensemble" (Cross-Sell) */}
                <div className="space-y-3 p-3.5 rounded-xl bg-secondary/50 border border-theme">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-xs text-body flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
                      <span>Pack "Fréquemment Achetés Ensemble" (Cross-Sell 1-clic)</span>
                    </label>
                    <span className="text-[10px] text-muted">Jusqu'à 2 produits</span>
                  </div>

                  <p className="text-[10.5px] text-muted">
                    Cochez jusqu'à 2 articles complémentaires du catalogue pour former un pack automatique.
                  </p>

                  {/* Liste des produits candidats */}
                  {candidateBundleProducts.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                      {candidateBundleProducts.map((cand: any) => {
                        const isChecked = bundleProductIds.includes(cand.id);
                        return (
                          <div
                            key={cand.id}
                            onClick={() => handleToggleBundleProduct(cand.id)}
                            className={`p-2 rounded-xl border flex items-center gap-2 cursor-pointer transition ${
                              isChecked
                                ? 'bg-blue-500/15 border-blue-500 text-body shadow-xs'
                                : 'bg-card border-theme text-muted hover:text-body'
                            }`}
                          >
                            <div className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 ${
                              isChecked ? 'bg-blue-600 border-blue-600 text-white' : 'border-slate-400'
                            }`}>
                              {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>

                            <img 
                              src={cand.photoUrl || cand.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=100'} 
                              alt={cand.name}
                              className="w-8 h-8 rounded-lg object-cover shrink-0" 
                            />

                            <div className="truncate flex-1">
                              <div className="font-bold text-[11px] truncate">{cand.name}</div>
                              <div className="text-[10px] font-mono text-emerald-600">
                                {formatCFA(cand.sellingPrice || cand.price || 0)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3 bg-card border border-theme rounded-xl text-center text-muted text-xs">
                      Aucun autre produit dans le catalogue pour l'instant.
                    </div>
                  )}

                  {/* Remise du Pack */}
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-theme/60">
                    <div className="flex items-center gap-2">
                      <Percent className="w-3.5 h-3.5 text-amber-500" />
                      <span className="text-xs font-bold text-body">Remise appliquée au pack :</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {[5, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => { playTapBeep(); setBundleDiscountPercent(pct); }}
                          className={`px-2 py-0.5 rounded-lg text-xs font-black cursor-pointer transition ${
                            bundleDiscountPercent === pct
                              ? 'bg-amber-500 text-slate-950 shadow-xs'
                              : 'bg-card border border-theme text-muted hover:text-body'
                          }`}
                        >
                          -{pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Calculateur Dynamique en Direct */}
                  {bundleProductIds.length > 0 && (
                    <div className="p-3 bg-emerald-500/10 border border-emerald-500/25 rounded-xl space-y-1 text-xs text-body animate-in fade-in">
                      <div className="flex items-center justify-between text-muted text-[11px]">
                        <span>Prix normal ({1 + bundleCalculation.selectedProds.length} articles) :</span>
                        <span className="line-through">{formatCFA(bundleCalculation.regularTotal)}</span>
                      </div>
                      <div className="flex items-center justify-between font-extrabold text-emerald-600 text-sm">
                        <span>Prix du Pack ({bundleDiscountPercent}% de remise) :</span>
                        <span>{formatCFA(bundleCalculation.discountedTotal)}</span>
                      </div>
                      <div className="text-[10.5px] font-bold text-emerald-500 text-right">
                        Économie client : {formatCFA(bundleCalculation.savings)} !
                      </div>
                    </div>
                  )}

                </div>

              </div>
            )}
          </div>
          </>
          ) : (
            <button
              type="button"
              onClick={() => {
                playTapBeep();
                setIsExpressMode(false);
              }}
              className="w-full py-2.5 px-4 rounded-2xl border border-dashed border-theme bg-secondary/60 hover:bg-secondary text-muted hover:text-body text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Sliders className="w-3.5 h-3.5 text-blue-500" />
              <span>Afficher les options avancées (Variantes, Couleurs, FAQ, Tunnel, Affiliation…)</span>
            </button>
          )}

          {/* Modules Phares Marketplace : Diagnostic Express & Négociation Pro */}
          <div className="p-3.5 rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#0F172A]">
                Modules Phares Marketplace (Conversion Pro)
              </span>
              <span className="text-[10px] font-bold text-slate-500">
                1 seul actif par fiche produit
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setIsDiagnosticBuilderOpen(true);
                }}
                className="px-3 py-2.5 rounded-xl bg-white hover:bg-blue-50 text-[#1D4ED8] border border-blue-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Diagnostic Express (Quiz)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTapBeep();
                  setIsNegotiationSettingsOpen(true);
                }}
                className="px-3 py-2.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>Négociation Pro (Prix plancher)</span>
              </button>
            </div>
          </div>

          {/* Boutons de Soumission */}
          <div className="pt-2 border-t border-theme flex gap-2">
            <button
              type="button"
              onClick={() => { playCancelSound(); onClose(); }}
              className="flex-1 bg-secondary hover:bg-card-hover border border-theme py-3 rounded-xl font-bold text-xs text-body transition cursor-pointer"
            >
              Annuler
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white py-3 rounded-xl font-black text-xs transition shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Enregistrement...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>{productToEdit ? "Mettre à jour l'article" : "Enregistrer l'article"}</span>
                </>
              )}
            </button>
          </div>
          </div>
        </form>
      </div>

      {/* Modal Assistant Marketing IA */}
      {isMarketingAIOpen && (
        <React.Suspense fallback={null}>
          <MarketingAIAssistantModal
            isOpen={isMarketingAIOpen}
            onClose={() => setIsMarketingAIOpen(false)}
            initialProductName={name}
            initialFeatures={category ? `Rayon / Catégorie : ${category}` : ''}
            initialPrice={Number(sellingPrice) || 0}
            storeName={storeId}
            currentUser={currentUser}
            subscription={subscription}
            onInsertIntoDescription={(text) => {
              setDescription(text);
              setIsMarketingAIOpen(false);
            }}
            onOpenUpgrade={onOpenUpgrade}
          />
        </React.Suspense>
      )}

      {/* Mini-Modal Génération Image Produit IA */}
      {isAiImageModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs animate-in fade-in duration-150 select-none">
          <div 
            className="w-full max-w-lg bg-card border border-theme rounded-3xl overflow-hidden shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-theme">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-500">
                  <Bot className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-body">Créer l'image du produit avec l'IA</h3>
                  <p className="text-[11px] text-muted">Générez un visuel packshot 4K et enregistrez-le directement</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAiImageModalOpen(false)}
                className="p-1.5 rounded-lg text-muted hover:text-body hover:bg-card-hover transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-body block">
                Prompt descriptif de l'image souhaitée :
              </label>
              <textarea
                rows={3}
                value={aiImagePrompt}
                onChange={(e) => setAiImagePrompt(e.target.value)}
                placeholder="Ex: Sac de riz 25kg posé sur table en bois, fond blanc studio 4K net, packshot professionnel..."
                className="w-full p-3 rounded-2xl bg-input border border-theme focus:border-blue-500 text-xs text-body placeholder:text-muted outline-none leading-relaxed"
              />

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  "Fond blanc studio 4K",
                  "Packshot e-commerce",
                  "Éclairage publicitaire chic",
                  "Mise en situation naturelle"
                ].map((tag, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setAiImagePrompt(prev => prev ? `${prev}, ${tag.toLowerCase()}` : tag);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-secondary hover:bg-card-hover border border-theme text-[10.5px] font-semibold text-muted hover:text-body transition cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            </div>

            {aiImageError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{aiImageError}</span>
              </div>
            )}

            <div className="flex items-center gap-2 pt-2 border-t border-theme">
              <button
                type="button"
                onClick={() => setIsAiImageModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl bg-secondary hover:bg-card-hover text-body border border-theme font-bold text-xs transition cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={isGeneratingImage || !aiImagePrompt.trim()}
                onClick={async () => {
                  playTapBeep();
                  setIsGeneratingImage(true);
                  setAiImageError(null);
                  try {
                    const res = await generateAIMedia({
                      prompt: aiImagePrompt.trim(),
                      type: 'image',
                      options: {
                        productName: name,
                        category
                      }
                    });
                    if (res && res.mediaUrl) {
                      playValidationBeep();
                      setPhotoUrl(res.mediaUrl);
                      setIsAiImageModalOpen(false);
                    } else {
                      throw new Error("Aucune URL d'image reçue du générateur.");
                    }
                  } catch (err: any) {
                    setAiImageError(err?.message || "Échec de la génération de l'image.");
                    playCancelSound();
                  } finally {
                    setIsGeneratingImage(false);
                  }
                }}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-black text-xs shadow-lg shadow-blue-900/30 flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40"
              >
                {isGeneratingImage ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Création en cours...</span>
                  </>
                ) : (
                  <>
                    <Bot className="w-4 h-4" />
                    <span>Générer & Appliquer</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modale d'Upload Académique (Produits Digitaux & Formations) */}
      {isAcademicUploadOpen && (
        <div
          className="fixed inset-0 z-[10060] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
          onClick={() => setIsAcademicUploadOpen(false)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-white border border-[#E2E8F0] shadow-2xl text-[#0F172A]"
            onClick={(e) => e.stopPropagation()}
          >
            <React.Suspense
              fallback={
                <div className="p-10 flex items-center justify-center text-slate-300 text-sm font-bold gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-indigo-400" />
                  <span>Chargement du module d&apos;upload académique...</span>
                </div>
              }
            >
              <AcademicUploadView
                currentUser={currentUser}
                initialRole="vendor"
                onClose={() => setIsAcademicUploadOpen(false)}
                onBack={() => setIsAcademicUploadOpen(false)}
                onSuccess={(uploaded: any) => {
                  playValidationBeep();
                  if (uploaded?.publicUrl) setDigitalFileUrl(String(uploaded.publicUrl));
                  if (uploaded?.fileKey) setDigitalFileKey(String(uploaded.fileKey));
                  if (uploaded?.fileName) setDigitalFileName(String(uploaded.fileName));
                }}
              />
            </React.Suspense>
          </div>
        </div>
      )}

      {/* MODALE DE RECADRAGE PRODUIT (1:1, 4:5, 4:3, 16:9, Zoom, Pan & Rotation) */}
      <ProductImageCropperModal
        isOpen={Boolean(pendingCrop)}
        imageSrc={pendingCrop?.src || ''}
        fileName={pendingCrop?.fileName}
        defaultAspect="1:1"
        onCancel={closePendingCrop}
        onSkipCrop={
          pendingCrop?.file
            ? () => {
                const rawFile = pendingCrop.file!;
                closePendingCrop();
                uploadFinalProductPhoto(rawFile);
              }
            : undefined
        }
        onConfirm={(croppedFile) => {
          closePendingCrop();
          uploadFinalProductPhoto(croppedFile);
        }}
      />

      {/* MODALE SOURCES VIDÉO / PUB (Générer pub IA, YouTube, TikTok, Instagram) */}
      <CatalogMediaSourceModal
        isOpen={isCatalogSourceModalOpen}
        onClose={() => setIsCatalogSourceModalOpen(false)}
        onFillInput={(url) => setCatalogImageUrlInput(url)}
        onInsertUrl={(url, type) => {
          playValidationBeep();
          setMediaSlides((prev) => [
            ...prev,
            { id: `cat_media_${Date.now()}`, type, url }
          ]);
          setCatalogImageUrlInput('');
        }}
      />
      {/* MODALE DIAGNOSTIC EXPRESS (CONSTRUCTEUR MARCHAND) */}
      {isDiagnosticBuilderOpen && (
        <div className="fixed inset-0 z-[10070] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-white border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <span className="text-sm font-black text-[#0F172A]">Diagnostic Express — {name || 'Produit'}</span>
              <button
                type="button"
                onClick={() => setIsDiagnosticBuilderOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-5">
              <MerchantDiagnosticBuilder
                productId={resolvedProductId}
                productName={name || 'Produit'}
                onSave={async (config) => {
                  const { data: authData } = await supabase.auth.getUser();
                  const uid = authData?.user?.id || currentUser?.id;
                  if (!uid) throw new Error('Connectez-vous pour enregistrer le diagnostic.');
                  const svc = createSupabaseDiagnosticService(supabase, uid);
                  await svc.saveMerchantConfig(uid, config);
                  playValidationBeep();
                  setIsDiagnosticBuilderOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MODALE NÉGOCIATION PRO (PANNEAU VENDEUR) */}
      {isNegotiationSettingsOpen && (
        <div className="fixed inset-0 z-[10070] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-[#F8F9FA] border border-[#E2E8F0] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-white border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
              <span className="text-sm font-black text-[#0F172A]">Négociation Pro — {name || 'Produit'}</span>
              <button
                type="button"
                onClick={() => setIsNegotiationSettingsOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 sm:p-5">
              <MerchantNegotiationSettings
                productId={resolvedProductId}
                productName={name || 'Produit'}
                displayedPrice={Math.max(100, Number(sellingPrice) || 10000)}
                currency="F CFA"
                onSave={async (config) => {
                  const { data: authData } = await supabase.auth.getUser();
                  const uid = authData?.user?.id || currentUser?.id;
                  if (!uid) throw new Error('Connectez-vous pour enregistrer la négociation.');
                  const svc = createSupabaseNegotiationService(supabase, uid);
                  await svc.saveMerchantSettings(uid, config);
                  playValidationBeep();
                  setIsNegotiationSettingsOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AddProductModal;
